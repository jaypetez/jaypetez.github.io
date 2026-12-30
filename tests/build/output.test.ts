import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { Window } from 'happy-dom';
import axe from 'axe-core';
import { FEATURED, projectHref, projectNamed, projects } from '../../src/data/projects';
import { clients, hosts, router } from '../../src/data/stack';

/**
 * Assertions against the real built output. Requires `npm run build` first —
 * CI runs this as `npm run test:built` immediately after the build step, so the
 * suite fails loudly rather than skipping if the build is missing.
 */

const DIST = join(process.cwd(), 'dist');
const BLOG_DIR = join(process.cwd(), 'src/content/blog');

/**
 * Post slugs come from the content directory, never a hard-coded list, so
 * adding, renaming, or removing a post needs no edit here. Drafts are excluded
 * because the build excludes them.
 */
const PUBLISHED_FILES: string[] = readdirSync(BLOG_DIR)
  .filter((file) => /\.mdx?$/.test(file))
  .filter((file) => !/^draft:\s*true$/m.test(readFileSync(join(BLOG_DIR, file), 'utf8')));

const POST_SLUGS: string[] = PUBLISHED_FILES.map((file) => file.replace(/\.mdx?$/, ''));

/**
 * Every topic on a published post, read from the frontmatter the same way, so
 * a new tag adds its page to every assertion below without an edit here. The
 * schema requires slug-shaped tags, so a tag is its own URL segment.
 */
const TOPICS: string[] = [
  ...new Set(
    PUBLISHED_FILES.flatMap((file) => {
      const line = readFileSync(join(BLOG_DIR, file), 'utf8').match(/^tags:\s*\[(.*)\]\s*$/m);
      return line
        ? [...line[1]!.matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]!.toLowerCase())
        : [];
    }),
  ),
].sort();

const STATIC_PAGES: readonly (readonly [string, string])[] = [
  ['home', 'index.html'],
  ['writing index', 'writing/index.html'],
  ['topics index', 'writing/topics/index.html'],
  ['about', 'about/index.html'],
  ['work: byrdman', 'work/byrdman/index.html'],
  ['work: byrdman privacy', 'work/byrdman/privacy/index.html'],
  ['search', 'search/index.html'],
  ['404', '404.html'],
];

const PAGES: readonly (readonly [string, string])[] = [
  ...STATIC_PAGES,
  ...POST_SLUGS.map((slug) => [`post: ${slug}`, `writing/${slug}/index.html`] as const),
  ...TOPICS.map((topic) => [`topic: ${topic}`, `writing/topics/${topic}/index.html`] as const),
];

beforeAll(() => {
  if (!existsSync(DIST)) {
    throw new Error('dist/ is missing — run `npm run build` before the built-output tests.');
  }
});

const read = (relative: string) => readFileSync(join(DIST, relative), 'utf8');

/** Every generated HTML file, relative to dist/. */
function builtHtmlFiles(): string[] {
  return readdirSync(DIST, { recursive: true, encoding: 'utf8' })
    .filter((entry) => entry.endsWith('.html'))
    .map((entry) => entry.split('\\').join('/'));
}

/**
 * Resolves a site-relative URL to the file GitHub Pages would serve, mirroring
 * its static-file semantics: `/about/` -> `about/index.html`, and a bare
 * `/about` -> the same, since Pages redirects to the trailing-slash form.
 */
function resolveInDist(pathname: string): string | null {
  const clean = pathname.replace(/^\/+/, '').split('?')[0]!.split('#')[0]!;
  const candidates =
    clean === '' ? ['index.html'] : [clean, `${clean}/index.html`, `${clean}.html`];

  for (const candidate of candidates) {
    const full = join(DIST, candidate);
    if (existsSync(full) && statSync(full).isFile()) return candidate;
  }
  return null;
}

describe('build output', () => {
  it.each(PAGES)('emits the %s page', (_label, file) => {
    expect(existsSync(join(DIST, file))).toBe(true);
  });

  it('gives the game a page that can be shared, and says plainly that the code is open', () => {
    const html = read('work/byrdman/index.html');
    // This is the link that goes out when the game is marketed: a large
    // preview image, absolute so a crawler on another site can fetch it.
    expect(html).toMatch(
      /<meta property="og:image" content="https:\/\/jaypetez\.github\.io\/work\/byrdman\/share\.jpg"/,
    );
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image"');
    expect(html).toContain('<meta property="og:image:width" content="1200"');
    expect(html).toContain('<meta property="og:image:height" content="630"');
    expect(html).toContain('<meta property="og:image:type" content="image/jpeg"');
    // Open source since December 2026: the page links the repository, names
    // the licence, and no longer calls the game closed.
    expect(html).toContain('href="https://github.com/jaypetez/byrdman"');
    expect(html).toContain('GPL-3.0');
    expect(html).not.toMatch(/closed[- ]source/i);
    expect(html).toContain('href="/writing/every-review-thread-gets-an-answer/"');
    // Its way back is the game's card on the home page.
    expect(html).toContain('href="/#project-byrdman"');
  });

  it('gives the game a privacy policy that loads nothing from another origin', () => {
    // Linked from the game's Play listing and from inside a kids' game, so the
    // page must not log its visitors anywhere: no third-party script, style,
    // font, image, frame, or preload. Plain links out are fine.
    const html = read('work/byrdman/privacy/index.html');
    expect(read('work/byrdman/index.html')).toContain('href="/work/byrdman/privacy/"');
    // Final since 4 December 2026 (owner sign-off after /privacy-policy-review): no draft note.
    expect(html).not.toMatch(/\bdraft\b/i);
    expect(html).not.toMatch(/pending\s+legal\s+review|under\s+legal\s+review/i);
    expect(html).not.toMatch(/class="draft/);
    expect(html).toMatch(/<p[^>]*>Effective date: 28 December 2026<\/p>/);
    expect(html).not.toMatch(/to\s+be\s+set\s+at\s+launch/);
    expect(html).toContain('href="mailto:byrdman.support@gmail.com"');
    expect(html).toContain('href="https://policies.google.com/privacy"');
    const crossOrigin = (url: string) =>
      /^(?:https?:)?\/\//i.test(url.trim()) &&
      !url.trim().startsWith('https://jaypetez.github.io/');
    const loads = [
      ...html.matchAll(
        /<(?:script|img|iframe|video|audio|source|embed|track|input)\b[^>]*\bsrc="([^"]+)"/g,
      ),
      ...html.matchAll(/<(?:img|source)\b[^>]*\bsrcset="([^"]+)"/g),
      ...html.matchAll(/<object\b[^>]*\bdata="([^"]+)"/g),
      ...html.matchAll(/<video\b[^>]*\bposter="([^"]+)"/g),
      ...html.matchAll(
        /<link\b[^>]*\brel="(?:stylesheet|preload|modulepreload|preconnect|dns-prefetch|prefetch|prerender|icon|manifest)"[^>]*\bhref="([^"]+)"/g,
      ),
      ...html.matchAll(/<meta\b[^>]*http-equiv="refresh"[^>]*content="[^"]*url=([^"]+)"/gi),
    ].flatMap((m) => m[1]!.split(',').map((part) => part.trim().split(/\s+/)[0]!));
    expect(loads.filter(crossOrigin)).toEqual([]);

    // The same-origin stylesheets and scripts it loads must not reach out either.
    const assets = [...html.matchAll(/(?:href|src)="(\/_astro\/[^"]+\.(?:css|js))"/g)].map(
      (m) => m[1]!,
    );
    expect(assets.length).toBeGreaterThan(0);
    for (const text of [html, ...assets.map((a) => read(a.slice(1)))]) {
      const urls = [...text.matchAll(/url\(\s*['"]?([^'")\s]+)/g)].map((m) => m[1]!);
      expect(urls.filter(crossOrigin)).toEqual([]);
      const imports = [...text.matchAll(/@import\s+(?:url\()?\s*['"]?([^'")\s;]+)/g)].map(
        (m) => m[1]!,
      );
      expect(imports.filter(crossOrigin)).toEqual([]);
      const fetched = [
        ...text.matchAll(
          /\b(?:fetch|import|importScripts|sendBeacon)\(\s*['"`](https?:\/\/[^'"`]+)/g,
        ),
      ].map((m) => m[1]!);
      expect(fetched.filter(crossOrigin)).toEqual([]);
    }
  });

  it('keeps the privacy policy consistent about what leaves the phone', () => {
    // Earlier drafts said only one thing leaves the phone, while also
    // describing the purchase token and Android backup. One account, not three.
    const html = read('work/byrdman/privacy/index.html');
    expect(html).not.toContain('the one thing that does leave');
    expect(html).not.toContain('The only data that leaves the phone');
    expect(html).not.toContain('apart from the purchase itself');
    expect(html).not.toContain('collects no personal data from');
    expect(html).not.toContain('Purchases carry no account id');
    // Seasonal events are free for everyone (byrdman #155), not part of Full Flight.
    expect(html).not.toContain('remix and seasonal events');
    expect(html).toMatch(/seasonal events\s+stay free/);
    // byrdman #265: Google's purposes are attributed to Google, the developer is named, and the
    // reset path matches the game's renamed GAME tab (byrdman #252).
    expect(html).not.toContain('not for ads or profiling');
    expect(html).toMatch(/Google describes the\s+diagnostics/);
    expect(html).toMatch(/made by Jayson Petersen/);
    expect(html).toContain('Settings &gt; Game &gt; Reset progress');
    // Review of #83: "no analytics" is scoped to Byrdman's own, so it can't contradict the Data
    // safety purposes; the Play Console's order and crash records are disclosed; and the facts
    // parents rely on are pinned.
    expect(html).toMatch(/no\s+analytics of its own/);
    expect(html).toMatch(/Google\s+Play(?:’|&rsquo;)s\s+record\s+of\s+a\s+Full\s+Flight\s+order/);
    expect(html).toMatch(/Analytics(?:&rdquo;|”) here is\s+Google(?:’|&rsquo;)s own/);
    expect(html).toMatch(/Through the Play Console, Google gives the\s+developer/);
    expect(html).toMatch(/asks Android for four permissions, and no others/);
    for (const p of ['VIBRATE', 'com.android.vending.BILLING', 'INTERNET', 'ACCESS_NETWORK_STATE'])
      // Astro adds scoping attributes to the tag, so match any attributes.
      expect(html).toMatch(new RegExp(`<code[^>]*>${p.replace(/\./g, '\\.')}</code>`));
    expect(html).toMatch(/typing the\s+number on an on-screen keypad/);
    expect(html).toMatch(
      /6(?:–|&ndash;)8, 9(?:–|&ndash;)12, 13(?:–|&ndash;)15 and 16(?:–|&ndash;)17/,
    );
    // Byrdman #277: World 3's first stage is free, so Full Flight unlocks the rest of it.
    expect(html).toMatch(
      /unlocks\s+the\s+rest\s+of\s+World\s+3,\s+Worlds\s+4\s+to\s+10,\s+the\s+ending\s+and\s+remix/,
    );
    expect(html).toMatch(/Worlds\s+1\s+and\s+2,\s+the\s+first\s+stage\s+of\s+World\s+3,/);
    expect(html).not.toMatch(/unlocks\s+Worlds\s+3\s+to\s+10/);
    expect(html).toMatch(/If you(?:’|&rsquo;|&#8217;)re a kid:/);
    expect(html).toContain('href="https://support.google.com/googleplay/answer/2479637"');
  });

  it('carries the contents the privacy-policy legal review requires', () => {
    // /privacy-policy-review (byrdman), run on 2026-12-03. Each pin is one finding's fix.
    const html = read('work/byrdman/privacy/index.html');
    const apos = '(?:’|&rsquo;)';
    // COPPA 312.4(d)(1) lists a phone number and an address too; the owner chose email only (no
    // phone, 2026-12-03; no postal address, 2026-12-04), so both are questions for counsel
    // (byrdman #128). No promise of an address either.
    expect(html).not.toMatch(/postal\s+address/i);
    expect(html).not.toMatch(/will\s+be\s+added\s+here/i);
    expect(html).toMatch(
      /Email\s+is\s+how\s+to\s+reach\s+the\s+developer\s+about\s+this\s+policy\.\s+The\s+developer\s+responds\s+to\s+every\s+inquiry\s+from\s+parents/,
    );
    // Review of #89: respond, as 312.4(d)(1) says, not a promise to answer; not "the" only way.
    expect(html).not.toMatch(/answers\s+every\s+question|Email\s+is\s+the\s+way/);
    // "phone" alone means the child's device all over the page, so ban only contact forms of it.
    expect(html).not.toMatch(/(?:tele)?phone(?:\s|&nbsp;| )+number|\btel:|call\s+us/i);
    // COPPA 312.4(d)(2) and 312.10, Play User Data: a findable retention policy with timeframes.
    expect(html).toMatch(/<h2[^>]*>How long data is kept<\/h2>/);
    expect(html).toMatch(
      /<strong[^>]*>An email you send:<\/strong>\s*kept only to answer your question\.\s+When you\s+ask/,
    );
    expect(html).toMatch(/the developer deletes it and the\s+replies to it/);
    expect(html).toMatch(/Google may\s+collect crash reports and show them to the developer/);
    expect(html).not.toMatch(/within 30 days of the question\s+being\s+settled/);
    expect(html).toMatch(/The developer cannot\s+delete them/);
    // The backup copy outlives uninstalling and resetting, and reset keeps settings.
    // Reset rewrites byrdman.xml (MainActivity onProgressReset), so the next backup replaces the
    // old copy; reset keeps the Full Flight offer flag (bossPaywallShown) too.
    expect(html).toMatch(/not erased by uninstalling\.\s+Resetting replaces it the\s+next time/);
    expect(html).not.toMatch(/not erased by uninstalling or\s+resetting/);
    expect(html).toMatch(/Resetting\s+progress erases most of it/);
    expect(html).toMatch(/the\s+note\s+that\s+the\s+Full\s+Flight\s+offer\s+was\s+shown/);
    // Crash reports are listed wherever the page says what leaves the phone.
    expect(html).toMatch(/Google\s+may\s+collect\s+crash\s+reports\s+from\s+the\s+phone/);
    // Play User Data: secure data handling, claiming only what was checked.
    expect(html).toMatch(/<h2[^>]*>How data is protected<\/h2>/);
    expect(html).toMatch(/runs no server and keeps no\s+database of players/);
    expect(html).not.toMatch(/purchase confirmation and the billing diagnostics go/);
    expect(html).not.toMatch(/which only the\s+developer uses/);
    // COPPA 312.4(d)(2), Play User Data, GDPR 13(1)(e): every recipient named, Gmail included.
    expect(html).toMatch(/<h2[^>]*>Who receives data<\/h2>/);
    expect(html).toMatch(/sells no data and passes on none of what it holds/);
    expect(html).not.toContain('gives no data to anyone');
    expect(html).toMatch(/Google, as the email provider/);
    expect(html).toContain(
      'href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement"',
    );
    // COPPA 312.4(d)(5) and 312.6(a)(3)(i): review, delete and refuse, with how, after a parent
    // check; the refusal promises only what the developer controls.
    expect(html).not.toMatch(/refuse any\s+further collection by not emailing us/);
    expect(html).toMatch(/refuse any further collection or\s+use/);
    expect(html).toMatch(/ask what the developer holds about your child, and see it/);
    expect(html).toMatch(/checked\s+that you are the parent/);
    // Anyone holding the phone can see an order number, so the check asks for the receipt email
    // from the paying account, and no longer claims "only the buyer has" it.
    expect(html).toMatch(
      /forward Google(?:’|&rsquo;)s receipt\s+email\s+for it from the Google account that paid/,
    );
    expect(html).not.toMatch(/which only the buyer\s+has/);
    expect(html).not.toMatch(/will keep nothing more about your\s+child/);
    expect(html).toMatch(/Google Play still shows the\s+developer that order/);
    // GDPR Art 13: controller, rights, transfers and the right to complain.
    expect(html).toMatch(/<h2[^>]*>If you are in the UK or the EU<\/h2>/);
    expect(html).toMatch(/is the controller of the personal data the developer holds/);
    // "They are used only to answer you" must not read as Google's records.
    expect(html).toMatch(/The\s+developer\s+uses\s+them\s+only\s+to\s+answer\s+you/);
    expect(html).toMatch(
      /Google\s+is\s+the\s+controller\s+of\s+the\s+records\s+it\s+keeps\s+for\s+itself/,
    );
    expect(html).not.toMatch(/its own records\.\s+They are used only/);
    expect(html).not.toMatch(/country\s+will\s+be\s+added/);
    expect(html).toMatch(
      /The\s+developer\s+may\s+read\s+an\s+email\s+you\s+send,\s+and\s+see\s+the\s+order\s+records/,
    );
    expect(html).toContain('href="https://policies.google.com/privacy/frameworks"');
    // Review of #89: Google's safeguards in Google's own scope and terms.
    expect(html).toMatch(
      /for\s+transfers\s+out\s+of\s+the\s+EEA,\s+the\s+UK\s+and\s+Switzerland\s+it\s+relies\s+on\s+adequacy\s+decisions,\s+the\s+EU-U\.S\.\s+and\s+Swiss-U\.S\.\s+Data\s+Privacy\s+Frameworks\s+and\s+the\s+UK\s+Extension,\s+and\s+standard\s+contractual\s+clauses\s+where\s+required/,
    );
    expect(html).not.toMatch(/clauses\s+for\s+such\s+transfers/);
    expect(html).toMatch(/to restrict or object to its\s+use/);
    expect(html).toMatch(/may\s+also\s+store\s+your\s+email\s+outside\s+the\s+UK\s+and\s+the\s+EU/);
    expect(html).toContain('href="https://ico.org.uk/make-a-complaint/"');
    // FTC Act 5: Google's refund rules are Google's, and the link text matches the page it opens.
    expect(html).not.toContain('Report unauthorised or accidental charges');
    expect(html).toMatch(/Google says that\s+within 48 hours/);
    expect(html).toContain('href="https://support.google.com/googleplay/answer/15574908"');
    // ParentGate.WAIT_TICKS is 30 seconds of ticks, longer at a slower game speed.
    expect(html).toMatch(/wait at least\s+30 seconds/);
    // byrdman #7 (captured 2026-12-14): what a real Billing report held, the random numbers included.
    expect(html).not.toMatch(/still\s+checking\s+a\s+real\s+report/);
    expect(html).toMatch(
      /random\s+number\s+that\s+the\s+library\s+makes\s+fresh\s+every\s+time\s+the\s+game\s+starts/,
    );
    expect(html).toMatch(/second\s+random\s+number\s+for\s+each\s+try\s+at\s+buying/);
    expect(html).toMatch(/so\s+Google\s+could\s+link\s+the\s+reports\s+to\s+that\s+account/);
    expect(html).toMatch(
      /Only\s+reports\s+of\s+billing\s+steps\s+that\s+failed\s+could\s+be\s+checked\s+this\s+way/,
    );
    // A line break beside a link is dropped by the build, which ran words into links ("accident:Google
    // Play refund policies"): each needs an explicit space in the source.
    expect(html.match(/[a-z,:;]<(?:a|strong|code)[ >]|<\/(?:a|strong|code)>[A-Za-z(]/g)).toBeNull();
    // CalOPPA 22575(b)(5): Do Not Track.
    expect(html).toMatch(new RegExp(`browser${apos}s Do Not Track setting changes nothing`));
    // UK Children's code standard 4: a kids' summary a 6-to-8-year-old can follow, which says
    // the check is a question, not that it stops every child.
    expect(html).toMatch(/Byrdman never asks your name or who you are/);
    expect(html).toMatch(new RegExp(`the game asks a\\s+grown-up${apos}s\\s+question first`));
    expect(html).not.toMatch(/a grown-up has to\s+help/);
  });

  it('covers iPhone and iPad, and the TestFlight test', () => {
    // byrdman #35 and #38; the points are listed in byrdman docs/research/APP-STORE-LISTING.md.
    const html = read('work/byrdman/privacy/index.html');
    expect(html).toMatch(/<h2[^>]*id="iphone-and-ipad"[^>]*>On iPhone and iPad<\/h2>/);
    expect(html).toContain('href="#iphone-and-ipad"');
    expect(html).toMatch(/Android\s+phones\s+and\s+tablets,\s+and\s+for\s+iPhone\s+and\s+iPad/);
    expect(html).toMatch(/Google\s+or\s+Apple\s+keeps\s+a\s+copy/);
    expect(html).toMatch(/state\s+are\s+marked\s+to\s+be\s+left\s+out/);
    expect(html).toMatch(/contains\s+no\s+billing\s+library\s+that\s+sends\s+reports/);
    expect(html).toMatch(/uses\s+Ask\s+to\s+Buy/);
    expect(html).toMatch(/Share\s+With\s+App\s+Developers/);
    expect(html).toMatch(/test\s+is\s+for\s+adults\s+only/);
    expect(html).toMatch(/Apple\s+says\s+it\s+keeps\s+feedback\s+for\s+one\s+year/);
    expect(html).toMatch(/within\s+30\s+days\s+of\s+the\s+end\s+of\s+the\s+test/);
    expect(html).toContain('href="https://www.apple.com/legal/privacy/data/en/test-flight/"');
    expect(html).toContain('href="https://www.apple.com/legal/privacy/"');
    // Review of #99: sentences written for Android only must not be false on iPhone and iPad.
    expect(html).toMatch(/does\s+not\s+depend\s+on\s+the\s+player/);
    expect(html).toMatch(/never\s+with\s+your\s+name,\s+screenshot\s+or\s+comment/);
    expect(html).toMatch(/or\s+the\s+App\s+Store(?:’|&rsquo;)s\s+on\s+iPhone\s+and\s+iPad/);
    expect(html).toMatch(
      /TestFlight\s+data,\s+by\s+replying\s+to\s+the\s+address\s+that\s+was\s+invited/,
    );
    expect(html).toMatch(/stays\s+with\s+Google\s+Play\s+or\s+the\s+App\s+Store/);
    expect(html).toMatch(/crash\s+reports\s+and\s+TestFlight\s+data,\s+from\s+outside/);
    expect(html).toMatch(/Apple\s+gives\s+it\s+the\s+sales\s+reports/);
    expect(html).toMatch(/Android,\s+iOS\s+and\s+iPadOS\s+keep\s+apart/);
    expect(html).not.toMatch(/leaves\s+the\s+phone\s+is\s+the\s+same\s+for\s+every\s+player/);
    expect(html).toMatch(/Kids\s+category,\s+for\s+ages\s+9(?:–|&ndash;)11/);
  });

  it('matches the facts of byrdman origin/main 8acf837 (review of 2026-12-04)', () => {
    const html = read('work/byrdman/privacy/index.html');
    const apos = '(?:’|&rsquo;)';
    // Save version 16 (#246, #283): the run on hold is saved, and reset erases it (Progress.clear).
    expect(html).toMatch(
      /a\s+stage\s+you\s+left\s+part-way\s+\(so\s+you\s+can\s+play\s+on\s+from\s+its\s+last\s+checkpoint\)/,
    );
    expect(html).toMatch(
      /upgrades,\s+feathers,\s+records,\s+a\s+stage\s+left\s+part-way\s+and\s+best-run\s+ghosts/,
    );
    expect(html).toMatch(/power-up\s+upgrades,\s+hidden\s+feathers/);
    // Review of #89: grown_up_check.xml (question and wait) is outside backup and outside reset,
    // so backup and retention both name the whole state, not just the wait.
    expect(html).toMatch(
      new RegExp(
        `except\\s+the\\s+Full\\s+Flight\\s+note\\s+and\\s+the\\s+grown-up\\s+check${apos}s\\s+state\\)`,
      ),
    );
    expect(html).toMatch(
      new RegExp(
        `Flight\\s+note\\s+and\\s+the\\s+grown-up\\s+check${apos}s\\s+state\\s+stay\\s+until`,
      ),
    );
    expect(html).not.toMatch(new RegExp(`grown-up\\s+check${apos}s\\s+wait(?:\\)|\\s+stay)`));
    // Review of #89: Family Link and purchase approval are Google's, attributed with a link.
    expect(html).toContain('href="https://support.google.com/googleplay/answer/7039872"');
    expect(html).not.toMatch(/Family\s+Link\s+approval\s+if\s+you\s+use\s+it,\s+still\s+apply/);
    // The grown-up check also keeps the question it is asking (#263, grown_up_check.xml).
    expect(html).toMatch(
      new RegExp(`grown-up\\s+check${apos}s\\s+state:\\s+the\\s+question\\s+it\\s+is\\s+asking`),
    );
    // Reset keeps the once-only offer flag (bossPaywallShown, outside Progress): pinned above.
    // Owner facts, 2026-12-04: Play's merchant name, and automatic protection off.
    expect(html).toMatch(
      new RegExp(
        `The\\s+seller\\s+named\\s+on\\s+Google\\s+Play${apos}s\\s+receipt\\s+is\\s+Jayson\\s+Petersen`,
      ),
    );
    expect(html).toMatch(new RegExp(`is\\s+turned\\s+off\\s+for\\s+Byrdman${apos}s\\s+releases`));
  });

  it('emits the feed and sitemap', () => {
    expect(existsSync(join(DIST, 'rss.xml'))).toBe(true);
    expect(existsSync(join(DIST, 'sitemap-index.xml'))).toBe(true);
  });

  it('found posts and topics to assert against', () => {
    // Guards the derived-slug approach: an empty content dir, or a frontmatter
    // format the tag reader no longer understands, would silently turn several
    // assertions below into no-ops.
    expect(POST_SLUGS.length).toBeGreaterThan(0);
    expect(TOPICS.length).toBeGreaterThan(0);
  });

  it('lists every published post in the RSS feed with an absolute link', () => {
    const rss = read('rss.xml');
    expect(rss).toContain('<title>Jayson Petersen</title>');
    for (const slug of POST_SLUGS) {
      expect(rss).toContain(`https://jaypetez.github.io/writing/${slug}/`);
    }
  });

  it('lists every page in the sitemap', () => {
    const sitemap = read('sitemap-0.xml');
    const paths = [
      '',
      'about/',
      'writing/',
      'writing/topics/',
      ...POST_SLUGS.map((slug) => `writing/${slug}/`),
      ...TOPICS.map((topic) => `writing/topics/${topic}/`),
    ];
    for (const path of paths) {
      expect(sitemap).toContain(`https://jaypetez.github.io/${path}`);
    }
    // A tool, not a page anyone should arrive at from a search engine.
    expect(sitemap).not.toContain('https://jaypetez.github.io/search/');
  });

  it('builds a search index covering every essay, the About page, the Work list, and project pages', () => {
    expect(existsSync(join(DIST, 'pagefind', 'pagefind.js'))).toBe(true);
    const entry = JSON.parse(read('pagefind/pagefind-entry.json')) as {
      languages: Record<string, { page_count: number }>;
    };
    const pages = Object.values(entry.languages).reduce((sum, l) => sum + l.page_count, 0);
    // The +2 is the About page and the Work list. Each project page named in
    // projects.ts is indexed too, and must have been built.
    const projectPages = projects.flatMap((p) => (p.page ? [p.page] : []));
    for (const page of projectPages) expect(resolveInDist(page), page).not.toBeNull();
    expect(pages).toBe(POST_SLUGS.length + 2 + projectPages.length);
  });

  it('loads the search script once on /search/, where the form appears twice', () => {
    const scripts = [
      ...read('search/index.html').matchAll(/<script[^>]*src="\/_astro\/Search[^"]*"/g),
    ];
    expect(scripts).toHaveLength(1);
  });

  it.each(PAGES)(
    '%s never links the search index, which loads only when search opens',
    (_label, file) => {
      expect(read(file)).not.toMatch(/(href|src)="\/pagefind\//);
    },
  );

  it.each(PAGES)('%s leaks no dev-server URLs', (_label, file) => {
    expect(read(file)).not.toMatch(/localhost|127\.0\.0\.1/);
  });

  it('self-hosts fonts instead of calling out to Google', () => {
    for (const [, file] of PAGES) {
      expect(read(file)).not.toContain('fonts.googleapis.com');
      expect(read(file)).not.toContain('fonts.gstatic.com');
    }
  });

  it.each(PAGES)('%s preloads only the two above-the-fold faces', (_label, file) => {
    const preloads = [...read(file).matchAll(/<link rel="preload"[^>]*href="([^"]+\.woff2)"/g)];
    // The interface sans and the text serif, one variable file each. The mono
    // (code and figures) and the italic serif (posts only) are declared but not
    // preloaded — either would add to every page's critical path for text that
    // most pages do not contain.
    expect(preloads).toHaveLength(2);
  });

  it('keeps the critical-path payload small', () => {
    const html = read('index.html');
    const preloadedFontBytes = [...html.matchAll(/<link rel="preload"[^>]*href="([^"]+\.woff2)"/g)]
      .map((m) => readFileSync(join(DIST, m[1]!)).byteLength)
      .reduce((a, b) => a + b, 0);
    const css = [...html.matchAll(/<link rel="stylesheet"[^>]*href="(\/_astro\/[^"]+)"/g)]
      .map((m) => readFileSync(join(DIST, m[1]!)).byteLength)
      .reduce((a, b) => a + b, 0);

    // Two woff2 faces plus the stylesheets: ~85 KB, most of it the serif. Fails
    // if a third font gets preloaded or the home page's CSS stops being small.
    expect(preloadedFontBytes + css).toBeLessThan(100_000);
  });

  it.each(PAGES)('%s ships a trivial amount of JavaScript', (_label, file) => {
    const html = read(file);

    // Astro inlines small scripts, so counting only <script src> would miss the
    // theme toggle entirely and under-report the real payload.
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
      .map((m) => Buffer.byteLength(m[1]!))
      .reduce((a, b) => a + b, 0);

    const external = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)]
      .map((m) => m[1]!)
      .filter((src) => src.startsWith('/'))
      .reduce((total, src) => total + readFileSync(join(DIST, src)).byteLength, 0);

    // The no-flash theme script, the theme toggle, and the speculation rules on
    // every page (~1.5 KB raw), plus the contents-list script on essays (~2.1 KB
    // there). The ceiling exists to catch a framework sneaking in.
    expect(inline + external).toBeLessThan(6_000);
    // And prove the measurement is not silently reading zero.
    expect(inline).toBeGreaterThan(0);
  });
});

describe('the home page', () => {
  const html = () => read('index.html');
  const text = (fragment: string) =>
    fragment
      .replace(/<[^>]+>/g, ' ')
      .replace(/&#39;|&rsquo;/g, '’')
      .replace(/\s+/g, ' ')
      .trim();

  it('opens on the sentence and the line under it, word for word', () => {
    expect(text(html().match(/<h1[^>]*>([\s\S]*?)<\/h1>/)![1]!)).toBe(
      'I build AI agents, apps, and the tools that run them.',
    );
    expect(text(html())).toContain(
      'A phone game, a running coach, shared Claude Code sessions, and more. All open source.',
    );
  });

  it('shows the four featured projects as cards, in the order they are read at every width', () => {
    // Source order is tab order, and the layout only places these, never
    // reorders them, so the order here is the order a keyboard meets them in.
    const cards = [...html().matchAll(/<article[^>]*\bid="project-([a-z0-9-]+)"/g)].map(
      (m) => m[1]!,
    );
    expect(cards).toEqual([...FEATURED]);
    const source = readFileSync(join(process.cwd(), 'src/pages/index.astro'), 'utf8');
    expect(source, 'the home page reorders its cards in CSS').not.toMatch(/[\s;{]order\s*:/);
  });

  it('sends each card to the best page for it, and keeps its other links in view', () => {
    for (const name of FEATURED) {
      const project = projectNamed(name);
      const card = html().match(
        new RegExp(`<article[^>]*\\bid="project-${name}"[\\s\\S]*?</article>`),
      )![0];
      // The name is the card's main link: the project's own page, else GitHub.
      expect(card).toMatch(
        new RegExp(`<h3[^>]*>\\s*<a[^>]*href="${projectHref(project)}"[^>]*>\\s*${name}`),
      );
      expect(text(card), `${name} does not show Source`).toContain('Source');
      if (project.page) expect(card).toContain(`href="${project.repo}"`);
      if (project.live) {
        expect(card).toContain(`href="${project.live}"`);
        expect(text(card)).toContain('Try it');
      }
      if (project.writeup) {
        expect(card).toContain(`href="${project.writeup}"`);
        expect(text(card)).toContain('How it’s built');
      }
    }
  });

  it('gives each featured picture a size and a description, and both themes where a pair exists', () => {
    const imgs = [...html().matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
    expect(imgs).toHaveLength(5);
    for (const img of imgs) {
      expect(img).toMatch(/\swidth="\d+"/);
      expect(img).toMatch(/\sheight="\d+"/);
      expect(img).toMatch(/\salt="[^"]{40,}"/);
      // Resized at build time and served from this origin.
      expect(img).toMatch(/\ssrc="\/_astro\/[^"]+\.webp"/);
    }
    expect(imgs.filter((img) => img.includes('only-light'))).toHaveLength(2);
    expect(imgs.filter((img) => img.includes('only-dark'))).toHaveLength(2);
    // jam has no screenshot, so its room is a drawing with a text alternative.
    expect(html()).toMatch(/role="img"[^>]*aria-label="An illustration of a jam room\./);
  });

  it('lists every other project once, under "More projects"', () => {
    expect(text(html())).toContain('More projects');
    expect(text(html())).toContain('Agents, local models, and the plumbing between them.');
    const featured: readonly string[] = FEATURED;
    const rows = [...html().matchAll(/<li[^>]*\bid="project-([a-z0-9-]+)"/g)].map((m) => m[1]!);
    expect(rows).toEqual(projects.filter((p) => !featured.includes(p.name)).map((p) => p.name));
  });

  it('no longer draws the stack map, which moved to the About page', () => {
    expect(html()).not.toContain('aria-label="Where the models run"');
    expect(read('about/index.html')).toContain('aria-label="Where the models run"');
    expect(text(read('about/index.html'))).toContain('How the AI projects fit together');
  });

  it('gives every box in the stack map somewhere to land on the home page', () => {
    const ids = new Set([...html().matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!));
    const about = read('about/index.html');
    const nodes = [...clients, router, ...hosts].filter((node) => node.kind === 'project');
    expect(nodes.length).toBeGreaterThan(0);
    for (const node of nodes) {
      expect(about).toContain(`href="/#project-${node.project}"`);
      expect(ids.has(`project-${node.project}`), `no #project-${node.project} on home`).toBe(true);
    }
  });
});

describe('fragments that cross pages', () => {
  it('lands every /page/#fragment link on an id that page really has', () => {
    for (const page of builtHtmlFiles()) {
      for (const [, path, fragment] of read(page).matchAll(/href="(\/[^"#]*)#([^"]+)"/g)) {
        const target = resolveInDist(path!);
        if (target === null || !target.endsWith('.html')) continue; // dead links fail elsewhere
        const ids = new Set([...read(target).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!));
        expect(ids.has(fragment!), `${page}: ${path}#${fragment} has no target`).toBe(true);
      }
    }
  });
});

describe('per-page HTML contract', () => {
  it.each(PAGES)('%s declares language, viewport, and a canonical URL', (_label, file) => {
    const html = read(file);
    expect(html).toMatch(/<html[^>]+lang="en"/);
    expect(html).toContain('width=device-width, initial-scale=1');
    expect(html).toMatch(/<link rel="canonical" href="https:\/\/jaypetez\.github\.io/);
    expect(html).toMatch(/<meta name="description" content="[^"]{20,}"/);
  });

  it.each(PAGES)('%s has exactly one h1', (_label, file) => {
    expect([...read(file).matchAll(/<h1[\s>]/g)]).toHaveLength(1);
  });

  it.each(PAGES)('%s puts the skip link before the navigation', (_label, file) => {
    const html = read(file);
    const skip = html.indexOf('class="skip-link"');
    const nav = html.indexOf('<nav');
    expect(skip).toBeGreaterThan(-1);
    expect(nav).toBeGreaterThan(-1);
    expect(skip).toBeLessThan(nav);
  });

  it.each(PAGES)('%s skip link points at the main landmark', (_label, file) => {
    const html = read(file);
    expect(html).toContain('href="#main"');
    expect(html).toMatch(/<main[^>]+id="main"/);
  });

  it.each(PAGES)('%s gives every image alt text', (_label, file) => {
    for (const img of read(file).matchAll(/<img\b[^>]*>/g)) {
      expect(img[0], `image without alt in ${file}`).toMatch(/\salt="/);
    }
  });
});

describe('internal links and assets all resolve', () => {
  // Replaces an external link checker: this walks every generated page, so a
  // dead link on any page fails, not just ones reachable from the home page.
  const pages = builtHtmlFiles();

  it('found every generated page to crawl', () => {
    expect(pages.length).toBe(PAGES.length);
  });

  it.each(pages.map((p) => [p] as const))('%s has no dead internal links', (page) => {
    const html = read(page);
    // poster counts too: a video's still is fetched like any other src.
    const refs = [...html.matchAll(/(?:href|src|poster)="([^"]+)"/g)].map((m) => m[1]!);
    const internal = refs.filter((ref) => ref.startsWith('/'));

    expect(internal.length, `${page} links to nothing internal`).toBeGreaterThan(0);

    const dead = internal.filter((ref) => resolveInDist(ref) === null);
    expect(dead, `dead internal links in ${page}: ${dead.join(', ')}`).toEqual([]);
  });

  it.each(pages.map((p) => [p] as const))(
    '%s: every fragment link lands on an id on the same page',
    (page) => {
      // The crawl above only follows site-relative paths. Fragments matter on
      // every page now: the stack map's boxes jump to #project-* rows, and an
      // essay's contents list jumps to its sections.
      const html = read(page);
      const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!));
      for (const [, fragment] of html.matchAll(/href="#([^"]+)"/g)) {
        expect(ids.has(fragment!), `#${fragment} has no target in ${page}`).toBe(true);
      }
    },
  );

  it.each(pages.map((p) => [p] as const))('%s tacks no arrows onto its links', (page) => {
    // "All writing →" is the generated-site default for a link that wants to
    // look clickable. A link here says where it goes; it does not point.
    for (const [, text] of read(page).matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)) {
      expect(text, `arrow in a link on ${page}: ${text}`).not.toMatch(/→|←|↗|&rarr;|&larr;/);
    }
  });

  it('every page is reachable from the navigation', () => {
    const home = read('index.html');
    for (const route of ['/', '/writing/', '/about/']) {
      expect(home, `nav is missing ${route}`).toContain(`href="${route}"`);
    }
  });

  it('resolves the feed, sitemap, and every hashed asset referenced', () => {
    for (const page of pages) {
      const refs = [
        ...read(page).matchAll(/(?:href|src)="(\/_astro\/[^"]+|\/rss\.xml|\/sitemap[^"]*)"/g),
      ];
      for (const [, ref] of refs) {
        expect(resolveInDist(ref!), `${page} references missing ${ref}`).not.toBeNull();
      }
    }
  });
});

describe('essay contents', () => {
  const postPages = POST_SLUGS.map((slug) => [slug, `writing/${slug}/index.html`] as const);

  it.each(postPages)(
    '%s: every fragment link resolves to an id on the same page',
    (_slug, file) => {
      // The dead-link crawl above only follows site-relative paths; contents
      // links are fragments, so they need their own check.
      const html = read(file);
      const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!));
      for (const [, fragment] of html.matchAll(/href="#([^"]+)"/g)) {
        expect(ids.has(fragment!), `#${fragment} has no target in ${file}`).toBe(true);
      }
    },
  );

  it.each(postPages)(
    '%s: the contents list mirrors the h2 sections in order, or is absent for a short post',
    (_slug, file) => {
      const html = read(file);
      // The essay's sections are the h2s inside its article; the site header
      // carries one of its own (the search dialog's) that is not a section.
      const article = html.slice(html.indexOf('<article'), html.indexOf('</article>'));
      const sections = [...article.matchAll(/<h2 id="([^"]+)"/g)].map((m) => m[1]!);
      const nav = html.match(/<nav[^>]*aria-labelledby="contents-label"[^>]*>([\s\S]*?)<\/nav>/);

      if (sections.length < 2) {
        expect(nav, `${file} has ${sections.length} section(s) but a contents list`).toBeNull();
        return;
      }
      expect(nav, `${file} has ${sections.length} sections but no contents list`).not.toBeNull();
      const links = [...nav![1]!.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]!);
      expect(links).toEqual(sections);
    },
  );
  it.each(postPages)(
    '%s: opens with a way back to the list, kept out of the search index',
    (_slug, file) => {
      const html = read(file);
      const head = html.slice(html.indexOf('<article'), html.indexOf('<h1'));
      expect(head).toMatch(
        /<p class="crumb"[^>]*data-pagefind-ignore[^>]*>\s*<a href="\/writing\/"/,
      );
    },
  );

  it.each(postPages)('%s: sets its topics as pills that link to their pages', (_slug, file) => {
    const html = read(file);
    const start = html.indexOf('<header class="head"');
    const header = html.slice(start, html.indexOf('</header>', start));
    const tags = [...header.matchAll(/<a class="tag" href="\/writing\/topics\/([a-z0-9-]+)\/"/g)];
    expect(tags.length).toBeGreaterThan(0);
    for (const [, topic] of tags) expect(TOPICS).toContain(topic);
  });

  it.each(postPages)(
    '%s: ends on the sources paragraph, straight after the closing rule',
    (_slug, file) => {
      // essay.css styles `hr + p:last-child`; this proves the built markup is
      // that shape, so the rule is not silently matching nothing.
      const html = read(file);
      const body = html.slice(html.indexOf('essay-body'), html.indexOf('<div class="after"'));
      expect(body).toMatch(/<hr>\s*<p>(?:(?!<\/p>)[\s\S])*<\/p>\s*<\/div>\s*$/);
    },
  );

  it('tells a reader of the Byrdman essay, before it starts, that the game is now open source', () => {
    const html = read('writing/every-review-thread-gets-an-answer/index.html');
    const body = html.slice(html.indexOf('essay-body'));
    const update = body.match(/<aside class="update">([\s\S]*?)<\/aside>/);
    expect(update, 'no update note').not.toBeNull();
    expect(update![1]).toMatch(/<strong>Update, 30 December 2026\.<\/strong>/);
    expect(update![1]).toMatch(/GPL-3\.0/);
    expect(update![1]).toContain('href="https://github.com/jaypetez/byrdman"');
    // Before the first paragraph of the essay as written.
    expect(body.indexOf('<aside class="update">')).toBeLessThan(
      body.indexOf('The bird in the clip'),
    );
    // The dateline says so too, and the summary no longer calls it closed.
    expect(html).toMatch(/Updated <time datetime="2026-12-30"/);
    expect(html).not.toMatch(/<meta name="description" content="[^"]*closed-source/i);
    // The essay itself is left as it was written.
    expect(body).toContain('closed source, so there');
  });
});

describe('page transitions', () => {
  /** Every view-transition-name set inline on a page, in document order. */
  const transitionNames = (html: string) =>
    [...html.matchAll(/view-transition-name:\s*([\w-]+)/g)].map((m) => m[1]!);

  it.each(PAGES)('%s names each transitioning element once', (_label, file) => {
    // Two elements with the same name abort the whole transition.
    const names = transitionNames(read(file));
    expect(names.length, `${file} has a duplicate name: ${names.join(', ')}`).toBe(
      new Set(names).size,
    );
  });

  it.each(POST_SLUGS.map((slug) => [slug] as const))(
    '%s: the essay title and its row in the writing list share a name, so the title travels',
    (slug) => {
      const name = `post-${slug}`;
      expect(read('writing/index.html')).toMatch(
        new RegExp(`<h2[^>]*view-transition-name: ${name}"`),
      );
      expect(read(`writing/${slug}/index.html`)).toMatch(
        new RegExp(`<h1[^>]*view-transition-name: ${name}"`),
      );
    },
  );
});

describe('accessibility (axe-core)', () => {
  it.each(PAGES)(
    '%s has no axe violations',
    async (_label, file) => {
      const window = new Window({ url: 'https://jaypetez.github.io/' });
      window.document.write(read(file));

      // axe needs the globals of the document it is auditing.
      const previous = {
        window: globalThis.window,
        document: globalThis.document,
        Node: globalThis.Node,
      };
      Object.assign(globalThis, {
        window: window as unknown as typeof globalThis.window,
        document: window.document as unknown as Document,
        Node: window.Node as unknown as typeof Node,
      });

      try {
        const results = await axe.run(window.document.documentElement as unknown as Element, {
          resultTypes: ['violations'],
          // Colour contrast is verified from the tokens themselves in
          // tests/design/tokens.test.ts; axe cannot compute it without layout.
          rules: { 'color-contrast': { enabled: false } },
        });
        const summary = results.violations.map((v) => `${v.id}: ${v.help}`).join('\n');
        expect(summary, `axe violations in ${file}:\n${summary}`).toBe('');
      } finally {
        Object.assign(globalThis, previous);
        window.close();
      }
    },
    30_000,
  );
});
