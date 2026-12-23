# Crosswinds in Sapa

A visual novel: static site, vanilla ES modules, no build step, no dependencies. README.md has the story format, the controls and the file map.

## Working on it

- `python3 server.py` serves the game at :8000 and the editor at :8000/editor.html.
- Run `node tools/check.mjs` and `node --test` before committing. Both also gate the deploy.
- `data/story.json` is the only source of the story. Edit it with the editor, or directly.
- Pushing to `main` publishes to GitHub Pages. Work on a branch.
- `assets/js/engine.js` and `check.js` must stay free of the DOM: Node runs them too.
- Add any new file the player loads to `FILES` in `sw.js`, or offline play breaks.

## Choices already made

- Each place lends the interface four inks (`band`, `ink`, `accent`, `muted`) from `assets/js/art/scenery.js`. The check fails if they aren't readable.
- Picture above, words on a solid band below. On a phone held sideways they sit side by side.
- The reader can go back past any choice, and return to any chapter from an ending.
- The story before the rewrite is in git at `c150995`.
- "Dasha" has no surname: the old one belonged to a real public figure. Keep every character fictional, and never ask an image model for a real person's likeness.
- Suhaila and Jannah both wear the hijab, in every picture.
- Suhaila was called Almahirah until the art was painted. `store.js` renames her in older saves.
- The owner sent photos of women as references. At least one is a real person, so only hair, fringe, collar and jewellery were borrowed. Never upload the photos or match their faces.

## The painted art

Every place, person, outfit and expression is painted. The drawings in code that came before are in git at `f62a731^`.

- `assets/art/places/<id>.webp` is 1536 × 1024, with a small copy in `small/`. `scenery.js` lists the places and their inks.
- `assets/art/people/<id>.webp` and `<id>-<outfit>.webp` are cut out, 1024 × 1280. `<id>-faces.webp` holds her twelve faces, and one is laid over the body, so only the face changes. `portraits.js` lists the outfits and where the face goes.
- `node tools/check.mjs` fails if a painting is missing, or isn't in `sw.js`. Bump `CACHE` in `sw.js` when a painting changes.
- Keep the words true to the pictures: nobody is described in clothes that she isn't painted in.
- `assets/icons/share.jpg` is a screenshot of the title screen, at 1200 × 630.

### Making more

The owner has it done with Codex CLI, which uses their ChatGPT plan. Ask before starting.

**Sign in.** `npm i @openai/codex` in a temporary folder, then `codex login --device-auth`. The owner enters the code at https://auth.openai.com/codex/device. It lasts 15 minutes, and the sign-in is lost when the container is. "Enable device code sign-in" must be on in their ChatGPT security settings. Never commit `~/.codex/auth.json`. Run `codex logout` when the pictures are done.

**Make one picture.** `codex exec --skip-git-repo-check --sandbox read-only -C <empty folder> -i <picture> - < prompt.txt`. It takes a minute or two, and four can run at once. Files land in `~/.codex/generated_images/`. Pictures use up the plan's limits several times faster than text, so commit as you go.

**Style.** The owner chose a painted webtoon look, and wants everyone to look drawn by one artist. Flat gouache faces and semi-realistic ones were turned down. So nothing is painted from words alone: always attach a finished picture. `tools/art/prompts.md` has every prompt.

- One light for everyone and everywhere: soft and warm from the upper left, muted plum shadows, a thin pale rim on the right. No coloured rim lights.
- Each woman's sheet, `tools/art/sheets/<id>.webp`, has the same framing, so the heads match. Edit from it and keep that framing. Never scale one woman on her own.
- `tools/art/faces.py` makes the game's files from her sheet, her expressions and her outfits. It uses `cut.py` to cut her out. They need numpy, scipy, Pillow and opencv-python-headless.
- Dasha and Suhaila have a magenta background (`m`), the others green (`g`).
- Every woman is beautiful, with a presence of her own that comes from her pose, look and clothes. Kira is East Asian.
