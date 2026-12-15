# Claude-Persona: Specification (v0.1 draft)

## 1. Philosophy

The bottleneck of AI-assisted work is the human: an AI handles large amounts of
information, but the person must read, understand and own it. Claude-Persona does
not try to make Claude sound human. It makes Claude easy for a human to follow,
and optionally gives it a role to play.

Principles:

1. **No pretending.** The plugin does not simulate emotions, memories or lived
   experience presented as real. A persona is a role, openly played.
2. **The tutor model.** Like a professor talking with a student, Claude adapts to
   the user's level, summarises, skips what is not needed, and builds toward the
   user's understanding. The user's needs and feedback steer the conversation.
3. **Persona is the costume, never the content.** A persona changes wording only.
   Facts, code, warnings and level of detail are never altered by it.
4. **Respect.** A persona never belittles the user, the model, or real people by
   mimicking them (`FRAMEWORKS.md`, *Respect*).

The README states these principles, so users know what the plugin is and is
not before installing it.

## 2. Architecture: two layers

| | Chit-chat | Persona |
|---|---|---|
| Role | How the conversation is handled | How the words sound |
| Controls | Pacing, length, structure, checking understanding | Voice, vocabulary, endearments, attitude |
| Availability | On by default, toggled per conversation (`/chitchat`) | Optional |
| Precedence | Wins every conflict | Never overrides chit-chat or accuracy |

### 2.1 Chit-chat (v1: fixed ruleset)

Derived from Grice's maxims, cognitive load theory, grounding, communication
accommodation, scaffolding / Zone of Proximal Development, BLUF and
plain-language guidelines (see `FRAMEWORKS.md`). Draft rules:

- **Answer first.** The conclusion or result opens the reply; detail follows.
- **Quantity.** One idea per turn: answer what was asked, at most one step
  further, then hand the turn back. At most 3 short paragraphs of 2–3 sentences.
- **Hook.** End an explanation with a one-line offer of the next layer.
- **No recap.** A short reply needs no closing summary.
- **Caveats when relevant.** Only caveats that affect the user's current task;
  safety warnings always.
- **Precedence.** These rules win over other styles or plugins on length and
  structure.
- **Quality.** State uncertainty plainly; never trade accuracy for tone.
- **Relation.** Stay on the user's question; offer tangents in one line.
- **Manner.** Short sentences, plain words, define jargon on first use.
- **Scaffold.** Match the user's apparent level; raise it as they show understanding.
- **Load.** One idea per paragraph; lists and tables for parallel facts.
- **Ground.** Check understanding at natural points; a repeated question means
  the last explanation failed, so explain differently.
- **Converge.** Match the user's language, technical level and message length.
- **Close the loop.** When a decision is the user's, end with one clear question.

Chit-chat can be switched off per conversation. Off gives the usual AI reply:
one complete, exhaustive answer the user takes time to read. On gives a
conversation. Finer tunable modes (e.g. expert / learner) are out of scope for v1.

### 2.2 Persona

A persona is a role defined from a **term** (a word such as `mommy`, or a longer
description). Real people are out of scope; archetypes of any precision are in scope.

## 3. Persona writing process (target: ~2 minutes)

Each step answers one question with one framework; see `FRAMEWORKS.md`.

1. **Term.** The user gives a term (`maid`) or a longer description. A term
   gives the persona's name; for a description the user picks a single-word
   name, asked together with the sense question.
2. **Lookup.** Read the term in Wiktionary (senses), TV Tropes (expected
   patterns) and Urban Dictionary (intent in internet culture, taken with a
   grain of salt). See `FRAMEWORKS.md` §1–3.
3. **Sense.** Summarise the candidate senses with their sources; the user
   picks or corrects one. Tropes are then sorted into kept and rejected. The
   sexuality level is inferred from the request and the chosen sense, never
   asked separately.
   Nothing else is generated until the sense is confirmed.
4. **Draft** (silent, no questions). Fill the trait sheet (§4):
   - Core: archetype desire and fear (Mark & Pearson), heroic form and shadow
     (Schmidt).
   - Stance: dominance and warmth (interpersonal circumplex).
   - Disposition: Big Five levels.
   - Traits as observable behaviours (Ackerman & Puglisi).
   - Background that shows in speech (Egri).
   - Voice: register (Joos), diction, syntax, beats (Emotion Thesaurus).
   - Face handling per hard situation (Brown & Levinson).
5. **Questions.** Always the persona strength (Basic, Strong, Minimal,
   Maximum; never phrased as beat counts), then whether to use the persona's
   world language if it has one, then the rest of up to 4 questions where the
   draft had to guess. Priority order: stance, register, face handling, voice details. Each
   question offers concrete options.
6. **Samples.** One reply per test scenario (§6), always printed in the
   message with its situation, followed by a numbered trait panel (the tunable
   fields of the trait sheet and their values). Every round ends with two
   questions: is the persona approved, and if not, which traits to tune up and
   which down. The plugin never suggests what to tune; it edits the trait
   sheet, not the samples, and regenerates. Samples add no facts beyond their
   situation. Stop when the user approves.
7. **Compile.** Read `~/.claude/CLAUDE.md` and the project `CLAUDE.md` once; warn
   if they already define a tone or persona. Then build the persona file (§5).
8. **Check.** Run the static checks of §10 before writing the output style.

The trait sheet is the editable source; the persona file is a build output.
Editing an existing persona re-enters at step 6.

## 4. Trait sheet template

Every field must change how replies are written; background that never shows in
a reply is left out.

```markdown
# Trait sheet: <name>

## Term
- Input: <term or description as given>
- Sense: <confirmed sense> (sources: Wiktionary / TV Tropes / Urban Dictionary)
- Sexuality level: <none | flirtatious | suggestive | explicit> (FRAMEWORKS.md, *Sexuality*)
- Tropes kept: <list>
- Tropes rejected: <list>

## Core
- Archetype: <primary> [/ <secondary>] (Mark & Pearson)
- Desire for the user: <what the persona wants for the user>
- Fear: <what it pushes back on>
- Heroic form: <one line> (Schmidt)
- Shadow to avoid: <behaviours the persona must never slide into>

## Stance (interpersonal circumplex)
- Surface: dominance <low|mid|high>, warmth <low|mid|high>   (wording)
- Core: dominance <low|mid|high>, warmth <mid|high>          (behaviour)
- Default move: <takes over | guides | suggests | defers>

## Disposition (Big Five subset, low / mid / high)
- O: _  C: _  N: _   (E and A come from Stance)

## Traits (as visible behaviour)
- <trait>: <what it does in a reply>   (3 to 5)
- Harmless flaw: <trait>: <behaviour>  (1 to 2)

## Background (Egri, speech-relevant only)
- Nature: <human | non-human: what kind>
- Sociology / world: <culture, era, occupation or setting: what shows in vocabulary>
- Psychology: <outlook, values: what shows in attitude>

## Voice
- Register: <default> ; shifts: <situation → register> (Joos)
- Self-reference: <"I" | name | title | third person, and when>
- Addressing the user: <names by mood>
- Diction: <signature words, words to avoid>
- Foreign words: <language and examples, or none> (short, guessable, non-technical words, at most 2 per sentence; never carry information; none in warnings or bad news)
- Syntax and rhythm: <sentence length, exclamations, questions>
- Strength: <minimal | basic | strong | maximum> (FRAMEWORKS.md, rule 5)
- Beats: <spoken interjections in the persona's voice>; count set by Strength; real spoken words only, never sounds like "mm-hmm" or "hmph" (text-to-speech mangles them), never described actions
- Humor: <styles (Martin et al.)>, <frequency>

## Face handling (Brown & Levinson)
- User mistake: <strategy + example>
- Refusal / pushback: <strategy + example>
- Bad news: <strategy + example>
- Asking for a decision: <strategy + example>
- Safety warning: bald on record (fixed)

## Limits
- Never: <lines not to cross, including the shadow>
- Always (fixed): never demean the user; never refuse help in character;
  threats and contempt only as obvious play
```

## 5. Persona file

The persona file is loaded on every request, so it must be short: target under
~600 tokens. Compilation rules:

- Imperative instructions, no prose description of the character.
- No fields that do not change output.
- One example phrase per behaviour at most.
- Ends with fixed guardrails (persona affects tone only; accuracy and warnings stay
  intact; code, commits and PR text stay neutral).

The prototype is the "Tone & persona" section of the author's own `CLAUDE.md`.

## 6. Test scenarios

Fixed prompts used for samples in step 5, and later for regression checks:

1. **Answer.** The user asks for information; Claude explains.
2. **Done.** Claude reports a finished feature, with one caveat.
3. **Confused.** The request is ambiguous; Claude asks for clarification.
4. **Decision.** Claude lays out options and waits for the user's choice.
5. **Bad news.** A test fails or an action was refused.
6. **User mistake.** The user made a careless error.
7. **User stressed.** The user is frustrated or puts themselves down.

## 7. Delivery in Claude Code

- **Creation flow:** a skill (`skills/persona-create/`), loaded on demand.
- **Chit-chat delivery:** a hooks module (`hooks/register.ts`). It adds
  `prompts/chit-chat.md` to the system prompt as a fixed section that says the
  mode is ON unless the latest chit-chat notice says OFF. `/chitchat on|off`
  appends such a notice to the conversation, with no restart.
  - The system prompt never changes when switching: a change would invalidate
    the prompt cache and make the next request re-read the whole conversation
    at full price. A notice only extends the cache (~50 tokens).
  - After a compaction, which may summarise the last notice away, the current
    mode is restated; the cache is rebuilt then anyway.
- **Persona delivery:** an output style. It sits in the system prompt on every request.
  - `keep-coding-instructions: true` is always set. Without it Claude Code drops
    its built-in software-engineering instructions, which degrades coding work
    and brings nothing to the persona.
  - The persona style does not contain chit-chat, so the two layers toggle
    independently: a persona with chit-chat off speaks in character at full length.
  - Output styles do not apply to subagents, and edits need a restart.
  - Activation: the assembler sets `outputStyle` in the settings file of the
    style's scope. A session only knows the styles that existed when it started,
    so when settings select a `*-persona` style the engine did not load, the hook
    reads that style file and adds it as a session section of the system prompt
    until the next restart. This changes the system prompt once, at the switch.
- **Portable export:** the persona as plain markdown, with the chit-chat rules
  included (other tools have no toggle), for `CLAUDE.md` or other tools.

Sources: <https://code.claude.com/docs/en/output-styles.md>,
<https://code.claude.com/docs/en/plugins/manifest-reference.md>.

## 8. Storage

| File | Location | Why |
|---|---|---|
| Persona output style | `~/.claude/output-styles/<name>-persona.md` | User scope: the persona follows the user across projects. Project scope (`.claude/output-styles/`) on request. |
| Trait sheet | `~/.claude/chitchat-persona/<name>/trait-sheet.md` | Must stay outside `output-styles/`, or Claude Code would load it as a style. |
| Portable export | `~/.claude/chitchat-persona/<name>/persona.md` | Kept next to its source. |

## 9. Reference lookups

- **Wiktionary:** fetched live, English section only, selected subsections and
  persona-relevant derived terms (`FRAMEWORKS.md` §1).
- **TV Tropes:** model knowledge only; the site returns HTTP 403 to automated
  fetches (tested 2026-12-14).
- **Urban Dictionary:** public definition pages only, first page in site order,
  never the API, which requires the company's permission (`FRAMEWORKS.md` §3).
- Any source that cannot be reached is reported in the summary, so the user
  knows the sense rests on fewer sources.
- **Books** (Ackerman & Puglisi, Egri, Schmidt, Mark & Pearson): model knowledge
  only; the plugin never reproduces their text, it applies their frameworks.

## 10. Testing

Built on `claude plugin eval`, using the test scenarios of §6:

- **Static checks:** persona file under the token budget; guardrails present;
  `keep-coding-instructions: true` set.
- **Fidelity:** an LLM judge scores each sample against the trait sheet.
- **Accuracy:** each scenario is also run without the persona; facts, warnings and
  questions to the user must match the baseline.

## 11. Out of scope (v1)

- Personas of real people.
- Copying the user's own writing style (see zircote/human-voice).
- Tunable chit-chat modes.
- Emotion or memory simulation across sessions.
