---
title: "AI can read the codebase for you. It can't make them trust you."
description: 'Big open source projects were hard to join because the code was huge. AI fixes that part. What is left is earning the time of the people who run them.'
pubDate: 2026-12-23
tags: ['open-source', 'ai', 'agents', 'careers']
---

My first contribution to [Tvheadend](https://github.com/tvheadend/tvheadend)
changed six lines, and all six were spelling and grammar. Tvheadend is the
server that handles live TV and recordings in my house. It is written in C,
it has been on GitHub since 2010, and around 380 people have put more than
12,000 commits into it. I fixed some typos in the help pages.

I picked something that small on purpose. I wanted to find out how the
project works before I asked it for anything: how it builds, what the rules
are, who looks at a change from someone they've never heard of. [The pull
request](https://github.com/tvheadend/tvheadend/pull/2544), which is what
you call a proposed change on GitHub, was approved and merged in just under
three hours.

For years I didn't try this with any big project, and my reasons were
ordinary. The codebases were too large, they were in languages I didn't
know, and I didn't have the evenings. AI tools have mostly removed all
three. They haven't removed the fourth thing, which I couldn't see from
outside: somebody who has looked after this code for years has to decide
that your change is worth their time. I now think that is the whole job of a
new contributor, and that most of what AI saves you should be spent on it.

## Ask it why the code is like that

The obvious way to use an agent on an unfamiliar project is to have it write
a fix. Start by having it read. A project with fifteen years behind it is
mostly decisions, and the reasons are scattered through commit messages,
closed issues, and arguments that ended in 2014. No newcomer reads all of
that. An agent will, and it doesn't mind the question being stupid.

So ask the stupid ones. What happens between pressing play and seeing a
picture? Which files would a change to this touch? Has anyone tried this
before, and why was it turned down? Then have it build the thing on your
machine, which on an old project can eat the weekend you had set aside.

The other thing to read first is the rulebook, because it may be about you.
Tvheadend added [a file called
AGENTS.md](https://github.com/tvheadend/tvheadend/blob/master/AGENTS.md) in
November, written for AI agents and the people driving them. It asks for the
smallest change that solves the problem. It says to leave unrelated bugs
alone. It wants a human's name on every commit, no credit line for a model,
and a sentence in the pull request saying what the agent was used for. One
line in it has stayed with me:

> Generated code is not free simply because it is easy to produce.

My coding tool adds a credit line to commits by default. Tvheadend forbids
it. That takes a minute to get right, and getting it wrong tells the first
person who looks that you didn't read the page they wrote for you.

## The reports did more than the code

The project where I've done more is
[headentclient](https://github.com/MikrotikExe/headentclient), an Android
app for watching Tvheadend. It's the opposite kind of project: six months
old, with a handful of contributors. I use it at home, so I notice when it
misbehaves.

One of those bugs was a black picture. It went dark when I shrank the player
into a corner of my phone, and stayed dark when I went back to full screen.
I had Claude Code trace it. Android was destroying the surface the video is
drawn on, and nothing reconnected the player to the new one. [The
fix](https://github.com/MikrotikExe/headentclient/pull/76) was 36 lines, and
with a test build on my phone the black picture was gone.

I should be plain about the split of work there. I found problems by using
the app, I tested on real hardware, and I steered. Claude did most of the
tracing and most of the typing. It also got things wrong. At least one fix
looked right, read well, and failed when I tried it, and the only reason a
maintainer never saw it is that I ran it first.

That's why the most useful paragraph in the black-picture pull request is
the one listing what I didn't know. It says I hadn't tested on a TV box, and
that I couldn't explain why my phone lost the surface when the emulator
didn't. On two earlier changes I had written that I hadn't run them on a
device at all. The maintainer merged them, and said they would check on a TV
box and a phone. They could make that call because they knew exactly what
was missing.

Five of my changes have gone in. The twenty other bug reports I filed have
probably done more good. Each one described what goes wrong and where in the
code it happens, and the maintainer answered every one with a fix they wrote
themselves, some along the lines I'd suggested and some not. In [one
case](https://github.com/MikrotikExe/headentclient/issues/65) they turned
down one obvious repair because it would break people whose account allows a
single connection. I'd never have known to think about that. If you can't
write code, this is your way in: a precise report from someone who uses the
thing every day is a real contribution, and an agent can help you get from
"it goes black sometimes" to steps that somebody else can follow.

## The same tools are burying maintainers

There is a good argument that posts like this one make things worse.

The curl project paid people for security reports for almost seven years.
Before 2025, more than 15% of them turned out to be real. In 2025 that fell
below 5%, and in January Daniel Stenberg [shut the bounty
down](https://daniel.haxx.se/blog/2026/01/26/the-end-of-the-curl-bug-bounty/),
writing that the slop takes "a serious mental toll to manage and sometimes
also a long time to debunk." A month later GitHub [let projects turn off
pull requests
entirely](https://github.com/orgs/community/discussions/187038). Its
[explanation](https://github.blog/open-source/maintainers/welcome-to-the-eternal-september-of-open-source-heres-what-we-plan-to-do-for-maintainers/)
was that open source had always been protected by "a natural, if imperfect
filter: friction." Contributing used to be annoying enough that most people
who did it cared. I'm describing how to remove the annoyance.

The same Stenberg had [written three months
earlier](https://daniel.haxx.se/blog/2025/10/10/a-new-breed-of-analyzers/)
about a researcher, Joshua Rogers, who sent curl a huge list of possible
bugs found mostly with an AI analyzer. About 50 fixes came out of the first
list alone. Stenberg was amazed by the quality. So the tool can't be what
separates the two piles. As far as I can tell, what separates them is
whether a person stood behind the report before it was sent.

I haven't been perfect at this either. Nine of my headentclient reports
landed within about half a minute, and six more followed a few hours later.
They were real bugs, and the maintainer was gracious about it, but that is
still a stack of homework dropped on someone who didn't ask for it. Next
time I'd send the two worst and wait. Reading is the expensive part now, and
I had made somebody else do it.

## Why bother

The selfish reason comes first, and it's a good one: the software I use at
home got better in the specific ways that annoyed me. Nobody had to put it
on a roadmap.

The slower reason is that an old project is one of the few places where you
can watch experienced people make decisions in public, for free, and then
have them look at your work. I've argued before that [what's scarce now is
knowing when code is wrong](/writing/knowing-when-its-wrong/). A maintainer
explaining why your reasonable idea breaks something for somebody else is
the best lesson in that I know of, and the record of it stays up with your
name on it.

I want to be careful about how much I'm claiming. I have one merged change
in Tvheadend and it fixed typos. That's a foot in the door, and I can't tell
you yet what the room is like. Next I want to fix an actual bug there, in C,
with somebody who knows that code far better than I do reading every line.
It might get turned down.

If you want to try it, pick something you already use. Read its rules, get
it to build, and send the smallest true thing you can find. Say what you
used AI for and what you didn't check. Then answer the replies yourself.

My guess is that within a couple of years most big projects will limit what
strangers can send, and a short history of small, honest, finished work will
be what gets you past the limit. You can start on that history tonight. Six
lines is enough.

---

The load-bearing sources: [Tvheadend's rules for
agents](https://github.com/tvheadend/tvheadend/blob/master/AGENTS.md) and
its [contributing
guide](https://github.com/tvheadend/tvheadend/blob/master/CONTRIBUTING.md),
Daniel Stenberg on [ending curl's bug
bounty](https://daniel.haxx.se/blog/2026/01/26/the-end-of-the-curl-bug-bounty/)
and on [the AI reports that were
good](https://daniel.haxx.se/blog/2025/10/10/a-new-breed-of-analyzers/), and
GitHub on [open source's Eternal
September](https://github.blog/open-source/maintainers/welcome-to-the-eternal-september-of-open-source-heres-what-we-plan-to-do-for-maintainers/).
