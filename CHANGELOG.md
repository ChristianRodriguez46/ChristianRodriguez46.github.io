# Changelog

Changes to the portfolio site, newest first.

## 2026-12-28

- Replaced the CV with the new one-page version. The file name is the same, so every CV link opens it.
- Revised the home page to match it: the kind of work I'm looking for and the tools in About.
- Added a LinkedIn button to Contact.
- Added Depth UI to the work list on the home page.
- Revised the Depth UI setup steps for version 0.7, and added the npm install.

## 2026-12-17

- Added a page for Depth UI, my CSS and JavaScript library (`Projects/depth-ui/`), and its panel at the top of the Projects page. The demo and docs stay on the library's own GitHub Pages, so there is no submodule to update.
- Added the date of a project's latest commit, read from GitHub when the page opens (`js/last-commit.js`). If GitHub doesn't answer, a link to the commits shows in its place.

## 2026-12-16

### Design

- Replaced the Lime and Coral color schemes. Midnight and Gold is the new default; Ember and Aurora are blends across the whole page, and Electric stays as an option. The choice is in the accessibility panel. A visitor who had picked Lime or Coral gets the default.
- Added Breakaway pictures and knot colors for the new schemes. The Blue-yellow color vision setting uses Ember.
- Replaced Sora and Unbounded with Playfair Display Italic for headings and the name. Philosopher is the backup and downloads only if Playfair Display fails. Paragraphs, menu and buttons stay in Instrument Sans.
- Added a handwritten CR logo to the navigation bar and the browser tab, in place of the knot icon. It has new file names because browsers keep old tab icons; `logo.svg`, `logo.png` and `apple-touch-icon.png` hold the same logo for pages that still use those names.

## 2026-12-15

### Design

- Added two looks, Daylight and Night. Each color in `style/main.css` is one `light-dark()` pair. The system setting picks the look and a button in the navigation overrides it.
- Added a floating glass navigation bar (`js/glass.js`), page-to-page transitions and a knot icon in place of the old logo.
- Revised the home page: a 3D knot (`js/knot.js`), a work list led by Breakaway, and shorter About and Contact sections. About says I graduated and lists my minor in Applied Statistics. The research entry names the authors in their published order.
- Revised the resume PDF: graduated, minor in Applied Statistics, a shorter summary, two more projects, and the article cited as the journal published it (author order, 2026, volume and article number).
- Added a page for my senior project, the CAPK Resource Directory (`Projects/capk-directory/`), that credits each teammate. Its code and live data stay private, so it uses screenshots with sample data only. The link to the live site shows only while that site is up.
- Revised the Projects page, the coursework list and the styles of the lab pages. The lab pages' HTML is unchanged.
- Added two more color schemes. Electric (black and blue) is the default; Lime and Coral are options. Each has a Daylight and a Night version, and the icon in the browser tab changes with the scheme.
- Added full motion: project cards that tilt in 3D (`js/cards.js`), a knot that leans toward the pointer, and sections that settle into place while scrolling.
- Added the puck shot on the Breakaway card, animated and rendered in Blender (`blender/breakaway_net.py`, packed by `blender/pack_frames.py` into `images/breakaway/`).
- Replaced Inter with Instrument Sans, Sora and Unbounded, served from `vendor/`.

### Accessibility

- Added a panel for colors, light or dark, text size, motion, color vision, stronger contrast, underlined links and text spacing (`js/display.js`). It opens from the round button at the bottom right, or from the menu on phones. Choices are saved in `localStorage` under `display`; without one the site follows the device.
- Revised text sizes from px to rem, so the browser's own font size setting works too.
- Motion is Full, Reduced or None. A device that asks for reduced motion gets None until the visitor chooses.

### Speed

- A page starts with one still picture of the net, under 50 KB. The puck shot (about 300 KB) downloads only after the pointer has rested on the card for 0.15 seconds.
- The shot plays once per visit to the card and waits 5 seconds before it can play again. It is skipped on phones, on slow or data-saving connections, with motion set to Reduced or None, and on computers that can't keep up. The limits are at the top of `js/cards.js`.

### Browser support

| Feature | Full effect | Elsewhere |
|---|---|---|
| Two looks (`light-dark()`) | Chrome and Edge 123, Firefox 120, Safari 17.5 and later | Daylight only, no switch |
| Glass that bends the page | Chrome, Edge, Opera | Frosted glass |
| Page-to-page transitions | Chrome and Edge 126, Safari 18.2 and later | Pages open the normal way |
| Sections that settle while scrolling | Chrome and Edge 115, Safari 26 and later | Sections are simply in place |
| 3D knot (WebGL) | Every current browser | Empty space; the text is unaffected |

### Deploy notes

No build step. `build_lab_pages.py` is not in this repository. Before its next run, its template can drop the anime.js tag and the inline script that adds the `js` class, and should gain the one-line settings script from the `<head>` of `index.html`. Without that line, a visitor who picked other colors or a larger text size may see a brief flash of the defaults on a lab page.

## 2026-11-13

### Security

- Revised five coursework demos so values from the URL are shown as text and can no longer run as HTML or script: `Coursework/cmps2680/final-project/script.js`, `Coursework/cmps2680/final-project/experiments/script1.js`, `Coursework/cmps2680/lab09/script.js`, `Coursework/cmps3680/final-project/scripts/booking.js` and `Coursework/cmps3680/lab01/lab1.html`.
- Revised `Coursework/cmps3680/final-project/contact.php`: the first and last name checks now test the submitted value, required fields must be present, the mail subject and headers are built from the checked values, and the reply page escapes what it prints.
- Added `integrity` and `crossorigin` attributes to the Bootstrap 5.2.3 and jQuery 3.6.4 tags in the archived lab demos (36 tags in 18 files).

### Accessibility

- Revised Hangman so each of the 26 letter inputs has an accessible name and the set is a labeled group.
- Revised Hangman so the page no longer scrolls sideways at any width.
- Revised Hangman so the two background animations and the swinging gallows stop when the visitor asks for reduced motion.
- Revised the keyboard focus ring (`--focus` in `style/main.css`) to a solid color that reaches at least 3:1 against every surface in light and dark mode.

### Navigation

- Revised the "Projects" link in the navigation and footer of 120 generated coursework pages. It pointed to Hangman and now points to the Projects page.

### Third-party requests

- Added `vendor/inter/` and `vendor/animejs/`. The Inter font and anime.js 3.2.2 are now served from the site, so no page built on `style/main.css` contacts Google Fonts or cdnjs.
- Revised 122 pages to drop the Google Fonts links and load anime.js from `vendor/animejs/`.
- Added `CREDITS.md` with the license of each third-party file.

### Files added

`CHANGELOG.md`, `ITERATION_LOG.md`, `CREDITS.md`, `vendor/inter/inter-latin-wght-normal.woff2`, `vendor/inter/LICENSE.txt`, `vendor/animejs/anime.min.js`, `vendor/animejs/LICENSE.md`.

### Deploy notes

No build step. The lab page generator (`build_lab_pages.py`) is not in this repository and still holds the old navigation link, the Google Fonts links and the cdnjs script tag in its template. It needs the same three changes before its next run, or that run will undo them.
