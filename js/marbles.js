// Glass marbles, drawn by a small shader: each one is a real sphere with something inside it.
import { GEMS, VERT as GEM_VERT, frag, reach } from './gems.js';

export const COLORS = ['#ff5a4d', '#ff9a1f', '#ffd21f', '#b4e62c', '#3fdc9a', '#48c2ff', '#93a2ff', '#ff86c8'];
export const DAY_COLORS = ['#ff86c8', '#48c2ff', '#ff7a5c', '#ffd21f', '#3fdc9a', '#ffa02e', '#a3adff']; // Sunday first

// kind = how the inside is made. Regular marbles are 0, 1 or 2, by their seed.
export const FINDS = [
  { id: 'steelie', name: 'Steelie', kind: 4, c: ['#d5dbe2', '#6f7a86'] },
  { id: 'sunflower', name: 'Sunflower', kind: 1, c: ['#ffd21f', '#2f7bff'] },
  { id: 'galaxy', name: 'Galaxy', kind: 3, c: ['#7a5cff', '#ff6fb5'] },
  { id: 'lava', name: 'Lava', kind: 7, c: ['#ff5a1f', '#ffd21f'] },
  { id: 'zebra', name: 'Zebra', kind: 2, c: ['#fafafa', '#141414'] },
  { id: 'planet', name: 'Gas giant', kind: 5, c: ['#f2b66d', '#b4552b'] },
  { id: 'ice', name: 'Ice core', kind: 6, c: ['#c9f3ff', '#3a9dff'] },
  { id: 'bubble', name: 'Soda', kind: 8, c: ['#8ff0d0', '#1aa37a'] },
  { id: 'oxblood', name: 'Oxblood', kind: 1, c: ['#7d0f1c', '#f3efe6'] },
  { id: 'neptune', name: 'Neptune', kind: 5, c: ['#5fb8ff', '#1d3fae'] },
  { id: 'opal', name: 'Opal', kind: 9, c: ['#ffffff', '#ffb7e6'] },
  { id: 'ember', name: 'Ember', kind: 7, c: ['#ff2f6d', '#ff9a1f'] },
  { id: 'nebula', name: 'Nebula', kind: 3, c: ['#22d3a6', '#3a6bff'] },
  { id: 'jade', name: 'Jade', kind: 6, c: ['#d8ffd0', '#1f9d55'] },
  { id: 'rainbow', name: 'Oil slick', kind: 9, c: ['#7a5cff', '#22d3a6'] },
  { id: 'gold', name: 'Solid gold', kind: 4, c: ['#ffd76a', '#a86a10'] },
];

const VERT = `
attribute vec2 aCorner; attribute vec3 aAt; attribute vec4 aQ; attribute vec3 aA; attribute vec3 aB; attribute vec3 aK;
uniform vec2 uSize; uniform float uDpr;
varying vec2 p; varying vec4 q; varying vec3 ca; varying vec3 cb; varying vec3 k; varying float px;
void main(){
  p = aCorner * vec2(1., -1.); q = aQ; ca = aA; cb = aB; k = aK; px = aAt.z * uDpr;
  vec2 s = (aAt.xy + aCorner * aAt.z) / uSize * 2. - 1.;
  gl_Position = vec4(s.x, -s.y, 0., 1.);
}`;

const FRAG = `
precision highp float;
varying vec2 p; varying vec4 q; varying vec3 ca; varying vec3 cb; varying vec3 k; varying float px;
vec3 rot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float hash(vec3 v){ v = fract(v * .3183099 + .1); v *= 17.; return fract(v.x * v.y * v.z * (v.x + v.y + v.z)); }
float noise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
vec2 tw(vec2 v, float a){ float s = sin(a), c = cos(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
vec3 hue(float h){ return .55 + .45 * cos(6.2831 * (h + vec3(0., .33, .67))); }

// color and thickness of what is inside, at a point of the marble
vec4 inside(vec3 v, float kind, float seed){
  float r = length(v);
  if (kind < .5) {                       // twisted ribbon
    vec2 s = tw(v.xz, v.y * 2.6 + seed);
    float rib = smoothstep(.17, .03, abs(s.x + .12 * sin(v.y * 4. + seed))) * smoothstep(.9, .74, r);
    vec3 c = mix(ca, cb, smoothstep(-.12, .12, s.y));
    return vec4(c, rib * 9.);
  }
  if (kind > 5.5 && kind < 6.5) {        // cloudy core
    float n = noise(v * 3.4 + seed) * .6 + noise(v * 7.5 - seed) * .4;
    return vec4(mix(cb, ca, n * 1.3), smoothstep(.72, .1, r + .5 * n - .1) * 7.);
  }
  if (kind > 7.5 && kind < 8.5) {        // bubbles
    vec3 g = v * 3.1 + seed, i = floor(g), f = fract(g) - .5;
    float d = length(f + .25 * (hash(i) - .5)), s = .16 + .24 * hash(i + 7.);
    float shell = smoothstep(.07, .0, abs(d - s)) * step(r, .9);
    return vec4(mix(ca, vec3(1.), .45), shell * 5.);
  }
  float n = noise(v * 2.6 + seed), m = noise(v * 6. - seed);   // galaxy
  float arm = smoothstep(.42, .8, n * .75 + m * .4) * smoothstep(1., .5, r);
  float star = smoothstep(.985, 1., hash(floor(v * 15. + seed))) * step(r, .93);
  return vec4(mix(mix(cb, ca, m * 1.4 - .2), vec3(1.), star), arm * 3.2 + star * 60.);
}

// color of an opaque marble, at a point of its skin
vec3 skin(vec3 v, float kind, float seed, out float glow){
  glow = 0.;
  if (kind < 1.5) {
    float n = noise(v * 1.9 + seed) * 1.6 + noise(v * 4.2 + seed) * .35;
    float a = atan(v.z, v.x) + v.y * 2.1 + n * 2.3;
    float s = sin(a * 2. + seed);
    vec3 c = mix(ca, cb, smoothstep(.12, .3, s));
    return mix(c, mix(ca, cb, .5) * .55, smoothstep(.1, 0., abs(s - .2)) * .5);
  }
  if (kind < 2.5) {
    vec2 s = tw(v.xz, v.y * 1.7 + seed);
    float b = sin(9. * (s.x + .22 * noise(v * 2.5 + seed)));
    return mix(ca, cb, smoothstep(-.12, .12, b));
  }
  if (kind < 5.5) {
    float w = v.y + .1 * noise(vec3(v.xz * 3., seed) + v.y * 2.) - .05;
    float b = noise(vec3(w * 7., seed, 1.)) * .7 + noise(vec3(w * 19., seed, 4.)) * .4;
    vec3 c = mix(cb, ca, smoothstep(.25, .8, b));
    float spot = length(vec3(v.x - .62, (v.y + .33) * 1.9, v.z - .6));
    return mix(c, mix(cb, vec3(1.), .1) * .8, smoothstep(.36, .25, spot));
  }
  if (kind < 7.5) {
    float n = abs(noise(v * 3. + seed) - .5) + .5 * abs(noise(v * 6.3 - seed) - .5);
    float crack = smoothstep(.19, .03, n);
    glow = crack;
    return mix(vec3(.09, .07, .08), mix(ca, cb, crack), crack);
  }
  float n = noise(v * 2.2 + seed) + .5 * noise(v * 5. + seed);
  return mix(hue(n * 1.1 + seed), mix(ca, cb, n * .7), .42);
}

void main(){
  float r2 = dot(p, p), kind = k.x, seed = k.y;
  if (kind < 0.) {                       // the light a marble throws on the ground around it
    float a = pow(max(0., 1. - sqrt(r2)), 2.2) * k.z;
    gl_FragColor = vec4(ca * a, 0.); return;
  }
  float d = sqrt(r2), aa = 1.6 / px, edge = 1. - smoothstep(1. - aa, 1., d);
  if (edge <= 0.) discard;
  vec3 n = vec3(p, sqrt(max(0., 1. - r2)));
  vec3 L = normalize(vec3(-.45, .72, .55));
  float dif = max(0., dot(n, L)), fres = pow(1. - n.z, 2.6);
  float back = pow(max(0., dot(n, normalize(vec3(.42, -.72, .32)))), 2.4);   // light that went through
  vec3 R = reflect(vec3(0., 0., -1.), n), col;

  if (kind > 3.5 && kind < 4.5) {        // metal
    vec3 v = R; float bend = v.y + .16 * v.x * v.x; float sky = smoothstep(-.02, .75, bend), band = smoothstep(.22, 0., abs(bend + .1));
    col = mix(cb * .34, ca * 1.05, sky) + ca * band * .3 + ca * smoothstep(-.35, -1., v.y) * .45;
    col *= .9 + .16 * noise(rot(q, n) * vec3(3., 22., 3.));
  } else if (kind < .5 || (kind > 2.5 && kind < 3.5) || (kind > 5.5 && kind < 6.5) || (kind > 7.5 && kind < 8.5)) {
    vec3 rd = refract(vec3(0., 0., -1.), n, .69);
    float len = -2. * dot(n, rd), tr = 1.; vec3 acc = vec3(0.);
    for (int i = 0; i < 16; i++) {
      vec3 v = rot(q, n + rd * len * (float(i) + .5) / 16.);
      vec4 s = inside(v, kind, seed);
      float a = 1. - exp(-s.a * len / 16. * 1.7);
      acc += tr * a * s.rgb * (1.02 - .035 * float(i)); tr *= 1. - a;
    }
    vec3 deep = kind > 2.5 && kind < 3.5 ? cb * .16 : mix(ca, cb, kind < .5 ? .15 : .6) * .42;
    col = acc * (.84 + .42 * dif) + tr * (deep * (.55 + .5 * dif) + mix(ca, vec3(1.), .18) * back * .95);
    col += mix(ca, vec3(1.), .35) * fres * .34;
  } else {
    float glow; vec3 c = skin(rot(q, n), kind, seed, glow);
    col = c * (.46 + .72 * dif + .4 * back) * (1. - .35 * fres) + c * glow * .9;
    col += vec3(1.) * fres * .16;
  }

  // a window and a lamp, mirrored in the glass
  vec2 w = R.xy - vec2(-.52, .66);
  float pane = smoothstep(.2, .15, abs(w.x + w.y * .25)) * smoothstep(.19, .14, abs(w.y));
  pane *= .78 + .22 * smoothstep(0., .03, abs(w.x + w.y * .25 + .01));
  col += pane * .82 + pow(max(0., dot(R, L)), 60.) * .5;
  col += pow(max(0., dot(R, normalize(vec3(.6, -.62, .35)))), 14.) * .16;
  col *= 1. - .28 * smoothstep(.86, 1., d);
  gl_FragColor = vec4(min(col, 1.), 1.) * edge * k.z;
}`;

const FLOATS = 18;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const RGB = new Map();
const col = hex => RGB.get(hex) || (RGB.set(hex, rgb(hex)), RGB.get(hex));

// How a marble looks: a regular one from its color and seed, a find from the list.
export function look(m) {
  const gem = typeof m.k === 'string' && GEMS.find(g => g.id === m.k);
  if (gem) return { gem, kind: 3, a: gem.c[0], b: gem.c[1], seed: 1 + (m.x || 1) % 9 };
  const find = typeof m.k === 'string' && FINDS.find(f => f.id === m.k);
  if (find) return { kind: find.kind, a: find.c[0], b: find.c[1], seed: m.x || 1 };
  const x = m.x || 1, kind = x % 3 === 0 ? 1 : 0;
  return { kind, a: COLORS[m.c] || COLORS[0], b: x % 2 ? '#ffffff' : COLORS[(m.c + 3 + x % 3) % 8], seed: x };
}

export class Renderer {
  constructor(canvas, keep = false) {
    this.canvas = canvas; this.keep = keep;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.gl = null; });
    canvas.addEventListener('webglcontextrestored', () => { this.init(); this.onRestore?.(); });
    this.init();
  }
  init() {
    const gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: this.keep });
    this.gl = null;
    if (!gl) return;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const make = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); return p; };
    const prog = make(VERT, FRAG), buffer = gl.createBuffer(), square = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, square); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
    const on = []; let off = 0;
    for (const [name, n] of [['aCorner', 2], ['aAt', 3], ['aQ', 4], ['aA', 3], ['aB', 3], ['aK', 3]]) {
      on.push([gl.getAttribLocation(prog, name), n, off]);
      off += n;
    }
    this.plain = () => { gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); for (const [at, n, o] of on) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, FLOATS * 4, o * 4); } };
    // An epic or a legendary marble has a shader of its own, made when it is first drawn.
    const made = {};
    this.warm = g => {                             // false: this phone cannot draw it, so it gets a plain marble in its colors
      if (g.id in made) return made[g.id];
      try {
        const p = make(GEM_VERT, frag(g));
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw 0;
        return made[g.id] = { p, at: gl.getAttribLocation(p, 'aCorner'), u: Object.fromEntries(['uSize', 'uAt', 'uReach', 'uPx', 'uAlpha', 'Q', 't', 'e', 'S'].map(n => [n, gl.getUniformLocation(p, n)])) };
      } catch { return made[g.id] = false; }
    };
    this.gem = (m, t) => {
      const g = m.look.gem, { p, at, u } = this.warm(g);
      gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, square);
      for (const [a] of on) if (a !== at) gl.disableVertexAttribArray(a);
      gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(u.uSize, this.w, this.h); gl.uniform3f(u.uAt, m.x, m.y, m.r); gl.uniform1f(u.uReach, reach(g)); gl.uniform1f(u.uPx, m.r * this.dpr);
      gl.uniform1f(u.uAlpha, m.alpha ?? 1); gl.uniform4f(u.Q, ...m.q); gl.uniform1f(u.t, t); gl.uniform1f(u.e, m.e || 0); gl.uniform1f(u.S, m.look.seed);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    this.uSize = gl.getUniformLocation(prog, 'uSize'); this.uDpr = gl.getUniformLocation(prog, 'uDpr');
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.gl = gl;
  }
  size(w, h, dpr) {
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (this.canvas.width !== W) this.canvas.width = W;
    if (this.canvas.height !== H) this.canvas.height = H;
    this.w = w; this.h = h; this.dpr = dpr;
  }
  // list: {x, y, r, q, look, alpha, glow, e}
  draw(list, t = performance.now() / 1000 % 3600) {
    const gl = this.gl;
    if (!gl) return;
    const quads = [];
    for (const m of list) if (m.glow) quads.push([m, true]);
    for (const m of list) if (!m.look.gem || !this.warm(m.look.gem)) quads.push([m, false]);
    const data = new Float32Array(quads.length * 6 * FLOATS);
    let o = 0;
    for (const [m, isGlow] of quads) {
      const a = col(m.look.a), b = col(m.look.b), r = isGlow ? m.r * 2.7 : m.r;
      const y = isGlow ? m.y + m.r * .35 : m.y;
      for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        data.set([cx, cy, m.x, y, r, m.q[0], m.q[1], m.q[2], m.q[3], ...a, ...b,
          isGlow ? -1 : m.look.kind, m.look.seed, isGlow ? m.glow : m.alpha ?? 1], o);
        o += FLOATS;
      }
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (o) {
      this.plain();
      gl.uniform2f(this.uSize, this.w, this.h); gl.uniform1f(this.uDpr, this.dpr);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, o / FLOATS);
    }
    for (const m of list) if (m.look.gem && this.warm(m.look.gem)) this.gem(m, t);
  }
}

// Still pictures (jars, the collection) share one hidden canvas.
let still;
export function snapshot(target, list, w, h, dpr = Math.min(3, devicePixelRatio || 2), t = 4.2) {
  still ||= new Renderer(document.createElement('canvas'), true);
  still.size(w, h, dpr);
  still.draw(list, t);
  target.width = w * dpr; target.height = h * dpr;
  target.style.width = w + 'px'; target.style.height = h + 'px';
  const c = target.getContext('2d');
  if (still.gl) c.drawImage(still.canvas, 0, 0);
  else for (const m of list) { c.fillStyle = m.look.a; c.beginPath(); c.arc(m.x * dpr, m.y * dpr, m.r * dpr, 0, 7); c.fill(); }
}
