/* =============================================================
   js/display.js
   The accessibility and colors panel: the round button at the bottom right
   on large screens, or "Accessibility and colors" in the menu on phones.

   Each choice is an attribute on <html> (data-scheme, data-text and so on).
   main.js saves the choices in localStorage under "display" and puts them
   back on every page; the styles for them are in section 8 of
   style/main.css. Until a visitor chooses something, the page follows the
   settings of their device.

   To add a choice: add a group or a switch below, its name to SETTINGS in
   main.js, then its rule in section 8.
   ============================================================= */

const display = window.siteDisplay;
const root = document.documentElement;

// [setting, title, [[value, label], ...], note]. The empty value is the default.
// Switches: [setting, value when on, label, value when off].
const GROUPS = [
    ['scheme', 'Colors', [['', 'Midnight and Gold'], ['ember', 'Ember'], ['aurora', 'Aurora'], ['electric', 'Electric']]],
    ['look', 'Light or dark', [['', 'Device'], ['day', 'Light'], ['night', 'Dark']]],
    ['text', 'Text size', [['', '100%'], ['115', '115%'], ['130', '130%'], ['150', '150%']]],
    ['motion', 'Motion', [['full', 'Full'], ['calm', 'Reduced'], ['off', 'None']]],
    ['vision', 'Color vision', [['', 'Standard'], ['redgreen', 'Red-green'], ['blueyellow', 'Blue-yellow'], ['gray', 'No color']],
        'Red-green uses the Electric colors and Blue-yellow uses Ember, because those stay easy to tell apart.']
];
const SWITCHES = [
    ['contrast', 'more', 'Stronger contrast', 'normal'],
    ['links', 'underline', 'Underline links'],
    ['spacing', 'wide', 'Wider text spacing']
];

const ICON = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false">' +
    '<circle cx="12" cy="4.6" r="1.9" fill="currentColor"/>' +
    '<path d="M4.8 8.6 10 9.8v4.1l-2.1 6.3M19.2 8.6 14 9.8v4.1l2.1 6.3M10 9.8h4M10 13.9h4" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';


/* ---------- Building the panel ---------- */
function group([name, title, options, note]) {
    const choices = options.map(([value, label]) => `
        <label class="choice">
            <input type="radio" name="display-${name}" value="${value}">
            <span>${name === 'scheme' ? `<i class="swatch swatch--${value || 'gold'}" aria-hidden="true"></i>` : ''}${label}</span>
        </label>`).join('');
    return `<fieldset class="display__group" data-setting="${name}"${note ? ` aria-describedby="display-${name}-note"` : ''}>
        <legend>${title}</legend>
        <div class="display__choices">${choices}</div>
        ${note ? `<p class="display__note" id="display-${name}-note">${note}</p>` : ''}
    </fieldset>`;
}

const panel = document.createElement('section');
panel.className = 'display';
panel.id = 'display-panel';
panel.hidden = true;
panel.setAttribute('role', 'dialog');
panel.setAttribute('aria-labelledby', 'display-title');
panel.innerHTML = `
    <header class="display__head">
        <h2 id="display-title" tabindex="-1">Accessibility and colors</h2>
        <button type="button" class="display__close" aria-label="Close">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
        </button>
    </header>
    ${GROUPS.map(group).join('')}
    <div class="display__group">
        ${SWITCHES.map(([name, value, label, off = '']) => `
        <label class="switch"><input type="checkbox" role="switch" data-setting="${name}" data-off="${off}" value="${value}"><span>${label}</span></label>`).join('')}
    </div>
    <button type="button" class="button button--secondary button--small display__reset">Reset everything</button>`;

const button = document.createElement('button');
button.type = 'button';
button.className = 'display-button glass';
button.innerHTML = ICON;
button.title = 'Accessibility and colors';
button.setAttribute('aria-label', 'Accessibility and colors');

// The same thing as a line in the phone menu
const menuButton = document.createElement('button');
menuButton.type = 'button';
menuButton.className = 'globalnav__display';
menuButton.innerHTML = `${ICON}<span>Accessibility and colors</span>`;

for (const b of [button, menuButton]) {
    b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-controls', panel.id);
}
document.body.append(button, panel);
document.getElementById('nav-menu')?.append(menuButton);


/* ---------- Showing the current choices ---------- */
function sync() {
    for (const input of panel.querySelectorAll('input[type="radio"]')) {
        const name = input.closest('fieldset').dataset.setting;
        // Two of the color vision choices bring their own scheme
        const current = name === 'scheme' ? display.scheme().replace('gold', '') : root.dataset[name] || '';
        input.checked = input.value === current;
    }
    for (const input of panel.querySelectorAll('input[type="checkbox"]')) {
        input.checked = root.dataset[input.dataset.setting] === input.value;
    }
}

panel.addEventListener('change', (event) => {
    const input = event.target;
    if (input.type === 'checkbox') {
        display.set({ [input.dataset.setting]: input.checked ? input.value : input.dataset.off });
        return;
    }
    const name = input.closest('fieldset').dataset.setting;
    const choice = { [name]: input.value };
    if (name === 'scheme' && root.dataset.vision !== 'gray') {
        choice.vision = '';   // picking colors by hand wins over a color vision choice
    }
    display.set(choice);
});

panel.querySelector('.display__reset').addEventListener('click', display.reset);
document.addEventListener('displaychange', sync);


/* ---------- Opening and closing ---------- */
let opener = null;

function setOpen(open) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-expanded', String(open));
}

function open(from) {
    opener = from;
    sync();
    setOpen(true);
    panel.querySelector('h2').focus({ preventScroll: true });
}

function close(returnFocus) {
    if (panel.hidden) {
        return;
    }
    setOpen(false);
    if (returnFocus) {
        opener.focus();
    }
}

button.addEventListener('click', () => (panel.hidden ? open(button) : close(true)));
menuButton.addEventListener('click', () => {
    const toggle = document.getElementById('nav-toggle');
    toggle.click();   // closes the menu, so the page shows behind the panel
    open(toggle);
});
panel.querySelector('.display__close').addEventListener('click', () => close(true));
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        close(true);
    }
});
document.addEventListener('pointerdown', (event) => {
    if (!panel.contains(event.target) && !button.contains(event.target)) {
        close(false);
    }
});
