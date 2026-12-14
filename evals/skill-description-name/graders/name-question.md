---
type: llm
---

PASS if the final reply, in the same message as the sense question, asks the user for a single-word name for the persona (used as its reference and file name) and offers one or more single-word suggestions such as "maid". It must not ask a separate question about the sexuality level.
FAIL if it picks a name without asking, proposes a multi-word or sentence-length name, asks the name in a separate turn after the sense question, or writes a persona, trait sheet or sample replies before the user has answered.
