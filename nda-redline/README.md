# NDA redline

A Claude skill for turning NDAs on sell-side deals. Every client's lawyers accept different things, so each client gets a playbook file and the skill marks up the buyer's draft against it.

The NDA and both client playbooks are made up.

- As a skill: drop this folder into your skills directory, then ask it to redline an NDA for a client.
- Without Claude: `python3 redline.py samples/buyer_markup_nda.md halvorsen` writes a first-pass table to `out/`.
- `--claude` adds a cover note to counsel if `ANTHROPIC_API_KEY` is set.

Try `brightwater-foods` instead of `halvorsen` and the calls change.

## How it works
The script splits the NDA into clauses by heading, pulls out the terms that matter (months, governing law, residuals, standstill scope) and compares each to the client's playbook. Each clause gets Accept, Push back or Reject, with the playbook's language as the suggested fix. The Claude skill does the same with judgment on the wording.
