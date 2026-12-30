import { describe, expect, it } from 'vitest';
import {
  FEATURED,
  LICENSES,
  projectHref,
  projectNamed,
  projects,
  STATUSES,
} from '../../src/data/projects';

describe('projects data', () => {
  it('lists every project', () => {
    expect(projects.map((p) => p.name)).toEqual([
      'ideaforge',
      'glean',
      'ollama-mobile',
      'stride',
      'sidekick',
      'famlobster',
      'byrdman',
      'jam',
      'agent-gpu',
      'gbrain-copilot',
    ]);
  });

  it('has no duplicate names', () => {
    expect(new Set(projects.map((p) => p.name)).size).toBe(projects.length);
  });

  it.each(projects.map((p) => [p.name, p] as const))('%s has required fields', (_name, project) => {
    expect(project.name).toMatch(/^[a-z0-9-]+$/);
    expect(project.language.length).toBeGreaterThan(0);
    // Everything listed is open source, so every licence is a real one.
    expect(LICENSES).toContain(project.license);
    expect(STATUSES).toContain(project.status);
  });

  it.each(projects.map((p) => [p.name, p] as const))(
    '%s repo URL points at the right owner over https',
    (_name, project) => {
      const url = new URL(project.repo);
      expect(url.protocol).toBe('https:');
      expect(url.host).toBe('github.com');
      expect(url.pathname).toBe(`/jaypetez/${project.name}`);
    },
  );

  it('records each licence and language as the repository states them', () => {
    const facts = Object.fromEntries(projects.map((p) => [p.name, [p.language, p.license]]));
    // byrdman was closed source until December 2026; it is GPL-3.0 now.
    expect(facts.byrdman).toEqual(['Kotlin', 'GPL-3.0']);
    expect(facts.stride).toEqual(['Kotlin', 'Apache-2.0']);
    expect(facts.ideaforge).toEqual(['Kotlin', 'MIT']);
    expect(facts.jam).toEqual(['JavaScript', 'MIT']);
  });

  it.each(projects.map((p) => [p.name, p] as const))(
    '%s description is a real sentence, not a stub',
    (_name, project) => {
      // Long enough to say something; short enough not to become a paragraph.
      expect(project.description.length).toBeGreaterThanOrEqual(40);
      expect(project.description.length).toBeLessThanOrEqual(260);
      expect(project.description.trimEnd()).toMatch(/[.!?]$/);
      expect(project.description.toLowerCase()).not.toContain('lorem ipsum');
    },
  );

  it('features four projects that exist, each once', () => {
    expect([...FEATURED]).toEqual(['byrdman', 'jam', 'ideaforge', 'stride']);
    for (const name of FEATURED) expect(projectNamed(name).name).toBe(name);
    expect(() => projectNamed('no-such-project')).toThrow(/no-such-project/);
  });

  it('gives every project outside the featured four one line for the list', () => {
    const featured: readonly string[] = FEATURED;
    for (const project of projects.filter((p) => !featured.includes(p.name))) {
      expect(project.tagline, `${project.name} has no tagline`).toBeDefined();
      // One line in the list at a laptop width, and a sentence.
      expect(project.tagline!.length).toBeLessThanOrEqual(110);
      expect(project.tagline!.trimEnd()).toMatch(/[.!?]$/);
    }
  });

  it('sends a visitor to a project’s own page when it has one, otherwise to its repository', () => {
    // Root-relative with a trailing slash, like every internal link; the
    // built-output crawl then fails the build if the page does not exist.
    const withPage = projects.filter((p) => p.page !== undefined);
    expect(withPage.map((p) => p.name)).toEqual(['byrdman']);
    for (const project of withPage) {
      expect(project.page).toMatch(/^\/work\/[a-z0-9-]+\/$/);
      expect(projectHref(project)).toBe(project.page);
    }
    for (const project of projects.filter((p) => p.page === undefined)) {
      expect(projectHref(project)).toBe(project.repo);
    }
  });

  it('links an essay about how a project is built only on this site', () => {
    const written = projects.filter((p) => p.writeup !== undefined);
    expect(written.map((p) => p.name)).toEqual(['byrdman']);
    for (const project of written) expect(project.writeup).toMatch(/^\/writing\/[a-z0-9-]+\/$/);
  });

  it('only records a star count when there is one worth showing', () => {
    for (const project of projects) {
      if (project.stars !== undefined) {
        expect(project.stars).toBeGreaterThan(0);
      }
    }
  });

  it('links docs over https when a project has them', () => {
    const documented = projects.filter((p) => p.docs !== undefined);
    // agent-gpu publishes a Pages site; the rest do not.
    expect(documented.map((p) => p.name)).toEqual(['agent-gpu']);
    for (const project of documented) {
      expect(new URL(project.docs!).protocol).toBe('https:');
    }
  });

  it('links a hosted build over https when a project has one', () => {
    const hosted = projects.filter((p) => p.live !== undefined);
    // ideaforge runs in the browser, so the repo is not the only useful link.
    expect(hosted.map((p) => p.name)).toEqual(['ideaforge']);
    for (const project of hosted) {
      expect(new URL(project.live!).protocol).toBe('https:');
    }
  });
});
