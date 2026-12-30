# Contributing

**Short version: this repo doesn't take outside contributions, and GitHub is configured to enforce
that.** Issues, pull requests, and comments are limited to collaborators, so an outside PR can't be
opened at all. That's deliberate — it's a personal site, and I'd rather be honest about it than leave
a "contributions welcome" note that quietly rejects people.

What you *can* do:

- **Fork it and take whatever's useful.** The code is MIT (the writing is CC BY 4.0), so you don't
  need to ask. The design-token setup and the tests that enforce it are the parts most worth stealing.
- **Report a security issue.** This one channel is open to everyone, via
  [a private advisory](https://github.com/jaypetez/jaypetez.github.io/security/advisories/new).
  See [SECURITY.md](SECURITY.md).

If you've found a genuine bug — a broken link, something unreachable by keyboard, a contrast failure —
I do want to know, and the security advisory form is the reachable route until the interaction limit
lapses.

The rest of this file documents the constraints CI enforces. It's here for anyone reusing the code,
and for me in six months.

## Ground rules the tests enforce

Before proposing a visual change, know that the following are asserted in CI and will fail the
build. They aren't accidents:

| Rule | Where |
| --- | --- |
| No `backdrop-filter`, no blur filter, no `text-shadow` or `drop-shadow` | `tests/design/tokens.test.ts` |
| `box-shadow` only `none` or a `--shadow-*` token; a gradient may name only `--color-*` tokens, never a hard-coded colour | same |
| No `Inter`, no bare system-sans stack, none of Geist, Space Grotesk, Instrument, Syne, Fraunces, DM Sans, Manrope, Plus Jakarta | same |
| No `text-transform: uppercase`, no middle-dot separators in CSS `content` | same |
| `border-radius` only from the `--radius-*` scale (or `0`, or `inherit`) | same |
| `z-index` only from the `--z-*` scale | same |
| Contrast recomputed from tokens: AA minimum, AAA for body and muted text (on paper and on the panel surface), AA for the label on the filled button, 3:1 for diagram lines | same |
| 8px spacing base unit, prose measure 65–75 characters, strictly increasing type scale | same |
| `@view-transition` only inside the `prefers-reduced-motion: no-preference` guard in `global.css` | same |
| Every stack-map box names a project in `src/data/projects.ts` and links to it on the home page | `tests/components/stack-map.test.ts`, `tests/build/output.test.ts` |
| The home page's four cards are in reading order in the source and never reordered in CSS; each card's name goes to its best page | `tests/build/output.test.ts` |
| One `h1` per page, skip link before the nav, zero axe violations | `tests/build/output.test.ts` |
| Every internal link resolves, and every fragment link has a target, on its own page or another | same |
| No arrows (`→`, `&rarr;`) in link text | same |
| View-transition names unique per page; each essay's list row and `h1` share one | same |
| Two preloaded fonts, under 100 KB of fonts plus stylesheet, under 6 KB of JavaScript on every page | same |
| An essay's contents list mirrors its `h2` sections, in order | same |
| The search index covers every essay, About, and Work; nothing links `/pagefind/`; `/search/` stays out of the sitemap | same |
| Post headings are not numbered by hand (the layout numbers them) | `tests/content/blog-schema.test.ts` |
| Tags are lowercase-hyphenated (each is its topic page's URL); no post is named `topics` | `src/content.config.ts`, `tests/content/blog-schema.test.ts` |

All design values live in `src/styles/global.css`. If you need a new value, add a token — don't
hard-code it in a component. Stylesheets that only some pages need (`prose.css`, `essay.css`) use
those tokens; they never define their own.

## Getting set up

Requires Node 22.23.4 or newer.

```bash
npm install
npm run dev
```

## Before committing

```bash
npm run format
npm run verify
```

`verify` runs the type check, the test suite, the build, and then the built-output tests — the same
sequence CI runs, in the same order. If it passes locally it should pass in CI.

## Commit messages

Conventional-commit prefixes, matching my other repositories:

```
fix: correct the reading-time estimate for posts with long code blocks
feat: add tag pages
docs: fix a typo in the first post
ci: pin actions/checkout to a commit SHA
build: bump astro to 7.2
```

## Pull requests

Only I and Dependabot can open these, but the bar is the same for both:

- One logical change per PR.
- Fill in the checklist in the template.
- For anything visual, check **both** light and dark mode, plus a narrow viewport.
- CI must be green. `main` requires the `Test (22.x)`, `Test (24.x)`, and `Build` checks, and the
  deploy job cannot run unless all three pass.

## Reporting security issues

Don't open a public issue. See [SECURITY.md](SECURITY.md).

## Code of conduct

Participation is governed by the [Code of Conduct](CODE_OF_CONDUCT.md).
