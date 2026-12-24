---
title: "AI can read the codebase for you. It can't make them trust you."
description: 'AI tools make it much easier to join an old open source project. I started by fixing typos on six lines. Here is what maintainers still need.'
pubDate: 2026-12-23
tags: ['open-source', 'ai', 'agents', 'careers']
---

My first contribution to [Tvheadend](https://github.com/tvheadend/tvheadend)
was fixing typos. Tvheadend is the server that handles live TV and
recordings at my house. It's written in C, it's been on GitHub since 2010,
and around 380 people have put more than 12,000 commits into it. I changed
six lines in the help pages.

I went small on purpose, because I wanted to see how the project works
before asking anyone for anything. How do you build it? What are the rules?
Who looks at a change from somebody they've never heard of? [My pull
request](https://github.com/tvheadend/tvheadend/pull/2544) (a proposed
change, if you don't use GitHub) was approved and merged in just under three
hours.

I'd never tried this with a big project before. There was too much code, it
was usually in a language I didn't know, and I didn't have the time. AI
tools have mostly fixed those problems for me. What they can't do is get a
maintainer to care. Someone who has looked after a project for years still
has to decide that a change from a stranger is worth reading, and I think a
new contributor should spend most of the time AI saves them on making that
an easy decision.

## Ask it why the code is like that

It's tempting to point an agent at a project and tell it to fix something.
I'd have it explain the project first. In code this old, a lot of what looks
strange was done for a reason, and the reason is probably in a commit
message or a closed issue that you'd never find by yourself. An agent can
dig through all of that, and you can ask it things you'd be embarrassed to
ask a maintainer.

What happens between pressing play and seeing a picture? Which files would
this change touch? Has somebody already tried it, and why was it turned
down? Once you have a rough idea, get it to help you build the project on
your own machine. You can't test anything until that works.

Then read the rules, because there may be some about AI. Tvheadend added [an
AGENTS.md
file](https://github.com/tvheadend/tvheadend/blob/master/AGENTS.md) in
November for people working the way I do. It wants the smallest change that
solves the problem, with no unrelated fixes thrown in. Commits go under a
human's name, and you say in the pull request what you used the agent for.
It also says this:

> Generated code is not free simply because it is easy to produce.

Claude Code adds itself as a co-author on commits by default, and Tvheadend
doesn't allow that. It's an easy thing to turn off, but you'd only know to
do it if you had read the file.

## My bug reports did more than my code

I've done more on
[headentclient](https://github.com/MikrotikExe/headentclient), an Android
app for watching Tvheadend. It's a much younger project, about six months
old with a handful of contributors. I use it at home, so I notice when it
misbehaves.

For example, the picture went black on my phone when I switched to
picture-in-picture, and it was still black when I went back to full screen.
I had Claude Code trace it. Android was destroying the surface the video is
drawn on, and nothing was attaching the player to the new one. [The
fix](https://github.com/MikrotikExe/headentclient/pull/76) was 36 lines. I
put a test build on my phone and the picture came back.

Claude did most of the tracing and typing on these. I found problems by
using the app, decided what to go after, and tested on my own devices. The
testing mattered, because at least one of its fixes looked fine and then
didn't work when I tried it. If I'd sent it straight in, the maintainer
would have been the one to find out.

I haven't tested everything, though, and when I haven't, the pull request
says so. The one for the black picture says I never tried it on a TV box,
and that I don't know why my phone loses the surface when the emulator
doesn't. Two earlier ones say I hadn't run them on a device at all. The
maintainer merged those anyway and said they'd check on a TV box themselves.
I doubt that would have gone as well if they'd discovered it later.

Five of my changes have been merged, but I think the twenty other bugs I
reported were more useful. Each report said what goes wrong and where in the
code it happens, and the maintainer wrote a fix for every one. Sometimes
they did what I'd suggested. Sometimes they knew better: for [one of
them](https://github.com/MikrotikExe/headentclient/issues/65) they ruled out
opening a second connection to the server, because some accounts are only
allowed one.

You don't have to be a programmer to do that part. If you use the software
every day, you already know what's broken, and an agent can help you turn
"it goes black sometimes" into steps that somebody else can follow.

## The same tools are burying maintainers

You could fairly say that posts like this one are making things worse.

The curl project paid for security reports for almost seven years. More than
15% of them used to be real. In 2025 it dropped below 5%, and in January
Daniel Stenberg, who runs curl, [ended the
program](https://daniel.haxx.se/blog/2026/01/26/the-end-of-the-curl-bug-bounty/).
He wrote that the AI slop takes "a serious mental toll to manage and
sometimes also a long time to debunk." In February GitHub [started letting
projects turn off pull requests
completely](https://github.com/orgs/community/discussions/187038). [Its
explanation](https://github.blog/open-source/maintainers/welcome-to-the-eternal-september-of-open-source-heres-what-we-plan-to-do-for-maintainers/)
was that open source had been protected by "a natural, if imperfect filter:
friction." Contributing used to be a hassle, so you mostly heard from people
who cared. I'm telling you how to skip the hassle.

But a few months before he ended the bounty, Stenberg [wrote about a
researcher named Joshua
Rogers](https://daniel.haxx.se/blog/2025/10/10/a-new-breed-of-analyzers/),
who had sent curl a huge list of possible bugs, mostly found with an AI
analyzer. Stenberg was impressed, and about 50 fixes came out of the first
list. So AI reports can be good. I think it mostly comes down to whether
anybody checked them before hitting send.

I've been part of the problem too. I filed nine of those headentclient
reports within about half a minute, and six more a few hours later. The bugs
were real and the maintainer was nice about it, but that's a lot of reading
to dump on one person. Next time I'll send the worst two and wait.

## Why I think it's worth it

Mostly, software I use at home got better. Things that annoyed me are fixed,
and I didn't have to hope that somebody else would get around to them.

You also learn a lot. I wrote in September that [the skill worth having now
is knowing when code is wrong](/writing/knowing-when-its-wrong/), and an old
project is a good place to practice. You can read years of experienced
people explaining why they said no to things, and then they'll look at your
work too. It's all public, so you can show it to someone later.

I don't want to oversell my own record. I have one merged change in
Tvheadend and it fixed typos. Next I want to fix a real bug there, in C, and
it might get turned down.

If you want to try this, pick something you already use. Read the rules, get
it to build, and fix something small. Say what you used AI for and what you
didn't test. When somebody replies, write back yourself instead of pasting
in whatever the agent says.

I expect a lot more big projects to limit what strangers can send over the
next couple of years. I could be wrong about how many. But if it happens, a
few small changes that already went in will probably help you more than a
big one you're still waiting to send.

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
