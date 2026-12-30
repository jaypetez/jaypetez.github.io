---
name: new-post
description: Draft and add a blog post to this Astro site. Use when asked to add, write, draft, or publish a post, an article, or an entry for the blog. Covers the content schema, the ASCII-figure rules, the house voice, the anti-AI-slop revision pass, and the verify-commit-PR sequence.
---

# Adding a post

A post is **one file**: `src/content/blog/<slug>.md`. Nothing else needs editing. The collection
glob, the `/writing/` index, the home page's three most recent, `rss.xml.ts`, the sitemap, and the
built-output test all read `src/content/blog` at build time, and so do the topic pages under
`/writing/topics/`: a new tag gets its page automatically. There is no OG image generator to update.
If you find yourself editing a second file, stop and check why.

## 1. Slug

The filename is the URL. `src/content/blog/<slug>.md` serves at `/writing/<slug>/`.

- `^[a-z0-9-]+$`. Lowercase, digits, hyphens. Nothing else. A test asserts this.
- Name it after the argument, not the topic. The existing slugs are
  `nobody-wants-to-build-the-harness`, `the-moat-is-the-datacenter`,
  `nobody-has-solved-prompt-injection`. They read as claims.
- Check it does not already exist before writing.

## 2. Frontmatter

```markdown
---
title: 'A claim, not a topic label'
description: 'Between 50 and 160 characters, because that is the width of a search result.'
pubDate: 2026-09-12
tags: ['agents', 'security']
---
```

Validated twice: by Zod in `src/content.config.ts` at build time, and by
`tests/content/blog-schema.test.ts` against the raw text.

| Field | Rule |
| --- | --- |
| `title` | 1 to 80 characters. Single quotes, or double quotes if it contains an apostrophe. |
| `description` | **50 to 160 characters.** Count them. This is the most common failure. |
| `pubDate` | Bare unquoted ISO date. Must parse, and must not be more than 24 hours in the future. |
| `tags` | Inline array, single-quoted, at most 6. Lowercase words joined by single hyphens (`local-llm`), because each tag is also its topic page's URL; the schema rejects anything else. Reuse an existing tag where one fits — see `/writing/topics/` — so topics gather essays instead of fragmenting. |
| `draft` | Omit it unless the post is a draft. `draft: true` renders under `npm run dev` but is excluded from the build, the feed, and the sitemap. |

The schema test parses frontmatter with a line-based regex, `^(\w+):\s*(.*)$`, and strips one
leading and trailing quote. So **every key must sit on a single line**. No YAML block scalars, no
multi-line folded strings, no nested maps.

The first heading in the body **must be `##`**. The title is the page's only `h1`, and a test
enforces it. The body must exceed 400 characters and must not contain `lorem ipsum` or `todo:`.

## 3. Draft it

Read `references/house-style.md` before writing a word. It is short, and it is measured from the
posts already on the site rather than invented.

The two rules that catch people out: hard-wrap prose by hand at **76 columns**, and use **no em
dashes or en dashes at all**. There are zero across every post on the site.

## 4. Revise it

Two passes, in this order.

**The judgement pass.** Work through `references/anti-slop.md`. Most of it cannot be automated:
whether a paragraph survives the deletion test, whether a claim has a name and a date attached to
it, whether the piece takes a position that could turn out to be wrong.

**The mechanical pass.**

```
node .claude/skills/new-post/scripts/slopcheck.mjs src/content/blog/<slug>.md
```

It reports; it does not gate anything. A finding is a prompt to look, not an order to obey. Pass
`--verbose` to see every hit rather than the first few per rule.

## 5. Figures, if any

Figures are raw HTML in the markdown, and `tests/content/post-figures.test.ts` is strict:

```html
<figure>
<pre role="img" aria-label="A sentence describing the diagram for a screen reader.">
  drawing goes here
</pre>
<figcaption>What it shows</figcaption>
</figure>
```

- Every art line is **at most 44 columns**. This matches the `clamp()` in `src/styles/prose.css`.
- Printable ASCII only, character codes 32 to 126. The vendored Iosevka subset has nothing else.
- **No `<` or `>` anywhere in the art.** Markdown reads them as HTML. Use `v`, `^`, `+`, `|`, `-`.
- The `aria-label` must be longer than 40 characters and describe the diagram, not name it.
- No trailing whitespace on any art line.
- Counts of `<figure>`, `<figcaption>`, and `<pre role="img">` must match, and no bare `<pre>` may
  appear outside a figure.
- The caption says what the drawing shows, in sentence case, with no number: the layout prints
  "Figure 1." in front of it, counting figures the way it counts sections. A content test refuses
  `fig 1`, and refuses a middle dot.
- Use HTML entities in captions (`&mdash;`, `&rsquo;`), not literal Unicode.

## 5a. A pull quote and margin notes, if they earn it

Two devices give a long essay somewhere for the eye to land. Neither is required, and both are
budgeted. `tests/content/post-devices.test.ts` enforces the rules marked as tested.

**One pull quote at most** (tested): the essay's sharpest sentence, repeated at display size. It
must be **lifted verbatim** from the text (tested, after removing link syntax and joining the
hard-wrapped lines), carry `aria-hidden="true"` because a screen reader has already heard it
(tested), and contain no link (tested). Put it one or two paragraphs after its source, never
right before a heading or beside a figure. Keep the blank lines inside the tags, or the sentence
is not parsed as markdown:

```html
<aside class="pull" aria-hidden="true">

The sentence, exactly as it appears above.

</aside>
```

**Up to three margin notes** (tested): an aside that the sentence reads perfectly well without.
Write it where the parenthetical would go, but as a span with no brackets and **no space before
it** (both tested). The layout adds the brackets back on a narrow screen and floats the note into
the right margin on a wide one, where the sentence closes up around it:

```html
the second card<span class="note">a used 3090 is still the cheapest 24 GB</span> pays for itself.
```

Never two notes in the same or adjacent paragraphs; they stack in the margin and collide.

**An update, when a fact an old essay rests on has changed** (tested): do not rewrite the essay.
Add one dated note as the very first thing after the frontmatter, opening with the bold label the
layout sets in the accent, and set `updatedDate` in the frontmatter to the same day. At most one
per essay, and keep the blank lines inside the tags:

```html
<aside class="update">

**Update, 30 December 2026.** What changed, in a sentence or two, with the link that proves it.

</aside>
```

**How the layout sets these.** A figure, a code block and an update each sit on a rounded panel in
the surface colour; a figure's caption is a bar along the bottom of its panel, with "Figure N" in
the accent. The paragraph after the closing `---` is set smaller and in graphite as reference
matter, which is why it must be exactly one paragraph (tested). None of this needs markup beyond
what is described here; never add classes or inline styles to get an effect.

A chart that genuinely can't be drawn in characters (a scatter on a log scale, say) can be inline
SVG in place of the `<pre>`: `<svg role="img" aria-label="..." viewBox="...">` inside the same
`<figure>` with a `<figcaption>`. Generate the coordinates with a script rather than by hand. The
same test holds it to its own rules:

- The `aria-label` is over 40 characters and there is a `viewBox`.
- **No colours in the SVG.** No `style=`, no hex or `rgb()`, and `fill`/`stroke` attributes only as
  `none` or `currentColor`. Marks take their colour from the `chart-*` classes in
  `src/styles/prose.css` (`chart-rule`, `chart-grid`, `chart-mark`, `chart-key` for the one point
  the story is about, `chart-name`, `chart-hit`), so the chart follows the theme and the print sheet.
- **No blank line anywhere inside the `<figure>`.** A blank line ends the markdown HTML block and
  the rest of the SVG renders as text.
- Keep the viewBox near 340 wide with 13-unit text, so labels stay legible at 320px.

Prefer ASCII. The first chart on the site is in `jev-is-a-classifier-with-a-great-api.md`.

## 6. Verify

Node 22.23.4 or newer is required. Run the same sequence CI runs, in the same order:

```
npm run format     # posts are gitignored by Prettier, but the rest of the tree is not
npm run verify     # astro check -> vitest -> astro build -> built-output tests
```

`npm run verify` is the gate. If it passes locally it passes in CI, which requires
`Test (22.x)`, `Test (24.x)`, and `Build` before `main` will take a merge.

Then look at it: `npm run dev`, open `/writing/<slug>/`, and check light mode, dark mode, and a
narrow viewport. Any internal link you added must resolve in `dist/`, because the built-output test
crawls every `href` starting with `/`.

## 7. Commit and ship

Conventional prefixes, lowercase, no trailing period:

```
feat: add post on <the subject, as a phrase>
```

The body is prose, not bullets, hard-wrapped near 72 columns, saying what the post argues and why
it exists. Look at `git log` for the shape.

Branch, push, open a PR with `gh pr create`, and fill in the checklist in
`.github/pull_request_template.md`. It has a line specifically about the 50 to 160 character
description and starting headings at `##`. Wait for the three required checks, then squash-merge.
The merge to `main` triggers the Pages deploy; that is the release.
