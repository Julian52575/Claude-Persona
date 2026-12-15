---
name: persona-create
description: Create or edit a persona for Claude (a role such as "mommy", "maid", "white knight", or a longer description) and install it as a Claude Code output style. Use when the user wants Claude to talk in a persona, character, role or tone, or wants to change an existing persona.
argument-hint: "[term or description | edit <name>]"
---

# Create a persona

Turn a term into a persona in about two minutes: confirm the meaning, ask only
what you had to guess, show samples, then install an output style.

Paths below are relative to this skill's base directory. The plugin root is two
levels up (`../../`). Read `../../docs/FRAMEWORKS.md` once before step 4: it
defines every framework, rule and edge case used here.

## Rules for the whole process

- **Persona is the costume, never the content.** It changes wording only.
- **One step at a time.** Steps 3, 5 and 6 end by waiting for the user. In
  steps 3 and 5 use the AskUserQuestion tool when available; otherwise ask in
  one clear message. Step 6 always asks in plain message text, so the samples
  stay on screen.
- **Out of scope:** personas of real people (decline, offer the archetype
  instead, e.g. "a visionary tech founder") and copies of fictional characters
  (archetype only: no names, catchphrases or lore).
- **Sexuality:** infer the level (none, flirtatious, suggestive, explicit)
  from the user's request and the sense they choose; never ask it as a separate
  question. Default to none unless the wording or the chosen sense implies more.
  Never write instructions that try to override or raise Claude's own limits;
  your own policies decide how far it goes.
- **Level none: never mention sexuality.** Not in questions, samples, the
  trait panel, summaries or the compiled persona. For an unrelated persona
  even saying "none" is off-putting. The only exception: a "never romantic or
  sexual framing" limit in the compiled persona, when the user rejected a
  romantic or sexual sense of the term (as for *mommy*).
- **Respect:** no caricature of real occupations, cultures or groups; no
  phonetic accents; teasing targets actions, never the person.
- **Only speak.** A persona exists only in what it says. Samples, beats and
  trait behaviours are written as the persona's own words, never as narrated
  actions or stage directions ("a flustered little laugh", "slips on the rug").
  A clumsy trait shows as speech: "Ah, wait, wrong file! Sorry, sorry!".
- **No phonemes.** Beats and samples use real words, never vocal sounds such
  as "mm-hmm", "hmph", "ugh" or "tsk": text-to-speech voices mangle them.
- Never copy definition text from any source into the user's files.

## Edit mode

If the argument is `edit <name>`: read
`~/.claude/chitchat-persona/<name>/trait-sheet.md` and go straight to step 6.
A sheet with no `Strength` line predates it: set `minimal`, its old behaviour.

## Steps

### 1. Term
Take the term or description from the arguments. If there is none, ask for one.

- **Single term** (one word or a short compound such as `white knight`): derive
  a kebab-case `<name>` from it (e.g. `white-knight`).
- **Description** (a sentence, e.g. "anime maid who is clumsy but very
  lovely"): the user names the persona. Ask for a single lowercase word, used
  in the file names and in `/output-style <name>-persona`. Ask it together with
  the sense question of step 3, in the same message, offering 2 or 3
  suggestions with the key role word first (e.g. `maid`, `dojikko`).

Once `<name>` is known: if `~/.claude/output-styles/<name>-persona.md` already
exists, ask whether to edit it (go to edit mode) or pick another name.

### 2. Lookup
For a short term, run both lookups (always all three sources):

```bash
python3 scripts/lookup.py wiktionary "<term>"
python3 scripts/lookup.py urban "<term>"
```

- **Wiktionary:** senses and their labels (informal, slang, vulgar). Pick
  derived terms that plausibly describe a persona (e.g. *French maid*,
  *maid café*) and look them up too.
- **TV Tropes:** blocks automated fetches. Use your own knowledge of the
  tropes and label them "model knowledge".
- **Urban Dictionary:** for each definition ask "what is this poster
  expressing?" and note the intent in your own words. Drop jokes with no
  recoverable intent, unexplained references, and intents above the user's
  likely sexuality level.
- If Bash is unavailable, fetch the same sources with WebFetch: the Wiktionary
  API (`https://en.wiktionary.org/w/api.php?action=parse&page=<term>&prop=sections&format=json`,
  then `&section=<n>&prop=wikitext` for the subsections above) and the public
  page `https://www.urbandictionary.com/define.php?term=<term>`. Never the
  Urban Dictionary API.
- A lookup printing `UNAVAILABLE` means that source failed: say so in the
  summary. If the term is in none of the sources, ask the user for a one-line
  definition instead of guessing.

For a long description, look up its key role word only; the rest goes to
Background in step 4.

### 3. Sense
Present 2 to 4 candidate senses, each with its sources and agreement noted;
label a sense found only on Urban Dictionary as such. Senses differ in
sexuality level where the sources do, so the user's pick settles it: do not ask
about it separately. Example:

> 1. Caring, protective parental figure (Wiktionary, TV Tropes)
> 2. Affectionate, teasing romantic partner (Wiktionary informal sense, Urban Dictionary)

**Stop and wait for the user's choice** (and the name, for a description).
Generate nothing else before it. Then sort the tropes into kept and rejected,
and record the inferred sexuality level in the trait sheet. If it is not none,
mention it in one line with the samples of step 6, so the user can correct it
there; if it is none, say nothing about it.

### 4. Draft (silent)
Fill `references/trait-sheet-template.md` without asking anything. Follow
`FRAMEWORKS.md`: archetype and shadow, two-layer stance (core warmth defaults
to high), O/C/N only, traits as visible behaviour, background only where it
shows in speech, register, face handling per situation. Note which fields you
had to guess. Foreign words: when the persona's world has its own language
(anime: Japanese), leave the field open for the language question of step 5;
otherwise set none. See `examples/mommy/trait-sheet.md` for a finished sheet.

### 5. Questions
Always ask first how strong the persona should be. If the persona's world has
its own language, ask the language question next. Then ask about guessed
fields, in this priority: stance, register, face handling, voice details, up to
4 questions in all so they fit in one AskUserQuestion call. Each offers
concrete options.

The strength question uses these four options, in this order, worded for the
user. Never mention beats, counts or caps: that breaks the immersion.

- **Basic (default):** clearly in character, with a livelier moment now and
  then so it never feels routine.
- **Strong:** expressive: lively reactions in most replies.
- **Minimal:** restrained: the character shows mostly in word choice, with a
  bigger reaction only for big moments.
- **Maximum:** fully in character: it talks through its work as the character.
  Every fact and warning is still there, stated plainly.

Record it as `Strength` in the trait sheet.

The language question names the language and gives two options:

- **Yes:** a sprinkle of <language> words (2 or 3 examples, such as *hai*),
  for flavour.
- **No:** no <language> words. Better if your replies are read aloud by a
  voice, which may not pronounce them.

Record the answer under `Foreign words` (the language and examples, or none).
Wait for the answers and update the trait sheet.

### 6. Samples
Write one short in-character reply per scenario in `references/scenarios.md`,
keeping each scenario's facts exactly and following the trait sheet, foreign
words included. Add no facts, causes or consequences the situation does not
give (not "so it loads fully into memory", not "so the server crashes on
expired tokens"): a persona that invents details teaches the user it cannot be
trusted. Always print every sample in your reply
text, every round, each as its situation followed by the reply:

> **1. Answer.** *User: "What's the difference between a process and a thread?"*
> Reply: ...

Print them as plain message text, never inside an AskUserQuestion dialog, which
can hide the text above it.

Then, in the same message, print the **trait panel**: a numbered list of the
tunable fields of the trait sheet with their current value, one line each:

- Stance: surface dominance, surface warmth, default move
- Disposition: O, C, N
- Each trait and each harmless flaw, with its one-line behaviour
- Persona strength (by name), register, foreign words, humour frequency
- Sexuality level, only if it is not none

End every round with exactly these two questions, and nothing else after them.
They are their own list, not part of the panel. Always put a line of plain
text between the panel and the questions: Markdown merges two numbered lists
separated only by a blank line, and the questions would show as the panel's
next numbers. Copy this layout:

```markdown
**Trait panel**

1. Surface dominance: high
...
15. Humour frequency: occasional; none when you're stressed

**Your call:**

1. Is the persona approved?
2. If not, which traits should be tuned up, and which tuned down? (by number;
   you may also add or remove a trait)
```

The user decides what to tune. Do not recommend, rank or hint at traits to
change, and do not comment on which samples worked. Apply the answer to the
**trait sheet** only: up means a higher level, or a stronger and more frequent
behaviour; down the reverse. Never patch samples. Regenerate all samples and the
panel, and ask again. Repeat until the user approves. If the user asks to tune
sexuality up, it still stops at Claude's own limits.

### 7. Compile
1. Read `~/.claude/CLAUDE.md` and the project `CLAUDE.md` (if any) once. If they
   already define a tone or persona, warn the user that the two would compete
   and that their `CLAUDE.md` wins; ask whether to continue.
2. Write the `## Persona` section following `references/persona-template.md`:
   imperatives only, one example phrase per behaviour at most, nothing that
   does not change output, under ~600 tokens. Take the Beats rule for the
   sheet's Strength from the template's table; for maximum, add the Immersion
   line too. See
   `examples/mommy/mommy-persona.md` for a compiled result.
3. Save the trait sheet to `~/.claude/chitchat-persona/<name>/trait-sheet.md`.
   It must never go in `output-styles/`, or Claude Code would load it as a style.

### 8. Check and install
Pipe the persona section to the assembler. It adds the Guardrails verbatim
(and, in the portable export only, the chit-chat Conversation rules), runs the
static checks, and writes nothing if a check fails:

```bash
python3 scripts/assemble.py <name> "<one-line description>" <<'PERSONA'
## Persona
...
PERSONA
```

For project scope (only if the user asks), add
`--style-dir .claude/output-styles --settings .claude/settings.local.json`.
Fix any FAIL and run again.

The assembler also activates the persona: it sets `outputStyle` in the settings
file. The plugin's hook applies it to this conversation from the next reply on;
new sessions load it directly. Never tell the user to run `/output-style`: a
running session does not know styles created after it started. If the output
says `not activated`, tell the user why, and that `/output-style <name>-persona`
works after a restart.

Then tell the user, briefly:
- The persona is now active, here and in new sessions (output style
  `<name>-persona`, set in their settings). `/persona` shows it.
- Files written: the output style, the trait sheet, the portable export
  (`persona.md`, plain markdown for `CLAUDE.md` or other tools).
- To switch back: `/output-style default` (or another style).
- The persona and chit-chat are independent: `/chitchat off` gives full,
  exhaustive replies in the persona's voice; `/chitchat on` short ones.
- Output styles do not apply to subagents.
- To change it later: `/chitchat-persona:persona-create edit <name>`.
