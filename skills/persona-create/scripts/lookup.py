#!/usr/bin/env python3
"""Look up a persona term in Wiktionary and Urban Dictionary.

Usage:
  lookup.py wiktionary <term>
  lookup.py urban <term>

Prints plain text for the model to read. Exit code 2 means the source could
not be reached or has no entry, so the caller can report it to the user.
"""
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser

USER_AGENT = "chitchat-persona/0.1 (+https://github.com/Julian52575/Claude-Persona)"
TIMEOUT = 20

WIKTIONARY_API = "https://en.wiktionary.org/w/api.php"
# Whole pages are too large (the "maid" page is ~96k chars), so only these
# subsections of the English section are read.
KEEP_SECTIONS = re.compile(
    r"^(Etymology( \d+)?|Noun|Proper noun|Verb|Adjective|Adverb|Interjection|"
    r"Pronoun|Phrase|Prepositional phrase|Usage notes|Synonyms|"
    r"Derived terms|Related terms)$"
)
MAX_SECTION_CHARS = 6000

URBAN_PAGE = "https://www.urbandictionary.com/define.php?term="


class LookupError_(Exception):
    pass


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            return resp.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        raise LookupError_(f"HTTP {e.code} from {url}") from e
    except (urllib.error.URLError, TimeoutError) as e:
        raise LookupError_(f"cannot reach {url}: {e}") from e


def wiktionary_api(**params):
    params.update(format="json", formatversion="2", redirects="1")
    data = json.loads(fetch(WIKTIONARY_API + "?" + urllib.parse.urlencode(params)))
    if "error" in data:
        raise LookupError_(data["error"].get("info", "unknown API error"))
    return data["parse"]


def english_sections(sections):
    """Return the kept subsections of the English language section."""
    kept, in_english = [], False
    for s in sections:
        if str(s["level"]) == "2":
            in_english = s["line"] == "English"
            continue
        if in_english and KEEP_SECTIONS.match(s["line"]):
            kept.append(s)
    return kept


def clean_wikitext(text):
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    text = re.sub(r"<ref[^>]*/>|<ref[^>]*>.*?</ref>", "", text, flags=re.S)
    text = re.sub(r"\n{3,}", "\n\n", text)
    if len(text) > MAX_SECTION_CHARS:
        text = text[:MAX_SECTION_CHARS] + "\n[...truncated]"
    return text.strip()


def wiktionary(term):
    parsed = None
    for title in dict.fromkeys([term, term.lower()]):
        try:
            parsed = wiktionary_api(action="parse", page=title, prop="sections")
            break
        except LookupError_ as e:
            last = e
    if parsed is None:
        raise LookupError_(f"no Wiktionary page for '{term}' ({last})")

    sections = english_sections(parsed["sections"])
    if not sections:
        raise LookupError_(f"Wiktionary page '{parsed['title']}' has no English entry")

    out = [f"# Wiktionary: {parsed['title']} (English section, selected subsections)"]
    for s in sections:
        body = wiktionary_api(
            action="parse", page=parsed["title"], section=s["index"], prop="wikitext"
        )["wikitext"]
        out.append(f"\n## {s['line']}\n{clean_wikitext(body)}")
    return "\n".join(out)


class UrbanParser(HTMLParser):
    """Collects the text of definition blocks (meaning + example) in page order."""

    FIELDS = ("meaning", "example")

    def __init__(self):
        super().__init__()
        self.entries = []
        self.field = None
        self.depth = 0

    def handle_starttag(self, tag, attrs):
        if self.field:
            if tag == "div":
                self.depth += 1
            elif tag == "br":
                self._append("\n")
            return
        attrs = dict(attrs)
        if any(name.startswith("data-shelf") for name in attrs):
            return  # promotional block styled like a definition
        classes = (attrs.get("class") or "").split()
        for field in self.FIELDS:
            if tag == "div" and field in classes:
                if field == "meaning":
                    self.entries.append({"meaning": "", "example": ""})
                if self.entries:
                    self.field, self.depth = field, 1
                return

    def handle_endtag(self, tag):
        if self.field and tag == "div":
            self.depth -= 1
            if self.depth == 0:
                self.field = None

    def handle_data(self, data):
        if self.field:
            self._append(data)

    def _append(self, text):
        self.entries[-1][self.field] += text


def urban(term):
    # Public definition page only: the API needs Urban Dictionary's permission.
    html = fetch(URBAN_PAGE + urllib.parse.quote(term))
    parser = UrbanParser()
    parser.feed(html)
    entries = [e for e in parser.entries if e["meaning"].strip()]
    if not entries:
        raise LookupError_(f"no Urban Dictionary definitions found for '{term}'")
    out = [
        f"# Urban Dictionary: {term} (first page, site order)",
        "Read for the poster's intent only. Never quote or copy these definitions.",
    ]
    for i, e in enumerate(entries, 1):
        out.append(f"\n## {i}\n{e['meaning'].strip()}")
        if e["example"].strip():
            out.append(f"Example: {e['example'].strip()}")
    return "\n".join(out)


def main(argv):
    if len(argv) != 3 or argv[1] not in ("wiktionary", "urban"):
        print(__doc__.strip(), file=sys.stderr)
        return 64
    source, term = argv[1], argv[2].strip()
    try:
        print(wiktionary(term) if source == "wiktionary" else urban(term))
    except LookupError_ as e:
        print(f"UNAVAILABLE ({source}): {e}")
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
