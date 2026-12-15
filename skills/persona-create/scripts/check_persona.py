#!/usr/bin/env python3
"""Static checks for a compiled persona (SPEC.md section 10).

Usage:
  check_persona.py <name>-persona.md            # output style
  check_persona.py --export persona.md          # portable export (no frontmatter)

Exit 0 when every check passes, 1 otherwise.
"""
import re
import sys
from pathlib import Path

GUARDRAILS = Path(__file__).resolve().parent.parent / "references" / "guardrails.md"
PERSONA_TOKEN_BUDGET = 600
# Rough estimate for English prose; good enough for a budget check.
CHARS_PER_TOKEN = 4
# Vocal sounds that text-to-speech voices mangle; personas use real words only.
PHONEME = re.compile(
    r"\b(?:m{2,}(?:-?hm+)?|hm+|hmph|ugh+|tsk|uh(?:-huh|-oh)?|um+|erm|"
    r"a{2,}h+|ah{2,}|o{2,}h+|oh{2,}|e?he(?:he)+|ha(?:ha)+|pf+t?|sh{2,}|psst|"
    r"[wp]hew|gr{2,}|a+rgh+)\b",
    re.I,
)


def normalize(text):
    return re.sub(r"\s+", " ", text).strip()


def split_frontmatter(text):
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, flags=re.S)
    return (m.group(1), m.group(2)) if m else (None, text)


def section(body, heading):
    m = re.search(rf"^## {re.escape(heading)}\b.*?$(.*?)(?=^## |\Z)", body, flags=re.M | re.S)
    return m.group(1) if m else None


def check(text, export):
    results = []
    frontmatter, body = split_frontmatter(text)

    if export:
        results.append(("no frontmatter in export", frontmatter is None))
    else:
        fm = frontmatter or ""
        results.append(("frontmatter present", frontmatter is not None))
        results.append(("keep-coding-instructions: true",
                        re.search(r"^keep-coding-instructions:\s*true\s*$", fm, re.M) is not None))
        results.append(("no force-for-plugin", "force-for-plugin" not in fm))
        results.append(("name set", re.search(r"^name:\s*\S", fm, re.M) is not None))

    # Chit-chat is toggled live by /chitchat, so only the export carries it.
    headings = ("Conversation", "Persona", "Guardrails") if export else ("Persona", "Guardrails")
    for heading in headings:
        results.append((f"'## {heading}' section present", section(body, heading) is not None))

    results.append(("fixed guardrails present verbatim",
                    normalize(GUARDRAILS.read_text()) in normalize(body)))

    persona = section(body, "Persona") or ""
    sounds = sorted({m.group(0).lower() for m in PHONEME.finditer(persona)})
    results.append((f"no phonemes in persona ({', '.join(sounds) or 'none'})", not sounds))

    tokens = len(persona) // CHARS_PER_TOKEN
    results.append((f"persona section ~{tokens} tokens (budget {PERSONA_TOKEN_BUDGET})",
                    tokens <= PERSONA_TOKEN_BUDGET))
    return results


def main(argv):
    args = argv[1:]
    export = "--export" in args
    paths = [a for a in args if a != "--export"]
    if len(paths) != 1:
        print(__doc__.strip(), file=sys.stderr)
        return 64
    results = check(Path(paths[0]).read_text(), export)
    for label, ok in results:
        print(f"{'PASS' if ok else 'FAIL'}  {label}")
    return 0 if all(ok for _, ok in results) else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
