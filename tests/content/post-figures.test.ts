import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * ASCII figures embedded in posts, held to the same craft rules as the one on
 * the home page (tests/components/stack-map.test.ts). Art is the easiest
 * thing on a page to break invisibly: one column past the ceiling and a 320px
 * viewport scrolls sideways, one character outside the vendored Iosevka subset
 * and the alignment depends on a glyph the webfont never shipped.
 *
 * Posts are plain markdown with no MDX, so figures are raw HTML and nothing in
 * the build would object to art that renders as a smear.
 *
 * A chart that can't be drawn in characters is inline SVG instead, and it has
 * its own failure modes: a hard-coded colour ignores the theme and the print
 * sheet, and a blank line ends the markdown HTML block, so the rest of the
 * drawing renders as stray text.
 */

const BLOG_DIR = join(process.cwd(), 'src/content/blog');

/** The widest figure the CSS clamp in src/styles/prose.css is sized for. */
const MAX_COLUMNS = 44;

interface Figure {
  file: string;
  index: number;
  label: string;
  lines: string[];
}

function figuresIn(file: string): Figure[] {
  const raw = readFileSync(join(BLOG_DIR, file), 'utf8');
  const pattern = /<pre role="img" aria-label="([^"]*)">\r?\n([\s\S]*?)\r?\n<\/pre>/g;
  return [...raw.matchAll(pattern)].map((match, index) => ({
    file,
    index: index + 1,
    label: match[1]!,
    lines: match[2]!.split(/\r?\n/),
  }));
}

const figures = readdirSync(BLOG_DIR)
  .filter((f) => /\.mdx?$/.test(f))
  .flatMap(figuresIn);

const cases = figures.map((f) => [`${f.file} fig ${f.index}`, f] as const);

interface Chart {
  file: string;
  index: number;
  label: string;
  attributes: string;
  body: string;
  /** The whole <figure> the chart sits in, or '' if it sits in none. */
  figure: string;
}

function chartsIn(file: string): Chart[] {
  const raw = readFileSync(join(BLOG_DIR, file), 'utf8');
  const figureBlocks = [...raw.matchAll(/<figure>[\s\S]*?<\/figure>/g)].map((m) => m[0]);
  const pattern = /<svg role="img" aria-label="([^"]*)"([^>]*)>([\s\S]*?)<\/svg>/g;
  return [...raw.matchAll(pattern)].map((match, index) => ({
    file,
    index: index + 1,
    label: match[1]!,
    attributes: match[2]!,
    body: match[3]!,
    figure: figureBlocks.find((block) => block.includes(match[0])) ?? '',
  }));
}

const charts = readdirSync(BLOG_DIR)
  .filter((f) => /\.mdx?$/.test(f))
  .flatMap(chartsIn);

const chartCases = charts.map((c) => [`${c.file} chart ${c.index}`, c] as const);

describe('post figures', () => {
  it.each(cases)('%s stays inside the column ceiling', (_name, figure) => {
    for (const line of figure.lines) {
      expect(line.length, `|${line}|`).toBeLessThanOrEqual(MAX_COLUMNS);
    }
  });

  it.each(cases)('%s draws in pure printable ASCII', (_name, figure) => {
    for (const line of figure.lines) {
      for (const char of line) {
        const code = char.charCodeAt(0);
        expect(code, `non-ASCII ${JSON.stringify(char)} in |${line}|`).toBeGreaterThanOrEqual(32);
        expect(code, `non-ASCII ${JSON.stringify(char)} in |${line}|`).toBeLessThanOrEqual(126);
      }
    }
  });

  it.each(cases)('%s avoids characters markdown would read as HTML', (_name, figure) => {
    for (const line of figure.lines) {
      expect(line, `angle bracket in |${line}|`).not.toMatch(/[<>]/);
    }
  });

  it.each(cases)('%s carries a label that says what the drawing shows', (_name, figure) => {
    expect(figure.label.length).toBeGreaterThan(40);
  });

  it.each(cases)('%s has no trailing whitespace to shift the art', (_name, figure) => {
    for (const line of figure.lines) {
      expect(line, `trailing space in |${line}|`).toBe(line.replace(/\s+$/, ''));
    }
  });
});

// Vitest fails a suite with no tests in it, so the chart rules only register
// once a post actually carries a chart.
describe.runIf(chartCases.length > 0)('post charts', () => {
  it.each(chartCases)('%s carries a label that says what the chart shows', (_name, chart) => {
    expect(chart.label.length).toBeGreaterThan(40);
  });

  it.each(chartCases)('%s scales from a viewBox', (_name, chart) => {
    expect(chart.attributes).toMatch(/\sviewBox="[^"]+"/);
  });

  it.each(chartCases)('%s takes every colour from the theme', (_name, chart) => {
    const svg = chart.attributes + chart.body;
    // Colours come from classes in src/styles/prose.css, which read the
    // light-dark() tokens and the print sheet. Only none and currentColor
    // may appear as a presentation attribute.
    expect(svg, 'inline style attribute').not.toMatch(/\sstyle="/);
    expect(svg, 'hard-coded fill or stroke').not.toMatch(
      /\s(?:fill|stroke)="(?!none"|currentColor")[^"]*"/,
    );
    expect(svg, 'colour literal').not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });

  it.each(chartCases)('%s sits in a figure with no blank line to end it early', (_name, chart) => {
    expect(chart.figure, 'chart outside a <figure>').not.toBe('');
    expect(chart.figure, 'blank line inside the figure').not.toMatch(/\n[ \t]*\r?\n/);
  });
});

describe('post figure markup', () => {
  const files = readdirSync(BLOG_DIR).filter((f) => /\.mdx?$/.test(f));

  it.each(files)('%s captions every figure and labels every drawing', (file) => {
    const raw = readFileSync(join(BLOG_DIR, file), 'utf8');
    const opens = raw.match(/<figure>/g)?.length ?? 0;
    const blocks = [...raw.matchAll(/<figure>([\s\S]*?)<\/figure>/g)].map((m) => m[1]!);
    const bare = raw.match(/<pre(?! role="img")/g)?.length ?? 0;

    expect(blocks.length, 'every <figure> needs a closing tag').toBe(opens);
    blocks.forEach((block, i) => {
      // A screenshot or a clip of something real is also a drawing, as long as
      // it says what it shows: an image with alt text, a video with controls.
      // Counted per figure, so a labelled image elsewhere can't stand in for a
      // figure that has nothing in it.
      const drawings =
        (block.match(/<pre role="img"/g)?.length ?? 0) +
        (block.match(/<svg role="img"/g)?.length ?? 0) +
        (block.match(/<img\b[^>]*\salt="[^"]{20,}"/g)?.length ?? 0) +
        (block.match(/<video\b[^>]*\scontrols[\s>]/g)?.length ?? 0);
      expect(block.match(/<figcaption>/g)?.length ?? 0, `figure ${i + 1} needs one caption`).toBe(
        1,
      );
      expect(drawings, `figure ${i + 1} needs one labelled drawing`).toBe(1);
    });
    // A raw <pre> outside a figure would render as an unlabelled code block.
    expect(bare, 'raw <pre> outside a figure').toBe(0);
  });

  it.each(files)('%s gives every image and video what it needs to load well', (file) => {
    const raw = readFileSync(join(BLOG_DIR, file), 'utf8');
    // A markdown image gets none of the attributes below, so images are HTML.
    expect(raw, 'markdown image syntax').not.toMatch(/!\[[^\]]*\]\(/);
    for (const [tag] of raw.matchAll(/<img\b[^>]*>/g)) {
      // Dimensions reserve the space, so the text does not jump as it loads.
      expect(tag, 'image without a width').toMatch(/\swidth="\d+"/);
      expect(tag, 'image without a height').toMatch(/\sheight="\d+"/);
      expect(tag, 'image that loads before it is needed').toMatch(/\sloading="lazy"/);
    }
    for (const [tag] of raw.matchAll(/<video\b[^>]*>/g)) {
      // Nothing plays or downloads until the reader asks for it, and a screen
      // reader hears what the clip shows.
      expect(tag, 'video that autoplays').not.toMatch(/\sautoplay[\s>=]/);
      expect(tag, 'video that preloads').toMatch(/\spreload="none"/);
      expect(tag, 'video without a poster').toMatch(/\sposter="\/[^"]+"/);
      expect(tag, 'video without a label').toMatch(/\saria-label="[^"]{40,}"/);
    }
  });
});

describe('post and project media files', () => {
  const MEDIA_DIRS = ['public/writing', 'public/work'].map((dir) => join(process.cwd(), dir));
  const LIMIT = 5 * 1024 * 1024;
  const media = MEDIA_DIRS.filter((dir) => existsSync(dir)).flatMap((dir) =>
    readdirSync(dir, { recursive: true, encoding: 'utf8' })
      .map((path) => join(dir, path))
      .filter((path) => statSync(path).isFile()),
  );

  // The first binaries in the repository. Pages serves them as they are, so
  // nothing in the build stops a careless export from shipping 40 MB.
  it.each(media.map((path) => [relative(process.cwd(), path), path] as const))(
    '%s is a web format under 5 MB',
    (_name, path) => {
      expect(path).toMatch(/\.(webp|png|jpg|mp4|webm)$/);
      expect(statSync(path).size).toBeLessThanOrEqual(LIMIT);
    },
  );
});
