/* =============================================================
   js/cards.js
   Full motion for the project cards. main.js loads this file only when
   motion is set to Full and the visitor has a mouse or trackpad.

     1. The card tilts toward the pointer, and its parts sit at different
        depths (the depths are in section 5 of style/main.css).
     2. The puck flies into the Breakaway net. The frames come from
        blender/breakaway_net.py.

   Keeping the page fast
   - Nothing is downloaded until the pointer rests on the Breakaway card.
   - The shot plays once per visit to the card, then waits REST before it
     can play again.
   - It never plays on a data-saving or slow connection, off screen or in a
     tab that isn't showing, and it stops for good on a computer that can't
     keep up.
   - Nothing runs between shots: each loop ends when its movement does.
   ============================================================= */

const DELAY = 150;      // ms the pointer has to rest on the card first
const REST = 5000;      // ms after a shot before it can play again
const HOLD = 900;       // ms the puck stays in the net
const FPS = 30;         // speed of the rendered frames
const TOO_SLOW = 0.5;   // share of the frames that must be drawn to play again

const TILT = 7;         // degrees, at the edge of the card
const EASE = 0.14;      // how quickly the card follows the pointer

const display = window.siteDisplay;
const isFull = () => document.documentElement.dataset.motion === 'full';


/* ---------- 1. Tilt ---------- */
function addTilt(card) {
    let box = null;
    let goal = [0, 0];
    let now = [0, 0];
    let request = 0;

    function frame() {
        now = now.map((value, i) => value + (goal[i] - value) * EASE);
        const settled = now.every((value, i) => Math.abs(goal[i] - value) < 0.02);
        if (settled) {
            now = goal;
        }
        card.style.setProperty('--tilt-x', `${now[0].toFixed(2)}deg`);
        card.style.setProperty('--tilt-y', `${now[1].toFixed(2)}deg`);
        request = settled ? 0 : requestAnimationFrame(frame);
    }

    function turn(x, y) {
        goal = isFull() ? [x, y] : [0, 0];
        request ||= requestAnimationFrame(frame);
    }

    card.addEventListener('pointerenter', () => {
        // Measured once, because the tilt itself changes the measurements
        const { left, top, width, height } = card.getBoundingClientRect();
        box = { left: left + scrollX, top: top + scrollY, width, height };
    });
    card.addEventListener('pointermove', (event) => {
        if (!box || event.pointerType === 'touch') {
            return;
        }
        const x = (event.pageX - box.left) / box.width - 0.5;
        const y = (event.pageY - box.top) / box.height - 0.5;
        turn(-y * 2 * TILT, x * 2 * TILT);
    });
    card.addEventListener('pointerleave', () => turn(0, 0));

    // With a keyboard, the card leans a little while something in it has focus
    card.addEventListener('focusin', (event) => {
        if (event.target.matches(':focus-visible')) {
            turn(2, -4);
        }
    });
    card.addEventListener('focusout', () => turn(0, 0));
    card.classList.add('is-3d');
}


/* ---------- 2. The shot ---------- */
// From pack_frames.py. The picture is SIZE; PATH is the top left corner of the
// puck's square on every frame; GOAL is the part of the net that moves, and
// GOAL_FRAMES the shot's frames it was saved for.
const SIZE = [1400, 1008];
const CELL = 320;
const PATH = /*PATH*/[[678, 661], [677, 636], [674, 568], [669, 477], [664, 386], [660, 309], [657, 251], [654, 212], [653, 189], [651, 180], [651, 184], [650, 193], [648, 193], [646, 197], [643, 204], [641, 214], [639, 227], [637, 244], [635, 264], [633, 287], [630, 314], [628, 345], [626, 379], [624, 417], [622, 459], [620, 505], [619, 520], [619, 513], [619, 509], [619, 508], [619, 510], [619, 513], [619, 517], [619, 521], [619, 524], [619, 525]];
const GOAL = /*GOAL*/[187.25, 45.5, 890.75, 687.75];
const GOAL_FRAMES = /*FRAMES*/[11, 12, 13, 15, 18, 22, 26];
const PUCK_ACROSS = 6;
const GOAL_ACROSS = 3;

function addShot(card) {
    const art = card.querySelector('.showcase__art--photo');
    const folder = new URL('../images/breakaway/', import.meta.url);

    let version = '';      // the colors that are loaded, such as "gold-day"
    let layers = null;
    let waiting = 0;
    let playing = false;
    let readyAt = 0;
    let gaveUp = false;

    const wanted = () => `${display.scheme()}-${display.isNight() ? 'night' : 'day'}`;

    function mayPlay() {
        const connection = navigator.connection;
        const slowLine = connection && (connection.saveData || /2g|3g/.test(connection.effectiveType));
        return isFull() && !gaveUp && !playing && !slowLine && !document.hidden && performance.now() >= readyAt;
    }

    async function picture(name, part) {
        const image = new Image();
        image.src = new URL(`${name}-${part}.webp`, folder);
        await image.decode();
        return image;
    }

    function canvas(name) {
        const element = document.createElement('canvas');
        element.className = `showcase__layer showcase__layer--${name}`;
        [element.width, element.height] = SIZE;
        return element;
    }

    async function load() {
        const name = wanted();
        if (version === name) {
            return;
        }
        const [ice, net, goal, puck] = await Promise.all(['ice', 'net', 'goal', 'puck'].map((part) => picture(name, part)));
        unload();
        ice.className = 'showcase__layer';
        ice.alt = '';
        layers = { ice, net, goal, puck, netCanvas: canvas('net'), puckCanvas: canvas('puck') };
        drawNet(0);
        drawPuck(0);
        art.append(ice, layers.netCanvas, layers.puckCanvas);
        version = name;
    }

    function unload() {
        art.querySelectorAll('.showcase__layer').forEach((layer) => layer.remove());
        layers = null;
        version = '';
    }

    function drawNet(frame) {
        const context = layers.netCanvas.getContext('2d');
        context.clearRect(0, 0, ...SIZE);
        context.drawImage(layers.net, 0, 0, ...SIZE);
        const index = GOAL_FRAMES.findLastIndex((saved) => saved <= frame);
        if (index === -1 || index === GOAL_FRAMES.length - 1) {
            return;   // the net hangs still
        }
        const width = layers.goal.width / GOAL_ACROSS;
        const height = layers.goal.height / Math.ceil((GOAL_FRAMES.length - 1) / GOAL_ACROSS);
        context.clearRect(...GOAL);
        context.drawImage(layers.goal, index % GOAL_ACROSS * width, Math.floor(index / GOAL_ACROSS) * height, width, height, ...GOAL);
    }

    function drawPuck(frame) {
        const context = layers.puckCanvas.getContext('2d');
        context.clearRect(0, 0, ...SIZE);
        context.drawImage(layers.puck, frame % PUCK_ACROSS * CELL, Math.floor(frame / PUCK_ACROSS) * CELL, CELL, CELL, ...PATH[frame], CELL, CELL);
    }

    function play() {
        playing = true;
        const mine = layers;
        const start = performance.now();
        let shown = 0;
        let drawn = 0;

        function finish() {
            playing = false;
            readyAt = performance.now() + REST;
        }

        function step(time) {
            if (layers !== mine) {
                finish();   // the colors changed halfway
                return;
            }
            const frame = Math.min(PATH.length - 1, Math.max(0, Math.floor((time - start) / 1000 * FPS)));
            if (frame !== shown) {
                shown = frame;
                drawn += 1;
                drawPuck(frame);
                drawNet(frame);
            }
            if (frame < PATH.length - 1) {
                requestAnimationFrame(step);
                return;
            }
            gaveUp = drawn < PATH.length * TOO_SLOW;
            // The puck fades out in the net and is back at its starting place
            setTimeout(async () => {
                const fade = (from, to) => mine.puckCanvas.animate({ opacity: [from, to] }, { duration: 250, fill: 'forwards' }).finished;
                await fade(1, 0);
                if (layers === mine) {
                    drawPuck(0);
                }
                await fade(0, 1);
                finish();
            }, HOLD);
        }
        requestAnimationFrame(step);
    }

    async function shoot() {
        if (!mayPlay()) {
            return;
        }
        try {
            await load();
        } catch {
            gaveUp = true;   // a picture is missing: the still one stays
            return;
        }
        // The pointer may have left, or the tab may be hidden, by now
        if (mayPlay() && layers && card.matches(':hover, :focus-within')) {
            play();
        }
    }

    const arrive = () => {
        clearTimeout(waiting);
        waiting = setTimeout(shoot, DELAY);
    };
    card.addEventListener('pointerenter', (event) => event.pointerType !== 'touch' && arrive());
    card.addEventListener('pointerleave', () => clearTimeout(waiting));
    card.addEventListener('focusin', (event) => {
        // Not again for every link inside the card
        if (event.target.matches(':focus-visible') && !card.contains(event.relatedTarget)) {
            arrive();
        }
    });

    const refresh = () => {
        if (version && version !== wanted()) {
            unload();
        }
    };
    document.addEventListener('displaychange', refresh);
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', refresh);
}


/* ---------- Start ---------- */
for (const card of document.querySelectorAll('.showcase')) {
    addTilt(card);
    if (card.querySelector('[data-scheme-picture]')) {   // the Breakaway card
        addShot(card);
    }
}
