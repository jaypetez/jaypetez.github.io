/**
 * The projects listed on the home page.
 *
 * Hand-curated on purpose: descriptions here are edited for the page rather than
 * pulled from the GitHub API at build time, so the copy stays tight and in my
 * voice. Every field is asserted by tests/unit/projects.test.ts.
 *
 * Most are open source and link to their repository. A closed-source project
 * has no repository to link, so it links to the essay that writes it up
 * instead, and says "Closed source" where the licence would go.
 */

export const LICENSES = ['MIT', 'Apache-2.0', 'GPL-3.0'] as const;
export type License = (typeof LICENSES)[number];

/**
 * Where a project stands, said plainly so a visitor knows what they can lean
 * on. Set by hand from the repository's actual activity, never guessed.
 */
export const STATUSES = ['active', 'maintained', 'experimental', 'archived'] as const;
export type Status = (typeof STATUSES)[number];

/** What a closed-source project shows in place of a licence. */
export const CLOSED_SOURCE = 'Closed source';

interface ProjectBase {
  /** Repository name, used verbatim as the display label. */
  readonly name: string;
  /** One or two sentences saying what it actually does. */
  readonly description: string;
  readonly language: string;
  readonly status: Status;
  /** Optional hosted documentation, shown as a secondary link. */
  readonly docs?: string;
  /** Optional hosted build of the thing itself, shown as a "try it" link. */
  readonly live?: string;
  /** Omitted when zero — an unadorned "0" is noise, not information. */
  readonly stars?: number;
  /** One line for the compact index on the home page. */
  readonly tagline?: string;
}

export interface OpenProject extends ProjectBase {
  readonly license: License;
  /** Canonical repository URL. */
  readonly repo: string;
  /** An open project can still have an essay about it and a page of its own. */
  readonly writeup?: string;
  readonly page?: string;
}

export interface ClosedProject extends ProjectBase {
  readonly license: typeof CLOSED_SOURCE;
  readonly repo?: never;
  /** Root-relative path of the essay about how it is built. */
  readonly writeup: string;
  /**
   * Root-relative path of its own page under /work/, when it has one: the
   * public face of something whose code can't be shown. The name links here
   * when it exists, and the writeup becomes a secondary link.
   */
  readonly page?: string;
}

export type Project = OpenProject | ClosedProject;

export const isOpen = (project: Project): project is OpenProject => project.repo !== undefined;

/** Where the project's name links: its repository, its page, or its writeup. */
export const projectHref = (project: Project): string =>
  isOpen(project) ? project.repo : (project.page ?? project.writeup);

export const projects: readonly Project[] = [
  {
    name: 'ideaforge',
    description:
      'An interviewer for half-formed ideas. It asks one question at a time until it has the specifics only you know, then writes the LLM prompt you should have given in the first place. Runs in the browser on your own key.',
    language: 'Kotlin',
    license: 'MIT',
    status: 'active',
    repo: 'https://github.com/jaypetez/ideaforge',
    live: 'https://jaypetez.github.io/ideaforge/',
  },
  {
    name: 'glean',
    description:
      'A self-hosted personal agent that pulls signal out of RSS, scraping, search, and APIs, runs it through the LLM of your choice, and delivers the result on a schedule to whatever sink you wire up.',
    language: 'Python',
    license: 'MIT',
    status: 'active',
    repo: 'https://github.com/jaypetez/glean',
    stars: 8,
    tagline:
      'A self-hosted agent that pulls signal out of RSS, scraping, search and APIs, and delivers it on a schedule.',
  },
  {
    name: 'ollama-mobile',
    description:
      'An Android app for Ollama. It embeds llama.cpp to run GGUF models on the phone, works as a full client for a server on your LAN, and can expose its own Ollama-compatible API — routing each request to whichever is already warm.',
    language: 'Kotlin',
    license: 'MIT',
    status: 'active',
    repo: 'https://github.com/jaypetez/ollama-mobile',
    tagline:
      'An Android app for Ollama. Runs GGUF models on the phone, or talks to a server on your LAN.',
  },
  {
    name: 'stride',
    description:
      'An agentic Strava coach. It reads your training history and tells you what to run next, rather than just plotting what you already did.',
    language: 'Kotlin',
    license: 'Apache-2.0',
    status: 'active',
    repo: 'https://github.com/jaypetez/stride',
  },
  {
    name: 'sidekick',
    description:
      'An AI sidekick you can point at your own work. Speaks MCP, so it picks up whatever tools and context you give it.',
    language: 'Python',
    license: 'MIT',
    status: 'active',
    repo: 'https://github.com/jaypetez/sidekick',
    tagline: 'An AI sidekick you point at your own work. It speaks MCP.',
  },
  {
    name: 'famlobster',
    description:
      'A self-hosted Telegram assistant for the family group chat. Ask in plain English and it edits the Google Calendar, keeps shopping and to-do lists, sends email, and runs recurring reminders, with Claude calling Google through an MCP server.',
    language: 'Python',
    license: 'MIT',
    status: 'active',
    repo: 'https://github.com/jaypetez/famlobster',
    tagline:
      'A self-hosted Telegram assistant for the family group chat: calendar, lists, email, reminders.',
  },
  {
    name: 'byrdman',
    description:
      "A side-scrolling platformer for phones about a round bird who can't quite fly. Written almost entirely by agents, under a review loop with teeth.",
    language: 'Kotlin',
    license: 'GPL-3.0',
    status: 'active',
    repo: 'https://github.com/jaypetez/byrdman',
    writeup: '/writing/every-review-thread-gets-an-answer/',
    page: '/work/byrdman/',
  },
  {
    name: 'jam',
    description:
      'Several people sharing one Claude Code session from any browser. Everyone sees the same transcript, and an owner approves anything risky.',
    language: 'JavaScript',
    license: 'MIT',
    status: 'active',
    repo: 'https://github.com/jaypetez/jam',
  },
  {
    name: 'agent-gpu',
    description:
      'A distributed inference layer for Ollama. Forwards agent requests to remote GPU-backed Ollama instances behind one clean API, so open models can run anywhere on your network.',
    language: 'Go',
    license: 'MIT',
    status: 'active',
    repo: 'https://github.com/jaypetez/agent-gpu',
    docs: 'https://jaypetez.github.io/agent-gpu/',
    tagline: 'One API in front of remote GPU-backed Ollama instances, anywhere on your network.',
  },
  {
    name: 'gbrain-copilot',
    description: "Garry's Opinionated Agent Brain, ported to the GitHub Copilot CLI.",
    language: 'TypeScript',
    license: 'MIT',
    status: 'maintained',
    repo: 'https://github.com/jaypetez/gbrain-copilot',
    tagline: "Garry's Opinionated Agent Brain, ported to the GitHub Copilot CLI.",
  },
];
