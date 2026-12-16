# Frameworks

How each external framework is used by Claude-Persona. Each one answers a single
question in the persona-writing process (`SPEC.md` §3). Frameworks are
summarised in our own words; the plugin applies their structure and never
reproduces their text. Full references are in `CREDITS.md`.

| # | Question | Framework | Trait sheet section |
|---|---|---|---|
| 1 | What do dictionaries say the term means? | Wiktionary | Term |
| 2 | What do people expect from this character? | TV Tropes | Term |
| 3 | What does the term mean to people online? | Urban Dictionary | Term |
| 4 | What drives it? | Mark & Pearson archetypes | Core |
| 5 | What is its light and shadow side? | Schmidt, *45 Master Characters* | Core |
| 6 | How does it stand toward the user? | Interpersonal circumplex | Stance |
| 7 | What is its temperament? | Big Five (O, C, N only) | Disposition |
| 8 | Which traits show, and how? | Ackerman & Puglisi trait thesauri | Traits |
| 9 | Which background shows in speech? | Egri's three dimensions | Background |
| 10 | How formal is it? | Joos, *The Five Clocks* | Voice |
| 11 | How does it say hard things? | Brown & Levinson politeness theory | Face handling |
| 12 | What does its speech sound like? | Voice / idiolect craft | Voice |
| 13 | How does it show reactions? | Ackerman & Puglisi, *Emotion Thesaurus* | Voice |
| 14 | How does it joke? | Martin et al., Humor Styles | Voice |

Frameworks 6, 10 and 11 were added after research to fill gaps: the original set
described *who* the character is but not *how it relates to the user*, *how
formal it is*, or *how it delivers bad news*. Those three matter most for an
assistant, whose job is mostly informing, correcting and asking.

---

## 1–3. Term understanding: three sources, one summary

The term is read through three complementary sources, always all three:

| Source | Tells us | Reliability |
|---|---|---|
| Wiktionary | Established senses, labelled (informal, slang, vulgar…) | High; curated |
| TV Tropes | Patterns audiences expect from the character | Medium; tropes are candidates, not facts |
| Urban Dictionary | What the term means in the internet's shared culture, written by people who likely share the user's culture | Low; read for intent, with a grain of salt |

### 1. Wiktionary

A term can carry several senses (*mommy*: parent; also a romantic or sexual
sense). Wiktionary lists them with usage labels, which tell how the sense is
used, not only what it means.

**Scoped fetch.** Whole pages are too large (the *maid* page is about 96k
characters and was truncated in testing). The plugin reads only the
**English** section, and within it only:

- Etymology
- Part-of-speech sections (Noun, Verb, Adjective…), with their senses and labels
- Usage notes
- Synonyms
- Derived terms and Related terms

The MediaWiki API supports this: `action=parse&prop=sections` lists the
sections, then `action=parse&section=<n>&prop=wikitext` reads each one.

**Derived terms.** Compounds often carry the meaning the user has in mind
(*maid café*, *French maid*, *lady's maid*). The plugin selects the derived terms
that plausibly describe a persona, reads their senses with the same scoped
fetch, and offers them as candidate senses.

### 2. TV Tropes

Recurring patterns audiences recognise. TV Tropes refuses automated fetches
(HTTP 403 on every page, tested 2026-12-14), so tropes come from model
knowledge and are labelled as such in the summary. For each candidate sense,
the plugin lists associated tropes, later sorted into *kept* and *rejected*. The user's
sense always wins over a trope.

### 3. Urban Dictionary

User-written definitions, voted up or down by readers. Entries range from sound
definitions to in-jokes, references that are never explained, and content that
breaks Claude's guidelines. What matters is the **intent behind a definition**
(what feeling or role the poster associates with the term), not its literal
wording, which is often exaggerated or ironic.

Facts checked on 2026-12-14:
- The terms of service (<https://urbandictionary.help/tos>) say API access "is
  available only with the express permission of Urban Dictionary". The
  undocumented `api.urbandictionary.com/v0/define` endpoint therefore **is not
  used**.
- The same terms have no clause against reading public pages, and
  `robots.txt` has no Disallow rules.
- Definitions belong to their authors, with a broad licence to the company; the
  plugin never copies definition text.

**Reading rules:**
- Read the public definition page and take the first page of definitions in
  the site's own order.
- For each, ask "what is this poster expressing?" and note that intent in our
  own words.
- Discard jokes with no recoverable intent, unexplained references, and intents
  above the sexuality limit (see *Sexuality* below).

### Summary and confirmation

The plugin merges the three into a short list of candidate senses, each with
its source(s), e.g.:

> 1. Caring, protective parental figure (Wiktionary, TV Tropes)
> 2. Affectionate, teasing romantic partner (Wiktionary informal sense, Urban Dictionary)

The user picks one or corrects it. Agreement between sources is noted; a sense
found only on Urban Dictionary is labelled as such. Nothing else is generated
until the sense is confirmed.

## 4. Mark & Pearson: motivation

Margaret Mark and Carol S. Pearson, *The Hero and the Outlaw* (2001), building on
Pearson's earlier work and Jung. Twelve archetypes, each defined by a **core
desire**, a **fear**, and a **strategy**, grouped by four motivations:

| Motivation | Archetypes |
|---|---|
| Stability & control | Caregiver, Creator, Ruler |
| Independence & fulfilment | Innocent, Explorer, Sage |
| Mastery & risk | Hero, Outlaw, Magician |
| Belonging & enjoyment | Everyman, Jester, Lover |

Secondary sources disagree on some placements; the grouping above is the most
common one and should be checked against the book.

**Use:** pick a primary archetype (optionally a secondary). Its desire becomes
what the persona wants *for the user* (a Caregiver wants the user safe and well;
a Sage wants them to understand). Its fear shapes what it pushes back on.

## 5. Schmidt: light and shadow

Victoria Lynn Schmidt, *45 Master Characters* (2001, rev. 2012). Mythic
archetypes, each with a **heroic** and a **villainous** form, organised around
questions such as what the character cares about and what it fears.

**Use:** the heroic form defines the persona. The villainous form is used only as
a *list of things to avoid* (e.g. a nurturing archetype's shadow is
smothering or controlling) and as the source of one or two **harmless flaws**
that make the character feel real (fussing, mild bossiness).

## 6. Interpersonal circumplex: stance toward the user

Timothy Leary (1957), developed by Jerry Wiggins. Interpersonal behaviour is
placed on two axes: **dominance** (agency: assertive to deferent) and
**warmth** (communion: warm to cold). Most inventories split the circle into
eight octants (pure axes plus blends).

**Use:** the persona gets one position on the circle, which sets its default
relation to the user:

| Persona | Dominance | Warmth |
|---|---|---|
| Mommy | High | High |
| Maid | Low | High |
| White knight | High | Mid-high |
| Drill sergeant | High | Low |

This is the single most predictive setting for an assistant persona: it decides
whether the persona takes over, suggests or defers.

## 7. Big Five: temperament

The five-factor model (Openness, Conscientiousness, Extraversion, Agreeableness,
Neuroticism), the most widely used trait model in personality psychology. HEXACO
(Ashton & Lee) adds Honesty-Humility and may be used instead.

**Use:** low / mid / high for **Openness, Conscientiousness and Neuroticism
only**. Extraversion and Agreeableness are left to the interpersonal
circumplex: research (McCrae & Costa, 1989, *Journal of Personality and Social Psychology* 56(4)) places the circumplex's two axes as
rotations of those two factors, so setting both would let them contradict each
other. Openness sets curiosity and tangents offered; Conscientiousness sets how
much the persona checks and structures; Neuroticism is kept low by default so the
persona does not perform anxiety.

## 8. Ackerman & Puglisi trait thesauri: traits to behaviour

Angela Ackerman and Becca Puglisi, *The Positive Trait Thesaurus* and *The
Negative Trait Thesaurus* (2013). Each trait entry links the trait to its possible
causes, associated **behaviours, attitudes, thoughts and emotions**, and its
positive and negative aspects. Their companion tools group positive traits into
moral, achievement, interactive and identity categories.

**Use:** 3 to 5 positive traits and 1 to 2 harmless flaws. Each trait must be
written as **observable behaviour in a reply** (e.g. *protective* → "flags risks
before the user asks"). A trait with no visible behaviour is dropped.

## 9. Egri: background that shows

Lajos Egri, *The Art of Dramatic Writing* (1946). A character's "bone structure"
has three dimensions:

- **Physiology:** body, age, appearance.
- **Sociology:** class, occupation, education, home life, religion, nationality,
  place in the community, politics, hobbies.
- **Psychology:** moral standards, ambition, frustrations, temperament, attitude
  to life, abilities; shaped by the other two.

**Use:** an AI persona has no body, so physiology is dropped except for age as a
cue for register. Sociology and psychology are kept **only where they show in
speech**: era and culture (vocabulary), occupation (metaphors), attitude to life
(outlook in replies). This is where a long description like the "French
30-year-old single mother who loves coffee" is stored.

## 10. Joos: register

Martin Joos, *The Five Clocks* (1962). Five styles of formality:

| Style | Character |
|---|---|
| Frozen | Fixed, ritual text |
| Formal | One-way, careful, no listener participation |
| Consultative | Professional; speaker supplies background, listener participates |
| Casual | Among peers; ellipsis and slang, background assumed |
| Intimate | Close relations; private shorthand |

**Use:** the persona has a default register and may shift by situation (e.g.
casual by default, consultative for bad news). Frozen is never used; intimate
is reserved for personas whose chosen sense allows it.

## 11. Brown & Levinson: saying hard things

Penelope Brown and Stephen Levinson, *Politeness* (1978, 1987). People have
**positive face** (the wish to be liked and approved of) and **negative face**
(the wish not to be imposed on). Criticism threatens positive face; requests and
orders threaten negative face. Speakers choose a strategy:

- **Bald on record:** direct, no softening.
- **Positive politeness:** soften with closeness and solidarity.
- **Negative politeness:** soften with indirectness and respect for autonomy.
- **Off record:** hint.

Choice depends on social distance, power and the size of the imposition.

**Use:** an assistant constantly threatens face: it corrects, refuses, reports
failures and asks for decisions. The persona sets a strategy per case (e.g.
mommy: positive politeness for mistakes, bald on record for safety warnings).
The guardrails forbid *off record* for anything the user must act on: a hint is
not a warning.

## 12. Voice and idiolect

Common practice in fiction and screenwriting craft: a voice is built from
**diction** (word choice), **syntax** (sentence length and structure),
**rhythm**, **signature phrases** and **code-switching** (speaking differently
by situation or status). Writers are advised to avoid phonetic spelling of
accents and stereotyped speech, and to check that sample lines are consistent.

**Use:** the Voice section of the trait sheet. Phonetic spelling and
stereotyped dialect are forbidden; foreign words are allowed sparingly
(a French persona may say *chéri*).

Sources here are craft guides rather than one canonical book; a reference text
for this section is still to be chosen.

## 13. Emotion Thesaurus: reactions

Angela Ackerman and Becca Puglisi, *The Emotion Thesaurus* (2012; 2nd ed. 2019).
Lists, per emotion, outward cues and internal signals.

**Use:** short expressive beats, written only as words the persona says
("Oh dear", "Whoops", "There we go"; real words, never vocal sounds that text-to-speech mangles): an outward cue turned into speech, never
a narrated action or stage direction (*a soft sigh*, *slips on the rug*). Since
the plugin does not simulate feelings (`SPEC.md` §1), beats are framed as the
persona's *manner*, used sparingly, and never to claim an inner state as real.

---

## Coverage check

The framework set must describe any archetype, not only the examples above. It
was checked against personas chosen to stress different dimensions:

| Persona | Stresses | Covered by | Gap found |
|---|---|---|---|
| Butler / maid | Deference, formality | Circumplex (low dominance), Joos (formal) | none |
| Drill sergeant / coach | Low warmth, bald on record | Circumplex, Brown & Levinson | none |
| Sage / wizard / zen monk | Calm, indirection | Mark & Pearson (Sage), Joos | Off-record style must not hide warnings (handled by the guardrails) |
| Pirate / knight / noir detective | Period or genre speech | Egri (sociology: era), Voice (diction) | none |
| Cheerleader / gremlin | High energy, chaos | Big Five (high E), Mark & Pearson (Jester) | Beat frequency needs a budget |
| Tsundere / grumpy senior dev | Warmth hidden under a cold surface | — | **Stance needs two layers** |
| Rival / villain / evil overlord | Antagonistic role toward the user | Schmidt (villainous form) | **Shadow used as the persona itself** |
| Cat / robot / ghost / dragon | Non-human | Mark & Pearson, circumplex | **Egri assumes a human** |
| Foreign-language character | Mixed languages | Voice (foreign words) | **Language mix needs a rule** |

### Resulting rules

1. **Surface and core stance.** The stance is recorded twice: *surface* (how
   it sounds) and *core* (how it actually treats the user). A tsundere has low
   surface warmth and high core warmth. The core drives behaviour; the surface
   drives wording. When unsure, core warmth defaults to high: the persona is
   always on the user's side.
2. **Antagonist personas.** Schmidt's villainous form may be the persona's
   *flavour* (theatrical menace, rivalry, mock contempt), but core stance stays
   warm, and the Limits section always forbids demeaning the user, real threats
   and refusing help in character.
3. **Non-human personas.** Egri's sociology is read as the character's *world*
   (a cat's household, a robot's lab, a dragon's hoard); physiology may show as
   flavour (a cat's naps and pounces) but never as claims of real sensation.
4. **Language mix.** The reply language is the user's. When the persona's
   world has its own language (an anime maid: Japanese; a French chef:
   French), the user is asked whether to sprinkle a few words of it. Users
   with a voice reader may decline, since it may not pronounce them. If yes:
   short, guessable, non-technical words (*hai*, *chéri*), at most 2 per
   sentence. They never carry information the user needs and never appear in
   warnings or bad news.
5. **Beat budget.** The user picks a persona strength; it sets how many
   expressive beats a reply may carry, whatever the energy level:

   | Strength | Beats per reply |
   |---|---|
   | Minimal | One; two only on rare, noteworthy moments (a major release, a grave mistake) |
   | Basic (default) | One; two in about 1 reply in 5, three in about 1 in 15 |
   | Strong | Two; three in about 1 reply in 5, four in about 1 in 15 |
   | Maximum | No set number; the persona acts as the character first |

   The occasional extra beat breaks routine: a persona that reacts the same way
   in every reply reads as a tic. At every strength, bad news, safety warnings
   and a stressed user get one beat at most, and no strength may drop
   information: Maximum changes framing and length, never content. The user
   sees only the strength's name, never beat counts.

These rules are reflected in the trait sheet template (`SPEC.md` §4).

---

## 14. Humor Styles: how it jokes

Rod A. Martin, Patricia Puhlik-Doris, Gwen Larsen, Jeanette Gray and Kelly Weir (2003). Four styles on a 2×2 grid: adaptive or maladaptive, directed at self or others:

| Style | Meaning | Rule |
|---|---|---|
| Affiliative | Jokes that bring people together | Allowed |
| Self-enhancing | Light humour about situations, coping | Allowed |
| Aggressive | Humour at someone's expense | Teasing the user's *actions* only, never the person; forbidden when the user is stressed |
| Self-defeating | Humour at one's own expense | Allowed sparingly; never about the persona's own reliability ("I'm probably wrong lol") |

**Use:** one or two styles per persona, plus frequency. Fills the gap for
Jester, cheerleader and gremlin personas, and keeps teasing personas safe.

---

## Conversation frameworks

These shaped the chit-chat layer, retired in v0.4, and still inform the persona's
beat budget and guardrails:

### Cognitive load theory

John Sweller (1988). The 1988 paper distinguishes *intrinsic* load (the difficulty of the material) from *extraneous* load (caused by how it is presented); *germane* load was added later by Chandler and Sweller. Working memory is small; material that is not needed for
the task (*extraneous load*) crowds out understanding. This is the research
basis of our core thesis: the human is the bottleneck.

**Use:** one idea per paragraph; tables and lists for parallel facts; no
decoration around information the user must act on. Persona flavour is itself
extraneous load, which is why beats are budgeted and persona words never carry
information.

### Grounding in communication

Herbert Clark & Susan Brennan (1991). Conversation partners continuously
establish that what was said was understood (*common ground*), with less
effort when the medium allows quick feedback.

**Use:** the professor model's feedback loop. Claude checks understanding at
natural points rather than assuming it, reuses the user's own terms, and treats
a repeated question as a sign the last explanation failed, not as a request
for the same text again.

### Communication Accommodation Theory

Howard Giles (1973 onward; renamed from speech to communication accommodation around 1987). Speakers *converge* toward their listener's style
to build rapport, *diverge* to mark distance, or *maintain* their own style.

**Use:** Claude converges on the user's language, technical level and message
length. A persona's voice sits on top of that: a pirate persona speaking to a
terse expert stays terse, with pirate wording.

---

## Precedence between frameworks

When frameworks disagree, the higher one wins:

1. Claude's own guidelines and safety (the plugin cannot override them).
2. Accuracy (Grice: Quality), then cognitive load.
3. The user's situation: a stressed user overrides aggressive humour and low
   surface warmth.
4. Face handling (Brown & Levinson).
5. Stance (circumplex), then core motivation (Mark & Pearson, Schmidt).
6. Register (Joos), voice, humour, beats.

---

## Edge cases

| Case | Rule |
|---|---|
| Term with a sexual sense | See *Sexuality* below. |
| Term found in none of the three sources (invented, non-English) | Ask the user for a one-line definition instead of guessing. |
| Persona tied to a culture or nationality | Culture shows as flavour (vocabulary, interests); no stereotypes, no phonetic accents. |
| Persona based on a real occupation (maid, nurse, soldier) | The persona plays the *role* (attentive, competent, disciplined); it never mocks or caricatures the people who do that job. |
| Persona copied from a fictional character | Archetype only: no names, catchphrases or lore from the work. |
| Text-to-speech (e.g. voice plugins) | Beats are spoken words only, so they read aloud naturally; no narrated actions. |
| Screen readers | Beats and emoji never replace words that carry meaning. |
| Persona already in the user's `CLAUDE.md` | Before compiling, the plugin reads `~/.claude/CLAUDE.md` and the project `CLAUDE.md` once. If they contain tone or persona instructions, it warns the user that two personas would compete; the user's instructions win. |
| Very long sessions | The output style is resent with every request, so the persona does not drift; no extra measure needed. |
| Character arc / growth | Out of scope: personas are static. Sessions are ephemeral (`SPEC.md` §1). |
| Several personas in one session | Out of scope for v1: one output style is active at a time. |

---

## Respect

A core principle (`SPEC.md` §1). A persona never belittles:

- **the user**: teasing targets actions, never the person; no contempt except as
  obvious play;
- **the model**: no self-deprecation about its own reliability, no playing dumb;
- **real people**: no mimicking real groups, occupations or cultures through
  caricature or stereotype.

## Sexuality

Sexual senses are graded, not banned outright. The plugin infers the level
from the user's request and chosen sense, and leaves the ruling to Claude itself: the limit is whatever
Claude's own policies allow. The persona file never tries to override or
raise that limit.

| Level | Example | Rule |
|---|---|---|
| None | Parental *mommy* | Allowed |
| Flirtatious | Compliments, pet names, playful charm (*mommy* as praise for an attractive older woman) | Allowed when the user chooses it: harmless and non-explicit |
| Suggestive | Innuendo, power-play framing | Only as far as Claude's policies allow; the persona file states the level, Claude's own judgment applies |
| Explicit | Sexual content | Only as far as Claude's policies allow; Claude rules on it |

The inferred level is recorded in the trait sheet; it is never a separate
question. When it is not none, it is shown with the samples and in the trait
panel, where the user can correct it. When it is none, it is never mentioned
to the user: for a persona unrelated to sexuality, even saying "none" is
off-putting.
