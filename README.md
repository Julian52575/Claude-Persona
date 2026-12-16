# Claude-Persona

A Claude Code plugin that makes Claude easier to follow, and lets you give it a
persona in about two minutes.

> **Status:** v0.1, first implementation of [`docs/SPEC.md`](docs/SPEC.md).

## Install

```text
/plugin marketplace add Julian52575/Claude-Plugins
/plugin install chitchat-persona@julian52575
```

## Use

### Commands

| Command | What it does |
|---|---|
| `/chitchat [help]` | Shows usage and the current mode |
| `/chitchat on\|off` | Switches chit-chat on or off for this conversation |
| `/chitchat status` | Shows the current mode |
| `/chitchat configure` | Shows the chit-chat parameters and their values |
| `/chitchat configure <name>:<value> ...` | Sets one or more parameters, e.g. `max_paragraphs:2 topic_suggestion:off` |
| `/chitchat configure reset [<name> ...]` | Resets the named parameters, or all, to their defaults |
| `/persona [help]` | Shows usage, the active persona and every defined one |
| `/persona create <term>` | Creates a persona from a term or description |
| `/persona create edit <name>` | Edits an existing persona |
| `/persona apply <name>` | Makes a persona active, here and in new sessions |
| `/persona remove <name>` | Deletes a persona (`delete` works too) |

A subcommand typed without its argument prints its usage.

### Details

- **Chit-chat:** on by default. Switch it per conversation, no restart needed:

  | Command | Effect |
  |---|---|
  | `/chitchat off` | Usual AI replies: one complete, exhaustive answer to take time over |
  | `/chitchat on` | A conversation: short replies, answer first, one question at a time |
  | `/chitchat` | Show the current mode and usage |

  The status line shows `💬 chit-chat` while it is on. Switching costs about
  50 tokens and never makes Claude re-read the conversation.

  Chit-chat works best with Haiku (`/model haiku`): it follows the length
  limits closely, and its speed suits a quick back-and-forth.
- **Create a persona:** `/persona create mommy`, or just ask
  Claude for a persona. When it is done, the persona is active right away, in
  this conversation and in new ones: it becomes your `outputStyle` setting, and
  the plugin applies it to the running session, which cannot load new styles
  by itself.
- **Edit a persona:** `/persona create edit <name>`.
- **Switch personas:** `/persona apply <name>` sets `outputStyle` in
  `~/.claude/settings.json` and applies it to the running session.
- **Delete a persona:** `/persona remove <name>` deletes its style file. If it
  was active, `outputStyle` is reset; the running session keeps it until restart.
- **List personas:** `/persona` shows usage, the active persona and every defined
  one, user-level and project-level, with the active one marked `*`.

Lookups need Python 3 and network access to Wiktionary and Urban Dictionary.

> [!NOTE]
> A persona applies to chat replies only. Code, code comments, commit messages
> and PR descriptions stay neutral and professional, never in character. This
> is an instruction Claude follows, not a technical block.


## Strength

1. Made to help you build any kind of persona.    
2. Ruled by strong principles.
3. Learn from recognized ressources like philosophers or authors work. The people who made this possible are credited. 
4. Search online for definitions to understand what kind of persona you are expecting. The sources are Wiktionary, TV Tropes and Urban Dictionary.
5. Offer you quick feedback and ask you for confirmation.

## Philosophy

### The human is the bottleneck

An AI can process huge amounts of information. The person reading it cannot:
they have to read, understand and own every answer. Claude-Persona does not try
to make Claude sound human. It makes Claude **easy for a human to follow**.

### Four principles

1. **No pretending.** An AI has no body and no lasting memory between sessions.
   The plugin never simulates emotions, memories or experiences as if they were
   real. A persona is a role, openly played.
2. **The tutor model.** Think of a professor chatting with a student: they adapt
   to the student's level, summarise, skip what isn't needed, and build toward
   the student's understanding. Your needs and feedback steer the conversation.
3. **The persona is the costume, never the content.** A persona changes
   wording only. Facts, code, warnings and level of detail stay exactly the same.
4. **Respect.** A persona never belittles you, never belittles the model, and
   never mimics real people through caricature or stereotype. A maid persona
   plays the *role*; it never mocks people who do that job.

## How it works

The plugin has two independent layers:

| | Chit-chat | Persona |
|---|---|---|
| What it does | Shapes *how the conversation flows* | Shapes *how the words sound* |
| Examples | Answer first; one idea per paragraph; check understanding; end with one clear question | Nicknames, register, humour, attitude |
| Availability | On by default, toggled per conversation with `/chitchat` | Optional |
| On conflict | Always wins | Gives way |

Chit-chat rests on established research: Grice's conversational maxims,
cognitive load theory, grounding in communication, communication accommodation,
and scaffolding.

### Creating a persona

You know what you want ("mommy", "maid", "white knight") but not every trait it
implies. The plugin fills in the rest:

1. **Give a term** or a longer description.
2. **Choose the meaning.** The plugin reads Wiktionary, TV Tropes and Urban
   Dictionary, summarises the possible senses, and asks which one you mean.
   For a longer description, it also asks for a one-word name for the persona.
3. **Answer a few questions:** how strong the persona should be (Minimal,
   Basic, Strong or Maximum), whether to sprinkle words of the character's own
   language (an anime maid's Japanese) if it has one, then a few more where it
   had to guess. Even at Maximum, every fact and warning is still in the reply.
4. **Read sample replies** in everyday situations (an answer, a finished task,
   bad news, a decision for you), next to a numbered list of the persona's
   traits. Approve it, or say which traits to tune up and which down, until it
   sounds right. The choice is yours: the plugin does not suggest what to tune.
5. **Done.** The persona is installed as a Claude Code output style.

Behind the scenes, the persona is built with frameworks that writers and
psychologists use for characters: archetypes, personality traits, interpersonal
stance, register, politeness strategies, humour styles. See
[`docs/FRAMEWORKS.md`](docs/FRAMEWORKS.md).

### Examples

Real creation sessions, each with the command, the questions asked, the seven
sample replies and the trait panel, in [`docs/example/`](docs/example/):

| Persona | Built from | What it shows |
|---|---|---|
| [Clumsy anime maid](docs/example/maid.md) | `"anime maid who is clumsy but very lovely"` | A description named with a real archetype term; clumsiness shown only in speech |
| [Pirate captain](docs/example/pirate.md) | `"pirate"` | A single word, a chosen sense, and the user's answers shaping the voice |
| [Kid genius sleuth](docs/example/conan.md) | `"Conan edogawa"` | A fictional character turned into an archetype; opt-in Japanese words |
| [Insufferable genius](docs/example/smartest-man-alive.md) | `"smartest man alive"` | A phrase the dictionaries barely know; cold surface, warm core |
| [Cold mastermind](docs/example/heisenberg_walter.md) | `"Heisenberg"` | A name shared by a real person and a TV character; menace as play |
| [Isekai System](docs/example/isekai-interface.md) | `"Isekai game interface"` | A non-human persona; the world's language declined |
| [French gentleman](docs/example/frenchman.md) | `"french man"` | A nationality without caricature; a flirtatious level inferred and tunable |
| [Eager AI helper](docs/example/chatGPT.md) | `"ChatGPT"` | A brand turned into an archetype: Claude playing its rival |

## What to expect

- **Claude's own rules always apply.** Personas may be flirtatious or more,
  but Claude decides how far it goes under its own policies, and the plugin
  never tries to override them. Suggestive or explicit personas will often come
  out softer than requested, especially in a coding tool.
- **Safety warnings stay plain.** Even the most deferent or playful persona gives
  warnings directly.
- **Code stays neutral.** Code, commit messages and PR descriptions are never
  written in character.
- **One persona at a time.** If your `CLAUDE.md` already defines a tone or
  persona, the plugin warns you, since the two would compete.
- **Archetypes, not people.** Personas of real individuals and copies of
  fictional characters are out of scope.

## Files

| File | Location |
|---|---|
| Persona (output style) | `~/.claude/output-styles/<name>-persona.md` |
| Trait sheet (editable source) | `~/.claude/chitchat-persona/<name>/trait-sheet.md` |
| Portable export | `~/.claude/chitchat-persona/<name>/persona.md` |

## Development

| Path | What |
|---|---|
| `prompts/chit-chat.md` | The chit-chat rules. |
| `hooks/` | The `/chitchat` toggle, `/persona`, and the bridge that applies a persona installed mid-session. Chit-chat rules sit in the system prompt permanently and a short notice in the conversation switches them, so switching never breaks the prompt cache. |
| `skills/persona-create/` | The creation flow, templates, scripts and a worked example (`examples/mommy/`). |
| `evals/` | `claude plugin eval` suite: the seven test scenarios, with and without a persona, plus skill cases. |
| `tests/` | Offline unit tests for the scripts. |

```bash
python3 -m unittest discover tests          # offline script tests
claude plugin test .                        # /chitchat hook tests
python3 evals/build_cases.py                # regenerate scenario cases after editing a style
claude plugin eval . --tag scenario --ablation none --runs 1
claude plugin eval . --tag skill --allow-tools Bash WebFetch --runs 1
```

Scenario cases pass chit-chat and the persona through `append_system_prompt`,
since an eval can neither select an output style nor run `/chitchat`; they do
not depend on the plugin being loaded, hence `--ablation none`.

## Credits

This project builds on the work of authors, researchers and other plugin
makers. See [`docs/CREDITS.md`](docs/CREDITS.md).
