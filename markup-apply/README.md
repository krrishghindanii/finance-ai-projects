# markup-apply

Takes the VP's comments on a deck and makes the next version, so a round of edits takes minutes instead of an evening. Pairs with `version-diff` to double check what changed.

```
python3 apply.py samples/deck_v2.pptx samples/vp_comments.txt     # -> out/deck_v3.pptx
python3 ../version-diff/changelog.py samples/deck_v2.pptx out/deck_v3.pptx
```

It handles the usual comments (change a number, replace everywhere, move/rename slides, add/delete bullets) and lists anything it couldn't do rather than guessing. `--claude` rewrites free-form comments into those forms first. Sample deck is made up.

## How it works
Each comment line is matched against a small set of patterns (change a number, replace everywhere, move, rename, add or delete a bullet). Matches are applied straight to the pptx. Anything that doesn't match, or points at a slide that doesn't exist, is listed back instead of guessed at.
