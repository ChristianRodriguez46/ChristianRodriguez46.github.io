/* =============================================================
   js/glass.js
   Liquid glass: makes the glass panels bend what is behind them.

   Every glass panel (navigation bar, course bar, the card on the home
   page) is frosted glass in every browser; that part is plain CSS
   (section 4 of style/main.css). In Chromium browsers (Chrome, Edge,
   Opera) this file also gives each panel an SVG displacement map, so the
   page behind it bends near the rim, like a lens.

   Safari and Firefox don't draw SVG filters inside backdrop-filter
   (checked December 2026), so they keep the frosted version. So do
   visitors who ask for reduced transparency.

   main.js loads this file. To add a panel, give it class="glass".
   ============================================================= */

const PANELS = '.globalnav:not(.globalnav--dark), .localnav, .glass';
const BEZEL = 24;       // how far in from the rim the bend reaches, in px
const SVG = 'http://www.w3.org/2000/svg';

const supported = Boolean(navigator.userAgentData?.brands.some((b) => b.brand === 'Chromium'))
    && CSS.supports('backdrop-filter', 'url(#x)')
    && !matchMedia('(prefers-reduced-transparency: reduce)').matches;

/* A picture of a rounded rectangle where red and green say how far to push
   each pixel sideways and up or down. The middle stays flat (128, 128). */
function lensMap(w, h, radius, bezel) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(w, h);
    const distance = (x, y) => {
        const qx = Math.abs(x - w / 2) - (w / 2 - radius);
        const qy = Math.abs(y - h / 2) - (h / 2 - radius);
        return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - radius;
    };

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const inside = -distance(x + 0.5, y + 0.5);
            let dx = 0;
            let dy = 0;
            if (inside > 0 && inside < bezel) {
                const nx = distance(x + 1.5, y + 0.5) - distance(x - 0.5, y + 0.5);
                const ny = distance(x + 0.5, y + 1.5) - distance(x + 0.5, y - 0.5);
                const length = Math.hypot(nx, ny) || 1;
                const t = 1 - inside / bezel;
                const push = t * t * (3 - 2 * t);
                dx = nx / length * push;
                dy = ny / length * push;
            }
            const i = (y * w + x) * 4;
            image.data[i] = 128 + dx * 127;
            image.data[i + 1] = 128 + dy * 127;
            image.data[i + 2] = 128;
            image.data[i + 3] = 255;
        }
    }
    ctx.putImageData(image, 0, 0);
    return canvas.toDataURL();
}

function make(tag, attributes, parent) {
    const el = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) {
        el.setAttribute(name, value);
    }
    parent.append(el);
    return el;
}

if (supported) {
    const defs = make('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' }, document.body);
    const sizes = new Map();

    const build = (panel, id) => {
        const w = panel.offsetWidth;
        const h = panel.offsetHeight;
        if (!w || !h || sizes.get(panel) === `${w}x${h}`) {
            return;
        }
        sizes.set(panel, `${w}x${h}`);

        const radius = Math.min(parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0, h / 2, w / 2);
        const bezel = Math.min(BEZEL, h / 2.2, w / 2.2);
        defs.querySelector(`#${id}`)?.remove();
        const filter = make('filter', {
            id, x: 0, y: 0, width: w, height: h,
            filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB'
        }, defs);
        make('feImage', { href: lensMap(w, h, radius, bezel), x: 0, y: 0, width: w, height: h, result: 'map', preserveAspectRatio: 'none' }, filter);
        make('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: Math.round(bezel * 1.7), xChannelSelector: 'R', yChannelSelector: 'G' }, filter);

        panel.style.setProperty('--glass-filter', `blur(6px) url(#${id}) saturate(170%)`);
        panel.classList.add('refract');
    };

    document.querySelectorAll(PANELS).forEach((panel, i) => {
        new ResizeObserver(() => build(panel, `glass-${i}`)).observe(panel);
    });
}
