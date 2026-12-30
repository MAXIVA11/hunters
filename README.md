# Max Ivankovsky: vulnerability write-ups

Source of https://maxiva11.github.io/hunters/

GitHub Pages builds it with Jekyll on every push to `main`. No build step on your side.

## Publish a write-up

Only after the vendor has shipped the fix and the advisory is public.

A Critical bug (CVSS 9.0 or higher) always gets its own full write-up, named after its CVE (`_posts/YYYY-MM-DD-cve-2026-xxxxx.md`). Lower bugs of the same round can share one.

1. Copy `_drafts/vulnerability-writeup-template.md` to `_posts/YYYY-MM-DD-short-name.md`.
2. Fill in the front matter. Each line under `bugs:` appears on the home page and in the "On this page" list, and links to the heading with the same CVE id.
3. Write the body in Markdown. Images can be GitHub attachment links or files in `assets/writeups/`. A long write-up can list more headings for "On this page" under `sections:` (`id` and `title`).
4. Commit and push. The write-up appears on the home page within a minute or two.

Specimens (`specimen:` value, file in `assets/specimens/`): `goliath`, `magnus`, `hercules`, `chorinaeus`, `molossus`, `tityus`, `sacer`, `burying`, `raptor` (the Velociraptor engraving, photo by Diagram Lajard, CC0), `raptor-skull` and `raptor-jaws` (photo by YVC Biology Department, public domain). To add more, put a public-domain plate in `tools/src/`, add a box to `tools/specimens.py` and run `python -I tools/specimens.py tools/src assets 07303a`.

## The four screens on the home page

`_includes/path.html` tells one bug in four steps. To feature another bug, change the text there. Coral always marks what the attacker did.

## Other settings

- `_config.yml`: `linkedin_url` (personal profile; the link shows in the header and footer once set) and `email` (optional; shows in the footer).

## Local preview without Ruby

```
pip install python-liquid markdown pyyaml
python tools/preview.py
python -m http.server 8411 --directory preview
```

Then open http://127.0.0.1:8411/hunters/. This covers only what the site uses; GitHub Pages does the real build.

## Credits

Beetle engravings: Abraham Rees, *The Cyclopaedia*, plates (1820), and John Curtis, *British Entomology*, plate 71 (1825). Public domain, via Wikimedia Commons (sources in `assets/credits.json`). Type: Red Hat Display, Text and Mono (SIL Open Font License), from Google Fonts.
