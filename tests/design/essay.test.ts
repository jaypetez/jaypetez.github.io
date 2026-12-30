import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The essay and writing pages' own guard.
 *
 * tests/design/tokens.test.ts holds the whole site to its rules. These hold
 * the reading pages to theirs: the text is a serif at a readable measure, the
 * panels that carry figures, code and notes take their corners and their one
 * shadow from the token scale, the accent stays legible on a panel, and a
 * character drawing still fits a small phone now that it sits inside one.
 */

const ROOT = process.cwd();

// WCAG relative luminance and contrast, as in tokens.test.ts. Not imported
// from there: importing a test file runs its suites a second time.
const channel = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
};

function luminance(hex: string): number {
  const [r, g, b] = hex
    .replace('#', '')
    .match(/../g)!
    .map((h) => parseInt(h, 16)) as [number, number, number];
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const read = (file: string) => readFileSync(join(ROOT, file), 'utf8');
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** A stylesheet, or the scoped <style> blocks of a component. */
const styleOf = (file: string) =>
  stripComments(
    file.endsWith('.css')
      ? read(file)
      : [...read(file).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]!).join('\n'),
  );

const GLOBAL = read('src/styles/global.css');
const PROSE = styleOf('src/styles/prose.css');
const ESSAY = styleOf('src/styles/essay.css');

/** Everything the reading pages are styled by, apart from the shared tokens. */
const READING = [
  'src/styles/prose.css',
  'src/styles/essay.css',
  'src/layouts/PostLayout.astro',
  'src/components/PostMeta.astro',
  'src/components/PostRow.astro',
  'src/components/Tag.astro',
  'src/components/PageHead.astro',
  'src/components/TableOfContents.astro',
  'src/components/EssayFooter.astro',
  'src/components/Search.astro',
  'src/pages/search.astro',
  'src/pages/writing/index.astro',
  'src/pages/writing/topics/index.astro',
  'src/pages/writing/topics/[topic].astro',
].map((file) => [file, styleOf(file)] as const);

/** The declarations of the first rule whose selector is exactly `selector`. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`(?:^|})\\s*${escaped}\\s*{([^}]*)}`));
  if (!match) throw new Error(`No rule for ${selector}`);
  return match[1]!;
}

/** Both sides of a `light-dark()` colour token in global.css. */
function token(name: string): { light: string; dark: string } {
  const match = GLOBAL.match(
    new RegExp(`--${name}:\\s*light-dark\\(\\s*(#[0-9a-f]{6})\\s*,\\s*(#[0-9a-f]{6})\\s*\\)`, 'i'),
  );
  if (!match) throw new Error(`No light-dark token --${name}`);
  return { light: match[1]!, dark: match[2]! };
}

/** A length token in rem, as pixels at the default 16px root. */
function remToken(name: string): number {
  const match = GLOBAL.match(new RegExp(`--${name}:\\s*([\\d.]+)rem`));
  if (!match) throw new Error(`No rem token --${name}`);
  return parseFloat(match[1]!) * 16;
}

describe('reading comfort', () => {
  it('sets running text in the serif, at the fluid reading size, on the measure', () => {
    const prose = rule(PROSE, '.prose');
    expect(prose).toMatch(/font-family:\s*var\(--face-serif\)/);
    expect(prose).toMatch(/font-size:\s*var\(--text-prose\)/);
    expect(prose).toMatch(/max-width:\s*var\(--measure\)/);
    expect(prose).toMatch(/line-height:\s*var\(--leading-prose\)/);
  });

  it('keeps a quotation at full ink, not graphite: it is read at length', () => {
    expect(rule(PROSE, '.prose blockquote')).not.toMatch(/(^|[^-])color:/);
  });

  it('sets section headings and labels in the interface face, never the serif', () => {
    expect(rule(PROSE, '.prose h2')).toMatch(/font-family:\s*var\(--face-sans\)/);
    expect(rule(PROSE, '.prose figcaption')).toMatch(/font-family:\s*var\(--face-sans\)/);
  });

  it('holds body ink to AAA on a panel, where an update is read', () => {
    const fg = token('color-fg');
    const surface = token('color-surface');
    expect(contrast(fg.light, surface.light)).toBeGreaterThanOrEqual(7);
    expect(contrast(fg.dark, surface.dark)).toBeGreaterThanOrEqual(7);
  });

  it('holds the accent to AA on a panel, where it labels figures and updates', () => {
    // "Figure 2." and "Update, 30 December 2026." are small bold text in the
    // accent, set on the panel surface rather than on paper.
    const accent = token('color-accent');
    const surface = token('color-surface');
    expect(contrast(accent.light, surface.light)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(accent.dark, surface.dark)).toBeGreaterThanOrEqual(4.5);
  });

  it('draws the pill outline of a topic from the rule colour, with the name in AAA graphite', () => {
    const tag = rule(styleOf('src/components/Tag.astro'), '.tag');
    expect(tag).toMatch(/color:\s*var\(--color-muted\)/);
    expect(tag).toMatch(/border-radius:\s*var\(--radius-pill\)/);
    // 24px is the WCAG 2.2 target size; the pill is 28px.
    expect(tag).toMatch(/min-height:\s*1\.75rem/);
  });
});

describe('panels', () => {
  it.each(READING)('%s rounds corners only from the token scale', (_file, css) => {
    for (const [, value] of css.matchAll(/border(?:-[\w-]+)?-radius:\s*([^;]+);/g)) {
      expect(value!.trim()).toMatch(/^(inherit|var\(--radius-[a-z]+\))$/);
    }
  });

  it.each(READING)('%s casts no shadow but the one lift token', (_file, css) => {
    for (const [, value] of css.matchAll(/box-shadow:\s*([^;]+);/g)) {
      expect(value!.trim()).toBe('var(--shadow-lift)');
    }
    expect(css).not.toMatch(/text-shadow|drop-shadow\(/);
  });

  it('lifts only the search dialog, the one thing that floats over the page', () => {
    const lifted = READING.filter(([, css]) => /box-shadow:/.test(css)).map(([file]) => file);
    expect(lifted).toEqual(['src/components/Search.astro']);
  });

  it.each(READING)('%s uses no gradient and no literal colour', (_file, css) => {
    expect(css).not.toMatch(/gradient\(/);
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i);
  });

  it('gives a figure, a code block and an update the same panel: surface, hairline, rounded', () => {
    for (const declarations of [rule(PROSE, '.prose figure'), rule(ESSAY, '.update')]) {
      expect(declarations).toMatch(/background:\s*var\(--color-surface\)/);
      expect(declarations).toMatch(/border:\s*1px solid var\(--color-border\)/);
      expect(declarations).toMatch(/border-radius:\s*var\(--radius-(md|lg)\)/);
    }
    const pre = rule(PROSE, '.prose pre');
    expect(pre).toMatch(/background:\s*var\(--color-surface\)/);
    expect(pre).toMatch(/border-radius:\s*var\(--radius-md\)/);
    // Long lines scroll inside the panel; the page never scrolls sideways.
    expect(pre).toMatch(/overflow-x:\s*auto/);
  });

  it("clips a picture to its panel, so its corners are the panel's", () => {
    expect(rule(PROSE, '.prose figure')).toMatch(/overflow:\s*hidden/);
  });
});

describe('character drawings', () => {
  // tests/content/post-figures.test.ts caps a drawing at this many columns,
  // and the mono face is half an em wide.
  const COLUMNS = 44;
  const pre = rule(PROSE, '.prose figure pre');
  const clamp = pre.match(
    /font-size:\s*clamp\(\s*([\d.]+)rem\s*,\s*calc\(\(100vw - ([\d.]+)rem\) \/ ([\d.]+)\)\s*,\s*var\(--text-sm\)\s*\)/,
  );

  it('sizes the drawing from the viewport, between a readable floor and the label size', () => {
    expect(clamp, 'the figure font-size is no longer the clamp these tests read').not.toBeNull();
    // 11px is the floor: smaller and the box-drawing stops being legible.
    expect(parseFloat(clamp![1]!) * 16).toBeGreaterThanOrEqual(11);
    // Half an em per column: dividing by half the column count fills the width.
    expect(parseFloat(clamp![3]!)).toBe(COLUMNS / 2);
  });

  it.each([320, 360, 390, 416, 417, 480, 640])(
    'fits a full-width drawing inside its panel on a %dpx screen',
    (viewport) => {
      const [, floor, inset, divisor] = clamp!;
      const fontSize = Math.min(
        Math.max(
          parseFloat(floor!) * 16,
          (viewport - parseFloat(inset!) * 16) / parseFloat(divisor!),
        ),
        remToken('text-sm'),
      );
      const drawing = COLUMNS * 0.5 * fontSize;

      // The page's padding tightens one step at 26rem and below (global.css).
      const page = viewport <= 26 * 16 ? remToken('space-2') : remToken('space-3');
      const padding = pre.match(/padding:\s*var\(--space-\d+\)\s+var\(--(space-\d+)\)/);
      expect(padding, "the drawing's inline padding is no longer a spacing token").not.toBeNull();
      const border = 1;
      const room = viewport - 2 * page - 2 * border - 2 * remToken(padding![1]!);

      expect(drawing).toBeLessThanOrEqual(room);
    },
  );
});

describe('essay devices', () => {
  it('numbers sections and figures in CSS, with the number kept out of what is read aloud twice', () => {
    expect(ESSAY).toMatch(/\.essay-body\s*{[^}]*counter-reset:\s*section figure/);
    // The empty alternative text after the slash: a heading is not announced
    // as "1. One batch", and the contents list already says where it is.
    expect(rule(ESSAY, '.essay-body h2::before')).toMatch(
      /content:\s*counter\(section\) '\. ' \/ ''/,
    );
    // A figure's number is read: "Figure 2" is how the text refers to it.
    expect(rule(ESSAY, '.essay-body figcaption::before')).toMatch(
      /content:\s*'Figure ' counter\(figure\) '\. ';/,
    );
  });

  it('drops the label from a fence with no language', () => {
    expect(ESSAY).toMatch(/pre\[data-language='plaintext'\]::before[^{]*{[^}]*content:\s*none/);
  });

  it('prints an essay without its chrome: no progress line, no repeated pull quote, notes back in line', () => {
    const print = ESSAY.slice(ESSAY.indexOf('@media print'));
    expect(print).toMatch(/\.progress,\s*\.pull\s*{[^}]*display:\s*none/);
    expect(print).toMatch(/\.note\s*{[^}]*float:\s*none/);
  });

  it('only draws the progress line where the scroll position can drive it', () => {
    expect(rule(ESSAY, '.progress')).toMatch(/display:\s*none/);
    expect(ESSAY).toMatch(/@supports \(animation-timeline: scroll\(\)\)/);
  });
});
