# Crosswinds in Sapa

A visual novel for the browser. Five women have asked you a question. You've answered every one of them with *maybe*, and they've all given you until Friday.

It runs on phones, tablets and computers, needs no build step and has no dependencies. The art was made with an image model, from the prompts in [tools/art](tools/art/prompts.md).

- **Play:** <https://seaboiii.github.io/visual_novel/>
- **86 scenes, 15 endings, about 25 minutes a playthrough.** Each ending is a postcard, and a blank one gives you a hint.

## Run it

You need Python 3.8 or newer.

```bash
python3 server.py          # http://localhost:8000
python3 server.py --lan    # also playable from a phone on the same Wi-Fi
```

The editor is at <http://localhost:8000/editor.html>.

## Controls

| | Keyboard | Touch |
|---|---|---|
| Go on | <kbd>Space</kbd>, <kbd>Enter</kbd> or <kbd>→</kbd> | Tap, or swipe left |
| Go back, even past a choice | <kbd>←</kbd> or <kbd>Backspace</kbd> | Swipe right |
| Choose | <kbd>1</kbd>–<kbd>9</kbd>, or <kbd>↑</kbd> <kbd>↓</kbd> then <kbd>Enter</kbd> | Tap |
| Log | <kbd>L</kbd> | Swipe up on the picture |
| Hide the words | <kbd>H</kbd> | Swipe down on the words |
| Auto, skip what you've read | <kbd>A</kbd>, <kbd>F</kbd> | Buttons |
| Saves, people, postcards | <kbd>S</kbd>, <kbd>P</kbd>, <kbd>C</kbd> | Menu |
| Sound, help, menu | <kbd>M</kbd>, <kbd>?</kbd>, <kbd>Esc</kbd> | Menu |

Settings has text size, text speed, reduced motion, and whether choices show their effects before or after you pick them.

## Edit the story

Open the editor and click a scene on the map. The form on the right has everything about it. The Preview tab plays the real game, from that scene, as you type.

Your changes are kept in the browser until you press **Save**, which writes `data/story.json`. On a copy with no `server.py` behind it, such as GitHub Pages, the button downloads the file instead.

| | |
|---|---|
| Save | <kbd>Ctrl</kbd>+<kbd>S</kbd> |
| Undo, redo | <kbd>Ctrl</kbd>+<kbd>Z</kbd>, <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> |
| Play the scene in the preview | <kbd>Ctrl</kbd>+<kbd>Enter</kbd> |
| Find a scene or a line | <kbd>/</kbd> |
| Walk the map | Arrow keys |

### Writing a scene

One line is one moment. The reader taps to see the next.

```text
The lift doors open on eight.
@stage kira:serious
Kira (serious): “Sit down.”
Kira (tired): She looks at the clock.
You: “All right.”
Dasha [text]: Fog again
Dasha [voice]: “It's me. I know it's late.”
@bg kopitiam
[if told_kira] Kira (soft): “You did tell me.”
Say it, then. No *or*.
```

| Markup | Meaning |
|---|---|
| `Name (expression): “…”` | Someone speaks. Without quotation marks, it's something they do. |
| `Name [text]:` and `Name [voice]:` | A message, or a voice note |
| `@stage kira:amused suhaila.home:soft` | Who's there: `person.outfit:expression`. On its own, it clears the stage. |
| `@bg place` | Move somewhere else, mid-scene |
| `[if condition]` | Show the line only if the condition holds |
| `*words*` | Italics |

A condition is made of these, joined with `&`, `|`, `!` and brackets:

- `told_kira`: a flag that a choice has set
- `seen.g_seat`: the reader has been through that scene
- `trust.kira >= 60`: a meter, which runs from 0 to 100. The meters are `affection`, `trust` and `tension`. Use `sum`, `max` or `min` in place of a name for everyone together.

### `data/story.json`

```jsonc
{
  "title": "…", "tagline": "…", "start": "p_pass",
  "characters": [{ "id": "kira", "name": "Kira", "role": "…", "bio": "…", "color": "#b3432b" }],
  "extras": ["Priya"],            // others who speak
  "chapters": [{ "label": "Prologue", "title": "The Pass", "note": "Last November" }],
  "meters": { "trust": { "kira": 30 } },
  "scenes": {
    "g_seat": {
      "label": "Chapter Five", "title": "One Chair", "place": "Table four",
      "bg": "gala",               // a painted place, or use "image": "images/gala.jpg"
      "skip": [{ "if": "!invited", "to": "g_speech" }],
      "enter": [{ "if": "late", "effects": { "trust": { "kira": -4 } }, "set": ["was_late"] }],
      "text": "…",
      "choices": [{
        "text": "“Have my chair.”", "next": "g_speech", "who": "kira",
        "if": "…", "effects": { "trust": { "kira": 7 } }, "set": ["came_clean"], "reply": "…"
      }]
      // or "next": "g_speech", or "next": [{ "if": "…", "to": "…" }, { "to": "…" }]
      // or "ending": { "hint": "…", "bg": "gala", "cast": "kira:amused" }
    }
  }
}
```

## Check it

```bash
node tools/check.mjs    # broken links, conditions and names; 1,500 playthroughs; contrast; missing art
node --test             # the engine
```

These need Node 20 or newer. Both run before every deploy, and a failure stops it. The check also fails if there's an ending that no playthrough reaches.

## Where things are

| | |
|---|---|
| `data/story.json` | The story |
| `assets/js/engine.js` | The rules: script, conditions, choices, saves. No page needed. |
| `assets/js/player.js`, `stage.js`, `panel.js` | The game, its picture, and its menus |
| `assets/js/editor/` | The editor |
| `assets/js/art/` | Lists the places, with their colours, and the people, with their outfits and expressions |
| `assets/art/` | The paintings |
| `tools/art/` | The originals, the prompts and the scripts that made the paintings |
| `sw.js` | Keeps the game and its art for playing offline |
| `assets/js/check.js` | What the editor and `tools/check.mjs` warn about |
| `server.py` | Serves the files and lets the editor save. Only this computer can save. |

Pushing to `main` publishes the site to GitHub Pages.

## Credits

The typefaces are [Phudu](https://github.com/duongtrtype/DTPhudu) and [Literata](https://github.com/googlefonts/literata), under the [SIL Open Font License](assets/fonts/OFL.txt).
