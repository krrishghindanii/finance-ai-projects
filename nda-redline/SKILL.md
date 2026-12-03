---
name: nda-redline
description: Mark up a counterparty's NDA against the sell-side client's playbook. Use when a buyer sends back an NDA (or their own form) and you need a redline plus a note to counsel.
---

# NDA redline

1. Ask which client this process is for if it isn't obvious. Load `playbooks/<client>.md`. Anything the client file doesn't cover falls back to `playbooks/_standard.md`.
2. Read the NDA clause by clause. At minimum check: term, definition of confidential information, permitted disclosures, return/destroy, non-solicit, no-hire, standstill, residuals, governing law, remedies.
3. For each clause give one call:
   - **Accept** - inside the client's preferred or acceptable position
   - **Push back** - outside preferred but there's a fallback we can offer
   - **Reject** - past the walk-away line
4. For Push back and Reject, write replacement language. Use the playbook's wording where it has some. Keep the buyer's text where it's fine; don't rewrite for style.
5. Watch for things buyers slip in: residuals clauses, carve-outs for "portfolio companies", standstill only binding "strategic" parties, a shortened term, deleting the no-contact-with-employees line.
6. Output:
   - a table: clause | buyer's text (short) | client position | call | proposed language
   - a cover note to the client's counsel, five sentences max, leading with the Rejects
7. Don't call anything final. Counsel signs off on every NDA.

`python3 redline.py samples/buyer_markup_nda.md halvorsen` does a quick deterministic first pass (terms, months, governing law) if you want a starting table.
