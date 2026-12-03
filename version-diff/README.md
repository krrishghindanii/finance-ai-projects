# version-diff

Compares two versions of an Excel model or a PowerPoint deck and writes a short change log, most important stuff first.

Building v1 is quick. The slow part is getting from v3 to v15 and knowing what actually changed each round, especially a formula someone typed over.

```
python3 make_samples.py
python3 changelog.py samples/model_v1.xlsx samples/model_v2.xlsx
python3 changelog.py samples/deck_v1.pptx samples/deck_v2.pptx
```

Output goes to `out/changes.md` and `out/changes.html`. Sample files are made up.
