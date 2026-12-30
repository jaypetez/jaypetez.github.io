# jaypetez.github.io

[![CI](https://github.com/jaypetez/jaypetez.github.io/actions/workflows/ci.yml/badge.svg)](https://github.com/jaypetez/jaypetez.github.io/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)
[![Content: CC BY 4.0](https://img.shields.io/badge/content-CC%20BY%204.0-lightgrey.svg)](LICENSE-CONTENT)

Source for my personal site and blog: **<https://jaypetez.github.io/>**

Built with [Astro](https://astro.build), no client-side framework, and about 2 KB of JavaScript on
the wire. Static HTML, self-hosted fonts, and a design system that a test suite keeps honest.

## Why it looks the way it does

The design starts from what the site is for: seeing what I have built. So the work is the picture.
The home page opens on one composition, a sentence and four projects at four sizes (a phone game, a
shared Claude Code session, an interviewer, a running coach), each shown as it actually looks, and
sized so all four are on the first screen of a laptop. The other projects follow as a compact list,
one line each, then the three latest essays. A map of how the AI projects fit together lives on the
About page — every solid box is a project and links to it on the home page; a dashed box is hardware
or someone else's software and is not a link.

Type has three jobs and three faces. [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next),
designed by the Braille Institute for legibility first, sets the interface and headings. Source
Serif 4 sets anything meant to be read at length, at 18 to 20px in essays. Iosevka appears only where
the content is literally code, a repository name, or a drawing made of characters. The palette is
warm paper and warm ink with one accent, burnt orange: it means "you can go here", "you are here",
or "this is the kind of thing it is", and nothing else. Labels are written in sentence case. Pictures
and the panels that hold them are rounded, and one soft shadow lifts a screenshot off its panel;
both come from tokens.

Essays are built to be read rather than scrolled past. The description becomes a standfirst; a
contents list sits in a rail beside the text on a wide screen (folded above it on a phone) and marks
the section you are in; a hairline across the top shows how far through you are; a right margin
holds notes and pull quotes, so a long page has somewhere for the eye to land; and the end of each
essay links the ones either side and the ones that share its topics. Every tag has a page, and Ctrl+K (Cmd+K on a Mac)
searches everything, from a static [Pagefind](https://pagefind.app) index that is only fetched
when search is opened. The only motion is the essay
title travelling from the list into the page, a cross-document view transition that needs no
JavaScript and is off for anyone who has asked for reduced motion.

Generic AI-generated sites converge on the same choices — Inter, a purple-to-blue gradient, glowing
blobs, a grid of identically rounded cards — and then, once those became recognisable, on a second
set: frosted headers, tracked capital labels, metadata strung together with middle dots, and arrows
tacked onto links. `tests/design/tokens.test.ts` fails the build if any of them come back. Rounded
corners, a shadow and a gradient are allowed, but bounded: every radius and shadow must be a token,
and a gradient may only be mixed from the palette's own colours. The same file recomputes every
contrast ratio from the tokens: AAA for body and muted text, on paper and on the panel surface, and
3:1 for the diagram's lines.
`tests/components/stack-map.test.ts` refuses a box for a project that is not in `projects.ts`.
`tests/build/output.test.ts` checks the built pages: every link and fragment resolves, zero axe
violations, unique view-transition names, each essay's contents list mirrors its sections, and the
font, stylesheet, and JavaScript budgets hold. Every design value lives in `src/styles/global.css` as
a token — components never hard-code them.

## Local development

Requires Node 22.12 or newer.

```bash
npm install
npm run dev          # http://localhost:4321
```

## Commands

| Command               | What it does                                                     |
| --------------------- | ---------------------------------------------------------------- |
| `npm run dev`         | Dev server with hot reload; drafts are visible                    |
| `npm run build`       | Static build to `dist/`, then the Pagefind search index           |
| `npm run preview`     | Serve the built output locally                                    |
| `npm run check`       | `astro check` — types and template diagnostics                    |
| `npm test`            | Unit, component, content, and design-token tests                  |
| `npm run test:built`  | Assertions against `dist/` — links, a11y, HTML contract (needs a build first) |
| `npm run coverage`    | Tests with coverage thresholds (90% on `src/lib` and `src/data`)   |
| `npm run verify`      | Everything CI runs, in order                                      |
| `npm run format`      | Prettier                                                          |

## Adding a blog post

Create `src/content/blog/<slug>.md`:

```markdown
---
title: 'A specific, concrete title'
description: 'Between 50 and 160 characters, because that is what a search result shows.'
pubDate: 2026-08-01
tags: ['astro']
draft: false
---

## Start headings at h2

The title above is the page's only `h1`.
```

The frontmatter is validated by a Zod schema in `src/content.config.ts`, so a malformed post fails
the build rather than shipping broken. `draft: true` posts render with `npm run dev` but are excluded
from the build, the feed, and the sitemap.

## Adding a project

The home page is hand-curated in `src/data/projects.ts` — edit that one file. Tests assert every
entry has a valid `https://github.com/jaypetez/<name>` URL, a license from the allowed set, a status
(`active`, `maintained`, `experimental`, or `archived`, set from the repository's real activity),
and a description that reads as a real sentence. A new project appears in the "More projects" list,
which needs a one-line `tagline`; the four large cards are named in `FEATURED` and laid out by hand
in `src/pages/index.astro`. If the project belongs in the stack map, add it to `src/data/stack.ts`
too. Optional fields add links: `docs` for hosted documentation, `live` for a hosted build (shown as
"Try it"), `page` for a page of its own under `/work/`, and `writeup` for an essay about it.

## Tests

Four tiers, all gating deployment:

- **`tests/unit/`** — pure logic: date formatting, reading time, slugs, post sorting, project data.
- **`tests/components/`** — `.astro` components rendered via Astro's Container API, asserting the
  accessibility contract (`aria-current`, labelled landmarks, hidden decorative glyphs).
- **`tests/content/`** + **`tests/design/`** — editorial rules the schema can't express, and the
  anti-slop guard: no frosted glass, no Inter or its successors, no tracked capitals or middle-dot
  strings, no off-token `border-radius` or `box-shadow`, no gradient with a hard-coded colour, no
  hard-coded `z-index`, and contrast ratios recomputed from the tokens rather than eyeballed.
- **`tests/build/`** — the real `dist/` output: every internal link and fragment resolves, zero axe
  violations, one `h1` per page, skip link before the nav, no arrows in link text, unique
  view-transition names, and the font, stylesheet, and JavaScript budgets.

## Deployment

Every push to `main` runs `.github/workflows/ci.yml`. The `deploy` job is gated on `test` and
`build`, so nothing reaches production without a green suite. Pages is configured with **GitHub
Actions** as its source, not branch deployment.

## Licensing

Two licenses, because a site is both code and writing:

- **Code** — `src/` (excluding content), `tests/`, and configuration: [MIT](LICENSE).
- **Written content** — everything under `src/content/`: [CC BY 4.0](LICENSE-CONTENT). Reuse it, but
  credit it.

## Contributing

**This repository is published to be read and reused, not contributed to.** Issues, pull requests,
and comments are restricted to collaborators, so an outside PR can't be opened — please fork instead
if you want to build on any of it. The MIT license means you don't need my permission.

The one channel that is open to everyone is
[private security reporting](https://github.com/jaypetez/jaypetez.github.io/security/advisories/new).

See [CONTRIBUTING.md](CONTRIBUTING.md) for the design constraints CI enforces, which are the useful
part if you're reusing the code.
