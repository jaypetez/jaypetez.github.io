import { describe, expect, it } from 'vitest';
import {
  CLOSED_SOURCE,
  isOpen,
  LICENSES,
  projects,
  STATUSES,
  type ClosedProject,
} from '../../src/data/projects';

const open = projects.filter(isOpen);
const closed = projects.filter((p): p is ClosedProject => !isOpen(p));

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
    expect([...LICENSES, CLOSED_SOURCE]).toContain(project.license);
    expect(STATUSES).toContain(project.status);
  });

  it('marks exactly the projects without a repository as closed source', () => {
    // byrdman's code stays private, so the essay about it is the link.
    expect(closed.map((p) => p.name)).toEqual(['byrdman']);
    for (const project of open) expect(LICENSES).toContain(project.license);
  });

  it.each(closed.map((p) => [p.name, p] as const))(
    '%s links to its writeup on this site, and claims nothing it cannot show',
    (_name, project) => {
      expect(project.license).toBe(CLOSED_SOURCE);
      expect(project.repo).toBeUndefined();
      // Root-relative with a trailing slash, like every internal link; the
      // built-output test then fails the build if the essay does not exist.
      expect(project.writeup).toMatch(/^\/writing\/[a-z0-9-]+\/$/);
      expect(project.stars, 'stars are a GitHub number').toBeUndefined();
      // Its own page, if it has one, lives under /work/ and is built from
      // src/pages/work/, so the built-output crawl catches a missing one.
      if (project.page !== undefined) expect(project.page).toMatch(/^\/work\/[a-z0-9-]+\/$/);
    },
  );

  it.each(open.map((p) => [p.name, p] as const))(
    '%s repo URL points at the right owner over https',
    (_name, project) => {
      const url = new URL(project.repo);
      expect(url.protocol).toBe('https:');
      expect(url.host).toBe('github.com');
      expect(url.pathname).toBe(`/jaypetez/${project.name}`);
    },
  );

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
    // ideaforge runs in the browser, so the repo is not the useful link.
    expect(hosted.map((p) => p.name)).toEqual(['ideaforge']);
    for (const project of hosted) {
      expect(new URL(project.live!).protocol).toBe('https:');
    }
  });
});
