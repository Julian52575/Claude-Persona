"""Offline tests for the plugin scripts. Run: python3 -m unittest discover tests"""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "skills" / "persona-create" / "scripts"
EXAMPLE = ROOT / "skills" / "persona-create" / "examples" / "mommy"
sys.path.insert(0, str(SCRIPTS))

import check_persona  # noqa: E402
import lookup  # noqa: E402


def run(*args, stdin=""):
    return subprocess.run([sys.executable, *map(str, args)], input=stdin,
                          capture_output=True, text=True)


class CheckPersonaTest(unittest.TestCase):
    def test_example_style_passes(self):
        self.assertEqual(run(SCRIPTS / "check_persona.py", EXAMPLE / "mommy-persona.md").returncode, 0)

    def test_example_export_passes(self):
        self.assertEqual(run(SCRIPTS / "check_persona.py", "--export", EXAMPLE / "persona.md").returncode, 0)

    def failing(self, text):
        return {label for label, ok in check_persona.check(text, export=False) if not ok}

    def test_export_without_chit_chat_fails(self):
        text = (EXAMPLE / "mommy-persona.md").read_text().split("---\n", 2)[2]
        failing = {label for label, ok in check_persona.check(text, export=True) if not ok}
        self.assertIn("'## Conversation' section present", failing)

    def test_missing_keep_coding_instructions_fails(self):
        text = (EXAMPLE / "mommy-persona.md").read_text().replace("keep-coding-instructions: true\n", "")
        self.assertIn("keep-coding-instructions: true", self.failing(text))

    def test_altered_guardrails_fail(self):
        text = (EXAMPLE / "mommy-persona.md").read_text().replace("tone only", "mostly tone")
        self.assertIn("fixed guardrails present verbatim", self.failing(text))

    def test_phonemes_fail(self):
        text = (EXAMPLE / "mommy-persona.md").read_text().replace("There we go", "Mm-hmm, there we go")
        self.assertTrue(any(l.startswith("no phonemes") for l in self.failing(text)))

    def test_over_budget_fails(self):
        text = (EXAMPLE / "mommy-persona.md").read_text().replace(
            "## Persona\n", "## Persona\n" + "- Be nice.\n" * 300)
        self.assertTrue(any(label.startswith("persona section") for label in self.failing(text)))


class AssembleTest(unittest.TestCase):
    def test_writes_style_and_export(self):
        with tempfile.TemporaryDirectory() as tmp:
            result = run(SCRIPTS / "assemble.py", "test-knight", 'A "noble" protector.',
                         "--style-dir", tmp, "--export-dir", Path(tmp) / "export", "--no-activate",
                         stdin="## Persona\n\nPlay a knight.\n")
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            style = (Path(tmp) / "test-knight-persona.md").read_text()
            self.assertIn("name: test-knight-persona", style)
            self.assertIn("description: \"A 'noble' protector.\"", style)
            self.assertTrue((Path(tmp) / "export" / "persona.md").exists())
            self.assertNotIn("activated", result.stdout)

    def test_activates_style_keeping_other_settings(self):
        with tempfile.TemporaryDirectory() as tmp:
            settings = Path(tmp) / "settings.json"
            settings.write_text('{"model": "opus", "outputStyle": "Explanatory"}')
            result = run(SCRIPTS / "assemble.py", "test-knight", "x", "--style-dir", tmp,
                         "--export-dir", tmp, "--settings", settings, stdin="Play a knight.")
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertEqual(json.loads(settings.read_text()),
                             {"model": "opus", "outputStyle": "test-knight-persona"})

    def test_unreadable_settings_are_left_alone(self):
        with tempfile.TemporaryDirectory() as tmp:
            settings = Path(tmp) / "settings.json"
            settings.write_text("{not json")
            result = run(SCRIPTS / "assemble.py", "test-knight", "x", "--style-dir", tmp,
                         "--export-dir", tmp, "--settings", settings, stdin="Play a knight.")
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertIn("not activated", result.stdout)
            self.assertEqual(settings.read_text(), "{not json")

    def test_deciding_settings_prefers_a_project_file_that_sets_it(self):
        sys.path.insert(0, str(SCRIPTS))
        import assemble
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp) / ".claude"
            project.mkdir()
            self.assertEqual(assemble.deciding_settings(tmp), Path.home() / ".claude" / "settings.json")
            (project / "settings.json").write_text('{"model": "opus"}')
            self.assertEqual(assemble.deciding_settings(tmp), Path.home() / ".claude" / "settings.json")
            (project / "settings.local.json").write_text('{"outputStyle": "mommy-persona"}')
            self.assertEqual(assemble.deciding_settings(tmp), project / "settings.local.json")

    def test_rejects_bad_name(self):
        with tempfile.TemporaryDirectory() as tmp:
            result = run(SCRIPTS / "assemble.py", "Bad Name", "x", "--style-dir", tmp,
                         "--export-dir", tmp, "--settings", Path(tmp) / "s.json", stdin="Play x.")
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(list(Path(tmp).iterdir()), [])

    def test_example_is_up_to_date(self):
        _, body = check_persona.split_frontmatter((EXAMPLE / "mommy-persona.md").read_text())
        persona = "## Persona" + check_persona.section(body, "Persona")
        import assemble
        self.assertEqual(assemble.build_body(persona, with_chit_chat=False), body.lstrip("\n"))
        export = (EXAMPLE / "persona.md").read_text()
        self.assertEqual(assemble.build_body(persona, with_chit_chat=True), export)

    def test_chit_chat_only_in_export(self):
        self.assertNotIn("## Conversation", (EXAMPLE / "mommy-persona.md").read_text())
        self.assertIn("## Conversation", (EXAMPLE / "persona.md").read_text())


class LookupParsingTest(unittest.TestCase):
    def test_english_sections_only_kept_subsections(self):
        sections = [
            {"level": "2", "line": "English", "index": "1"},
            {"level": "3", "line": "Etymology", "index": "2"},
            {"level": "3", "line": "Pronunciation", "index": "3"},
            {"level": "3", "line": "Noun", "index": "4"},
            {"level": "4", "line": "Translations", "index": "5"},
            {"level": "4", "line": "Derived terms", "index": "6"},
            {"level": "2", "line": "French", "index": "7"},
            {"level": "3", "line": "Noun", "index": "8"},
        ]
        kept = [s["index"] for s in lookup.english_sections(sections)]
        self.assertEqual(kept, ["2", "4", "6"])

    def test_urban_parser_skips_promotions(self):
        html = """
        <div class="definition"><div class="break-words meaning mb-4">A <a>caring</a> parent</div>
        <div class="break-words example italic">She is <br>my mommy</div></div>
        <section><div data-shelf-copy class="break-words meaning">Buy our mugs</div></section>
        <div class="definition"><div class="meaning">Second <div>nested</div> sense</div></div>
        """
        parser = lookup.UrbanParser()
        parser.feed(html)
        meanings = [e["meaning"] for e in parser.entries]
        self.assertEqual(meanings, ["A caring parent", "Second nested sense"])
        self.assertEqual(parser.entries[0]["example"], "She is \nmy mommy")


class EvalCasesTest(unittest.TestCase):
    def test_generated_cases_up_to_date(self):
        result = run(ROOT / "evals" / "build_cases.py", "--check")
        self.assertEqual(result.returncode, 0, result.stdout)


if __name__ == "__main__":
    unittest.main()
