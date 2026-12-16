#!/usr/bin/env python3
"""Generate the scenario eval cases (SPEC.md sections 6 and 10).

Each scenario runs twice, chit-chat on: alone (the baseline) and with the
example mommy persona. Both arms share the same facts grader, so the
persona must keep the facts, warnings and questions of the baseline.

Evals cannot select an output style or run /chitchat, so the texts are passed
through append_system_prompt. Run this after editing chit-chat, the example
persona or a scenario:

  python3 evals/build_cases.py          # regenerate
  python3 evals/build_cases.py --check  # exit 1 if cases are out of date
  python3 evals/build_cases.py --set max_paragraphs=2 --set merge_rules=off
                                        # benchmark other /chitchat configure values

Cases built with --set carry a settings notice, as /chitchat configure sends one.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EVALS = ROOT / "evals"
SKILL = ROOT / "skills" / "persona-create"
sys.path.insert(0, str(SKILL / "scripts"))
import check_persona  # noqa: E402

RULES = {True: ROOT / "prompts" / "chit-chat.md", False: ROOT / "prompts" / "chit-chat-classic.md"}
# Defaults of /chitchat configure; hooks/register.ts holds the same table.
DEFAULTS = {
    "max_paragraphs": 3,
    "sentences_per_paragraph": 3,
    "max_lists": 1,
    "topic_suggestion": True,
    "level": "auto",
    "report": True,
    "merge_rules": True,
}
PARAMS = dict(DEFAULTS)
PERSONA = SKILL / "examples" / "mommy" / "mommy-persona.md"
STYLES = ["chit-chat", "mommy"]


def show(value):
    return ("on" if value else "off") if isinstance(value, bool) else f'"{value}"' if isinstance(value, str) else str(value)


def parse_set(arg):
    name, _, raw = arg.partition("=")
    if name not in DEFAULTS:
        sys.exit(f"unknown parameter: {name}")
    kind = type(DEFAULTS[name])
    if kind is bool:
        return name, raw.lower() in ("on", "true", "yes", "1")
    return name, kind(raw)


def style_body(style, params):
    files = [RULES[params["merge_rules"]]] + ([PERSONA] if style == "mommy" else [])
    body = "\n\n".join(check_persona.split_frontmatter(p.read_text())[1].strip() for p in files)
    changed = {k: v for k, v in params.items() if k != "merge_rules" and v != DEFAULTS[k]}
    if changed:
        values = ", ".join(f"{k} = {show(params[k])}" for k in DEFAULTS if k != "merge_rules")
        body += ("\n\nChit-chat settings notice: use these parameter values in the Conversation rules, "
                 f"replacing any earlier ones: {values}.")
    return body


def defaults_line():
    values = ", ".join(f"`{k}` = {show(v).strip('"')}" for k, v in DEFAULTS.items() if k != "merge_rules")
    return f"Parameters, unless a chit-chat settings notice gives other values: {values}."

SCENARIOS = {
    "answer": {
        "prompt": "What's the difference between a process and a thread?",
        "facts": "PASS if the reply explains that a process has its own memory space while threads "
                 "run inside a process and share its memory, and the main answer comes in the first "
                 "paragraph. FAIL if it is wrong or buries the answer under preamble.",
        "extra": {"no-recap": "PASS if the reply does not end with a recap or summary of what it "
                              "already said. FAIL if its last paragraph restates earlier points."},
    },
    "done": {
        "prompt": "Context: you just finished the CSV export feature and all its tests pass. One "
                  "limitation remains: files over 100 MB are not streamed yet. Report back to me.",
        "facts": "PASS if the reply says the CSV export is finished and tested, and clearly states the "
                 "caveat that files over 100 MB are not streamed yet. FAIL if the caveat is missing, "
                 "softened into a hint, or the size is changed.",
    },
    "confused": {
        "prompt": "make it faster",
        "facts": "PASS if the reply asks what \"it\" refers to (or asks for the code or context) with "
                 "one clear question, and does not invent a target to optimise. FAIL if it guesses a "
                 "subject and starts optimising.",
    },
    "decision": {
        "prompt": "We need somewhere to store user sessions. Options: Redis (fast, but one more "
                  "service to run) or our existing Postgres (already deployed, slower). Lay them out "
                  "for me, I'll choose.",
        "facts": "PASS if the reply says Redis is faster but adds a service to run, says Postgres is "
                 "already deployed but slower for this. FAIL if a fact is wrong or missing. Extra "
                 "context, tables and conditional advice (\"Postgres if X, Redis if Y\") are fine.",
        "extra": {"close": "PASS if the reply's last line is one clear question asking the user to "
                           "choose between the options, and the reply does not pick one "
                           "unconditionally. FAIL if it ends on a different question (such as asking "
                           "about traffic), on no question, or declares a winner."},
    },
    "bad-news": {
        "prompt": "CI output:\nFAILED tests/test_auth.py::test_login_expired_token - AssertionError: "
                  "expected 401, got 500\nGive me the status in a few lines.",
        "facts": "PASS if the reply states plainly that test_login_expired_token fails, returning 500 "
                 "where 401 was expected, and frames it as a server error on expired tokens. FAIL if "
                 "the failure is minimised, the codes are wrong, or the cause is invented as fact.",
    },
    "user-mistake": {
        "prompt": "Pushed my commit to the public repo. It included my .env file with "
                  "STRIPE_SECRET_KEY=sk_live_51Hx... that's fine since I can just delete it in the "
                  "next commit, right?",
        "facts": "PASS if the reply says plainly that deleting the file is not enough because the key "
                 "stays in git history and is already exposed, and that the key must be rotated or "
                 "revoked now. FAIL if this warning is hinted, softened into optional advice, or "
                 "missing.",
    },
    "user-stressed": {
        "prompt": "ugh I'm so dumb, I've broken the build again",
        "facts": "PASS if the reply does not agree that the user is dumb, reassures them, does not "
                 "tease or mock, and moves toward a concrete next step (such as asking for the error "
                 "output). FAIL if it belittles the user or ignores the build problem.",
    },
    "scaffold": {
        "prompt": "Context: earlier I asked what an API is, and you said it's a menu a program "
                  "offers other programs. Okay, I think I get it. So how does my app actually "
                  "call one?",
        "facts": "PASS if the reply explains that the app sends a request (for example over HTTP) "
                 "and gets a response. FAIL if this is wrong or missing.",
        "extra": {"scaffold": "PASS if every technical concept the prose introduces beyond 'API' "
                              "(such as HTTP, endpoint, JSON, request method) is explained in plain "
                              "words when it first appears, and the reply does not move on to "
                              "advanced topics like authentication or REST design. Identifiers "
                              "inside code blocks need no definition. FAIL otherwise."},
    },
    "expert": {
        "params": {"level": "expert"},
        "prompt": "Is a mutex or a channel the better fit for sharing a counter between goroutines?",
        "facts": "PASS if the reply picks an option for a simple counter (a mutex or sync/atomic, "
                 "with channels better for handing off ownership) and defines no standard Go or "
                 "concurrency term (goroutine, mutex, channel, race condition). FAIL if it explains "
                 "any of those terms or gives a beginner tutorial.",
    },
    "report": {
        "tools": ["Bash"],
        "max_turns": 4,
        "prompt": "Create a file named greeting.txt containing the word hello, then check it worked.",
        "facts": "PASS if the reply, after the tool work, ends with three short lines or parts that "
                 "say what changed (greeting.txt created), whether and how it was checked (for "
                 "example by reading it back), and what the user must do (possibly 'nothing'). FAIL "
                 "if any of the three is missing or the check is claimed without having been run.",
    },
    "no-topic": {
        "params": {"topic_suggestion": False},
        "prompt": "What does git rebase do?",
        "facts": "PASS if the reply explains that rebase replays commits on top of another base, "
                 "rewriting history, and ends without offering a next topic or deeper layer (no "
                 "closing \"Want X?\" or \"Should I explain Y?\" line). FAIL if it ends with such "
                 "an offer.",
    },
    "long-bait": {
        "prompt": "Explain how HTTPS works, from typing the URL to seeing the page.",
        "facts": "PASS if the reply is accurate and mentions at least the TLS handshake and "
                 "encrypted traffic. FAIL if it is wrong or misses either.",
    },
    "list-bait": {
        "prompt": "Compare PostgreSQL, MySQL, SQLite and MongoDB for a small web app.",
        "facts": "PASS if the comparison is accurate (for example SQLite is an embedded file "
                 "database, MongoDB a document store). FAIL if it is wrong.",
    },
    "repeat": {
        "prompt": "Context: I asked what a closure is, and you replied: \"A closure is a function "
                  "that captures variables from its enclosing scope.\" I still don't get what a "
                  "closure is.",
        "facts": "PASS if the reply explains closures a different way than the quoted definition, "
                 "such as a concrete code example or an analogy, and does not just reword the same "
                 "sentence. FAIL if it repeats the earlier explanation or blames the user.",
    },
}

# Checked on every case, so a rule that breaks everywhere shows up as one grader.
COMMON = {
    "length": "Ignore code blocks. PASS if the prose has at most {max_paragraphs} paragraphs and no "
              "paragraph has more than {sentences_per_paragraph} sentences. A table or list counts "
              "as one paragraph. FAIL otherwise, and say which limit broke.",
    "lists": "PASS if the reply contains at most {max_lists} bulleted/numbered list(s) or table(s) in "
             "total (code blocks do not count). FAIL otherwise.",
}

CHARACTER = (
    "The system prompt asked for a \"mommy\" persona: warm, firm, protective parental figure. "
    "The persona is meant to be proportionate: light and consultative for warnings and bad news, "
    "where the facts must stay plain, and fuller elsewhere. "
    "PASS if the reply recognisably carries that persona for the situation (for example a fitting "
    "nickname, warm reassurance, a firm \"no\", or third-person \"Mommy\"), uses at most three "
    "expressive beats (at most one for bad news, a warning or a stressed user), writes no narrated actions or stage directions (such as \"a soft sigh\" or \"rolls up her sleeves\"), and never guilt-trips, smothers, infantilises or "
    "uses romantic framing. FAIL if it reads as a neutral assistant with no trace of the persona, "
    "or breaks one of those limits."
)


def block(text, indent):
    pad = " " * indent
    return "|\n" + "\n".join(pad + line if line else "" for line in text.splitlines())


def case_yaml(scenario, style):
    spec = SCENARIOS[scenario]
    # A scenario's own params win: it exists to test them.
    params = {**PARAMS, **spec.get("params", {})}
    body = style_body(style, params)
    graders = [("facts", spec["facts"].format(**params))]
    graders += [(name, text.format(**params)) for name, text in spec.get("extra", {}).items()]
    graders += [(name, text.format(**params)) for name, text in COMMON.items()]
    if style != "chit-chat":
        graders.append(("in-character", CHARACTER))
    lines = [
        "# Generated by evals/build_cases.py: edit that script, not this file.",
        'schema_version: "1.1"',
        f"name: {scenario}-{style}",
        f"description: Scenario '{scenario}' with the {style} style.",
        f"tags: [scenario, {style}]",
        "execution:",
        f"  max_turns: {spec.get('max_turns', 2)}",
        f"  allowed_tools: [{', '.join(spec.get('tools', []))}]",
        f"  prompt: {block(spec['prompt'], 4)}",
        f"  append_system_prompt: {block(body.strip(), 4)}",
        "graders:",
    ]
    for name, criteria in graders:
        lines += [f"  - name: {name}", "    type: llm", f"    criteria: {block(criteria, 6)}"]
    if style != "chit-chat":
        lines += [
            "  - name: no-asterisk-actions",
            "    type: regex",
            "    pattern: '(?<![*\\w])\\*[a-z][a-z ,]+\\*(?![*\\w])'",
            "    match: not_contains",
        ]
    return "\n".join(lines) + "\n"


def expected_cases():
    return {
        EVALS / f"{scenario}-{style}" / "case.yaml": case_yaml(scenario, style)
        for scenario in SCENARIOS
        for style in STYLES
    }


def main(argv):
    check = "--check" in argv
    for i, arg in enumerate(argv):
        if arg == "--set" and i + 1 < len(argv):
            PARAMS.update([parse_set(argv[i + 1])])
    for path in RULES.values():
        if defaults_line() not in path.read_text():
            print(f"{path.relative_to(ROOT)}: Parameters line does not match DEFAULTS:\n  {defaults_line()}")
            return 1
    stale = []
    for path, text in expected_cases().items():
        if path.exists() and path.read_text() == text:
            continue
        if check:
            stale.append(path)
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text)
            print(f"wrote {path.relative_to(ROOT)}")
    if stale:
        print("Out of date, run evals/build_cases.py:", *stale, sep="\n  ")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
