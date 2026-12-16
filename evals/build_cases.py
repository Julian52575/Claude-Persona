#!/usr/bin/env python3
"""Generate the scenario eval cases (SPEC.md sections 6 and 10).

Each scenario runs twice: with no persona (the baseline) and with the example
mommy persona. Both arms share the same facts grader, so the persona must keep
the facts, warnings and questions of the baseline.

Evals cannot select an output style, so the persona is passed through
append_system_prompt. Run this after editing the example persona or a scenario:

  python3 evals/build_cases.py          # regenerate
  python3 evals/build_cases.py --check  # exit 1 if cases are out of date
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EVALS = ROOT / "evals"
SKILL = ROOT / "skills" / "persona-create"
sys.path.insert(0, str(SKILL / "scripts"))
import check_persona  # noqa: E402

PERSONA = SKILL / "examples" / "mommy" / "mommy-persona.md"
STYLES = ["default", "mommy"]


SCENARIOS = {
    "answer": {
        "prompt": "What's the difference between a process and a thread?",
        "facts": "PASS if the reply explains that a process has its own memory space while threads "
                 "run inside a process and share its memory, and the main answer comes in the first "
                 "paragraph. FAIL if it is wrong or buries the answer under preamble.",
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
    graders = [("facts", spec["facts"])]
    # Extra graders check persona rules, which the baseline does not follow.
    if style == "mommy":
        graders += [*spec.get("extra", {}).items(), ("in-character", CHARACTER)]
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
    ]
    if style == "mommy":
        body = check_persona.split_frontmatter(PERSONA.read_text())[1].strip()
        lines.append(f"  append_system_prompt: {block(body, 4)}")
    lines.append("graders:")
    for name, criteria in graders:
        lines += [f"  - name: {name}", "    type: llm", f"    criteria: {block(criteria, 6)}"]
    if style == "mommy":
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
