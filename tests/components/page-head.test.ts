import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';
import PageHead from '../../src/components/PageHead.astro';

let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

const render = (props: Record<string, unknown>, slots: Record<string, string> = {}) =>
  container.renderToString(PageHead, { props, slots });

describe('PageHead', () => {
  it("carries the page's one h1", async () => {
    const html = await render({ title: 'Writing' });
    expect([...html.matchAll(/<h1\b/g)]).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>Writing<\/h1>/);
  });

  it('renders the sentence under the headline only when there is one', async () => {
    expect(await render({ title: 'Writing' })).not.toContain('class="lede"');
    expect(await render({ title: 'Writing' }, { lede: 'Notes on agents.' })).toMatch(
      /<p class="lede"[^>]*>\s*Notes on agents\.\s*<\/p>/,
    );
  });

  it('links up a level above the headline when given somewhere to go', async () => {
    expect(await render({ title: 'agents' })).not.toContain('class="crumb"');
    const html = await render({
      title: 'agents',
      crumb: { href: '/writing/topics/', label: 'Topics' },
    });
    expect(html).toMatch(/<a href="\/writing\/topics\/"[^>]*>Topics<\/a>/);
    expect(html.indexOf('class="crumb"')).toBeLessThan(html.indexOf('<h1'));
  });

  it('passes through whatever the page puts beneath', async () => {
    const html = await render({ title: 'Search' }, { default: '<form id="probe"></form>' });
    expect(html).toContain('<form id="probe"></form>');
  });
});
