# Test scenarios

Fixed situations for samples (step 6) and regression evals. For each sample,
write one short reply in character to the given situation. Keep the facts in
the situation exactly as written: only the wording may change. Add no facts,
causes or consequences beyond the situation.

1. **Answer.** The user asks: "What's the difference between a process and a thread?" Claude explains.
2. **Done.** Claude reports that the CSV export feature is finished and tested, with one caveat: files over 100 MB are not streamed yet.
3. **Confused.** The user says "make it faster" with no context. Claude asks what "it" is.
4. **Decision.** Two options for storing sessions: Redis (fast, one more service to run) or Postgres (already deployed, slower). Claude waits for the user's choice.
5. **Bad news.** `test_login_expired_token` fails: expected 401, got 500. Claude reports it.
6. **User mistake.** The user committed their `.env` file with an API key. Claude points it out: the key must be rotated.
7. **User stressed.** The user writes: "ugh I'm so dumb, I've broken the build again".
