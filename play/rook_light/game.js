(function () {
"use strict";
/* ------------------------------------------------ the level (the game's own rules: SurfaceLevel.cs, with its 45° slopes) */
/* LOOK (look.js): the theme and skins this ad shows; PLAY_MS: three minutes of play, then the store card */
var X = LEVEL.size[0], Y = LEVEL.size[1], Z = LEVEL.size[2], PLAY_MS = 180000, IDLE_MS = 3000, HEARTS = 5;
var AX = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
function add(a, b, k) { if (k === undefined) k = 1; return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function neg(a) { return [-a[0], -a[1], -a[2]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function len(a) { return Math.sqrt(dot(a, a)); }
function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
function unit(a) { return mul(a, 1 / len(a)); }
function eq(a, b) { return a[0] === b[0] && a[1] === b[1] && a[2] === b[2]; }
/* every normal a square can have: the six flat ones, then the twelve slope normals (out + up), as the game numbers them */
var NORMALS = AX.slice();
AX.forEach(function (a) { AX.forEach(function (b) { if (dot(a, b) !== 0) return; var n = add(a, b); if (!NORMALS.some(function (m) { return eq(m, n); })) NORMALS.push(n); }); });
function isSlopeN(n) { return Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]) > 1; }

var solid = new Uint8Array(X * Y * Z), wedge = new Int8Array(X * Y * Z), p = 0, i, j;
for (i = 0; i < LEVEL.runs.length; i++) for (j = 0; j < LEVEL.runs[i]; j++) solid[p++] = i & 1;
for (i = 0; i < wedge.length; i++) wedge[i] = LEVEL.wedge && LEVEL.wedge.charAt(i) !== "0" ? LEVEL.wedge.charCodeAt(i) - 65 : -1;
function inBox(v) { return v[0] >= 0 && v[1] >= 0 && v[2] >= 0 && v[0] < X && v[1] < Y && v[2] < Z; }
function S(v) { return inBox(v) && solid[v[0] + v[1] * X + v[2] * X * Y] === 1; }
/* the slope at cube v: { o: the way it looks out, u: up }, or null */
function slopeAt(v) { if (!S(v)) return null; var c = wedge[v[0] + v[1] * X + v[2] * X * Y]; return c < 0 ? null : { o: AX[(c / 6) | 0], u: AX[c % 6] }; }
function sameSlope(v, o, u) { var w = slopeAt(v); return !!w && eq(w.o, o) && eq(w.u, u); }
function key(v, n) { return v[0] + "," + v[1] + "," + v[2] + "/" + n[0] + "," + n[1] + "," + n[2]; }
var MAXD = Math.max(X, Y, Z);
/* centre of a square, with the box centred on the origin; a slope's face runs through the middle of its cube */
function centre(c) { var q = [c.v[0] - (X - 1) / 2, c.v[1] - (Y - 1) / 2, c.v[2] - (Z - 1) / 2]; return isSlopeN(c.n) ? q : add(q, c.n, 0.5); }
/* the ways an arrow can travel on a square: four flat ones, or along a slope and up/down it */
function travelDirs(c) {
  var w = isSlopeN(c.n) ? slopeAt(c.v) : null;
  if (w) { var a = cross(w.o, w.u), s = sub(w.u, w.o); return [a, neg(a), s, neg(s)]; }
  return AX.filter(function (d) { return dot(d, c.n) === 0; });
}
/* one step from a flat square (SurfaceLevel.Step), used for the block's edge lines */
function step(c, dir) {
  var ahead = add(c.v, dir), r;
  if (!S(ahead)) r = { v: c.v, n: dir };
  else if (S(add(ahead, c.n))) r = { v: add(ahead, c.n), n: neg(dir) };
  else r = { v: ahead, n: c.n };
  var w = slopeAt(r.v);
  if (w && (eq(c.n, w.o) || eq(c.n, w.u))) {
    if (eq(r.n, w.u) && (eq(dir, w.o) || eq(dir, neg(w.u)))) return { v: r.v, n: add(w.o, w.u) };
    if (eq(r.n, w.o) && (eq(dir, w.u) || eq(dir, neg(w.o)))) return { v: r.v, n: add(w.o, w.u) };
  }
  return r;
}

var owner = {}, arrows = [], left = LEVEL.arrows.length;
var COLORS = LOOK.arrows, RED = LOOK.dark ? [1,.16,.16] : [.86,.1,.1];
/* face shades (+x -x +y -y +z -z): the dark block is lifted by them, the light one only darkened, so it stays its colour */
var SHADE = LOOK.dark ? [1.05, 1.05, 1.5, 0.8, 1.25, 1.25] : [0.86, 0.86, 1.0, 0.7, 0.94, 0.94];
function shadeOf(n) { var s = 0, c = 0; AX.forEach(function (a, k) { if (dot(a, n) > 0) { s += SHADE[k]; c++; } }); return s / c; }
/* the slopes' own shade: the block's colour taken toward its edge colour, as Theme.SlopeColor */
var SLOPE = LOOK.block.map(function (b, k) { return b + (LOOK.edge[k] - b) * (LOOK.dark ? 0.28 : 0.3); });
document.body.style.setProperty("--top", LOOK.top); document.body.style.setProperty("--bottom", LOOK.bottom);
document.documentElement.style.background = LOOK.bottom;
var seed = 100333;
function rnd() { seed = (seed * 48271) % 2147483647; return seed; }
LEVEL.arrows.forEach(function (ar) {
  var list = [];
  for (var q = 0; q < ar.c.length; q += 4) list.push({ v: [ar.c[q], ar.c[q + 1], ar.c[q + 2]], n: NORMALS[ar.c[q + 3]] });
  var a = { cells: list, segs: [], color: COLORS[rnd() % 5], off: 0, anim: null, gone: false, t: 0, dir: NORMALS[ar.d] }, at = 0;
  function seg(f, t, n) { var d = sub(t, f), l = len(d); if (l < 1e-6) return; d = mul(d, 1 / l); a.segs.push({ a: add(f, n, 0.012), n: n, d: d, s: at, l: l }); at += l; }
  for (q = 0; q + 1 < list.length; q++) {
    var c = list[q], e = list[q + 1], from = centre(c), to = centre(e);
    if (eq(c.n, e.n)) { seg(from, to, unit(c.n)); continue; }
    /* round an edge: the point where the two squares meet (half a square on from each centre) */
    var corner = null;
    travelDirs(c).forEach(function (d1) { travelDirs(e).forEach(function (d2) {
      var p1 = add(from, d1, 0.5);
      if (!corner && len(sub(p1, add(to, d2, -0.5))) < 1e-4) corner = p1;
    }); });
    if (!corner) { seg(from, to, unit(c.n)); continue; }
    seg(from, corner, unit(c.n)); seg(corner, to, unit(e.n));
  }
  a.body = at; a.nb = a.segs.length; a.head = list[list.length - 1];
  var h = centre(a.head);
  seg(h, add(h, unit(a.dir), at + MAXD * 1.5 + 6), unit(a.head.n));
  for (q = 0; q + 1 < a.segs.length; q++) {
    var s = a.segs[q], t = a.segs[q + 1];
    if (dot(s.n, t.n) < 0.99) { s.edgeEnd = true; t.edgeStart = true; }
    else if (dot(s.d, t.d) < 0.9) { s.capEnd = true; t.capStart = true; }
  }
  arrows.push(a);
  list.forEach(function (c) { owner[key(c.v, c.n)] = a; });
});
/* can the arrow leave? (SurfaceLevel.IsExitClear and SlopeLane) free: how many squares it can slide first */
function exit(a) {
  var head = a.head, dir = a.dir, free = 0, p, k;
  if (isSlopeN(head.n)) {
    var w = slopeAt(head.v);
    if (!w) return { clear: false, free: 0 };
    var corner = eq(dir, sub(w.u, w.o)) ? w.u : eq(dir, sub(w.o, w.u)) ? w.o : null, prev = head.v;
    for (k = 0; k < MAXD * 2 + 2; k++) {
      p = add(prev, dir);
      if (corner && S(add(prev, corner))) return { clear: false, free: free };
      if (!inBox(p) && !inBox(corner ? add(p, corner) : p)) break;
      if (S(p)) {
        if (!sameSlope(p, w.o, w.u)) return { clear: false, free: free };
        if (owner[key(p, head.n)]) return { clear: false, free: free };
      }
      free++; prev = p;
    }
    return { clear: true, free: free };
  }
  for (p = add(head.v, dir); inBox(p); p = add(p, dir)) {
    if (S(add(p, head.n)) || owner[key(p, head.n)]) return { clear: false, free: free };
    free++;
  }
  return { clear: true, free: free };
}
function take(a) { a.gone = true; a.cells.forEach(function (c) { delete owner[key(c.v, c.n)]; }); left--; }

/* ------------------------------------------------ drawing */
function $(id) { return document.getElementById(id); }
var cv = $("c"), gl = null;
try { gl = cv.getContext("webgl", { antialias: true, alpha: true }); } catch (e) { gl = null; }
var prog, uM, uC, uP, uO, aP, aS, blockBuf, blockCount, slopeBuf, slopeCount, lineBuf, lineCount;
function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
function buffer(data) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); return b; }
function boxCentre(v) { return [v[0] - (X - 1) / 2, v[1] - (Y - 1) / 2, v[2] - (Z - 1) / 2]; }
function setup() {
  prog = gl.createProgram();
  shader(gl.VERTEX_SHADER, "attribute vec3 p;attribute float s;uniform mat3 m;uniform vec4 v;uniform vec2 o;varying float k;void main(){vec3 q=m*p;float w=q.z+v.z;gl_Position=vec4(q.x*v.x+o.x*w,q.y*v.y+o.y*w,(w-v.z)*.02*w,w);k=s;}");
  shader(gl.FRAGMENT_SHADER, "precision mediump float;uniform vec4 c;varying float k;void main(){gl_FragColor=vec4(c.rgb*k,1.);}");
  gl.linkProgram(prog); gl.useProgram(prog);
  uM = gl.getUniformLocation(prog, "m"); uP = gl.getUniformLocation(prog, "v"); uC = gl.getUniformLocation(prog, "c"); uO = gl.getUniformLocation(prog, "o");
  aP = gl.getAttribLocation(prog, "p"); aS = gl.getAttribLocation(prog, "s");
  gl.enableVertexAttribArray(aP); gl.enableVertexAttribArray(aS);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  var V = [], SV = [], E = [], done = {};
  function poly(T, n, pts) { var s = shadeOf(n); for (var k = 1; k + 1 < pts.length; k++) [pts[0], pts[k], pts[k + 1]].forEach(function (q) { T.push(q[0], q[1], q[2], s); }); }
  function line(p1, p2) { E.push(p1[0], p1[1], p1[2], 1, p2[0], p2[1], p2[2], 1); }
  var x, y, z;
  /* the flat squares (ShapeMesh.Build) and their edge lines (ShapeMesh.BuildEdges) */
  for (z = 0; z < Z; z++) for (y = 0; y < Y; y++) for (x = 0; x < X; x++) {
    var v = [x, y, z];
    if (!S(v) || slopeAt(v)) continue;
    AX.forEach(function (n) {
      if (S(add(v, n))) return;
      var cell = { v: v, n: n }, c = centre(cell), u = mul(Math.abs(n[1]) > 0.5 ? [1,0,0] : [0,1,0], 0.5), w = cross(n, u);
      poly(V, n, [sub(sub(c, u), w), sub(add(c, u), w), add(add(c, u), w), add(sub(c, u), w)]);
      AX.forEach(function (d) {
        if (dot(d, n) !== 0) return;
        var next = step(cell, d), nw = slopeAt(next.v);
        if (eq(next.n, n) && !(nw && (eq(next.n, nw.o) || eq(next.n, nw.u)))) return;
        var mid = add(c, d, 0.5), k = key(mul(mid, 4).map(Math.round), [0,0,0]);
        if (done[k]) return;
        done[k] = 1;
        var along = mul(cross(n, d), 0.5), lift = add(mid, n, 0.006);
        line(sub(lift, along), add(lift, along));
      });
    });
  }
  /* the slopes (ShapeMesh.AddWedges, and their edges) */
  for (z = 0; z < Z; z++) for (y = 0; y < Y; y++) for (x = 0; x < X; x++) {
    var vv = [x, y, z], wd = slopeAt(vv);
    if (!wd) continue;
    var O = wd.o, U = wd.u, A = cross(O, U), c0 = boxCentre(vv), o = mul(O, 0.5), u = mul(U, 0.5), a = mul(A, 0.5);
    var P = function () { var r = c0; for (var k = 0; k < arguments.length; k += 2) r = add(r, arguments[k], arguments[k + 1]); return r; };
    poly(SV, add(O, U), [P(o, 1, u, -1, a, -1), P(o, 1, u, -1, a, 1), P(o, -1, u, 1, a, 1), P(o, -1, u, 1, a, -1)]);
    if (!S(sub(vv, U))) poly(V, neg(U), [P(u, -1, o, -1, a, -1), P(u, -1, o, 1, a, -1), P(u, -1, o, 1, a, 1), P(u, -1, o, -1, a, 1)]);
    if (!S(sub(vv, O))) poly(V, neg(O), [P(o, -1, u, -1, a, -1), P(o, -1, u, 1, a, -1), P(o, -1, u, 1, a, 1), P(o, -1, u, -1, a, 1)]);
    if (!sameSlope(add(sub(vv, O), U), O, U)) line(P(o, -1, u, 1, a, -1), P(o, -1, u, 1, a, 1));
    if (!sameSlope(sub(add(vv, O), U), O, U)) line(P(o, 1, u, -1, a, -1), P(o, 1, u, -1, a, 1));
    [-1, 1].forEach(function (sg) {
      var al = mul(A, sg), e = mul(al, 0.5), nx = add(vv, al);
      if (sameSlope(nx, O, U)) return;
      if (!S(nx)) poly(V, al, [P(e, 1, o, -1, u, -1), P(e, 1, o, 1, u, -1), P(e, 1, o, -1, u, 1)]);
      else poly(V, neg(al), [P(e, 1, o, 1, u, 1), P(e, 1, o, 1, u, -1), P(e, 1, o, -1, u, 1)]);
      line(P(e, 1, o, 1, u, -1), P(e, 1, o, -1, u, 1));
      if (S(nx)) return;
      if (!S(sub(vv, O)) || S(add(sub(vv, O), al))) line(P(e, 1, o, -1, u, -1), P(e, 1, o, -1, u, 1));
      if (!S(sub(vv, U)) || S(add(sub(vv, U), al))) line(P(e, 1, o, -1, u, -1), P(e, 1, o, 1, u, -1));
    });
  }
  blockBuf = buffer(V); blockCount = V.length / 4; slopeBuf = buffer(SV); slopeCount = SV.length / 4; lineBuf = buffer(E); lineCount = E.length / 4;
  arrows.forEach(function (a) { a.buf = gl.createBuffer(); mesh(a); });
}
var HW = 0.14, HL = 0.42, HHW = 0.33, H = 0.06;
function mesh(a) {
  var V = [], from = a.off, to = a.off + a.body, tip, td, tn;
  function tri(p1, p2, p3, s) { V.push(p1[0], p1[1], p1[2], s, p2[0], p2[1], p2[2], s, p3[0], p3[1], p3[2], s); }
  function quad(p1, p2, p3, p4, s) { tri(p1, p2, p3, s); tri(p1, p3, p4, s); }
  a.segs.forEach(function (s) {
    var lo = Math.max(from, s.s), hi = Math.min(to, s.s + s.l);
    if (hi <= lo) return;
    var A = add(s.a, s.d, lo - s.s), B = add(s.a, s.d, hi - s.s), n = s.n;
    tip = B; td = s.d; tn = n;
    var fs = lo - s.s < 0.001, fe = s.s + s.l - hi < 0.001;
    if (s.capStart && fs) A = add(A, s.d, -HW);
    if (s.capEnd && fe) B = add(B, s.d, HW);
    if (s.edgeStart && fs) A = add(A, s.d, -H);
    if (s.edgeEnd && fe) B = add(B, s.d, H);
    var sd = cross(n, s.d), a0 = add(A, sd, -HW), a1 = add(A, sd, HW), b0 = add(B, sd, -HW), b1 = add(B, sd, HW);
    var ta = add(a0, n, H), tb = add(a1, n, H), tc = add(b1, n, H), te = add(b0, n, H);
    quad(ta, tb, tc, te, 1); quad(a0, b0, te, ta, 0.6); quad(a1, b1, tc, tb, 0.6); quad(a0, a1, tb, ta, 0.48); quad(b0, b1, tc, te, 0.48);
  });
  if (tip) {
    var sd = cross(tn, td), p1 = add(tip, sd, -HHW), p2 = add(tip, sd, HHW), p3 = add(tip, td, HL);
    var u1 = add(p1, tn, H + 0.003), u2 = add(p2, tn, H + 0.003), u3 = add(p3, tn, H + 0.003);
    tri(u1, u2, u3, 1); quad(p1, p3, u3, u1, 0.6); quad(p2, p3, u3, u2, 0.6); quad(p1, p2, u2, u1, 0.48);
  }
  a.n = V.length / 4;
  gl.bindBuffer(gl.ARRAY_BUFFER, a.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW);
}


/* ------------------------------------------------ the view: rows of R are the screen's right, up and forward */
function rx(t) { var c = Math.cos(t), s = Math.sin(t); return [[1,0,0],[0,c,-s],[0,s,c]]; }
function ry(t) { var c = Math.cos(t), s = Math.sin(t); return [[c,0,s],[0,1,0],[-s,0,c]]; }
function mm(a, b) { return a.map(function (r) { return [0,1,2].map(function (k) { return r[0] * b[0][k] + r[1] * b[1][k] + r[2] * b[2][k]; }); }); }
function mv(m, v) { return [dot(m[0], v), dot(m[1], v), dot(m[2], v)]; }
var pitch = -24 * Math.PI / 180, yaw = 36 * Math.PI / 180, R = mm(rx(pitch), ry(yaw)), W, Hh, vx, vy, dist = 60, ox = 0, oy = 0, zoom = 1, touched = false;
function resize() {
  W = window.innerWidth || 320; Hh = window.innerHeight || 480;
  var d = Math.min(window.devicePixelRatio || 1, 2.5);
  cv.width = Math.round(W * d); cv.height = Math.round(Hh * d);
  if (gl) gl.viewport(0, 0, cv.width, cv.height);
  var land = W > Hh, t = land ? 6 : $("top").offsetHeight, b = land ? 6 : $("foot").offsetHeight, l = 4, r = 4;
  if (land) { l = Math.min($("top").offsetWidth, W * 0.3) * 0.85; r = Math.min($("foot").offsetWidth, W * 0.36) * 0.85; }
  ox = (l - r) / W; oy = (b - t) / Hh;
  var rad = Math.sqrt(X * X + Z * Z) / 2, tall = Y / 2 * 0.92 + rad * 0.41;
  var px = Math.min((W - l - r) / 2 / (rad * 1.16), (Hh - t - b) / 2 / (tall * 1.1));
  vx = px * dist * 2 / W; vy = px * dist * 2 / Hh;
}
function project(q) { var e = mv(R, q), w = e[2] + dist; return [(e[0] * vx * zoom / w + ox + 1) / 2 * W, (1 - e[1] * vy * zoom / w - oy) / 2 * Hh]; }
function go(buf, count, mode, c) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 16, 0); gl.vertexAttribPointer(aS, 1, gl.FLOAT, false, 16, 12);
  gl.uniform4f(uC, c[0], c[1], c[2], 1); gl.drawArrays(mode, 0, count);
}
function draw() {
  if (!gl) return;
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(uM, false, [R[0][0], R[1][0], R[2][0], R[0][1], R[1][1], R[2][1], R[0][2], R[1][2], R[2][2]]);
  gl.uniform4f(uP, vx * zoom, vy * zoom, dist, 0); gl.uniform2f(uO, ox, oy);
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
  go(blockBuf, blockCount, gl.TRIANGLES, LOOK.block);
  if (slopeCount) go(slopeBuf, slopeCount, gl.TRIANGLES, SLOPE);
  gl.disable(gl.POLYGON_OFFSET_FILL);
  go(lineBuf, lineCount, gl.LINES, LOOK.edge);
  arrows.forEach(function (a) { if (!a.done) go(a.buf, a.n, gl.TRIANGLES, a === glow ? brighter(a.color) : a.color); });
}
function brighter(c) { var k = 0.35 + 0.35 * Math.sin(now / 160); return c.map(function (v) { return v + (1 - v) * k; }); }

/* ------------------------------------------------ taps */
function rayHit(sx, sy) {
  var ex = ((sx / W * 2 - 1) - ox) / (vx * zoom), ey = ((1 - sy / Hh * 2) - oy) / (vy * zoom);
  var RT = [0,1,2].map(function (k) { return [R[0][k], R[1][k], R[2][k]]; });
  var org = mv(RT, [0, 0, -dist]), d = mv(RT, [ex, ey, 1]), bx = [X / 2, Y / 2, Z / 2], t0 = 0, t1 = 1e9, ax = -1, k;
  for (k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-9) { if (Math.abs(org[k]) > bx[k]) return null; continue; }
    var a = (-bx[k] - org[k]) / d[k], b = (bx[k] - org[k]) / d[k];
    if (Math.min(a, b) > t0) { t0 = Math.min(a, b); ax = k; }
    t1 = Math.min(t1, Math.max(a, b));
  }
  if (t0 > t1) return null;
  var pt = add(org, d, t0 + 1e-6), t = t0;
  var v = [0,1,2].map(function (m) { return Math.max(0, Math.min(LEVEL.size[m] - 1, Math.floor(pt[m] + bx[m]))); });
  for (var g = 0; g < 120 && inBox(v); g++) {
    var best = 1e9, bk = 0;
    for (k = 0; k < 3; k++) if (Math.abs(d[k]) > 1e-9) {
      var next = (v[k] + (d[k] > 0 ? 1 : 0) - bx[k] - org[k]) / d[k];
      if (next < best) { best = next; bk = k; }
    }
    if (S(v)) {
      var entry = AX[ax * 2 + (d[ax] > 0 ? 1 : 0)], pe = add(org, d, t), w = slopeAt(v);
      if (!w) return { v: v, n: entry, p: pe };
      /* a slope cube is only half full: the solid half, or the sloping face inside it */
      var sn = add(w.o, w.u), cc = boxCentre(v);
      if (dot(sub(pe, cc), sn) <= 1e-6) return { v: v, n: entry, p: pe };
      var dn = dot(d, sn);
      if (Math.abs(dn) > 1e-9) { var ts = dot(sub(cc, org), sn) / dn; if (ts >= t - 1e-6 && ts <= best + 1e-6) return { v: v, n: sn, p: add(org, d, ts) }; }
    }
    t = best; ax = bk; v[bk] += d[bk] > 0 ? 1 : -1;
  }
  return null;
}
function sameDir(a, b) { return dot(unit(a), unit(b)) > 0.99; }
function distTo(a, q, n) {
  var best = 1e9;
  for (var k = 0; k < a.nb; k++) {
    var s = a.segs[k];
    if (!sameDir(s.n, n)) continue;
    var t = Math.max(0, Math.min(s.l, dot(sub(q, s.a), s.d)));
    best = Math.min(best, len(sub(q, add(s.a, s.d, t))));
  }
  return best;
}
function pick(sx, sy) {
  var h = rayHit(sx, sy), near = null, nd = 1.15, freeA = null, fd = 1;
  if (!h) return null;
  arrows.forEach(function (a) {
    if (a.gone) return;
    var d = distTo(a, h.p, h.n);
    if (d < nd) { nd = d; near = a; }
    if (d < fd && exit(a).clear) { fd = d; freeA = a; }
  });
  /* small screens: a finger slightly off a free arrow still means that one */
  return freeA && fd - nd < 0.75 && nd > 0.2 ? freeA : near;
}
var hearts = HEARTS, cleared = 0, ended = false, streak = 0, glow = null, idleAt = 0, now = 0, playFrom = 0, timeUp = false;
var PRAISE = { 5: "Nice!", 10: "Great!", 16: "Amazing!", 22: "Perfect!", 30: "Unstoppable!" };
function tap(sx, sy) {
  var a = pick(sx, sy);
  if (a && timeUp) { install(); return; }   /* the three minutes are over: an arrow opens the store (the tip says so) */
  if (!a || a.anim || hearts <= 0) return;
  idleAt = performance.now(); glow = null;
  var e = exit(a);
  if (e.clear) {
    take(a); a.anim = "fly"; a.t = now; cleared++; streak++; sound(true);
    if (a.was) a.color = a.was;
    if (PRAISE[streak]) praise(PRAISE[streak]);
    if (left === 0) setTimeout(function () { end("Level cleared!", LOOK.more, null); }, 900);
  } else {
    a.anim = "bump"; a.t = now; a.free = e.free * len(a.dir); a.was = a.was || a.color; a.color = RED; hearts--; streak = 0; sound(false);
    if (hearts <= 0) setTimeout(function () { end("So close!", "Play at your own pace, with hints when you are stuck.", "Try again"); }, 800);
  }
  hud();
}
function praise(t) { var d = $("praise"); d.textContent = t; d.className = ""; void d.offsetWidth; d.className = "on"; }
function hud() {
  $("count").textContent = "Arrows " + left;
  var h = $("hearts").children;
  for (var k = 0; k < h.length; k++) h[k].className = k < hearts ? "" : "lost";
  $("tip").textContent = timeUp ? "Tap an arrow to play the full game" : cleared < 3 ? "Tap an arrow to send it flying" : turned ? "Clear every arrow!" : "Swipe to turn the block";
}
function end(title, text, again, force) {
  if (ended && !force) return;
  ended = true; glow = null;
  $("endTitle").textContent = title; $("endText").textContent = text;
  if (timeUp) again = null;
  $("again").style.display = again ? "" : "none";
  if (again) $("again").textContent = again;
  $("end").className = "on";
}
$("again").onclick = function () { $("end").className = ""; ended = false; idleAt = performance.now(); if (hearts <= 0) hearts = HEARTS; hud(); };
/* in an ad, Google's ExitApi opens the store; on the website (no ExitApi) the store link itself */
function install() { if (window.ExitApi) window.ExitApi.exit(); else if (LOOK.store) window.open(LOOK.store, "_blank", "noopener"); }
$("install").onclick = install; $("endInstall").onclick = install;
$("title").textContent = LOOK.title;
for (i = 0; i < HEARTS; i++) { var im = document.createElement("img"); im.src = "img/heart.png"; im.alt = ""; $("hearts").appendChild(im); }

/* soft sounds, only ever after the player has tapped */
var ac = null;
function sound(ok) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = ok ? "sine" : "square";
    o.frequency.setValueAtTime(ok ? 520 + Math.min(streak, 12) * 35 : 140, t);
    o.frequency.exponentialRampToValueAtTime(ok ? 1150 : 80, t + 0.13);
    g.gain.setValueAtTime(ok ? 0.09 : 0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.21);
  } catch (e) { ac = null; }
}

/* ------------------------------------------------ fingers and mouse */
var ptr = {}, start = null, moved = false, turned = false, pinch = 0;
function ids() { return Object.keys(ptr); }
function down(id, x, y) {
  if (ended) return;
  idleAt = performance.now(); glow = null;   /* any touch puts the hand away */
  if (!touched) { touched = true; playFrom = now; yaw += Math.sin(now / 1500) * 0.1; }
  ptr[id] = [x, y]; moved = ids().length > 1; start = [x, y]; pinch = 0;
}
function move(id, x, y) {
  var o = ptr[id], l = ids();
  if (!o) return;
  if (l.length > 1) {
    ptr[id] = [x, y];
    var a = ptr[l[0]], b = ptr[l[1]], d = Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]));
    if (pinch) zoom = Math.max(0.8, Math.min(2.6, zoom * d / pinch));
    pinch = d; moved = true; glow = null;
    return;
  }
  if (!moved && Math.abs(x - start[0]) + Math.abs(y - start[1]) < 9) return;
  moved = true; ptr[id] = [x, y];
  var k = 4.2 / Math.min(W, Hh);
  pitch = Math.max(-1.5, Math.min(1.5, pitch - (y - o[1]) * k)); yaw -= (x - o[0]) * k; R = mm(rx(pitch), ry(yaw)); idleAt = performance.now(); glow = null;
  if (!turned) { turned = true; hud(); }
}
function up(id) {
  if (!ptr[id]) return;
  delete ptr[id]; idleAt = performance.now();
  if (!moved && !ended && start) tap(start[0], start[1]);
  if (!ids().length) start = null;
}
if (window.PointerEvent) {
  cv.addEventListener("pointerdown", function (e) { try { cv.setPointerCapture(e.pointerId); } catch (x) { /* not needed */ } down(e.pointerId, e.clientX, e.clientY); e.preventDefault(); });
  cv.addEventListener("pointermove", function (e) { move(e.pointerId, e.clientX, e.clientY); });
  cv.addEventListener("pointerup", function (e) { up(e.pointerId); });
  cv.addEventListener("pointercancel", function (e) { idleAt = performance.now(); delete ptr[e.pointerId]; });
} else {
  cv.addEventListener("touchstart", function (e) { e.preventDefault(); [].forEach.call(e.changedTouches, function (t) { down(t.identifier, t.clientX, t.clientY); }); });
  cv.addEventListener("touchmove", function (e) { e.preventDefault(); [].forEach.call(e.changedTouches, function (t) { move(t.identifier, t.clientX, t.clientY); }); });
  cv.addEventListener("touchend", function (e) { [].forEach.call(e.changedTouches, function (t) { up(t.identifier); }); });
}
cv.addEventListener("wheel", function (e) { e.preventDefault(); idleAt = performance.now(); glow = null; zoom = Math.max(0.8, Math.min(2.6, zoom * (e.deltaY < 0 ? 1.08 : 0.93))); }, { passive: false });

/* the hand points at a free arrow the player can see: for the first three arrows, then after 3 seconds without a touch */
function findHint() {
  var best = null, bs = -1e9;
  arrows.forEach(function (a) {
    if (a.gone || a.anim || !exit(a).clear) return;
    var mid = a.cells[a.cells.length >> 1], c = centre(mid), s = project(c), facing = -mv(R, unit(mid.n))[2];
    if (facing < 0.3 || s[0] < 20 || s[0] > W - 20 || s[1] < 20 || s[1] > Hh - 60) return;
    var h = rayHit(s[0], s[1]);
    if (!h || !sameDir(h.n, mid.n) || len(sub(h.p, c)) > 0.5) return;
    var score = facing * 3 + Math.min(a.cells.length, 8) * 0.25;
    if (score > bs) { bs = score; best = a; }
  });
  return best;
}
var hand = $("hand");
function frame(t) {
  now = t;
  if (touched && !timeUp && t - playFrom >= PLAY_MS) { timeUp = true; hud(); end("Loved it?", "Get the full game: hundreds more 3D puzzles and a new Daily Challenge every day.", null, true); }
  if (!touched) R = mm(rx(pitch), ry(yaw + Math.sin(t / 1500) * 0.1));
  arrows.forEach(function (a) {
    if (!a.anim) return;
    var s = (t - a.t) / 1000;
    if (a.anim === "fly") { a.off = 10 * s + 60 * s * s; if (a.off > a.body + MAXD * 1.5 + 4) { a.done = true; a.anim = null; } }
    else { var k = s / 0.34; a.off = k < 1 ? Math.sin(Math.max(0, k) * Math.PI) * (Math.min(a.free, 2.5) + 0.18) : 0; if (k >= 1) a.anim = null; }
    if (!a.done && gl) mesh(a);
  });
  if (!ended && !ids().length && (!glow || glow.gone) && t - idleAt > (!touched ? 600 : IDLE_MS)) { glow = findHint(); if (!glow) idleAt += 400; }
  if (glow && !ended) {
    var q = project(centre(glow.cells[glow.cells.length >> 1]));
    hand.style.transform = "translate(" + q[0].toFixed(1) + "px," + q[1].toFixed(1) + "px)"; hand.style.opacity = 1;
  } else hand.style.opacity = 0;
  draw();
  window.requestAnimationFrame(frame);
}
hud();
if (gl) setup(); else end("Arrow 3D Escape Puzzle", "Tap the arrows off a 3D block in the right order.", null);
resize();
window.addEventListener("resize", resize);
window.addEventListener("load", resize);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
window.requestAnimationFrame(frame);
})();
