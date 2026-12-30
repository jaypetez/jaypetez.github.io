import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The anti-slop guard.
 *
 * A design system written in a document is a suggestion. These assertions turn
 * the refusals into build failures, so drift has to be argued with explicitly
 * rather than happening by accident six months from now.
 *
 * Each rule maps to a documented tell of generic AI-generated web design:
 * the Inter default, the purple-to-blue gradient, the glow, and the grid of
 * identically rounded cards.
 *
 * Rounded corners, a shadow and a gradient are allowed since the December 2026
 * redesign, but only as bounded devices: every radius and every shadow comes
 * from a token in global.css, and a gradient may only be mixed from the
 * palette's own colour tokens. What stays refused outright is listed below.
 */

const ROOT = process.cwd();
const GLOBAL_CSS = readFileSync(join(ROOT, 'src/styles/global.css'), 'utf8');

/** Every stylesheet and every scoped <style> block in the project. */
function allStyleSources(): { file: string; css: string }[] {
  const out: { file: string; css: string }[] = [];
  const entries = readdirSync(join(ROOT, 'src'), { recursive: true, encoding: 'utf8' });

  for (const entry of entries) {
    if (!/\.(css|astro)$/.test(entry)) continue;
    const file = join('src', entry);
    const text = readFileSync(join(ROOT, file), 'utf8');

    if (file.endsWith('.css')) {
      out.push({ file, css: text });
      continue;
    }
    for (const block of text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
      out.push({ file, css: block[1]! });
    }
  }
  return out;
}

const styles = allStyleSources();

/** Strips comments so a rule named in prose doesn't trip its own assertion. */
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

// ---------------------------------------------------------------- contrast ---

const channel = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
};

function luminance(hex: string): number {
  const parts = hex.replace('#', '').match(/../g);
  if (!parts || parts.length < 3) throw new Error(`Cannot parse colour: ${hex}`);
  const [r, g, b] = parts.map((h) => parseInt(h, 16)) as [number, number, number];
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Reads a colour token from the `:root {}` block of global.css. Every colour is
 * declared once as `light-dark(<light>, <dark>)`, so one declaration yields both
 * themes; a plain hex value is the same in both.
 */
function token(name: string, theme: 'light' | 'dark'): string {
  const block = GLOBAL_CSS.split(':root {')[1]?.split('}')[0] ?? '';
  const hex = '(#[0-9a-fA-F]{3,8})';
  const pair = block.match(
    new RegExp(`--${name}:\\s*light-dark\\(\\s*${hex}\\s*,\\s*${hex}\\s*\\)`),
  );
  if (pair) return theme === 'light' ? pair[1]! : pair[2]!;
  const single = block.match(new RegExp(`--${name}:\\s*${hex}`));
  if (!single) throw new Error(`Token --${name} not found in :root`);
  return single[1]!;
}

const palette = (theme: 'light' | 'dark') => ({
  bg: token('color-bg', theme),
  fg: token('color-fg', theme),
  muted: token('color-muted', theme),
  accent: token('color-accent', theme),
  surface: token('color-surface', theme),
  line: token('color-line', theme),
  onAccent: token('color-on-accent', theme),
});

const LIGHT = palette('light');
const DARK = palette('dark');

describe('colour contrast is computed, not eyeballed', () => {
  const pairs = [
    ['light body text', LIGHT.fg, LIGHT.bg],
    ['light muted text', LIGHT.muted, LIGHT.bg],
    ['light accent (links)', LIGHT.accent, LIGHT.bg],
    ['light accent on the code surface', LIGHT.accent, LIGHT.surface],
    ['dark body text', DARK.fg, DARK.bg],
    ['dark muted text', DARK.muted, DARK.bg],
    ['dark accent (links)', DARK.accent, DARK.bg],
    ['dark accent on the code surface', DARK.accent, DARK.surface],
  ] as const;

  it.each(pairs)('%s clears WCAG AA (4.5:1)', (_label, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('holds body text to AAA (7:1), which is the actual target', () => {
    expect(contrast(LIGHT.fg, LIGHT.bg)).toBeGreaterThanOrEqual(7);
    expect(contrast(DARK.fg, DARK.bg)).toBeGreaterThanOrEqual(7);
  });

  it('holds muted text to AAA too — dates, excerpts, and the contents list are read, not glanced at', () => {
    expect(contrast(LIGHT.muted, LIGHT.bg)).toBeGreaterThanOrEqual(7);
    expect(contrast(DARK.muted, DARK.bg)).toBeGreaterThanOrEqual(7);
  });

  it('holds muted text to AAA on the code surface, where code blocks print their language', () => {
    expect(contrast(LIGHT.muted, LIGHT.surface)).toBeGreaterThanOrEqual(7);
    expect(contrast(DARK.muted, DARK.surface)).toBeGreaterThanOrEqual(7);
  });

  it('holds the panel surface to the same standard as paper, since cards set text on it', () => {
    // Body text AAA; the accent (a card's kind, its links) AA.
    expect(contrast(LIGHT.fg, LIGHT.surface)).toBeGreaterThanOrEqual(7);
    expect(contrast(DARK.fg, DARK.surface)).toBeGreaterThanOrEqual(7);
  });

  it('keeps the label on the one filled button readable in both themes', () => {
    expect(contrast(LIGHT.onAccent, LIGHT.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(DARK.onAccent, DARK.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it('draws diagram lines at 3:1 or better, the WCAG floor for meaningful non-text marks', () => {
    // The stack map's connectors and dashed borders carry meaning, so they use
    // --color-line rather than the decorative hairline tokens. So does a card's
    // border under the pointer.
    expect(contrast(LIGHT.line, LIGHT.bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(DARK.line, DARK.bg)).toBeGreaterThanOrEqual(3);
  });
});

// -------------------------------------------------------------- anti-slop ---

describe('anti-slop rules', () => {
  it('mixes any gradient from the palette only — never a hard-coded colour, never a glow', () => {
    // A gradient is allowed as a quiet surface. The purple-to-blue wash and
    // the blurred blob are not, and both need a colour the palette does not
    // have, so a gradient may only name colour tokens (or transparent).
    for (const { file, css } of styles) {
      for (const [gradient] of stripComments(css).matchAll(
        /(?:repeating-)?(?:linear|radial|conic)-gradient\((?:[^()]|\([^()]*\))*\)/g,
      )) {
        expect(gradient, `hard-coded colour in a gradient in ${file}`).not.toMatch(
          /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch)\(/,
        );
        expect(gradient, `gradient in ${file} uses no colour token`).toMatch(/var\(--color-/);
      }
      expect(stripComments(css), `blur filter in ${file}`).not.toMatch(/filter:\s*[^;]*blur\(/);
    }
  });

  it('draws shadows only from the shadow tokens, and never under text', () => {
    // Depth is one device with one definition: a screenshot lifted off its
    // panel. A shadow written out in a component is how a second one appears.
    for (const { file, css } of styles) {
      const clean = stripComments(css);
      for (const decl of clean.matchAll(/box-shadow\s*:\s*([^;]+);/g)) {
        expect(decl[1]!.trim(), `${file} writes out a box-shadow`).toMatch(
          /^(none|var\(--shadow-[a-z-]+\))$/,
        );
      }
      expect(clean, `text-shadow found in ${file}`).not.toMatch(/text-shadow\s*:/);
      expect(clean, `drop-shadow found in ${file}`).not.toMatch(/drop-shadow\(/);
    }
    const shadows = [...GLOBAL_CSS.matchAll(/--shadow-[a-z-]+\s*:/g)];
    expect(shadows.length).toBeGreaterThan(0);
    // One or two definitions is a system; more is decoration.
    expect(shadows.length).toBeLessThanOrEqual(2);
  });

  it('keeps the type scale strictly increasing from xs to 3xl', () => {
    const steps = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl'].map((step) => {
      const match = GLOBAL_CSS.match(new RegExp(`--text-${step}:\\s*([\\d.]+)rem`));
      expect(match, `--text-${step} is not defined in rem`).not.toBeNull();
      return Number(match![1]);
    });
    for (let i = 1; i < steps.length; i++) expect(steps[i]!).toBeGreaterThan(steps[i - 1]!);
  });

  it('ships a print stylesheet, so the printout prints as paper and ink', () => {
    expect(GLOBAL_CSS).toContain('@media print');
  });

  it('never falls back to Inter or a bare system sans-serif', () => {
    for (const { file, css } of styles) {
      const clean = stripComments(css);
      expect(clean, `Inter found in ${file}`).not.toMatch(/\bInter\b/);
      expect(clean, `system-ui sans stack found in ${file}`).not.toMatch(
        /font-family:[^;]*\b(system-ui|-apple-system|Helvetica|Arial)\b/,
      );
    }
  });

  it('sets border-radius only from the token scale', () => {
    // Every corner on the site is one of the radius tokens, so the cards, the
    // pictures and the chips stay one family. `inherit` passes a card's own
    // radius to the link stretched over it.
    const part = /^(0|inherit|var\(--radius-(none|chip|sm|md|lg|pill)\))$/;
    for (const { file, css } of styles) {
      for (const decl of stripComments(css).matchAll(
        /border(?:-(?:top|bottom|start|end)-(?:left|right|start|end))?-radius:\s*([^;]+);/g,
      )) {
        for (const value of decl[1]!.trim().split(/\s+/)) {
          expect(value, `${file} sets a radius of ${decl[1]!.trim()}`).toMatch(part);
        }
      }
    }
  });

  it('keeps the radius scale short and strictly increasing', () => {
    const px = (name: string) => {
      const match = GLOBAL_CSS.match(new RegExp(`--radius-${name}:\\s*([\\d.]+)(px|rem)?;`));
      expect(match, `--radius-${name} is not defined`).not.toBeNull();
      return Number(match![1]) * (match![2] === 'rem' ? 16 : 1);
    };
    const scale = ['none', 'chip', 'sm', 'md', 'lg', 'pill'].map(px);
    for (let i = 1; i < scale.length; i++) expect(scale[i]!).toBeGreaterThan(scale[i - 1]!);
    expect([...GLOBAL_CSS.matchAll(/--radius-[a-z]+\s*:/g)]).toHaveLength(scale.length);
  });

  it('declares exactly one accent hue across both themes', () => {
    const hue = (hex: string) => {
      const [r, g, b] = hex
        .replace('#', '')
        .match(/../g)!
        .map((h) => parseInt(h, 16) / 255) as [number, number, number];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (max === min) return 0;
      const d = max - min;
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return (((h * 60) % 360) + 360) % 360;
    };
    // Same hue family in both themes, so it reads as one colour that adapts.
    expect(Math.abs(hue(LIGHT.accent) - hue(DARK.accent))).toBeLessThanOrEqual(8);
  });

  it('honours prefers-reduced-motion', () => {
    expect(GLOBAL_CSS).toContain('prefers-reduced-motion');
  });

  it('keeps transitions short enough not to feel sluggish', () => {
    const duration = GLOBAL_CSS.match(/--duration:\s*(\d+)ms/);
    expect(duration).not.toBeNull();
    expect(Number(duration![1])).toBeLessThanOrEqual(200);
  });

  it('never removes a focus outline without providing one', () => {
    for (const { file, css } of styles) {
      const clean = stripComments(css);
      if (/outline:\s*(none|0)\b/.test(clean)) {
        expect(clean, `${file} clears outline without a :focus-visible replacement`).toMatch(
          /:focus-visible/,
        );
      }
    }
  });

  it('defines the spacing scale on an 8px base unit', () => {
    const spacing = [...GLOBAL_CSS.matchAll(/--space-(\d+):\s*([\d.]+)rem/g)];
    expect(spacing.length).toBeGreaterThan(4);
    for (const [, step, rem] of spacing) {
      // --space-N is N * 8px, i.e. N * 0.5rem.
      expect(Number(rem)).toBeCloseTo(Number(step) * 0.5, 5);
    }
  });

  it('caps the prose measure in the readable 65-75 character range', () => {
    const measure = GLOBAL_CSS.match(/--measure:\s*(\d+)ch/);
    expect(measure).not.toBeNull();
    expect(Number(measure![1])).toBeGreaterThanOrEqual(65);
    expect(Number(measure![1])).toBeLessThanOrEqual(75);
  });

  it('keeps body text at 16px or larger', () => {
    const base = GLOBAL_CSS.match(/--text-base:\s*([\d.]+)rem/);
    expect(base).not.toBeNull();
    expect(Number(base![1]) * 16).toBeGreaterThanOrEqual(16);
  });

  // The tells below are the second wave: what generated sites converged on once
  // the gradient and the Inter default became recognisable, including the
  // "tasteful" defaults this site itself used to wear.

  it('uses no frosted glass — backdrop blur on a sticky header is the 2025 default', () => {
    for (const { file, css } of styles) {
      expect(stripComments(css), `backdrop-filter found in ${file}`).not.toMatch(
        /backdrop-filter\s*:/,
      );
    }
  });

  it('sets nothing in tracked capitals — labels are written in sentence case', () => {
    for (const { file, css } of styles) {
      expect(stripComments(css), `uppercase found in ${file}`).not.toMatch(
        /text-transform:\s*uppercase/,
      );
    }
  });

  it('strings no metadata together with middle dots', () => {
    for (const { file, css } of styles) {
      expect(stripComments(css), `middle-dot separator found in ${file}`).not.toMatch(
        /content:\s*['"][^'"]*(·|\\b7)/,
      );
    }
  });

  it('avoids the faces generated sites reach for after Inter', () => {
    const banned =
      /\b(Geist|Space Grotesk|Instrument (Sans|Serif)|Syne|Fraunces|DM Sans|Manrope|Plus Jakarta)\b/;
    const config = readFileSync(join(ROOT, 'astro.config.mjs'), 'utf8');
    expect(config, 'banned face in astro.config.mjs').not.toMatch(banned);
    for (const { file, css } of styles) {
      expect(stripComments(css), `banned face in ${file}`).not.toMatch(banned);
    }
  });

  it('only animates page changes for visitors who have not asked for reduced motion', () => {
    // The global reduced-motion rule cannot reach ::view-transition-*, so the
    // opt-in itself has to sit inside the guard.
    const clean = stripComments(GLOBAL_CSS);
    const opener = clean.indexOf('@media (prefers-reduced-motion: no-preference)');
    expect(opener, 'no reduced-motion guard for view transitions').toBeGreaterThan(-1);

    // Walk the braces to find where the guarded block closes.
    let depth = 0;
    let close = -1;
    for (let i = clean.indexOf('{', opener); i < clean.length; i++) {
      if (clean[i] === '{') depth++;
      if (clean[i] === '}' && --depth === 0) {
        close = i;
        break;
      }
    }

    const transitions = [...clean.matchAll(/@view-transition/g)].map((m) => m.index!);
    expect(transitions.length).toBeGreaterThan(0);
    for (const at of transitions) {
      expect(at > opener && at < close, '@view-transition outside the guard').toBe(true);
    }
    for (const { file, css } of styles) {
      if (file.endsWith('global.css')) continue;
      expect(stripComments(css), `${file} opts into view transitions`).not.toContain(
        '@view-transition',
      );
    }
  });

  it('uses a fixed z-index scale rather than arbitrary values', () => {
    const zIndexes = [...GLOBAL_CSS.matchAll(/--z-[a-z]+:\s*(\d+)/g)].map((m) => Number(m[1]));
    expect(zIndexes.length).toBeGreaterThan(0);
    for (const z of zIndexes) expect(z).toBeLessThanOrEqual(50);

    for (const { file, css } of styles) {
      for (const decl of stripComments(css).matchAll(/z-index:\s*([^;]+);/g)) {
        expect(decl[1]!.trim(), `${file} hard-codes a z-index`).toMatch(/^var\(--z-/);
      }
    }
  });
});
