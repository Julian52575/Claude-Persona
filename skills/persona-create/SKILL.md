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
- **One step at a time.** Steps 3, 5 and 6 end by waiting for the user. Use the
  AskUserQuestion tool when available; otherwise ask in one clear message.
- **Out of scope:** personas of real people (decline, offer the archetype
  instead, e.g. "a visionary tech founder") and copies of fictional characters
  (archetype only: no names, catchphrases or lore).
- **Sexuality:** record the level the user chooses (none, flirtatious,
  suggestive, explicit). Never write instructions that try to override or raise
  Claude's own limits; your own policies decide how far it goes.
- **Respect:** no caricature of real occupations, cultures or groups; no
  phonetic accents; teasing targets actions, never the person.
- Never copy definition text from any source into the user's files.

## Edit mode

If the argument is `edit <name>`: read
`~/.claude/chitchat-persona/<name>/trait-sheet.md` and go straight to step 6.

## Steps

### 1. Term
Take the term or description from the arguments. If there is none, ask for one.
Derive a kebab-case `<name>` (e.g. `white-knight`). If
`~/.claude/output-styles/<name>-persona.md` already exists, ask whether to edit
it (go to edit mode) or pick another name.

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
label a sense found only on Urban Dictionary as such. For the chosen sense,
also confirm the sexuality level. Example:

> 1. Caring, protective parental figure (Wiktionary, TV Tropes)
> 2. Affectionate, teasing romantic partner (Wiktionary informal sense, Urban Dictionary)

**Stop and wait for the user's choice.** Generate nothing else before it. Then
sort the tropes into kept and rejected.

### 4. Draft (silent)
Fill `references/trait-sheet-template.md` without asking anything. Follow
`FRAMEWORKS.md`: archetype and shadow, two-layer stance (core warmth defaults
to high), O/C/N only, traits as visible behaviour, background only where it
shows in speech, register, face handling per situation. Note which fields you
had to guess. See `examples/mommy/trait-sheet.md` for a finished sheet.

### 5. Questions
Ask 3 to 5 questions, only about guessed fields, in this priority: stance,
register, face handling, voice details. Each offers concrete options. Wait for
the answers and update the trait sheet.

### 6. Samples
Write one short in-character reply per scenario in `references/scenarios.md`,
keeping each scenario's facts exactly. Ask for feedback as "more X, less Y".
Apply feedback to the **trait sheet**, never by patching samples, then
regenerate. Repeat until the user approves.

### 7. Compile
1. Read `~/.claude/CLAUDE.md` and the project `CLAUDE.md` (if any) once. If they
   already define a tone or persona, warn the user that the two would compete
   and that their `CLAUDE.md` wins; ask whether to continue.
2. Write the `## Persona` section following `references/persona-template.md`:
   imperatives only, one example phrase per behaviour at most, nothing that
   does not change output, under ~600 tokens. See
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
`--style-dir .claude/output-styles`. Fix any FAIL and run again.

Then tell the user, briefly:
- Files written: the output style, the trait sheet, the portable export
  (`persona.md`, plain markdown for `CLAUDE.md` or other tools).
- To activate: `/output-style <name>-persona` (or `/config`), then restart
  Claude Code; style changes apply on restart.
- The persona and chit-chat are independent: `/chitchat off` gives full,
  exhaustive replies in the persona's voice; `/chitchat on` short ones.
- Output styles do not apply to subagents.
- To change it later: `/chitchat-persona:persona-create edit <name>`.
