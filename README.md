# MAXIVA11 Hunters

Write-ups site for MAXIVA11 Hunters: https://maxiva11.github.io/hunters/

GitHub Pages builds it with Jekyll on every push to `main`. No build step on your side.

## Publish a write-up

Only after the vendor has shipped the fix and the advisory is public.

1. Copy `_drafts/vulnerability-writeup-template.md` to `_posts/YYYY-MM-DD-short-name.md`.
2. Fill in the front matter: `title` (keep it under about 26 characters so it fits on two lines on a phone), `short` (the name in the home page index), `vendor`, `product`, `cve`, `severity`, `fixed_in`, `advisory`, `summary`, and a `specimen`.
3. Write the body in Markdown. Images can be GitHub attachment links or files in `assets/`.
4. Commit and push. The post shows at the top of "Write-ups and tools" on the home page within a minute or two.

Specimens (`specimen:` value, file in `assets/specimens/`): `goliath`, `magnus`, `hercules`, `chorinaeus`, `molossus`, `tityus`, `sacer`, `burying`. To add more, put a public-domain plate in `tools/src/`, add a box to `tools/specimens.py` and run `python -I tools/specimens.py tools/src assets 0d0d0d`.

## Other settings

- `_config.yml`: `linkedin_url` (the company page; shows in the contact block and footer once set) and `email` (optional; replaces the GitHub handle in the contact block).
- `_data/index.yml`: research and tools that live elsewhere on GitHub.

## Local preview without Ruby

```
pip install python-liquid markdown pyyaml
python tools/preview.py
python -m http.server 8411 --directory preview
```

Then open http://127.0.0.1:8411/hunters/. This covers only what the site uses; GitHub Pages does the real build.

## Credits

Beetle engravings: Abraham Rees, *The Cyclopaedia*, plates (1820), and John Curtis, *British Entomology*, plate 71 (1825). Public domain, via Wikimedia Commons (sources in `assets/credits.json`). Type: Rubik and Rubik Wet Paint (SIL Open Font License), from Google Fonts.
