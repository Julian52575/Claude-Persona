#!/usr/bin/env python3
"""Assemble a persona output style and its portable export, then check them.

Usage:
  assemble.py <name> <description> [--style-dir DIR] [--export-dir DIR] < persona-section.md

stdin holds the "## Persona" section written by the model. The Guardrails, and
for the export the chit-chat Conversation rules, are copied verbatim from the
plugin, so they never drift. The output style leaves chit-chat out: in Claude
Code it is toggled per conversation with /chitchat.

Defaults (SPEC.md section 8):
  style:  ~/.claude/output-styles/<name>-persona.md
  export: ~/.claude/chitchat-persona/<name>/persona.md
"""
import argparse
import re
import sys
from pathlib import Path

import check_persona

SKILL_DIR = Path(__file__).resolve().parent.parent
PLUGIN_ROOT = SKILL_DIR.parent.parent
CHIT_CHAT = PLUGIN_ROOT / "prompts" / "chit-chat.md"
GUARDRAILS = SKILL_DIR / "references" / "guardrails.md"
NAME_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")


def build_body(persona_section, with_chit_chat):
    persona = persona_section.strip()
    if not persona.startswith("## Persona"):
        persona = "## Persona\n\n" + persona
    parts = [persona, GUARDRAILS.read_text().strip()]
    if with_chit_chat:
        parts.insert(0, CHIT_CHAT.read_text().strip())
    return "\n\n".join(parts) + "\n"


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("name")
    p.add_argument("description")
    p.add_argument("--style-dir", type=Path, default=Path.home() / ".claude" / "output-styles")
    p.add_argument("--export-dir", type=Path)
    args = p.parse_args()

    if not NAME_RE.match(args.name):
        p.error("name must be lowercase kebab-case, e.g. 'white-knight'")
    export_dir = args.export_dir or Path.home() / ".claude" / "chitchat-persona" / args.name
    section = sys.stdin.read()
    export = build_body(section, with_chit_chat=True)
    description = " ".join(args.description.split()).replace('"', "'")
    style = (f'---\nname: {args.name}-persona\ndescription: "{description}"\n'
             f"keep-coding-instructions: true\n---\n\n{build_body(section, with_chit_chat=False)}")

    failed = False
    for label, text, is_export in (("output style", style, False), ("export", export, True)):
        results = check_persona.check(text, is_export)
        for check_label, ok in results:
            print(f"{'PASS' if ok else 'FAIL'}  [{label}] {check_label}")
        failed |= not all(ok for _, ok in results)
    if failed:
        print("Not written: fix the persona section and run again.", file=sys.stderr)
        return 1

    style_path = args.style_dir / f"{args.name}-persona.md"
    export_path = export_dir / "persona.md"
    for path, text in ((style_path, style), (export_path, export)):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)
        print(f"wrote {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
