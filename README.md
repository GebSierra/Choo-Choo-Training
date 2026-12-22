# Choo Choo Training

A reading app for ages 4 to 6 that a grown-up and a child use together, about ten minutes a day. The child sees letters, words and trains. The grown-up sees a short line of what to say.

## Start here (for a grown-up)

1. Sit side by side with the phone between you.
2. Say the **bold words** in the strip under the picture. Do what the plain words say.
3. **mmm** means hold the sound. **t-** means quick, never "tuh". **aaa** is the a in apple. **ay** is the a in cake. ([All the spellings](docs/DIRECT-INSTRUCTION.md#how-sounds-are-written))
4. If your child is wrong or stuck, tap **Missed?** and say those lines. When your child says it alone, tap **Done** and go on.
5. Do one lesson a day and stop while it is still fun.

## How a lesson teaches

The lessons follow direct instruction: tell clearly, practice together, let the child do it alone, and fix a mistake right away.

| The strip says | When | What happens |
| --- | --- | --- |
| **My turn, Together, Your turn** | Something new | You say it, you both say it, your child says it alone |
| **Ask, Then, If right** | Something taught before | Your child tries first, with no help. Then you say what was right |
| **Missed?** (a button) | A wrong answer, or none | Tell it, say it together, ask again. It always ends with your child's try |

The strip sits **under** the activity and never covers the letter or picture. It holds two to four short lines:

<img src="docs/screenshots/strip/new-sound.png" width="250" alt="New Sound: the letter m stays in view, with the lines My turn, Together, Your turn below it"> <img src="docs/screenshots/strip/missed.png" width="250" alt="The same screen after Missed? is tapped: the correction, in the same place">

| The strip | You say or do |
| --- | --- |
| My turn | Point. **"mmm."** |
| Together | **"With me: mmm."** |
| Your turn | **"Slide. What sound?"** |

**Bold words in quotes** are said out loud, plain text is something to do, and (parentheses) are for you only: the answer to listen for, or how to say it. The rules for writing these lines are in [docs/DIRECT-INSTRUCTION.md](docs/DIRECT-INSTRUCTION.md).

## What is in it

- **57 lessons in 7 worlds** are built, from the first sound (mmm) to silent e (cap, cape), with 7 stories, Review Stops and Tricky Sounds stops along the way.
- **The grown-up is the teacher.** The app never listens and never asks for the microphone. Letter sounds play from recorded clips, only when a speaker is tapped. A word or sentence with no recording may be read by the phone's own voice, also only on a tap; a letter sound never is.
- **Static files only.** No build step and no runtime dependencies. It installs on a phone and works offline.

## Install on an Android phone

1. Open https://app.choochootraining.com/ in Chrome or Edge.
2. Chrome: menu (three dots), Add to Home screen, Install. Edge: menu, Add to phone, Install.
3. Open it from the new icon: it runs full screen. It works offline after the first visit.
4. First time: tap Start on the welcome card. That tap also lets the phone speak.

## Reset progress

On the Home screen, press and hold **Grownups** (top left) for 2 seconds, then "Start over". It keeps your settings and your child's figure. Grownups can also unlock any lesson.

# For developers

## Where it runs

The app is at https://app.choochootraining.com/ and is served by GitHub Pages from `main`, so **a push to `main` is a release**. The recording studio is at https://app.choochootraining.com/tools/studio.html. The marketing website, choochootraining.com, is a separate project ([docs/DOMAIN-MOVE.md](docs/DOMAIN-MOVE.md)).

## Documents

| Read this | For |
| --- | --- |
| [docs/CURRICULUM.md](docs/CURRICULUM.md) | What is taught, in what order, and the research |
| [docs/DIRECT-INSTRUCTION.md](docs/DIRECT-INSTRUCTION.md) | How the grown-up's lines are written |
| [docs/DEVELOPING.md](docs/DEVELOPING.md) | Running, testing, changing and releasing it |
| [docs/OWNER-TODO.md](docs/OWNER-TODO.md) | What only the owner can do |
| [docs/NEXT.md](docs/NEXT.md) | Handoff and roadmap |
| [docs/RECORDING.md](docs/RECORDING.md) | Recording the letter sounds in your own voice |
| [docs/BACKEND.md](docs/BACKEND.md) | Accounts (Supabase) |
| [docs/DECISIONS.md](docs/DECISIONS.md) | The full build history and why things are the way they are |

## Attribution

Private personal build. Contains material from Mentava and Reading.com. Not for publication or sale without their permission.

Letter sound clips are derived from Wikipedia's IPA vowel and consonant chart recordings, CC BY-SA 3.0, obtained via github.com/joshstephenson/PhoneticFlashCards, trimmed and loudness-normalized.

Fonts: Nunito (SIL Open Font License), self-hosted. Andika by SIL International, SIL Open Font License 1.1 (`assets/fonts/ANDIKA-OFL.txt`), used only inside the storybook. Pictures for the sound "a": Mentava's "Alphabet Sounds" (see the private-use notice above).
