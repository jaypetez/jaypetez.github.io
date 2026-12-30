---
title: 'Agents write my game. Every review thread gets an answer.'
description: 'Byrdman is an Android game that agents build in parallel. My part is the loop: specs, gates, a two-model review, and no silent dismissals.'
pubDate: 2026-11-28
updatedDate: 2026-12-30
tags: ['agents', 'harnesses', 'tools', 'games']
---
<aside class="update">

**Update, 30 December 2026.** Byrdman has since been open sourced, under
GPL-3.0. The code is at
[github.com/jaypetez/byrdman](https://github.com/jaypetez/byrdman). The essay
below is as I wrote it, when the game was still closed source.

</aside>

The bird in the clip below is not being played by me. It's the autopilot, a
small program that decides when to jump, slide, or throw. Players can't
switch it on. It exists so that a test can prove every stage in the game can
be finished without dying, and so that another test can drive a real Android
emulator with real touches and check that what lands on screen matches what
the rules say should happen.

Byrdman is a one-thumb platformer I'm building for Android, about a round
bird who can't quite fly. It's closed source, so there's no code in this
post. What I can show is how it gets made, because that part surprised me.
Agents write nearly all of it, often several at a time, and I spend my time
on the loop around them. My claim is that the loop is what makes the output
shippable, and the part of the loop that matters most is a single rule:
every review thread ends in one of four outcomes, and nobody gets to dismiss
one without an argument, least of all the agent that wrote the code.

<figure>
<video controls muted playsinline preload="none" width="1280" height="576" poster="/writing/every-review-thread-gets-an-answer/autopilot-poster.webp" src="/writing/every-review-thread-gets-an-answer/autopilot-run.mp4" aria-label="Twenty seconds of the side-scrolling game: a small yellow bird in a red scarf runs right across grass and brick ledges by a lake at sunset, jumping gaps and collecting coins while the autopilot plays."></video>
<figcaption>The autopilot playing an early stage on an emulator. The same player that proves every stage can be cleared.</figcaption>
</figure>

## One batch, one branch, one emulator

It starts before any agent runs. The game began as a long design Q&amp;A,
written down: what the controls are, how forgiving a jump should be, and
what a star is for. That document is the thing I'd least want to lose. I've
argued before that [nobody writes a good prompt
cold](/writing/nobody-writes-a-good-prompt-cold/), and a game design is a
very long prompt.

From there the work is cut into batches. Each batch is a GitHub issue, and
the issue is its spec, and each one is shipped by a single Claude Code
[skill](https://code.claude.com/docs/en/skills) that runs it end to end:
branch, build, test, open the pull request, watch CI, review, fix, merge. I
didn't invent the skill for this game. It's distilled from the same loop on
two earlier projects, and it got better each time it moved.

The skill was written for one batch at a time. Running several at once came
later, and that is where it stopped being tidy. Each agent gets its own [git
worktree](https://git-scm.com/docs/git-worktree), any agent running device
tests gets an emulator of its own, and the project's instructions spell out
the rules that keep them out of each other's way. Never switch branches in
the main checkout. Only ever talk to the emulator you were given. Never kill
the build daemon, because the other agents are using it. Each of those rules
reads like common sense, and each exists because common sense is not
something an agent brings to a shared machine by default.

The pull request body has fixed sections, and the one I read first is called
merge danger. It says whether the change is a one-way door or a two-way
door: can I undo it by reverting, or does it change something on players'
phones that a revert won't take back. A saved-progress format is a one-way
door. A new enemy is not.

<figure>
<img src="/writing/every-review-thread-gets-an-answer/meadow-jump.webp" width="1200" height="540" loading="lazy" alt="The yellow bird mid-jump over a short sprout on a grassy meadow, with a row of coins ahead, three hearts in the top corner and the word DEMO under the stage name.">
<figcaption>Mid-jump on an early stage. &ldquo;DEMO&rdquo; in the corner means the autopilot has the controls.</figcaption>
</figure>

## Two reviewers who don't trust each other

Every batch is reviewed by two models from different tiers, Claude Opus and
Claude Sonnet, in parallel, neither seeing the other's notes. When both
raise the same finding, it stands. When only one raises it, the finding goes
to the other model to be refuted, without the original reasoning attached.
If it survives a reviewer that was trying to kill it, it becomes a thread on
the pull request, tagged with its severity, which reviewer found it, and how
the cross-examination went. If it doesn't survive, it's written into the
review body with the reason, so I can disagree later.

That second step is the one I'd keep if I could keep only one. A single
reviewer produces a pile of plausible findings, and an agent asked to
address a pile of plausible findings will address all of them, including the
wrong ones. Making the other model argue first cut the pile down to things
worth a commit.

One batch's review is a fair picture of the rest. It added the end-to-end
tests that play the game on an emulator with real touches, and it came back
with eight threads and three findings refuted in the body. The best of the
eight was about one of those tests. It claimed to prove that stars earned in
a stage were saved, but it would have passed against a cache in memory that
never touched the disk. The fix made the test wait until the stars were
written to disk, then reopen the app and check. Nothing was broken for a
player yet. The test was lying about what it covered, and both reviewers
caught it.

## Four ways to close a thread

A thread on one of these pull requests can end four ways. Fixed, with the
commit that fixed it and a regression test that would fail without it. Not
fixing, with the reason. Invalid, pointing at the line that shows the
reviewer was wrong. Deferred, to a named later batch. There is no fifth
option, and there's no closing a thread with a thumbs-up.

The rule with teeth is the one about dismissals. Before an agent can mark a
finding invalid or not worth fixing, an agent on the other model tier is
asked to argue for it. The agent that wrote the code is the worst-placed
reader in the room to judge whether its own code has a problem. That is as
true of a model as it is of me at eleven at night.

<aside class="pull" aria-hidden="true">

The agent that wrote the code is the worst-placed reader in the room to
judge whether its own code has a problem.

</aside>

Merging is gated on the threads. Every one resolved, CI green, then the
skill merges. My part is reading the merge danger section, skimming how the
threads closed, and getting pulled in when a finding turns into a product
question, which happens more often than I expected. A reviewer can tell me a
menu can be reached in a state the design didn't plan for. Only I can say
what the game should do there.

## Green has to mean something

All of this rests on the tests telling the truth, and agents are very good
at producing tests that pass. So the gates check the tests as well as the
code. The skill counts the tests from the reports rather than trusting the
exit code, and zero tests run is a failure, because a failed install onto
the emulator can still end in a successful build, and an agent will read
success as done. CI runs the fast tests on GitHub; the device tests run
locally on the emulators, which is cheaper than paying for them by the
minute, a point I made at length about [CI
pricing](/writing/ci-minutes-were-priced-for-humans/).

The device tests are the ones I'm proudest of, and none of them are clever.
A test-side autopilot picks a move, a driver injects a real touch, and only
then does the game advance one tick. Because the game waits for the input
instead of racing it, the test doesn't depend on how fast the emulator
happens to be running that afternoon. Other tests draw frames into images
and check them for things a person would notice in a second, like the sky
being above the ground and the bird being where the rules put it. And one
set of tests caps how fast anything on screen can flash at the [WCAG
three-flash
threshold](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html),
because a game that can trigger a seizure has a bug no review should have to
catch.

<figure>
<img src="/writing/every-review-thread-gets-an-answer/lake-steps.webp" width="1200" height="540" loading="lazy" alt="The bird running toward a staircase of grass-topped dirt steps beside a lake at sunset, with coins placed along the steps and a pit just behind it.">
<figcaption>Another early stage, on a separate run. Render tests check frames like this one for the things a person would spot at a glance.</figcaption>
</figure>

## Where I land

The strongest case against all of this is that two models from the same
family share blind spots. Cross-examination only works where they disagree,
and it has no way of noticing the problem neither model can see. I think
that's right. The best catch in the example above came from both reviewers
at once, so the cross-examination added nothing to it; what it did was stop
three findings that didn't hold up from turning into commits. Noticing what
neither model sees is still my job, and I do it worse when the queue is long
than when it's short.

There's a smaller cost I didn't anticipate. The reviews are posted from my
GitHub account, because that's whose token the agents have. Anyone reading
the history sees review comments under my name that I didn't type. On a solo
project that's a curiosity. On a team it would put my name on judgements I
never made, and I'd want the tooling to post as what it is.

I also want to be careful about how far this travels. A game is close to the
best case: the rules are deterministic, a bot can play it, and almost every
behaviour can be checked by running it. A codebase where the truth lives in
a payment provider or a hospital's records doesn't hand you an autopilot,
and the gates would have to be built from something else.

Within a year I expect the cross-examining review, and some version of the
four outcomes, to be something the agent tools ship by default rather than
something people assemble from skills. The part I keep turning over is the
same one from the [harness
essay](/writing/nobody-wants-to-build-the-harness/): the model is the part I
spend the least time on. The time goes on the rules that make its work
checkable, and on the product calls no reviewer can make for me.

---

The load-bearing sources: Anthropic's documentation on [Claude Code
skills](https://code.claude.com/docs/en/skills), the git manual's page on
[worktrees](https://git-scm.com/docs/git-worktree), and the W3C's
[Understanding Three Flashes or Below
Threshold](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html),
which is shorter and more practical than its title suggests and worth
reading before you put anything that blinks in front of anyone.
