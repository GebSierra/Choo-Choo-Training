# Direct instruction in Choo Choo Training

How the grown-up's lines are written, and why. The lines live in `js/coach.js`; `node test/coach.mjs` checks the form of every one.

"Direct instruction" here means the teaching method (explicit, scripted, with immediate correction). Choo Choo Training is not the published Direct Instruction program by Engelmann and colleagues and has not been tested against it.

## Where the lines go

The first rule: the grown-up's lines never cover the letter or picture.

- They sit in a strip **under** the activity, about 115 px tall on a phone, always in the same place.
- Two to four short lines. Nothing pops up, opens over the screen or closes on a timer.
- "Missed?" swaps the correction into the same strip. "Done" returns.
- Anything longer is read **before** the activity: "For you, before you start" on the lesson page, or a one-time tip that shows in the strip until "OK".

## The principles, and where they show

| Principle | In the app |
| --- | --- |
| Say exactly what to say | Words in bold quotes are said out loud, word for word |
| Model, lead, test | Something new goes My turn, Together, Your turn |
| Test first on what was taught | Everything else starts with Ask. No hint comes before the child's try (two games say a word first: word building names the word to make, and Station Board says its word, then asks for one letter) |
| Correct right away, and completely | Every correction is three lines: If missed (tell it), Together ("With me"), Your turn |
| Review old sounds along with new ones | Letter Review asks the sounds taught 1, 2, 4 and 9 lessons ago, so each one returns at growing gaps |
| Test again later | In Letter Review, Saying Sounds and Ticket Check, an item the child missed comes back once at the end |
| Same words for the same job | "What sound?", "First sound?", "Sound it out." and "Say it fast." keep their meaning in every lesson |
| One new thing at a time | One new sound, ending or pattern in a lesson, and sometimes a heart word or two beside it. When it comes in versions (st and ft; cats and dogs; me, go and hi), New Sound shows each version before it is asked |
| Show blending more than once | In lessons 2 to 6 the grown-up shows the first two words. Later, the first word with a new blend or silent e is shown too |
| Mastery before moving on | Ticket Check asks today's sound, then the two older sounds that have waited longest, then gives a word to read aloud that the lesson has not shown, so it is read and not remembered (some lessons have no spare word, mostly the first ones and v, z, qu, ff and wh; they use one the child has practiced). The end of a lesson asks "Did your child get it?" and says what yes means: today's sound and the last word were right. If not, tap "Not yet" and repeat the lesson tomorrow |
| Praise what was right | "If right" repeats the answer: "Yes, mmm!", not "Good job" |

## How sounds are written

| Written | Say |
| --- | --- |
| mmm, sss, aaa | Hold the sound |
| t-, p-, k-, b-, d-, g-, j-, h-, w-, y- | Short and quick, never "tuh" |
| nng, nk- | Hum through your nose, as in ring; then a quick k, as in pink |
| ks-, kw- | x as in fox, qu as in queen |
| ssst-, bl-, kr-, nnnd- | Two letters said close together, with no uh between them |
| mmmaaat- | Slide the sounds together with no gap |
| shhh, ch-, th- | Two letters, one sound (ship, chip, thin) |
| thhh | The buzzing th, as in this |
| aaa, ehh, iii, ahh, uuu | Short vowels: apple, egg, igloo, octopus, umbrella |
| ay, ee, eye, oh, yoo, oo | Long vowels, written the way they sound: cake, me, kite, bone, cube, tube |
| ing, iz, id | A word ending: jumping, boxes, landed |

## Writing a line

1. Use one of the two shapes: `My turn / Together / Your turn`, or `Ask / Then / If right`.
2. Put words to say in `"double quotes"`. Use double quotes for nothing else.
3. Put a button in `[brackets]` and the answer in `(parentheses)`.
4. Name the word that is on the screen now, never a fixed example.
5. Write a correction as three lines: `If missed` tells it, `Together` says it with the child, `Your turn` asks again.
6. If it does not fit, cut words. Do not make the strip taller. (A handful of the longest corrections, such as smash, are drawn slightly smaller.)

`test/coach.mjs` enforces the shape and the length. It also checks facts: a word said to start with a sound does start with it, a Station Board word holds the sound it asks for, Ticket Check has only one right card, and, once 15 sounds are taught, Ticket Check never repeats an older sound within five lessons. Other phonics still needs a person to read it: `node test/coach.mjs --print`. `test/script.mjs` measures the lines on a 360 px phone and checks that the strip never touches the activity.

## Before and after

| Activity | Before | Now |
| --- | --- | --- |
| New Sound | I do: say mmm. We do: slide a finger under the letter and say it together. You do: your child slides under the letter and says it alone. | My turn: Point. "mmm." / Together: "With me: mmm." / Your turn: "Slide. What sound?" |
| Watch My Mouth | It helps your child to see someone else make the sound. Put a finger at the side of your mouth (this draws their eyes to your mouth) and ask your child to look at your mouth. Make the sound, then have them say it after you. | My turn: "Watch me. mmm." / Together: "With me: mmm." / Your turn: Point to the letter. "What sound?" |
| Letter Review | Ask your child to say the sound of this letter. Your child can slide a finger under it. If they are stuck, say the sound together. Still stuck? Say it yourself, then have your child say it after you. | Ask: "Slide. What sound?" (mmm) / If right: "Yes, mmm!" |
| Saying Sounds | Let your child try first: your child slides a finger under the word and says it. Tap the word to show it. If they are stuck, sound it out together. Still stuck? Say it yourself, then have your child say it after you. (Smooth and joined: mmmaaat-. Then fast: mat.) | Ask: "Sound it out." (mmmaaat-) / Then: "Say it fast." (mat) / If right: "Yes, mat!" |
| Clap, Split, Glue | A paragraph that used "nap-kin" as its example whatever the word was | Ask: "Clap sunset." (sun, set) / Then: "Tap where it splits." / If right: "Yes, sun, set!" |
| If the child misses | "say the sound together" (and stop) | If missed: "This says mmm." / Together: "With me: mmm." / Your turn: "Find mmm." For a word: "mmmaaat-. mat." / "With me: mmmaaat-. mat." / "Sound it out." "Say it fast." |

## Known gaps

- **Heart words** are not in Letter Review yet. They return in stories and phrases.
- **The games** do not bring a missed item back at the end.
- **Short o and short a** (ahh, aaa) are close for some speakers. The key word is shown beside them where a word is sounded out, unless the word is long and the line has no room (shop, stop, frost).
- **ma** in lessons 2 and 3 is sounded out with the a of apple, though many people say "mah".
- **Word building names the new word** ("Tap a car to make cape."), so it is spelling, not reading. The child reads the first word without help, and reads the new one back.

- **Several blends at once**: some blend lessons teach three or four pairs of one family together (sn, sw, sm, sl).
- **Most pictures have their word under them**, so a child who knows the letter can use it in a "starts with" question.
- **Ticket Check** mostly asks the child to pick today's letter or picture, which is easier than saying the sound. Lessons 1 and 2 also ask "What sound?".
- **Practicing Words** still sorts pictures by first sound in the late lessons, which is below the level of a child reading napkin.
- **Watch My Mouth** in the later lessons is copying, not a test: the child says the word after the grown-up.

A person should read new lines for things the tests cannot see: soft and hard g and c, whether -s says sss or zzz, whether -ed says t- or d-, the two th sounds, and parts that are not real words.

## Left as it was

- **The placement check** is an assessment, so it gives no help and no corrections.
- **The developer previews** keep their own older text.
- **The stories** have no strip: the page itself is what the grown-up reads.
