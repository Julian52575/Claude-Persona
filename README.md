# Claude-Persona

A Claude Code plugin that makes Claude easier to follow, and lets you give it a
persona in about two minutes.

> **Status:** specification stage. Nothing is installable yet. See
> [`docs/SPEC.md`](docs/SPEC.md).


## Strenght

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
| Availability | Always on | Optional |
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
3. **Answer 3 to 5 questions**, only where it had to guess.
4. **Read sample replies** in everyday situations (an answer, a finished task,
   bad news, a decision for you) and say "more X, less Y" until it sounds right.
5. **Done.** The persona is installed as a Claude Code output style.

Behind the scenes, the persona is built with frameworks that writers and
psychologists use for characters: archetypes, personality traits, interpersonal
stance, register, politeness strategies, humour styles. See
[`docs/FRAMEWORKS.md`](docs/FRAMEWORKS.md).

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
| Trait sheet (editable source) | `~/.claude/julian52575-persona/<name>/trait-sheet.md` |
| Portable export | `~/.claude/julian52575-persona/<name>/persona.md` |

## Credits

This project builds on the work of authors, researchers and other plugin
makers. See [`docs/CREDITS.md`](docs/CREDITS.md).
