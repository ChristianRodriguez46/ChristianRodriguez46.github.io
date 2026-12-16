/* =============================================================
   js/knot.js
   The slowly turning 3D knot on the home page, drawn with WebGL and no
   libraries.

   How it works
     1. Shape     a tube is swept along a trefoil knot, giving points and
                  normals (the direction each bit of surface faces).
     2. Shaders   the vertex shader turns the knot and adds perspective. The
                  fragment shader colors each pixel from its normal. Night has
                  a dark body with glowing edges; Daylight has chrome that
                  reflects a pale sky and a colored horizon. Switching looks
                  fades from one to the other.
     3. Running   one frame per screen refresh, only while the knot is on
                  screen and the tab is visible.

   With motion turned off, or a device that asks for less motion, it is one
   still picture. Without WebGL
   the canvas stays empty and the rest of the page is unaffected.
   ============================================================= */

const canvas = document.querySelector('.knot');
const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
const motion = () => document.documentElement.dataset.motion;   // full, calm or off; see main.js
const systemDark = matchMedia('(prefers-color-scheme: dark)');


/* ---------- 1. Shape ---------- */
const SEGMENTS = 320;   // along the knot
const SIDES = 40;       // around the tube
const TUBE = 0.42;      // tube radius

function buildKnot() {
    const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const unit = (a) => {
        const length = Math.hypot(...a) || 1;
        return a.map((n) => n / length);
    };
    const curve = (u) => {
        const r = 2 + Math.cos(3 * u);
        return [r * Math.cos(2 * u), r * Math.sin(2 * u), -Math.sin(3 * u)];
    };

    const vertices = [];   // x y z, then the normal's x y z
    const triangles = [];

    for (let i = 0; i < SEGMENTS; i++) {
        const u = i / SEGMENTS * Math.PI * 2;
        const here = curve(u);
        const next = curve(u + 0.01);
        const along = subtract(next, here);
        const side = unit(cross(along, add(next, here)));
        const up = unit(cross(side, along));

        for (let j = 0; j < SIDES; j++) {
            const v = j / SIDES * Math.PI * 2;
            const normal = [0, 1, 2].map((k) => -Math.cos(v) * up[k] + Math.sin(v) * side[k]);
            vertices.push(...here.map((n, k) => n + normal[k] * TUBE), ...normal);

            const a = i * SIDES + j;
            const b = ((i + 1) % SEGMENTS) * SIDES + j;
            const c = ((i + 1) % SEGMENTS) * SIDES + (j + 1) % SIDES;
            const d = i * SIDES + (j + 1) % SIDES;
            triangles.push(a, b, c, a, c, d);
        }
    }
    return { vertices: new Float32Array(vertices), triangles: new Uint16Array(triangles) };
}


/* ---------- 2. Colors and shaders ---------- */
// For each color scheme. Night: the dark body, its lit side, the glowing edge
// and the brightest part of that edge. Daylight: the horizon reflected in the
// chrome, and the dark line above it.
const COLORS = {
    gold: { body: '#0a0e1c', side: '#2c3558', edge: '#d4af37', hot: '#fff0bd', horizon: '#d9a441', line: '#3a3a4a' },
    ember: { body: '#1d0510', side: '#6a1a22', edge: '#ff7a2a', hot: '#ffe3a3', horizon: '#e8672c', line: '#5a1a24' },
    aurora: { body: '#0c0a35', side: '#2b3a9a', edge: '#3fe0c5', hot: '#e9dcff', horizon: '#4fc3c0', line: '#2c2a78' },
    electric: { body: '#05071a', side: '#1b2a78', edge: '#2046ff', hot: '#cfe9ff', horizon: '#4f74ff', line: '#1d2550' }
};
const PARTS = Object.keys(COLORS.gold);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const palette = (scheme) => PARTS.flatMap((part) => rgb((COLORS[scheme] || COLORS.gold)[part]));

const VERTEX = `
attribute vec3 position;
attribute vec3 normal;
uniform mat3 turn;
varying vec3 facing;
void main() {
    facing = turn * normal;
    vec3 p = turn * position;
    float camera = 11.0;
    // 0.272 fits the widest view of the knot inside the canvas
    gl_Position = vec4(p.x * 0.272 * camera, -p.y * 0.272 * camera, -p.z * 0.1 * (camera - p.z), camera - p.z);
}`;

/* facing: x points right, y down and z toward the viewer */
const FRAGMENT = `
precision highp float;
varying vec3 facing;
uniform float night;      // 0 Daylight, 1 Night
uniform vec3 colors[6];   // body, side, edge, hot, horizon, line

vec3 nightColor(vec3 n, float light) {
    vec3 color = mix(colors[0], colors[1], light * 0.9);
    float edge = min(1.0, pow(1.0 - abs(n.z), 2.4) * 1.05);
    color = mix(color, mix(colors[2], colors[3], edge * edge * edge), edge);
    return mix(color, vec3(1.0), pow(light, 28.0) * 0.8);
}

vec3 dayColor(vec3 n, float light) {
    float t = -n.y * 2.0 * n.z - n.y * 0.35;   // where the reflection lands, from ground to sky
    vec3 color = mix(vec3(0.639, 0.651, 0.616), colors[4], smoothstep(-0.55, -0.12, t));
    color = mix(color, colors[5], smoothstep(-0.12, 0.02, t));
    color = mix(color, vec3(0.843, 0.851, 0.824), smoothstep(0.02, 0.3, t));
    color = mix(color, vec3(1.0), smoothstep(0.3, 0.8, t));
    color = mix(color, mix(vec3(0.553, 0.565, 0.533), vec3(1.0), light), 0.22);
    return mix(color, vec3(1.0), pow(light, 30.0) * 0.8);
}

void main() {
    vec3 n = normalize(facing);
    float light = max(0.0, dot(n, normalize(vec3(-0.45, -0.6, 0.66))));
    gl_FragColor = vec4(mix(dayColor(n, light), nightColor(n, light), night), 1.0);
}`;

function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(`[knot.js] ${gl.getShaderInfoLog(shader)}`);
    }
    return shader;
}


/* ---------- 3. Running ---------- */
function run() {
    const { vertices, triangles } = buildKnot();
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);
    ['position', 'normal'].forEach((name, i) => {
        const at = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 24, i * 12);
    });
    gl.enable(gl.DEPTH_TEST);

    const turnAt = gl.getUniformLocation(program, 'turn');
    const nightAt = gl.getUniformLocation(program, 'night');
    const colorsAt = gl.getUniformLocation(program, 'colors');
    // main.js, which runs first, keeps the visitor's choices
    const { isNight, scheme } = window.siteDisplay;

    let time = 0;
    let night = isNight() ? 1 : 0;
    let colors = palette(scheme());
    let onScreen = true;
    let last = 0;
    let request = 0;
    let lean = [0, 0];       // how far the knot leans toward the pointer and the scroll
    let leanGoal = [0, 0];

    function draw() {
        // Turns around z, y and x
        const [a, b, c] = [time * 0.12, time * 0.35 + lean[0], 0.55 + lean[1]];
        const [cz, sz, cy, sy, cx, sx] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
        // Column by column: where the x, y and z axes end up
        const column = (x, y, z) => {
            const x1 = x * cz - y * sz;
            const y1 = x * sz + y * cz;
            const x2 = x1 * cy + z * sy;
            const z2 = -x1 * sy + z * cy;
            return [x2, y1 * cx - z2 * sx, y1 * sx + z2 * cx];
        };
        gl.uniformMatrix3fv(turnAt, false, [...column(1, 0, 0), ...column(0, 1, 0), ...column(0, 0, 1)]);
        gl.uniform1f(nightAt, night);
        gl.uniform3fv(colorsAt, colors);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
    }

    function frame(now) {
        request = 0;
        const step = Math.min(0.05, (now - last) / 1000);
        last = now;
        const goal = isNight() ? 1 : 0;
        const goalColors = palette(scheme());

        if (motion() === 'off') {
            night = goal;
            colors = goalColors;
            draw();
            return;
        }
        time += step;
        const target = motion() === 'full' ? leanGoal : [0, 0];
        lean = lean.map((value, i) => value + (target[i] - value) * Math.min(1, step * 4));
        night += Math.sign(goal - night) * Math.min(Math.abs(goal - night), step * 2.5);
        colors = colors.map((value, i) => value + (goalColors[i] - value) * Math.min(1, step * 6));
        draw();
        if (onScreen) {
            request = requestAnimationFrame(frame);
        }
    }

    function start() {
        if (!request) {
            request = requestAnimationFrame(frame);
        }
    }

    new ResizeObserver(() => {
        const ratio = Math.min(2, devicePixelRatio || 1);
        canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
        canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
        draw();
    }).observe(canvas);

    new IntersectionObserver((entries) => {
        onScreen = entries[0].isIntersecting;
        if (onScreen) {
            start();
        }
    }).observe(canvas);

    document.addEventListener('displaychange', start);
    systemDark.addEventListener('change', start);

    // Full motion: the knot leans toward the pointer and rolls as the page scrolls
    let pointer = [0, 0];
    const follow = () => {
        leanGoal = [pointer[0] * 0.9, pointer[1] * 0.5 + scrollY / innerHeight * 1.6];
    };
    addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'touch') {
            pointer = [event.clientX / innerWidth - 0.5, event.clientY / innerHeight - 0.5];
            follow();
        }
    }, { passive: true });
    addEventListener('scroll', follow, { passive: true });
}

if (gl) {
    run();
}
