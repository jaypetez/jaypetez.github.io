import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';
import Tag from '../../src/components/Tag.astro';

let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

const render = (props: Record<string, unknown>) => container.renderToString(Tag, { props });

/** What a screen reader says: the text content, with whitespace collapsed. */
const spoken = (html: string) =>
  html
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .replace(/ ,/g, ',')
    .trim();

describe('Tag', () => {
  it('is one link to the topic page', async () => {
    const html = await render({ name: 'local-llm' });
    expect([...html.matchAll(/<a\b/g)]).toHaveLength(1);
    expect(html).toMatch(/<a class="tag" href="\/writing\/topics\/local-llm\/"/);
  });

  it('prints only the name when no count is given', async () => {
    const html = await render({ name: 'agents' });
    expect(spoken(html)).toBe('agents');
    expect(html).not.toContain('class="count"');
  });

  it('reads a count as a sentence, not as a bare number after the name', async () => {
    expect(spoken(await render({ name: 'agents', count: 6 }))).toBe('agents, 6 essays');
    expect(spoken(await render({ name: 'games', count: 1 }))).toBe('games, 1 essay');
  });

  it('shows the count as the number alone', async () => {
    const html = await render({ name: 'agents', count: 6 });
    const count = html.match(/<span class="count"[^>]*>([\s\S]*)<\/span>\s*<\/a>/);
    expect(count).not.toBeNull();
    const visible = count![1]!.replace(/<span class="visually-hidden"[^>]*>[\s\S]*?<\/span>/g, '');
    expect(visible.trim()).toBe('6');
  });
});
