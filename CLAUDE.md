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
- Suhaila was called Almahirah until the painted art began. `store.js` renames her in older saves.
- The owner sent photos of women as references. At least one is a real person, so only hair, fringe, collar and jewellery were borrowed. Never upload the photos or match their faces.

## Next: painted art

The art is drawn in code. The owner wants painted images made with Codex CLI, which uses their ChatGPT plan. One place is painted as a test, `assets/art/places/pass.webp`, and the game doesn't use it yet. It took 45 seconds and looks right. The drawn characters look flat in front of it, so the places and the people should go live together.

**Sign in.** `npm i @openai/codex` in a temporary folder, then `codex login --device-auth`. The owner enters the code at https://auth.openai.com/codex/device. It lasts 15 minutes, and the sign-in is lost when the container is. "Enable device code sign-in" must be on in their ChatGPT security settings. Never commit `~/.codex/auth.json`. Run `codex logout` when the pictures are done.

**Make one picture.** `codex exec --skip-git-repo-check --sandbox read-only -C <empty folder> - < prompt.txt`. Start the prompt with `$imagegen Make exactly one image with the built-in image generation tool, then stop.` Files land in `~/.codex/generated_images/`. Pictures use up the plan's limits several times faster than text, so do a few at a time and commit as you go.

**Style, the same words every time.** "Modern hand-painted gouache illustration, like a mid-century travel poster crossed with a contemporary animated film background. Confident flat shapes with visible dry-brush texture at the edges, strong silhouettes, atmospheric depth, soft directional light. Not photorealistic, not 3D, not anime." Then the place's palette, "no people, no text, no watermark, no border", and "calm and uncluttered in the middle and lower-middle, where characters will stand". Landscape 3:2.

**Steps.**

1. Agree on the five faces with the owner. They turned down flat gouache faces: they want every woman beautiful, with a presence of her own, and Kira East Asian. All five are painted in two styles for them to choose from, in `tools/art/options/`: `a` is a semi-realistic painting, `b` is a webtoon look. `tools/art/people.py` writes the prompts. `tools/art/cut.py in.png out.webp g` (`m` for a magenta background) cuts one out, and needs numpy, scipy and Pillow. Once they choose, delete the other style and the losing prompts. The game doesn't use any of them yet.
2. Paint the 26 places listed by `SCENERY` in `scenery.js`. Keep each one's colours close to its inks. Pictures come out at 1536 × 1024. Save as WebP at quality 0.82, about 200 KB, in `assets/art/places/<id>.webp`.
3. Let a place have a painting: a set of ids in `scenery.js`, used by `Stage.#setBackground`, `sceneryThumb` and the postcards. A scene's `image` field covers the whole scene, so it can't follow `@bg` changes. Keep the drawn version as the fallback, and preload the next place.
4. Paint the five women only as a full set, so that the styles match: every expression in `EXPRESSION_NAMES` and every outfit. Make one approved sheet per person first, then edit from it so that the face stays the same. Ask for a flat, solid background and cut it out.
