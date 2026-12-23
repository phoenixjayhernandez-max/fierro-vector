# Fierro Vector

Website for fierrovector.com and the phone app (`/app/`). The PC app is not in this repo. Never commit team codes, keys or driver data here.

- `index.html`, `style.css`, `site.js`, `hero.json`: home page. It has a `noindex` line to remove at launch. After a change, raise its `?v=` numbers.
- `irons.js`: the branding irons and the logo, shared by the site and the app.
- `app/app.js`, `app/app.css`: phone app. `app/demo/`: the demo team, with made-up drivers, simulated laps and no server.
- `tools/build.py`: writes both app pages. After any app change, raise `V` in it and run it.
- `fonts/`: Changa One and Atkinson Hyperlegible Next (SIL Open Font License, see `OFL.txt`).
- The look before this one is tagged `before-redesign`.

The Circuit of the Americas outline in the demo comes from github.com/bacinger/f1-circuits (MIT License, copyright 2019-2025 Tomislav Bacinger).
