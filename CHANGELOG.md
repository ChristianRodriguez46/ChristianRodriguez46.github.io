# Changelog

Changes to the portfolio site, newest first.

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
