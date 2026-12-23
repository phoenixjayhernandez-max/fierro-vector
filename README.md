# Fierro Vector

Website for fierrovector.com (home page) and the phone app (`/app/`).

The PC app is not in this repo. Never commit team codes, keys or driver data here.

- `index.html` + `style.css`: home page. It has a `noindex` line to remove at launch.
- `app/`: phone app. After any change, raise the number in `app/sw.js` (the `fierro-N` name) so phones pick it up.
- `fonts/`: Saira Condensed and Albert Sans (SIL Open Font License, see `OFL.txt`).
- `app/demo/`: demo team with a guide. Made-up drivers, simulated laps, no server. `index.html` there is a copy of `app/index.html` plus the guide, so repeat page changes in both. After changing `app.js`, raise the `?v=` numbers in the demo page, or browsers keep an old copy for about 10 minutes.
