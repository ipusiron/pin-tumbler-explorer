English · [日本語](README.md)

# Pin Tumbler Explorer - Explore how keys, pins and a lock work together

![GitHub Repo stars](https://img.shields.io/github/stars/ipusiron/pin-tumbler-explorer?style=social)
![GitHub forks](https://img.shields.io/github/forks/ipusiron/pin-tumbler-explorer?style=social)
![GitHub last commit](https://img.shields.io/github/last-commit/ipusiron/pin-tumbler-explorer)
![GitHub license](https://img.shields.io/github/license/ipusiron/pin-tumbler-explorer)
[![GitHub Pages](https://img.shields.io/badge/demo-GitHub%20Pages-blue?logo=github)](https://ipusiron.github.io/pin-tumbler-explorer/)

**Day133 - 200 Security Tools with Generative AI**

Insert a key and watch the key pins follow its profile while the driver pins and springs move with them.
Side and front cross-sections show the difference between matching and incorrect keys, the shear line, and the conditions that allow the plug to turn.
The tool tab compares supporting a pin with a pick alone against holding a driver pin with tension.

## 🌐 Demo

👉 **[https://ipusiron.github.io/pin-tumbler-explorer/](https://ipusiron.github.io/pin-tumbler-explorer/)**

Try it directly in your browser.
For local use, open [index.html](index.html) from this folder in your browser.

## 📸 Screenshots

![The Insert a key tab with side and front cross-sections](assets/en/screenshot1.png)

*Insert a key: follow the pins along the key profile and observe where all five junctions align.*

![The Insert a tool tab with the top diagram and pin retention states](assets/en/screenshot2.png)

*Insert a tool: inspect hole-center offsets, the binding pin, and held driver pins through the diagrams and status text.*

## ✨ Features

| Tab | Actions and learning goals |
|---|---|
| Insert a key | Insert keys A, B, and C and observe pin contact. Edit the cuts and press a button to turn the plug when the conditions are met |
| Insert a tool | Position and lift the pick. Compare tension on or off, turning directions, and two hole layouts |
| Compare keys | Change one contact surface and compare which pin blocks rotation in the front views. Transfer the edited key to Insert a key |
| Learn | Study nine illustrated cards and five questions about parts, cut height, cutting depth, pitch, and the shear line |

- Horizontal key dragging, horizontal and vertical pick dragging, and numbered targets that place the tip beneath a pin
- Insertion and withdrawal playback, pause, resume, insertion steps, plug rotation, and return
- Full-diagram and enlarged views, plus selection of the pin chamber shown from the front
- Japanese and English, light and dark modes, and normal and slow playback
- Keyboard operation of buttons and sliders, with support for the operating system's reduced-motion setting

## 📖 How to use

### Insert and turn the matching key

1. Open Insert a key and keep the initial selection, key B.
2. Drag the key to the right in the side view, or press Insert key.
3. At full insertion, observe the stopped key and the five junctions aligned with the shear line.
4. Press Turn the plug and watch the plug, key, and key pins rotate in the front view.
5. Use Return plug to restore the starting angle, then drag the key left or press Withdraw.

Full insertion does not start rotation automatically.
Dragging changes only the key's horizontal position, and the key stays where it is released.
The rotation and return buttons each pause and resume their respective motion.
The key cannot be withdrawn while the plug is turned; return it to its starting angle first.

### Compare an incorrect key

Key A has a lower contact surface at pin 3, and key C has a higher one.
At full insertion, the driver pin or key pin at that position crosses the boundary and blocks rotation.
Editing a cut returns the key outside the lock.
Compare keys changes just one cut beside the matching key; Try inserting this key transfers it to the animated view.

### Compare a pick with and without tension

1. Open Insert a tool and begin with tension off.
2. Drag the pick sideways near a pin, then upward to lift it. Press a numbered circle from 1 to 5 to place the tip directly beneath that pin.
3. Release the drag and observe the pick and pins drop.
4. Turn tension on and compare the Binding indication in the top diagram with a held driver pin.
5. Change the direction or layout A/B to observe a different binding order.

Moving to another pin lowers the pick first.
Releasing a pick drag returns the lift to zero while keeping its horizontal position.
The lift slider keeps its chosen height for observation.
A driver pin held by tension remains up when the released key pin drops below it.

Turn the plug becomes available when all five driver pins are held and no key pin crosses the boundary.
The pick lowers before rotation. Returning to the starting angle releases tension and clears the held pins.

### Display and keyboard controls

Use EN/JA at the upper right to switch languages and the moon or sun icon to change the theme.
Tab moves between controls; arrow keys adjust a focused slider.
The tab list also supports Left, Right, Home, and End.
Close help with the upper-right × or Esc.
In an enlarged diagram, scroll horizontally over its background.

## 🎯 Use cases

Ways of using this tool in particular

- Visualize a system that needs every condition: a teacher compares keys A and B, using 4/5 versus 5/5 to explain why one failed condition blocks an operation. This can illustrate an AND condition in authentication, but it does not rate a lock's resistance to attack.
- Practice changing one variable: a student of experiments or test design raises and lowers only cut 3 in Compare keys, then observes whether the driver pin or key pin blocks rotation. The example makes the purpose of holding the other four positions constant visible.
- Distinguish measurement references: a student of making or technical drawing compares cards 04 and 05 to separate the remaining height measured from the back from the cutting depth measured from the original top edge. Values 1–5 are teaching values, not machining dimensions.
- Separate support from retention: an author preparing a mechanism explanation releases the pick with tension off and on, comparing both pins returning against only the driver pin staying up. This does not calculate a real friction coefficient or force.
- Predict an order under changed conditions: a puzzle or lesson designer predicts the next binding pin for the four combinations of layout A/B and turning direction, then checks the diagram. The order comes from this model's defined layouts; it does not predict the order in a real lock.

The tool can also provide cutaway views for a study group, help explain a familiar household mechanism, or accompany a book's terminology with moving diagrams.

## 🔬 Teaching model and limits

This is a fictional lock with five standard pin pairs.
Values are dimensionless and do not correspond to a particular product's dimensions, cut codes, or manufacturing tolerances.
The display stops at plug rotation; it does not show a door, latch, or bolt moving.

### Key height and turning conditions

The shear line is the boundary between plug and housing and exists even without a key.
Adding a key pin's length to the height of its supported tip gives the height of its junction with the driver pin.
The model uses a shear-line height of `10` and key-pin lengths of `[7, 5, 8, 6, 7]`.

| Key | Teaching values at positions 1–5 | Junction heights at full insertion | Aligned | Blocking part |
|---|---|---|---|---|
| Key A | `[3, 5, 1, 4, 3]` | `[10, 10, 9, 10, 10]` | 4/5 | Driver pin 3 |
| Key B | `[3, 5, 2, 4, 3]` | `[10, 10, 10, 10, 10]` | 5/5 | None |
| Key C | `[3, 5, 3, 4, 3]` | `[10, 10, 11, 10, 10]` | 4/5 | Key pin 3 |

Editable values 1–5 control the contact surface height.
They are neither physical measurements from the key's back nor commercial cut codes.
On the same blade, cutting deeper leaves a lower surface and lifts a key pin less.
During insertion, the model finds the height where each key-pin tip meets the translated key profile.
It does not stretch pins through interpolation or analyze contact across real surfaces.

In Insert a key, full insertion and alignment of every pair enable the turn button.
This is a teaching rule for a clear interaction, not a claim about partial insertion in every real lock.
The displayed rotation is limited to 35 degrees.
The front view shows the current angle; the side view retains the pre-rotation pin positions as a reference.

### Tension and driver-pin retention

Tension is a force that tries to rotate the plug.
The model uses only on/off tension and selects one binding pin from the relative offsets of the hole centers.
The top diagram replaces a small cylindrical movement with a simplified planar translation.
Its layouts and binding orders are defined teaching examples, not measurements from a real lock.

When the binding pin's junction reaches the shear line, its driver pin is retained.
Lowering the pick then lets the key pin drop, leaving a gap below the driver pin.
The model does not calculate falling time, gravitational acceleration, friction, or force magnitude.

Lifting a binding or already-set pin too far leaves its key pin retained across the boundary in this simplified model.
Releasing the pick does not clear that state; releasing tension does.
An overset pin that is not binding drops when the pick is released.
Changing tension, turning direction, or layout clears retention and lowers the pick.
Security-pin shapes, multiple valid shear positions, and detailed keyway geometry are not simulated.

## 🔒 Data handling and safeguards

Interaction and calculation run in the browser without an input-submission API, analytics, or external runtime libraries.
Opening the page loads static files from its host; reference links open through explicit user actions.

- Saved settings: only language, theme, and playback speed are stored in localStorage.
- Unsaved state: edited keys, insertion, rotation, tool retention, diagram zoom, and quiz answers reset on reload.
- Rendering: control values are validated, and changing descriptions use textContent. HTML strings come from fixed interface structure and validated values.
- Delivery: a meta CSP restricts scripts and styles to the same origin and prohibits connection requests. Referrer-Policy is no-referrer.
- External links: links opened in a new tab use noopener and noreferrer.

Page interactions remain available when browser storage is restricted.

## ❓ FAQ

### Why does the matching key not turn after insertion?

The tool stops at full insertion so you can inspect the aligned pins.
Press Turn the plug.
If the count is below 5/5, check the indicated pin number and the part crossing the boundary.

### Does a higher cut surface mean a deeper cut?

On the same blade, the relationship is the reverse.
A shallower cut leaves a higher contact surface.
Card 04 measures height from the back to the contact surface; card 05 measures depth from the original top edge to the cut root.
References can use depth with different measurement references, so the word alone is not sufficient.

### Why does a pin remain up after the pick is released?

Tension can retain a driver pin.
An overset key pin can also remain caught, so distinguish Held from Overset in the status.
Turning tension off clears both forms of retention.
The lift slider intentionally keeps its selected height for observation; use Lower the pick to stop supporting the pin.

### Can this calculate real key cuts or assess a lock's performance?

It does not model physical dimensions, manufacturers' cut systems, real friction, or strength, so it cannot perform those calculations.
It is a teaching aid for explaining the mechanism and comparing changed conditions.
It also has no facility for importing photographs or cut codes from real keys.

## 🧪 Tests

Use Node.js 22 or later. No dependency installation is required.

```sh
npm test
```

Tests cover key contact and baseline examples, tension retention and release, oversetting, bilingual README examples, and publication files.
GitHub Actions runs the same tests.
Unit tests do not establish real-world physical accuracy or guarantee rendering in every browser.

For browser checks, exercise matching and incorrect keys, manual rotation, dragging, tabs, and help in both languages and themes.
In addition to opening index.html directly, you can serve it over local HTTP:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/` in the browser.
With Python, Playwright, and Chromium already available, the included script can recapture four screenshots of the local app.
It does not automatically install packages or browsers.

```sh
python scripts/capture-screenshots.py --out assets
```

## 🔗 References

- [Yale: The Yale Pin-tumbler invention](https://www.yaledws.co.uk/uk/en/about-us/history-of-yale/the-yale-pin-tumbler-invention): basic operation of the plug, pin pairs, and springs.
- [Kwikset: How a Pin and Tumbler Lock Works (PDF)](https://s7d5.scene7.com/is/content/BDHHI/reykey%20instruction/pin-tumber-locks.pdf): diagrams comparing a correct key, no key, and an incorrect key.
- [LIST Council: The Professional Locksmith Dictionary](https://www.listcouncil.org/wp-content/uploads/2022/12/LIST-Dictionary-UPDATED_12-25-22.html): terms including root depth and bitting depth.
- [TOOOL: Wooden lock; Binding order demo](https://blackbag.toool.nl/?p=3402): a teaching model demonstrating binding order through differences between holes and pins.
- IPUSIRON, 『ハッカーの学校 鍵開けの教科書』, section 「鍵の部分名称」: Japanese explanations of key cuts, their height, and pitch.

The diagrams and program were created for this tool.
They do not reproduce source illustrations or code, and the references do not imply that a manufacturer or source author has validated this model.

## 📁 Directory structure

```text
pin-tumbler-explorer/            # Project root
├── index.html                   # Page entry point and CSP
├── app.js                       # UI state, controls, and animation
├── core.js                      # Key-contact and tension calculations
├── diagrams.js                  # SVG cutaways, keys, and lesson diagrams
├── content.js                   # Bilingual lessons and help
├── style.css                    # Responsive layout and themes
├── favicon.svg                  # Browser icon
├── package.json                 # Node.js test commands
├── README.md                    # Japanese documentation
├── README.en.md                 # English documentation
├── LICENSE                      # MIT license
├── CLAUDE.md                    # Development invariants and checks
├── .gitignore                   # Git exclusions for generated files
├── .gitattributes               # Text line-ending rules
├── .nojekyll                    # Static GitHub Pages delivery
├── .github/                     # GitHub configuration
│   └── workflows/               # Automated verification workflows
│       └── test.yml             # GitHub Actions tests
├── tests/                       # Node.js built-in tests
│   ├── core.test.cjs            # Contact and baseline cases
│   ├── tension.test.cjs         # Binding, retention, and release
│   └── publication.test.cjs     # README and publication checks
├── scripts/                     # Maintenance scripts
│   └── capture-screenshots.py   # Local screenshot capture
└── assets/                      # Japanese screenshots
    ├── screenshot1.png          # Insert a key
    ├── screenshot2.png          # Insert a tool
    └── en/                      # English screenshots
        ├── screenshot1.png      # Insert a key
        └── screenshot2.png      # Insert a tool
```

## 💻 Requirements

- A browser with JavaScript, SVG, Pointer Events, and dialog support
- A mouse, touch input, or keyboard
- Plain HTML, CSS, and JavaScript with no build step; normal use requires neither Node.js nor Python
- Node.js 22 or later for tests; Python, Playwright, and Chromium for screenshot capture

On small screens, switch between the full diagram and enlarged views.
With the operating system's reduced-motion setting enabled, playback shows the destination state without the transition.

## 📄 License

Released under the MIT license.
See [LICENSE](LICENSE) for details.
The app uses no external runtime libraries.
Development tools such as Playwright retain their own licenses.

## 🛠️ About this tool

This tool is part of the 200 Security Tools with Generative AI project.
The project uses AI assistance to create and publish a variety of security-related tools over 100 days.

For project details and other tools, visit:

🔗 [https://akademeia.info/?page_id=44607](https://akademeia.info/?page_id=44607)

You can mark your progress with this tool on [its card at Hacking Lab Online](https://hackinglab.online/?lang=en#day133).
