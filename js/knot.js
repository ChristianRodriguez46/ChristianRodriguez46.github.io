/* =============================================================
   js/knot.js
   The slowly turning 3D knot on the home page, drawn with WebGL and no
   libraries.

   How it works
     1. Shape     a tube is swept along a trefoil knot, giving points and
                  normals (the direction each bit of surface faces).
     2. Shaders   the vertex shader turns the knot and adds perspective. The
                  fragment shader colors each pixel from its normal. Night has
                  a dark body with lime edges; Daylight has chrome that
                  reflects a pale sky and a vermilion horizon. Switching looks
                  fades from one to the other.
     3. Running   one frame per screen refresh, only while the knot is on
                  screen and the tab is visible.

   Visitors who ask for reduced motion get one still picture. Without WebGL
   the canvas stays empty and the rest of the page is unaffected.
   ============================================================= */

const canvas = document.querySelector('.knot');
const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
const still = matchMedia('(prefers-reduced-motion: reduce)');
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


/* ---------- 2. Shaders ---------- */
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
uniform float night;   // 0 Daylight, 1 Night

vec3 nightColor(vec3 n, float light) {
    vec3 color = mix(vec3(0.059, 0.071, 0.086), vec3(0.227, 0.263, 0.302), light * 0.9);
    float edge = min(1.0, pow(1.0 - abs(n.z), 2.4) * 1.05);
    color = mix(color, vec3(0.784, 1.0, 0.243), edge);
    return mix(color, vec3(1.0), pow(light, 28.0) * 0.8);
}

vec3 dayColor(vec3 n, float light) {
    float t = -n.y * 2.0 * n.z - n.y * 0.35;   // where the reflection lands, from ground to sky
    vec3 color = mix(vec3(0.639, 0.651, 0.616), vec3(0.941, 0.541, 0.365), smoothstep(-0.55, -0.12, t));
    color = mix(color, vec3(0.290, 0.302, 0.275), smoothstep(-0.12, 0.02, t));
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
    const lookIsNight = () => {
        const look = document.documentElement.dataset.look;
        return look ? look === 'night' : systemDark.matches;
    };

    let time = 0;
    let night = lookIsNight() ? 1 : 0;
    let onScreen = true;
    let last = 0;
    let request = 0;

    function draw() {
        const [a, b, c] = [time * 0.12, time * 0.35, 0.55];   // turns around z, y and x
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
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
    }

    function frame(now) {
        request = 0;
        const step = Math.min(0.05, (now - last) / 1000);
        last = now;
        const goal = lookIsNight() ? 1 : 0;

        if (still.matches) {
            night = goal;
            draw();
            return;
        }
        time += step;
        night += Math.sign(goal - night) * Math.min(Math.abs(goal - night), step * 2.5);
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

    document.addEventListener('lookchange', start);
    systemDark.addEventListener('change', start);
    still.addEventListener('change', start);
}

if (gl) {
    run();
}
