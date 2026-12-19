# Kumobeat

Music that composes itself as it plays, and lets you steer. Press Play and it drives through tracks in forty-five styles, from house
and reggaeton to Motown, jigs and nocturnes; say what you like and it learns. It runs in a browser.

Every note is composed by the code here, from rules about rhythm, harmony, phrasing and how songs tell a story. No model
writes the music and no songs are sampled. The instruments are synthesised, recorded, or small models of an instrument's tone learned from
free recordings ([credits](public/credits.html)).

It was made by somebody who isn't particularly musical, listening and saying what they heard, with Claude writing the code. That is
the interesting part, and why this file exists: **what would somebody who *is* musical make of it, directing their own Claude?**

> **Open, with credit.** Kumobeat © 2026 Dobney Research is free software under the [GNU Affero General Public License](LICENSE),
> version 3 or later, with two additional terms: keep the credit (*"Based on Kumobeat by Dobney Research (dobneyresearch.com/kumobeat)"*)
> and mark your version as changed. Share a changed version, or run one where others can use it, and offer its source under the same
> licence, so others can experiment in turn. The music you make is yours; the recorded sounds have their own licences, and the drum kit's
> is share-alike (see the [credits](public/credits.html)). [The terms in plain words](NOTICE.md).

## Hear it

Play it in a browser at [dobneyresearch.com/kumobeat](https://dobneyresearch.com/kumobeat/), or run your own copy of the source from
[github.com/dobneyresearch/kumobeat](https://github.com/dobneyresearch/kumobeat):

You need [Node](https://nodejs.org) (made with version 24) and Firefox.

```
npm install
npm run dev
```

Open http://localhost:5180/ and press Play. `npm test` runs the unit tests (about a minute). The browser checks were written for Linux with
Firefox as a snap. To try it on a phone on the same network, `npm run phone` (it needs a certificate in `private/cert/`: see STATUS).

## Take it on your own journey

Open the folder in Claude Code. [CLAUDE.md](CLAUDE.md) tells Claude how the project works, which rules to keep and which are only the author's
taste, yours to overturn. You don't need to read the code. Things worth saying first:

- *"Read STATUS.md and DIRECTIONS.md and tell me where this is and what's weakest musically."*
- *"Play me (in the lab) six pieces of the style you think is worst. I'll tell you why."*
- *"The bass in Motown doesn't lead into the chords. Show me what it plays into each chorus, and then fix it."*
- *"Add a style: highlife. Ask me about the guitar parts before you write anything."*

Claude can't hear. It can measure, and it can be told. The way that has worked: say what you hear in your own words, have it measured, make one
change, listen to the old and the new without knowing which is which, and write down what you decided.

### Good first journeys

| Journey | What it touches |
|---|---|
| **A style you know from the inside.** | One recipe and three small entries, described in CLAUDE.md; then its own rhythms, groove and players |
| **The tune.** Hooks people would hum: the critic marks faults and can't yet tell a good tune from a plain one | `critic.ts`, `players.ts`, `feels.ts` |
| **Harmony and bass.** Voice-leading, cadences, a bass that goes somewhere, a middle eight | `harmony.ts`, `players.ts`, the recipes |
| **Song form.** Find the strongest part, open on it, strip back to it; phrases and bars of odd lengths | `story.ts`, `forms.ts`, `plan.ts` |
| **The sound of a player.** A real saxophonist's phrasing, a drummer's touch, a singer's words | `src/sound/instruments/` |
| **The singing voice.** Synthesised, with no recorded singers: consonants made in the mouth, English words with clusters, a voice that sounds like a person rather than an instrument | `voice.ts`, `sung.worklet.ts`, `english.ts`; LEADS 22-23, `/lab/voice-layers.html` |
| **Other metres and tunings.** Four-four, three-four and six-eight so far, all in equal temperament | `triple.ts`, `src/theory/` |
| **Another way in.** The steering, the road, the photo to a style, dancers, runners, a classroom | `src/main.ts`, `src/ui/`, `src/app/` |

Known weak places, honestly: organic leads still sound least real; the leads are quiet in some dance styles; the critic has never been
tested against an ear; much of the latest work hasn't been heard by anybody. STATUS.md has the list.

### Keep a log

Begin a section of your own at the top of [DIRECTIONS.md](DIRECTIONS.md): what you wanted, in your words, what was tried, what you heard.
The reasons travel better than the code; somebody else's Claude can pick up both.

### Passing things between branches (an idea, not yet built)

A style is already nearly one file, and *Copy settings* in Advanced gives a listener's balances and tempos by style as text. Loading someone
else's style or settings would be the next step.

## The documents

[STATUS](STATUS.md): where it is · [DIRECTIONS](DIRECTIONS.md): the ideas · [DECISIONS](DECISIONS.md): what was settled, and why ·
[ARCHITECTURE](ARCHITECTURE.md) · [BUILD_STEPS](BUILD_STEPS.md) · [LEADS](LEADS.md): the lead sound · [DESIGN_PLAN](DESIGN_PLAN.md): the first plan
