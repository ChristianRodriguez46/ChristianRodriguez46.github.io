/* =============================================================
   js/live-link.js
   Shows the link to the CAPK Resource Directory only while that site is up.

   The link in Projects/capk-directory/index.html starts hidden. Its
   data-live-check is the address of a small stylesheet on the other site.
   This file loads that stylesheet and tests that its rule really works: it
   puts an <input data-state-field> in capitals. If it does, the link shows.

   Why test the rule: "the address answers" isn't enough. An expired domain
   often answers every address with an ad page, and the browser still reports
   the stylesheet as loaded. A site that is down, an expired certificate and
   a missing file fail too, and so does having no JavaScript. In every one
   of those cases the link stays hidden.

   The test runs in a shadow root, so the other site's CSS can't change this
   page, and none of its code runs here. It starts after the page has loaded,
   so a slow server never holds the page up.

   Troubleshooting
   - The link never appears: open the data-live-check address in a browser.
     It must show the input[data-state-field] rule. If that file was renamed
     or changed, use another rule and update makeProbe and isStyled.
   ============================================================= */

(() => {
    'use strict';

    const LIMIT = 6000; // longest wait for an answer, in milliseconds

    const makeProbe = () => {
        const probe = document.createElement('input');
        probe.setAttribute('data-state-field', '');
        return probe;
    };
    const isStyled = (probe) => getComputedStyle(probe).textTransform === 'uppercase';

    const check = (link) => {
        const host = document.createElement('div');
        const sheet = document.createElement('link');
        const probe = makeProbe();
        let timer = 0;

        const finish = () => {
            clearTimeout(timer);
            sheet.onload = sheet.onerror = null;
            link.hidden = !isStyled(probe);
            host.remove();
        };

        host.hidden = true;
        sheet.rel = 'stylesheet';
        sheet.referrerPolicy = 'no-referrer';
        sheet.onload = sheet.onerror = finish;
        // The time makes every check a new request, so a saved copy can't hide that the site is down
        sheet.href = `${link.dataset.liveCheck}?check=${Date.now()}`;
        timer = setTimeout(finish, LIMIT);
        host.attachShadow({ mode: 'open' }).append(sheet, probe);
        document.body.append(host);
    };

    const start = () => document.querySelectorAll('a[data-live-check]').forEach(check);
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
})();
