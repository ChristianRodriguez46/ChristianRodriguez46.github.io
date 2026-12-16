/* =============================================================
   js/main.js
   Site behavior for christianrodriguez46.github.io

   Loaded at the end of every page with "defer", so it runs once the page
   is parsed. No libraries.

   What this file does
     1. Display settings  remembers what the visitor chose in the
                          accessibility and colors panel, and adds the
                          Daylight / Night button to the navigation.
     2. Mobile menu       opens and closes the navigation on small screens
                          and keeps the ARIA attributes in sync.
     3. Home sections     highlights Home, About or Contact in the navigation
                          while scrolling the home page.
     4. Course bar        highlights the course you are looking at in the
                          sticky course bar (coursework page only).
     5. Other files       loads js/glass.js (liquid glass) and js/display.js
                          (the accessibility and colors panel) and
                          js/cards.js (3D project cards).

   Every part checks that its elements exist first, so the same file works
   on every page. Animation is all CSS (style/main.css), and the pages read
   the same without this file; only the menu button needs it on phones.

   Troubleshooting
   - The menu button does nothing: the button needs id="nav-toggle" and
     the menu (the links and the CV button) needs id="nav-menu". The
     navigation markup is the same on every page.
   - The look switch is missing: the browser doesn't support light-dark()
     in CSS, or the page has the always-dark navigation (the two games).
   - The course bar never highlights: every course <section> needs an id
     that matches a course bar link, for example id="cmps2680" for
     href="#cmps2680".
   ============================================================= */

(function () {
    'use strict';

    var root = document.documentElement;
    var here = document.currentScript ? document.currentScript.src : '';
    var header = document.querySelector('.globalnav');
    var alwaysDark = Boolean(header && header.classList.contains('globalnav--dark'));


    /* ---------- 1. Display settings and the look switch ---------- */
    // What a visitor picked in the accessibility and colors panel or with the
    // look switch. Each setting is an attribute on <html>: "look" becomes
    // data-look, and so on. The choices are saved together in localStorage
    // under "display". A setting that isn't there follows the device.
    // Pages whose <head> I write by hand also put them back there, before the
    // first paint; on the generated lab pages it happens here.
    var SETTINGS = ['scheme', 'look', 'text', 'vision', 'contrast', 'links', 'spacing', 'motion'];
    // The default is "gold" (Midnight and Gold)
    var SCHEMES = ['ember', 'aurora', 'electric'];
    var systemDark = window.matchMedia('(prefers-color-scheme: dark)');
    var systemContrast = window.matchMedia('(prefers-contrast: more)');
    var systemStill = window.matchMedia('(prefers-reduced-motion: reduce)');
    var canSwitch = Boolean(window.CSS && CSS.supports('color', 'light-dark(#fff, #000)'));

    function saved() {
        try {
            return JSON.parse(localStorage.getItem('display')) || {};
        } catch (error) {
            return {}; // nothing saved, or storage is blocked
        }
    }

    function apply(choices) {
        SETTINGS.forEach(function (name) {
            // Letters and digits only, so nothing odd in storage reaches the page
            // and no color scheme that the site no longer has
            if (/^[a-z0-9]+$/.test(choices[name] || '') && (name !== 'scheme' || SCHEMES.includes(choices[name]))) {
                root.dataset[name] = choices[name];
            } else {
                delete root.dataset[name];
            }
        });
        if (systemContrast.matches && !choices.contrast) {
            root.dataset.contrast = 'more';
        }
        // Motion: full, calm or off. A device that asks for less motion gets none.
        if (!choices.motion) {
            root.dataset.motion = systemStill.matches ? 'off' : 'full';
        }
        // Pictures that come in every color scheme: .../gold-day.webp and so on
        document.querySelectorAll('[data-scheme-picture]').forEach(function (image) {
            var file = image.getAttribute('src').replace(/[a-z]+(?=-(day|night)\.webp$)/, window.siteDisplay.scheme());
            if (file !== image.getAttribute('src')) {
                image.setAttribute('src', file);
            }
        });
        // The icon in the browser tab. The generated lab pages still name logo.svg.
        document.querySelectorAll('link[rel="icon"][type="image/svg+xml"]').forEach(function (icon) {
            var file = icon.getAttribute('href').replace(/images\/(logo|cr-[a-z]+)\.svg$/, 'images/cr-' + window.siteDisplay.scheme() + '.svg');
            if (file !== icon.getAttribute('href')) {
                icon.setAttribute('href', file);
            }
        });
        var canvas = getComputedStyle(document.body).backgroundColor;
        document.querySelectorAll('meta[name="theme-color"]').forEach(function (meta) {
            meta.content = canvas;
        });
        document.dispatchEvent(new CustomEvent('displaychange'));
    }

    function change(changes) {
        var choices = changes ? Object.assign(saved(), changes) : {};
        var kept = {};
        SETTINGS.forEach(function (name) {
            if (choices[name]) {
                kept[name] = choices[name];
            }
        });
        try {
            localStorage.setItem('display', JSON.stringify(kept));
        } catch (error) { /* storage is blocked: the choice lasts for this page */ }

        if (document.startViewTransition && root.dataset.motion !== 'off') {
            document.startViewTransition(function () {
                apply(kept);
            });
        } else {
            apply(kept);
        }
    }

    // Used by js/display.js and js/knot.js
    window.siteDisplay = {
        isNight: function () {
            return root.dataset.look ? root.dataset.look === 'night' : systemDark.matches;
        },
        scheme: function () {
            return { redgreen: 'electric', blueyellow: 'ember' }[root.dataset.vision] || root.dataset.scheme || 'gold';
        },
        set: change,   // set({ text: '130' }); an empty value goes back to the default
        reset: function () {
            change(null);
        }
    };

    if (alwaysDark) {
        // The games have their own design: only the colors of their bar follow
        apply({ scheme: saved().scheme, motion: saved().motion });
    } else if (canSwitch) {
        apply(saved());
        [systemContrast, systemStill].forEach(function (setting) {
            setting.addEventListener('change', function () {
                apply(saved());
            });
        });
    }

    if (header && !alwaysDark && canSwitch) {
        var lookButton = document.createElement('button');
        lookButton.type = 'button';
        lookButton.className = 'globalnav__look';
        // CSS shows the sun or the moon
        lookButton.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">' +
            '<g class="look-sun"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5"/></g>' +
            '<path class="look-moon" d="M20 14.2A8.4 8.4 0 0 1 9.8 4a8.4 8.4 0 1 0 10.2 10.2Z"/></svg>';

        var labelLookButton = function () {
            var label = window.siteDisplay.isNight() ? 'Switch to the Daylight look' : 'Switch to the Night look';
            lookButton.setAttribute('aria-label', label);
            lookButton.title = label;
        };
        labelLookButton();
        systemDark.addEventListener('change', labelLookButton);
        document.addEventListener('displaychange', labelLookButton);

        lookButton.addEventListener('click', function () {
            change({ look: window.siteDisplay.isNight() ? 'day' : 'night' });
        });
        header.querySelector('.globalnav__inner').append(lookButton);
    }


    /* ---------- 2. Mobile menu ---------- */
    // The button (#nav-toggle) controls the menu (#nav-menu: the links and
    // the CV button). On screens narrower than 834px the CSS turns the menu
    // into a full-screen panel that is shown while it has the class "is-open".
    var toggle = document.getElementById('nav-toggle');
    var menu = document.getElementById('nav-menu');

    function setMenuOpen(open) {
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        menu.classList.toggle('is-open', open);
        document.body.classList.toggle('menu-open', open); // stops the page behind from scrolling
    }

    if (toggle && menu) {
        toggle.addEventListener('click', function () {
            setMenuOpen(toggle.getAttribute('aria-expanded') !== 'true');
        });

        // Close the menu after choosing a link (needed for #section links).
        menu.addEventListener('click', function (event) {
            if (event.target.closest('a')) {
                setMenuOpen(false);
            }
        });

        // Escape closes the menu and returns focus to the button.
        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
                setMenuOpen(false);
                toggle.focus();
            }
        });

        // If the window grows past the mobile size, reset the menu.
        window.matchMedia('(min-width: 834px)').addEventListener('change', function (event) {
            if (event.matches) {
                setMenuOpen(false);
            }
        });
    }


    /* ---------- 3 and 4. Highlight the section on screen ---------- */
    // Watches the sections that the links point to and marks the link of the
    // one in the middle of the screen with aria-current="location".
    function highlight(links, onChange) {
        var linkById = {};
        var current = null;

        links.forEach(function (link) {
            linkById[link.hash.slice(1)] = link;
        });

        function mark(link) {
            if (link === current) {
                return;
            }
            links.forEach(function (other) {
                other.removeAttribute('aria-current');
            });
            current = link;
            if (link) {
                link.setAttribute('aria-current', 'location');
                onChange(link);
            }
        }

        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    mark(linkById[entry.target.dataset.nav || entry.target.id] || null);
                }
            });
        }, { rootMargin: '-45% 0px -50% 0px' }); // a thin line across the middle of the screen

        return observer;
    }

    // Home page: only the links to sections on this page take part. A section
    // without its own link names the link to light up with data-nav.
    var homeLinks = Array.prototype.slice.call(document.querySelectorAll('.globalnav__links a[href^="#"]'));

    if (homeLinks.length) {
        var homeObserver = highlight(homeLinks, function () {});
        document.querySelectorAll('main > section[id]').forEach(function (section) {
            homeObserver.observe(section);
        });
    }

    // Coursework page: also scroll the bar sideways so the link stays visible.
    var bar = document.querySelector('.localnav__list');

    if (bar) {
        var barObserver = highlight(Array.prototype.slice.call(bar.querySelectorAll('a')), function (link) {
            bar.scrollTo({
                left: link.offsetLeft - bar.clientWidth / 2 + link.clientWidth / 2,
                behavior: root.dataset.motion === 'off' ? 'auto' : 'smooth'
            });
        });
        // Back at the page intro, no course is current.
        document.querySelectorAll('.cw-hero, .course[id]').forEach(function (section) {
            barObserver.observe(section);
        });
    }


    /* ---------- 5. Other files ---------- */
    // The page is complete without them, so a failed download is ignored.
    function load(file) {
        import(new URL(file, here).href).catch(function () {});
    }

    if (here && !alwaysDark) {
        load('glass.js');
        if (canSwitch) {
            load('display.js');
        }

        // The 3D cards: only with full motion, and only where there is a pointer
        // to follow. Phones never download them.
        var hasPointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
        var loadCards = function () {
            if (root.dataset.motion === 'full') {
                document.removeEventListener('displaychange', loadCards);
                load('cards.js');
            }
        };
        if (hasPointer && document.querySelector('.showcase')) {
            document.addEventListener('displaychange', loadCards);
            loadCards();
        }
    }
})();
