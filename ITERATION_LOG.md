# Iteration log

One entry per problem I fixed: what was wrong, why it happened, what I changed, and how I re-tested it.

## 2026-11-13

### Values from the URL could run as script in five coursework demos

- **Problem:** Opening a demo with a crafted query string, for example `booking.html?fname=<img src=x onerror=...>`, ran that code on my site's address.
- **Why it happened:** The demos read the query string and joined the values into one HTML string that was assigned to `innerHTML`, so the browser parsed the values as markup.
- **Fix:** Each value is now added as a text node through a small `addLine` helper, and the services list is built with `createElement` and `textContent`. No demo writes to `innerHTML` any more.
- **Re-test:** In Chromium, the same crafted URLs ran script on four demo pages before the fix. After it, no script runs, no element is injected, and the payload appears on the page as plain text.

### contact.php validated the field name and printed raw input

- **Problem:** A first name of `<script>...` was accepted and printed back on the reply page, and a first name containing a line break added a `Bcc` header to the outgoing mail. A request with no fields at all still tried to send mail.
- **Why it happened:** The loop called `validFname($key)` and `validLname($key)`, which tested the literal words "fname" and "lname" and always passed. The subject, headers and reply page then used `$_POST` directly instead of the cleaned values.
- **Fix:** The checks now test `$value`. The checked name and email are kept in variables and used for the subject, the headers and the reply page, which also escapes them with `htmlspecialchars`. Required fields must be present.
- **Re-test:** Ran the page under PHP 8.3's built-in server with a stub database helper and a script in place of sendmail. Seven requests: the valid one sends one mail with the right subject; the script, digits-in-name, header-injection, empty and missing-email requests are all rejected and send nothing. Before the fix the same run sent four mails, one with an injected `Bcc`. Not run against MySQL or a real mail server.

### Hangman letters had no accessible name

- **Problem:** A screen reader announced 26 unnamed radio buttons, so the game could not be played without seeing it.
- **Why it happened:** The visible letter is drawn by CSS (`content: attr(data-letter)`), which is not a name, and the inputs had no label.
- **Fix:** Each input gets `aria-label` with its letter, and the container is `role="group"` with the label "Guess a letter".
- **Re-test:** Chromium's accessibility tree now shows a group "Guess a letter" with radios named A to Z (26 of 26). Not yet heard in a real screen reader.

### Hangman scrolled sideways

- **Problem:** The page was wider than the screen at every width: about 1,600 px at 1280, 505 at 375 and 433 at 320.
- **Why it happened:** The glow layer behind the game is 140% of the page and rotates. As an absolutely positioned box it counted toward the scrollable area.
- **Fix:** Both background layers are now `position: fixed`, which never adds to the scrollable area. The look is unchanged.
- **Re-test:** Scroll width equals the viewport width at 1280, 375 and 320, and the before and after screenshots match.

### Hangman animations ignored reduced motion

- **Problem:** With reduced motion turned on, the two background animations and the swinging gallows kept running.
- **Why it happened:** The site-wide rule in `main.css` only shortens animation time, and an endless animation with a tiny duration is still endless. The game's stylesheet had no reduced-motion rule.
- **Fix:** A `prefers-reduced-motion: reduce` block at the end of `Projects/Hangman/style.css` sets `animation: none` on the three elements. My first attempt put the block above the gallows rule, which then overrode it, so I moved it to the end of the file.
- **Re-test:** With reduced motion emulated, Chromium reports no endless animations at 1280, 375 and 320. Without it, all three still run.

### Focus ring was too faint

- **Problem:** The keyboard focus ring measured 2.27:1 on white and 2.45:1 on black. WCAG 1.4.11 asks for 3:1.
- **Why it happened:** The `--focus` token was a blue at 60% opacity, so it blended toward whatever was behind it.
- **Fix:** `--focus` is now solid: `#0071e3` in light mode and `#0f87ff` in dark mode. Every focus rule already reads the token, so one change covers the site.
- **Re-test:** By calculation, the light value is 3.44:1 or better on every light surface, the black tile and the terminal block; the dark value is 3.20:1 or better on every dark surface, the light tile and Hangman's white card. One case stays under 3:1: the dark Hangman navigation bar while the white game card is scrolled beneath it.

### "Projects" on the coursework pages opened Hangman

- **Problem:** The Projects link in the navigation and footer of the generated coursework pages went to the Hangman game, so a visitor never reached the Projects page from a lab.
- **Why it happened:** The link is written into every page by the lab page generator, whose template held the old address from when Hangman was the only project.
- **Fix:** Changed the link on 120 generated pages (114 lab index pages and six single-file pages). The generator's template needs the same change.
- **Re-test:** In Chromium, the navigation and footer links on a lab page and a single-file page resolve to `/Projects/`.

### Pages depended on Google Fonts and cdnjs with no integrity check

- **Problem:** 122 pages loaded Inter from Google Fonts and anime.js from cdnjs, and the lab demos loaded Bootstrap and jQuery from CDNs with no integrity attribute. A changed file on any of those servers would have run on my site, and each visit told Google the visitor's address.
- **Why it happened:** The links were copied into the page template and the demos as they were first written.
- **Fix:** Inter (Latin, all weights in one 48 KB file) and anime.js 3.2.2 now live in `vendor/` and are loaded from there; the `@font-face` rule is in `style/main.css`. Bootstrap and jQuery stay on their CDNs in the archived demos, now pinned with `integrity` hashes that I computed from the tagged releases.
- **Re-test:** With every outside request blocked, ten pages at 1280, 375 and 320 make no outside request from the site shell, anime.js runs, and Inter loads from `vendor/`. The integrity hashes were not exercised against the live CDNs here; the jQuery hash matches the one lab 10 already used.
