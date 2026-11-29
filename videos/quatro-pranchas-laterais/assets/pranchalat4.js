// Treino (pranchalat): Motivação x Disciplina x Ego x Obsessão — 2D vetorial, função pura do tempo.
// Disputa final EGO x OBSESSÃO: ela para primeiro (dor), o ego passa na frente, ela volta mais rápida e passa o ego. Paleta minimalista; 25 s.
(function () {
  const W = 1080, H = 1920, FLOOR = 1080;
  const cv = document.getElementById('gl');
  const ctx = cv.getContext('2d');
  const layer = document.createElement('canvas'); layer.width = W; layer.height = H;
  const lc = layer.getContext('2d');

  // ---------- utilidades ----------
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, u) => a + (b - a) * u;
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
  const easeIn = (u) => { u = clamp(u); return u * u; };
  const easeOut = (u) => 1 - Math.pow(1 - clamp(u), 3);
  const easeInOut = (u) => { u = clamp(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rnd = mulberry32(7711);
  const rr = (a, b) => a + (b - a) * rnd();
  const track = (keys) => (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1] = keys[i], [t0, v0] = keys[i - 1];
      if (t <= t1) return lerp(v0, v1, smooth((t - t0) / (t1 - t0)));
    }
    return keys[keys.length - 1][1];
  };
  const rgb = (c, k = 1, a = 1) => `rgba(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)},${a})`;
  const mixC = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
  const P2 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const v = (a, len) => [Math.sin(a) * len, Math.cos(a) * len];
  const dirA = (a) => [Math.sin(a), -Math.cos(a)]; // 0 = para cima, π/2 = para a frente

  // ---------- boneco ----------
  const THEME = 'pranchalat';
  const D = { headR: 30, limb: 22, torsoW: 25, ol: 5, torso: 100, uArm: 60, fArm: 56, thigh: 82, shin: 78, foot: 20 };
  const OUT = '#0e0e10';
  const WHITE = [247, 247, 245], BACK = [196, 196, 200], DARK = [88, 88, 94], DARKB = [62, 62, 68];
  const NEU = [214, 212, 206], ACC = [214, 80, 66], ACCB = [168, 62, 52];
  const COL = { disc: NEU, obs: NEU, motiv: NEU, ego: NEU };
  const KS = ['disc', 'obs', 'motiv', 'ego'];
  function ikP(S, T, a, b, pref) {
    const dx = T[0] - S[0], dy = T[1] - S[1], d = Math.max(1e-3, Math.hypot(dx, dy));
    const dd = clamp(d, Math.abs(a - b) + 1, a + b - 0.5);
    const ux = dx / d, uy = dy / d;
    const A = Math.acos(clamp((a * a + dd * dd - b * b) / (2 * a * dd), -1, 1));
    const c1 = [ux * Math.cos(A) - uy * Math.sin(A), ux * Math.sin(A) + uy * Math.cos(A)];
    const c2 = [ux * Math.cos(A) + uy * Math.sin(A), -ux * Math.sin(A) + uy * Math.cos(A)];
    const e = pref(c1) >= pref(c2) ? c1 : c2;
    const E = [S[0] + e[0] * a, S[1] + e[1] * a];
    const hx = T[0] - E[0], hy = T[1] - E[1], hl = Math.max(1e-3, Math.hypot(hx, hy));
    return { E, H: [E[0] + (hx / hl) * b, E[1] + (hy / hl) * b] };
  }
  const PREF = { down: (c) => c[1] - 0.3 * c[0], back: (c) => -c[0] + 0.2 * c[1], fwd: (c) => c[0] - 0.2 * c[1] };
  const legH = (L) => D.thigh * Math.cos(L.fT) + D.shin * Math.cos(L.fS);
  const standHipY = (L) => FLOOR - D.limb * 0.5 - 2 - legH(L);

  function rigP(st) {
    const L = st.legs, hip = [st.x, st.hipY];
    const tv = [Math.sin(st.lean), -Math.cos(st.lean)];
    const sh = add(hip, [tv[0] * D.torso, tv[1] * D.torso]);
    const arm = add(hip, [tv[0] * (D.torso - 12), tv[1] * (D.torso - 12)]);
    const ha = st.lean + st.head;
    const head = add(sh, [Math.sin(ha) * (D.headR + 9), -Math.cos(ha) * (D.headR + 9)]);
    const aF = ikP(arm, st.hands[0], D.uArm, D.fArm, PREF[st.prefF || 'down']);
    const aB = ikP(arm, st.hands[1], D.uArm, D.fArm, PREF[st.prefB || 'down']);
    const kF = add(hip, v(L.fT, D.thigh)), anF = add(kF, v(L.fS, D.shin)), tF = add(anF, v(L.fS + Math.PI / 2, D.foot));
    const kB = add(hip, v(L.bT, D.thigh)), anB = add(kB, v(L.bS, D.shin)), tB = add(anB, v(L.bS + Math.PI / 2, D.foot));
    return { hip, sh, arm, head, armF: [arm, aF.E, aF.H], armB: [arm, aB.E, aB.H], legF: [hip, kF, anF, tF], legB: [hip, kB, anB, tB] };
  }
  function strokePts(c, pts, w, col) {
    c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.stroke();
  }
  const limb = (c, pts, w, col) => { strokePts(c, pts, w + 2 * D.ol, OUT); strokePts(c, pts, w, col); };
  const disc = (c, p, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(p[0], p[1], r, 0, Math.PI * 2); c.fill(); };

  // ================= TREINO v3 — agachamento / corda / halteres / saco — disputa final EGO x OBSESSÃO =================
  // ---------- boneco de perfil ----------
  function drawFigure(c, R, light, col, hurt) {
    const f = rgb(mixC(DARK, WHITE, light)), b = rgb(mixC(DARKB, BACK, light));
    const ra = hurt ? hurt.a : 0;
    const fR = ra > 0.001 ? rgb(mixC(mixC(DARK, WHITE, light), mixC(DARK, ACC, light), ra)) : f;
    const bR = ra > 0.001 ? rgb(mixC(mixC(DARKB, BACK, light), mixC(DARKB, ACCB, light), ra)) : b;
    const legsRed = PART === 'legs', coreRed = PART === 'core', armsRed = !legsRed && !coreRed;
    const fA = armsRed ? fR : f, bA = armsRed ? bR : b, fL = legsRed ? fR : f, bL = legsRed ? bR : b, fT = coreRed ? fR : f;
    if (col && light > 0.5) {
      c.save(); c.globalAlpha = 0.55 * (light - 0.5) * 2; c.filter = 'blur(8px)';
      for (const L of [R.legB, R.armB, R.legF, R.armF, [R.hip, R.sh]]) strokePts(c, L, D.limb + 14, rgb(col));
      disc(c, R.head, D.headR + 9, rgb(col)); c.restore();
    }
    if (hurt && hurt.g > 0.01) { c.save(); c.globalAlpha = hurt.g; c.filter = 'blur(10px)'; for (const L of (legsRed ? [R.legB, R.legF] : coreRed ? [[R.hip, R.sh]] : [R.armB, R.armF])) strokePts(c, L, D.limb + 20, rgb(ACC)); c.restore(); }
    limb(c, R.legB, D.limb, bL);
    limb(c, R.armB, D.limb, bA);
    strokePts(c, [R.hip, R.sh], D.torsoW + 2 * D.ol, OUT);
    strokePts(c, R.legF, D.limb + 2 * D.ol, OUT);
    strokePts(c, [R.hip, R.sh], D.torsoW, fT);
    strokePts(c, R.legF, D.limb, fL);
    const armUp = R.armF[2][1] < R.head[1] + 10;
    if (!armUp) limb(c, R.armF, D.limb, fA);
    disc(c, R.head, D.headR + D.ol, OUT); disc(c, R.head, D.headR, f);
    if (armUp) limb(c, R.armF, D.limb, fA);
  }
  // ---------- boneco de frente ----------
  const FW = { shW: 23, hipW: 11 };
  const PREF_OUT = [(c) => -c[0] + 0.25 * c[1], (c) => c[0] + 0.25 * c[1]];
  const PREF_UP = [(c) => -0.4 * c[0] - c[1], (c) => 0.4 * c[0] - c[1]];
  const PREF_IN = [(c) => c[0] + 0.6 * c[1], (c) => -c[0] + 0.6 * c[1]];
  const PREF_DN = [(c) => c[1] - 0.35 * c[0], (c) => c[1] + 0.35 * c[0]];   // cotovelo para baixo (rosca)
  function rigF(st) {
    const tl = st.tilt || 0, up = [Math.sin(tl), -Math.cos(tl)], sd = [Math.cos(tl), Math.sin(tl)];
    const hip = [st.x, st.hipY], tk = st.torsoK ?? 1;
    const neck = add(hip, [up[0] * D.torso * tk, up[1] * D.torso * tk]);
    const shC = add(hip, [up[0] * (D.torso - 10) * tk, up[1] * (D.torso - 10) * tk]);
    const sh = [add(shC, [-sd[0] * FW.shW, -sd[1] * FW.shW]), add(shC, [sd[0] * FW.shW, sd[1] * FW.shW])];
    const hp = [add(hip, [-sd[0] * FW.hipW, -sd[1] * FW.hipW]), add(hip, [sd[0] * FW.hipW, sd[1] * FW.hipW])];
    const head = add(neck, [up[0] * (D.headR + 8), up[1] * (D.headR + 8) + (st.nod || 0)]);
    const arms = [0, 1].map((i) => { const r = ikP(sh[i], st.hands[i], D.uArm, D.fArm, (st.elbIn ? PREF_IN : st.elbDn ? PREF_DN : PREF_OUT)[i]); return [sh[i], r.E, r.H]; });
    const kp = st.kneeUp ? PREF_UP : PREF_OUT;
    const legs = [0, 1].map((i) => { const r = ikP(hp[i], st.ankles[i], D.thigh * (st.thighK ?? 1), D.shin * (st.shinK ?? 1), kp[i]); const s = i ? 1 : -1;
      return [hp[i], r.E, r.H, add(r.H, st.feetDown ? [s * 5, 13] : [s * 15, 4])]; });
    return { front: true, hip, neck, shC, sh, head, arms, legs, kneeUp: !!st.kneeUp };
  }
  function drawFigF(c, R, light, col, hurt) {
    const f = rgb(mixC(DARK, WHITE, light)), ra = hurt ? hurt.a : 0;
    const fR = ra > 0.001 ? rgb(mixC(mixC(DARK, WHITE, light), mixC(DARK, ACC, light), ra)) : f;
    const legsRed = PART === 'legs', coreRed = PART === 'core', fL = legsRed ? fR : f, fA = (legsRed || coreRed) ? f : fR, fT = coreRed ? fR : f;
    if (col && light > 0.5) {
      c.save(); c.globalAlpha = 0.55 * (light - 0.5) * 2; c.filter = 'blur(8px)';
      for (const L of [...R.legs, ...R.arms, [R.hip, R.neck], R.sh]) strokePts(c, L, D.limb + 14, rgb(col));
      disc(c, R.head, D.headR + 9, rgb(col)); c.restore();
    }
    if (hurt && hurt.g > 0.01) { c.save(); c.globalAlpha = hurt.g; c.filter = 'blur(10px)'; for (const L of (legsRed ? R.legs : coreRed ? [[R.hip, R.neck]] : R.arms)) strokePts(c, L, D.limb + 20, rgb(ACC)); c.restore(); }
    const legs = () => { for (const L of R.legs) strokePts(c, L, D.limb + 2 * D.ol, OUT); for (const L of R.legs) strokePts(c, L, D.limb, fL); };
    if (!R.kneeUp) legs();
    strokePts(c, [R.hip, R.neck], D.torsoW + 2 * D.ol, OUT); strokePts(c, R.sh, D.limb + 2 * D.ol, OUT);
    strokePts(c, [R.hip, R.neck], D.torsoW, fT); strokePts(c, R.sh, D.limb, f);
    if (R.kneeUp) legs();
    disc(c, R.head, D.headR + D.ol, OUT); disc(c, R.head, D.headR, f);
    for (const L of R.arms) limb(c, L, D.limb, fA);
  }

  // ---------- tempos (iguais nos 4 temas) ----------
  const T0 = 3.0, BREAK_T = 19.0, FALL_T = 13.8, FALL_HIT = 14.1, REGRAB_T = 15.4, CLIMB_T = 18.5, SIT_EGO = 17.9, CROWD = [10.9, 16.5];
  const PAIN0 = 11.6, PAIN1 = 13.0;
  const hurtOf = (t) => smooth(seg(t, PAIN0, PAIN1));
  const RUN = { motiv: { end: 5.6, rate: 300 }, disc: { end: 10.0, rate: 1000 / 7 }, ego: { end: 17.3, rate: 145 }, obs: { end: BREAK_T, rate: 150, rate2: 330 } };
  const hits = (k, t) => (k !== 'obs' ? RUN[k].rate * clamp(t - T0, 0, RUN[k].end - T0)
    : RUN.obs.rate * (clamp(t, T0, FALL_T) - T0) + RUN.obs.rate2 * clamp(t - REGRAB_T, 0, 25 - REGRAB_T));
  const EGO_FINAL = hits('ego', 99);
  const EGO_PASS = T0 + hits('obs', FALL_T) / RUN.ego.rate;
  const PASS_T = (hits('obs', FALL_T) - RUN.obs.rate2 * REGRAB_T + RUN.ego.rate * T0) / (RUN.ego.rate - RUN.obs.rate2);

  // ---------- mistura de poses ----------
  const STAND_L = { fT: 0.06, fS: -0.02, bT: -0.1, bS: -0.06 };
  const SIT_L = { fT: 2.3, fS: 0.8, bT: 2.15, bS: 0.7 };
  const mixL = (a, b, u) => ({ fT: lerp(a.fT, b.fT, u), fS: lerp(a.fS, b.fS, u), bT: lerp(a.bT, b.bT, u), bS: lerp(a.bS, b.bS, u) });
  const mixProp = (A, B, u) => (A.prop && B.prop ? A.prop.map((v, i) => lerp(v, B.prop[i], u)) : u < 0.5 ? A.prop : B.prop);
  const mixP = (A, B, u) => ({ x: lerp(A.x, B.x, u), hipY: lerp(A.hipY, B.hipY, u), lean: lerp(A.lean, B.lean, u), head: lerp(A.head || 0, B.head || 0, u),
    legs: mixL(A.legs, B.legs, u), hands: [P2(A.hands[0], B.hands[0], u), P2(A.hands[1], B.hands[1], u)],
    prefF: u < 0.5 ? A.prefF : B.prefF, prefB: u < 0.5 ? A.prefB : B.prefB, prop: mixProp(A, B, u), glove: A.glove || B.glove });
  const mixF = (A, B, u) => ({ front: true, x: lerp(A.x, B.x, u), hipY: lerp(A.hipY, B.hipY, u), tilt: lerp(A.tilt || 0, B.tilt || 0, u), nod: lerp(A.nod || 0, B.nod || 0, u),
    torsoK: lerp(A.torsoK ?? 1, B.torsoK ?? 1, u), thighK: lerp(A.thighK ?? 1, B.thighK ?? 1, u), shinK: lerp(A.shinK ?? 1, B.shinK ?? 1, u),
    hands: [P2(A.hands[0], B.hands[0], u), P2(A.hands[1], B.hands[1], u)], ankles: [P2(A.ankles[0], B.ankles[0], u), P2(A.ankles[1], B.ankles[1], u)],
    kneeUp: u < 0.5 ? A.kneeUp : B.kneeUp, feetDown: u < 0.5 ? A.feetDown : B.feetDown, elbIn: u < 0.5 ? A.elbIn : B.elbIn, elbDn: u < 0.5 ? A.elbDn : B.elbDn, prop: mixProp(A, B, u) });
  const mixSt = (A, B, u) => (A.front ? mixF(A, B, u) : mixP(A, B, u));
  function seqSt(keys, t) {
    let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const cur = keys[i][1](t);
    if (i === 0) return cur;
    const t1 = keys[i][0], dur = keys[i][2] || 0.3, ease = keys[i][3] || easeInOut, u = ease(seg(t, t1, t1 + dur));
    if (u >= 1) return cur;
    return mixSt(keys[i - 1][1](t1), cur, u);
  }
  const breathe = (t, ph) => 2.5 * Math.sin(t * 2.2 + ph);
  const phOf = (t, t0, P) => (((t - t0) / P) % 1 + 1) % 1;
  const withProp = (s, p) => Object.assign(s, { prop: p });
  const litOf = (lv) => clamp(0.35 + 0.65 * Math.min(1, lv / 0.85));
  const metalC = (lit) => rgb([150, 150, 156], lit), plateC = (lit) => rgb([62, 62, 68], lit);

  // ---------- poses de frente comuns ----------
  const STAND_HY = FLOOR - 174;
  function standF(x, o = {}) { const hy = STAND_HY + (o.dy || 0); return { front: true, x, hipY: hy, tilt: o.tilt || 0, nod: o.nod || 0, torsoK: o.torsoK ?? 1, hands: o.hands || [[x - 38, hy + 22], [x + 38, hy + 22]], ankles: [[x - 20, FLOOR - 17], [x + 20, FLOOR - 17]] }; }
  function landF(x) { const hy = FLOOR - 17 - 112; return { front: true, x, hipY: hy, nod: 10, torsoK: 0.95, hands: [[x - 54, hy + 40], [x + 54, hy + 40]], ankles: [[x - 36, FLOOR - 17], [x + 36, FLOOR - 17]] }; }
  const slumpF = (x) => { const s = standF(x, { nod: 14, torsoK: 0.94 }); s.hands = [[x - 34, s.hipY + 30], [x + 34, s.hipY + 30]]; return s; };
  const hipsF = (x) => { const s = standF(x, { nod: -3 }); s.hands = [[x - 27, s.hipY - 4], [x + 27, s.hipY - 4]]; return s; };
  const sitF = (x) => ({ front: true, x, hipY: FLOOR - 24, torsoK: 0.86, nod: 16, kneeUp: true, hands: [[x - 32, FLOOR - 98], [x + 32, FLOOR - 98]], ankles: [[x - 42, FLOOR - 15], [x + 42, FLOOR - 15]] });
  const kneelF = (x, o = {}) => ({ front: true, x, hipY: FLOOR - 74 + (o.dy || 0), torsoK: 0.9, tilt: o.tilt || 0, nod: o.nod ?? 18, thighK: 0.75, shinK: 0.1,
    hands: o.hands || [[x - 46, FLOOR - 30], [x + 46, FLOOR - 30]], ankles: [[x - 30, FLOOR - 14], [x + 30, FLOOR - 14]] });
  const kneelBreath = (x, extra) => (tt) => Object.assign(kneelF(x, { nod: 18 + 2 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9) }), extra || {});
  // ---------- poses de perfil comuns ----------
  const standP = (x, o = {}) => { const hy = standHipY(STAND_L); return { x, hipY: hy, lean: o.lean ?? 0.03, head: o.head ?? 0, legs: STAND_L, hands: o.hands || [[x + 16, hy + 20], [x + 4, hy + 22]], prefF: o.prefF || 'down', prefB: o.prefB || 'down' }; };
  const slumpP = (x) => { const hy = standHipY(STAND_L); return { x, hipY: hy, lean: 0.38, head: 0.5, legs: STAND_L, hands: [[x + 18, hy + 40], [x + 6, hy + 44]], prefF: 'down', prefB: 'down' }; };
  const sitP = (x) => ({ x: x - 40, hipY: FLOOR - 17, lean: 0.42, head: 0.75, legs: SIT_L, hands: [[x + 20, FLOOR - 62], [x + 8, FLOOR - 58]], prefF: 'down', prefB: 'down' });
  const hipsP = (x) => { const hy = standHipY(STAND_L); return standP(x, { lean: -0.03, head: -0.1, hands: [[x + 16, hy - 16], [x + 6, hy - 20]], prefF: 'back', prefB: 'back' }); };
  function kneelAt(kx, o = {}) {
    const hip = [kx, FLOOR - 13 - 82], lean = o.lean ?? 0.04;
    const hands = o.hands || [[kx + 30, hip[1] + 10], [kx + 18, hip[1] + 14]];
    return { x: hip[0], hipY: hip[1] + (o.dy || 0), lean, head: o.head ?? 0, legs: { fT: 0, fS: -1.85, bT: 0.04, bS: -1.82 }, hands, prefF: o.prefF || 'down', prefB: o.prefB || 'down' };
  }

  // =====================================================================================
  // TEMAS
  // =====================================================================================
  const FRONT_HX = { motiv: 210, disc: 510, ego: 810, obs: 1110 };
  const FRONT_CAM = { wide: { cx: 660, cy: 960, s: 0.88, sy: 950 }, single: { cy: FLOOR - 215, s: 1.5, sy: 845 }, duel: { cy: FLOOR - 215, s: 1.42, sy: 830, bias: 38 } };
  const sparks = (c, p, a, col, n = 8) => { if (a < 0 || a > 0.3) return; const u = a / 0.3; c.save(); c.strokeStyle = col || `rgba(255,255,255,${(1 - u).toFixed(3)})`; c.globalAlpha = 1 - u; c.lineWidth = 5; c.lineCap = 'round';
    for (let i = 0; i < n; i++) { const an = i * 2 * Math.PI / n + 0.2, r0 = 24 + 40 * easeOut(u), r1 = r0 + 20; c.beginPath(); c.moveTo(p[0] + Math.cos(an) * r0, p[1] + Math.sin(an) * r0); c.lineTo(p[0] + Math.cos(an) * r1, p[1] + Math.sin(an) * r1); c.stroke(); } c.restore(); };

  // ---------- AGACHAMENTO (de frente, barra nas costas; dói nas pernas) ----------
  function AGACH() {
    const HX = FRONT_HX, P = { motiv: 0.5, disc: 0.95, ego: 0.75, obs: 0.8 }, N2 = 8, PER2 = 3.1 / N2;
    const sqD = (ph) => (ph < 0.42 ? easeInOut(ph / 0.42) : ph < 0.5 ? 1 : ph < 0.82 ? 1 - easeOut((ph - 0.5) / 0.32) : 0);
    const hookD = (t) => (t < 0.6 ? 0 : t < 1.15 ? easeInOut(seg(t, 0.6, 1.15)) : t < 1.5 ? 1 - easeOut(seg(t, 1.15, 1.5)) : 0);
    function squatF(x, d, o = {}) {
      const air = o.air || 0, hy = lerp(STAND_HY, FLOOR - 100, d) - air + (o.dy || 0), tk = lerp(1, 0.9, d), shY = hy - (D.torso - 10) * tk, by = shY - 8;
      return { front: true, x, hipY: hy, torsoK: tk, nod: lerp(0, 6, d) + (o.nod || 0), hands: [[x - 64, by], [x + 64, by]],
        ankles: [[x - 36, FLOOR - 17 - air], [x + 36, FLOOR - 17 - air]], feetDown: air > 3, prop: [x, by, o.sag || 0] };
    }
    const floorBar = (x) => [x + 4, FLOOR - 44, 0];
    const cyc = (k) => (t) => (t < T0 ? squatF(HX[k], hookD(t), { dy: t < 0.6 ? 0.5 * breathe(t, HX[k] * 0.01) : 0 }) : squatF(HX[k], sqD(phOf(t, T0, P[k]))));
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => withProp(slumpF(x), floorBar(x)), 0.35, easeIn], [sitAt, () => withProp(sitF(x), floorBar(x)), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs;
    const airOf = (t) => (Math.abs(t - 19.0) < 0.16 ? 74 * (1 - ((t - 19.0) / 0.16) ** 2) : 0);
    const CONT_T = 19.5, CONT0 = CONT_T;
    const jump = (t) => {
      let d;
      if (t < 18.72) d = easeInOut(seg(t, CLIMB_T, 18.72));
      else if (t < 18.86) d = 1 - easeOut(seg(t, 18.72, 18.86));
      else if (t < 19.16) d = 0.05;
      else if (t < 19.3) d = 0.45 * easeOut(seg(t, 19.16, 19.3));
      else d = 0.45 * (1 - easeInOut(seg(t, 19.3, 19.6)));
      const sag = t < 19.16 ? -7 * Math.sin(Math.PI * seg(t, 18.84, 19.16)) : 16 * Math.exp(-(t - 19.16) * 5) * Math.cos((t - 19.16) * 28);
      return squatF(xo, d, { air: airOf(t), sag, nod: t > 19.6 ? -6 : 0 });
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => squatF(xd, 0), 0.3], [RUN.disc.end + 0.4, () => withProp(standF(xd), floorBar(xd)), 0.6], [RUN.disc.end + 1.05, () => withProp(hipsF(xd), floorBar(xd)), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => withProp(kneelF(xo, { nod: 10 }), floorBar(xo)), 0.3, easeIn],
        [FALL_HIT, kneelBreath(xo, { prop: floorBar(xo) }), 0.1],
        [14.85, () => withProp(standF(xo, { nod: -6 }), floorBar(xo)), 0.4],
        [15.05, () => squatF(xo, 0.35), 0.33],
        [REGRAB_T, (tt) => squatF(xo, sqD(phOf(tt, REGRAB_T, PER2))), 0.08],
        [CLIMB_T, jump, 0.01],
        [CONT_T, (tt) => squatF(xo, sqD(phOf(tt, CONT_T, PER2)), { sag: tt > 19.16 ? 16 * Math.exp(-(tt - 19.16) * 5) * Math.cos((tt - 19.16) * 28) : 0 }), 0.15],
      ], t),
    };
    function drawBar(c, p, lit) {
      const [x, y, sag] = p, L = 128;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - L, y + sag); c.quadraticCurveTo(x, y - sag, x + L, y + sag); c.lineWidth = 11 + 8; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 11; c.strokeStyle = metalC(lit); c.stroke();
      for (const s of [-1, 1]) { const px = x + s * 106, py = y + sag * 0.9; c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(px - 13, py - 44, 26, 88, 6); c.fill(); c.stroke(); c.fillStyle = metalC(lit); c.fillRect(px - s * 22 - 4, py - 10, 8, 20); }
    }
    return {
      view: 'front', part: 'legs', HX, CX: (k) => HX[k], P, PER2, repPh: [0.55], payRep: 18.86, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 470,
      drawBack(c, k, t, lv, st) { drawBar(c, st.prop, litOf(lv)); },
      drawFront() {},
      painSpots: (R) => [[R.legs[0][1], -2.6], [R.legs[1][1], -0.54]],
      burst() {},
      thuds: [[RUN.motiv.end + 0.35, 0.4, 'motiv'], [6.9, 0.3, 'motiv'], [FALL_HIT, 1.0, 'obs'], [RUN.ego.end + 0.35, 0.4, 'ego'], [19.16, 1.0, 'obs']],
      clanks: [[RUN.motiv.end + 0.33, 0.8], [RUN.disc.end + 1.0, 0.35], [FALL_T + 0.3, 1.0], [RUN.ego.end + 0.33, 0.8], [15.38, 0.3], [19.18, 0.7]],
    };
  }

  // ---------- PULAR CORDA (de frente; dói nas pernas) ----------
  function CORDA() {
    const HX = FRONT_HX, P = { motiv: 0.32, disc: 0.5, ego: 0.42, obs: 0.45 }, N2 = 12, PER2 = 3.1 / N2, TAU = 2 * Math.PI, REST = Math.PI + 0.9, SLACK = Math.PI - 0.25;
    const wrap = (a) => ((a % TAU) + TAU) % TAU;
    const hopOf = (th) => { const w = wrap(th - Math.PI), d = Math.min(w, TAU - w); return 26 * smooth(1 - d / 1.3); };
    function skipF(x, th, o = {}) {
      const hop = o.hop ?? hopOf(th), hy = STAND_HY - hop, sp = o.spin ?? 1;
      return { front: true, x, hipY: hy, nod: o.nod || 0, elbIn: !o.hands, hands: o.hands || [[x - 62 - 5 * Math.cos(th) * sp, hy + 8 + 7 * Math.sin(th) * sp], [x + 62 + 5 * Math.cos(th) * sp, hy + 8 + 7 * Math.sin(th) * sp]],
        ankles: [[x - 16, FLOOR - 17 - hop], [x + 16, FLOOR - 17 - hop]], feetDown: hop > 3, prop: [wrap(th), 0, 0] };
    }
    const hookTh = (t) => (t < 0.9 ? REST : t < 1.5 ? lerp(REST, 3 * Math.PI, (t - 0.9) / 0.6) : t < 2.1 ? lerp(3 * Math.PI, 3 * Math.PI + 0.9, easeOut(seg(t, 1.5, 2.1))) : REST + TAU);
    const thAt = (t, t0, per) => REST + TAU * (t - t0) / per;
    const cyc = (k) => (t) => (t < T0 ? skipF(HX[k], hookTh(t), { spin: t > 0.9 && t < 2.1 ? 1 : 0 }) : skipF(HX[k], thAt(t, T0, P[k])));
    const restF = (s) => withProp(s, [REST, 1, 0]);
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => restF(landF(x)), 0.3], [e + 0.6, () => restF(slumpF(x)), 0.4], [sitAt, () => restF(sitF(x)), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs;
    const TH1 = thAt(18.84, REGRAB_T, PER2) + 2 * TAU, CONT_T = 19.16, CONT0 = CONT_T - PER2 * (TH1 - REST) / TAU;
    const dbl = (t) => {   // pulo duplo: a corda passa duas vezes num pulo só
      const th0 = thAt(18.84, REGRAB_T, PER2);
      if (t < 18.84) return skipF(xo, thAt(t, REGRAB_T, PER2));
      const air = Math.abs(t - 19.0) < 0.16 ? 96 * (1 - ((t - 19.0) / 0.16) ** 2) : 0;
      if (t < 19.16) return skipF(xo, th0 + 2 * TAU * seg(t, 18.84, 19.16), { hop: air });
      const th1 = th0 + 2 * TAU, settle = easeOut(seg(t, 19.16, 19.5));
      if (t < 19.5) return skipF(xo, lerp(th1, th1 + (REST - wrap(th1) + TAU) % TAU, settle), { hop: 0, spin: 1 - settle });
      const hy = STAND_HY, up = easeOut(seg(t, 19.5, 19.85));
      return withProp(standF(xo, { nod: -6 * up, hands: [P2([xo - 56, hy + 2], [xo - 80, hy - 210], up), P2([xo + 56, hy + 2], [xo + 80, hy - 210], up)] }), [REST, 1, 0]);
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => restF(standF(xd)), 0.3], [RUN.disc.end + 0.45, () => restF(hipsF(xd)), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => withProp(kneelF(xo, { nod: 10 }), [SLACK, 2, 0]), 0.3, easeIn],
        [FALL_HIT, kneelBreath(xo, { prop: [SLACK, 2, 0] }), 0.1],
        [14.85, () => restF(standF(xo, { nod: -6 })), 0.4],
        [15.15, () => restF(skipF(xo, REST, { hop: 0 })), 0.2],
        [REGRAB_T, (tt) => skipF(xo, thAt(tt, REGRAB_T, PER2)), 0.08],
        [CLIMB_T, dbl, 0.01],
        [CONT_T, (tt) => skipF(xo, thAt(tt, CONT0, PER2)), 0.04],
      ], t),
    };
    function rope(c, R, th, lit, front, alpha = 1) {
      const w = wrap(th), isFront = w < Math.PI; if (isFront !== front) return;
      const H0 = R.arms[0][2], H1 = R.arms[1][2], hy = (H0[1] + H1[1]) / 2, x = (H0[0] + H1[0]) / 2;
      const Lup = hy - (R.head[1] - D.headR - 30), Ldn = FLOOR - 5 - hy, cs = Math.cos(w), apex = hy - (cs >= 0 ? Lup : Ldn) * cs;
      c.save(); c.globalAlpha = alpha; c.lineCap = 'round';
      c.beginPath(); c.moveTo(H0[0], H0[1]); c.quadraticCurveTo(x, 2 * apex - hy, H1[0], H1[1]); c.lineWidth = 6 + 7; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 6; c.strokeStyle = rgb([236, 234, 228], lit); c.stroke(); c.restore();
    }
    const blur = (t, k) => (k === 'obs' && t > 18.84 && t < 19.16 ? [[-0.6, 0.35], [-1.2, 0.18]] : []);
    return {
      view: 'front', part: 'legs', HX, CX: (k) => HX[k], P, PER2, repPh: [(TAU - 0.9) / TAU], payRep: 19.0, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 470,
      drawBack(c, k, t, lv, st, R) { const lit = litOf(lv); rope(c, R, st.prop[0], lit, false); for (const [d, a] of blur(t, k)) rope(c, R, st.prop[0] + d, lit, false, a); },
      drawFront(c, k, t, lv, st, R) { const lit = litOf(lv); rope(c, R, st.prop[0], lit, true); for (const [d, a] of blur(t, k)) rope(c, R, st.prop[0] + d, lit, true, a);
        for (const A of R.arms) { const h = A[2]; c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.roundRect(h[0] - 7, h[1] - 16, 14, 32, 5); c.fill(); c.stroke(); } },
      painSpots: (R) => [[R.legs[0][1], -2.6], [R.legs[1][1], -0.54]],
      burst() {},
      thuds: [[FALL_HIT, 1.0, 'obs'], [19.16, 0.8, 'obs'], [6.9, 0.3, 'motiv']],
      clanks: [],
    };
  }

  // ---------- HALTERES — desenvolvimento (de frente; dói nos braços) ----------
  function HALTER() {
    const HX = FRONT_HX, P = { motiv: 0.45, disc: 0.9, ego: 0.65, obs: 0.7 }, N2 = 8, PER2 = 3.1 / N2;
    const prU = (ph) => (ph < 0.36 ? easeInOut(ph / 0.36) : ph < 0.46 ? 1 : 1 - easeInOut((ph - 0.46) / 0.54));
    const hookU = (t) => (t < 0.85 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.85, 1.5)) : t < 1.7 ? 1 : 1 - easeInOut(seg(t, 1.7, 2.5)));
    function pressF(x, u, o = {}) {
      const hy = STAND_HY + (o.dy || 0), shY = hy - 90, cl = o.clink || 0;
      const hl = [x - lerp(60, 48, u) + cl, shY - lerp(-2, 110, u)], hr = [x + lerp(60, 48, u) - cl, shY - lerp(-2, 110, u)];
      return { front: true, x, hipY: hy, nod: (o.nod || 0) - 4 * u, hands: [hl, hr], ankles: [[x - 22, FLOOR - 17], [x + 22, FLOOR - 17]], prop: [...hl, ...hr] };
    }
    const floorDB = (x) => [x - 74, FLOOR - 19, x + 74, FLOOR - 19];
    const cyc = (k) => (t) => (t < T0 ? pressF(HX[k], hookU(t), { dy: t < 0.85 ? 0.5 * breathe(t, HX[k] * 0.01) : 0 }) : pressF(HX[k], prU(phOf(t, T0, P[k]))));
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => withProp(slumpF(x), floorDB(x)), 0.35, easeIn], [sitAt, () => withProp(sitF(x), floorDB(x)), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs;
    const sides = (x) => { const s = standF(x); return withProp(s, [...s.hands[0], ...s.hands[1]]); };
    const CONT_T = 19.3, CONT0 = CONT_T - 0.41 * PER2;
    const fin = (t) => {
      if (t < 18.7) return pressF(xo, 1 - easeInOut(seg(t, CLIMB_T, 18.7)));
      if (t < 18.95) return pressF(xo, easeInOut(seg(t, 18.7, 18.95)));
      const cl = t < 19.0 ? 22 * easeIn(seg(t, 18.95, 19.0)) : 22 * (1 - easeOut(seg(t, 19.0, 19.3)));
      return pressF(xo, 1, { clink: cl, nod: -4 });
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => pressF(xd, 0), 0.3], [RUN.disc.end + 0.35, () => sides(xd), 0.45]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => withProp(kneelF(xo, { nod: 10 }), floorDB(xo)), 0.3, easeIn],
        [FALL_HIT, kneelBreath(xo, { prop: floorDB(xo) }), 0.1],
        [14.85, () => withProp(standF(xo, { nod: -6 }), floorDB(xo)), 0.35],
        [15.05, () => { const s = landF(xo); return withProp(s, [...s.hands[0], ...s.hands[1]]); }, 0.18],
        [15.22, () => pressF(xo, 0), 0.18],
        [REGRAB_T, (tt) => pressF(xo, prU(phOf(tt, REGRAB_T, PER2))), 0.06],
        [CLIMB_T, fin, 0.01],
        [CONT_T, (tt) => pressF(xo, prU(phOf(tt, CONT0, PER2))), 0.1],
      ], t),
    };
    function dumbbell(c, p, lit) {
      const [x, y] = p; c.lineCap = 'round';
      strokePts(c, [[x - 24, y], [x + 24, y]], 8 + 8, OUT); strokePts(c, [[x - 24, y], [x + 24, y]], 8, metalC(lit));
      for (const s of [-1, 1]) { c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(x + s * 22 - 8, y - 18, 16, 36, 5); c.fill(); c.stroke(); }
    }
    return {
      view: 'front', part: 'arms', HX, CX: (k) => HX[k], P, PER2, repPh: [0.3], payRep: 18.9, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 470,
      drawBack() {},
      drawFront(c, k, t, lv, st) { const lit = litOf(lv), p = st.prop; dumbbell(c, [p[0], p[1]], lit); dumbbell(c, [p[2], p[3]], lit); },
      painSpots: (R) => [[R.sh[0], -2.45], [R.sh[1], -0.69]],
      burst(c, t, stateOf) { const st = stateOf.obs(BREAK_T); sparks(c, [(st.prop[0] + st.prop[2]) / 2, st.prop[1] - 4], t - BREAK_T); },
      thuds: [[FALL_HIT, 1.0, 'obs'], [6.9, 0.3, 'motiv']],
      clanks: [[RUN.motiv.end + 0.33, 0.7], [FALL_T + 0.3, 1.0], [RUN.ego.end + 0.33, 0.7], [15.2, 0.25]],
    };
  }

  // ---------- SACO DE PANCADA (de lado; dói nos braços; no fim a corrente arrebenta) ----------
  function SACO() {
    const HX = { motiv: 60, disc: 355, ego: 650, obs: 945 }, P = { motiv: 0.6, disc: 1.0, ego: 0.8, obs: 0.8 }, N2 = 7, PER2 = 3.1 / N2;
    const STANCE_L = { fT: 0.3, fS: -0.08, bT: -0.34, bS: -0.2 }, BXo = 213, BAG_TOP = FLOOR - 470, BAG_H = 240, BAG_W = 84, CHAIN_TOP = FLOOR - 1100;
    const armRoot = (x, hy, lean) => [x + Math.sin(lean) * (D.torso - 12), hy - Math.cos(lean) * (D.torso - 12)];
    const punch = (u) => (u < 0.22 ? easeOut(u / 0.22) : u < 0.32 ? 1 : 1 - easeInOut(clamp((u - 0.32) / 0.4)));
    function fightSt(k, jab, cross, o = {}) {
      const x = HX[k] + 6 * (jab + cross) + (o.dx || 0), hy = standHipY(STANCE_L) + 4 * Math.max(jab, cross) + (o.dy || 0), lean = 0.12 + 0.14 * cross + 0.06 * jab + (o.lean || 0);
      const ar = armRoot(x, hy, lean), face = HX[k] + BXo - BAG_W / 2 - 4, hit = [face - 14, ar[1] + 6];
      const gF = [ar[0] + 40, ar[1] + 8], gB = o.back || [ar[0] + 24, ar[1] + 20];
      return { x, hipY: hy, lean, head: 0.05 - 0.05 * cross, legs: STANCE_L, hands: [P2(gF, hit, jab), P2(gB, hit, cross)], prefF: 'down', prefB: 'down', glove: true };
    }
    const combo = (k, t, t0, per) => { const ph = phOf(t, t0, per); return ph < 0.5 ? fightSt(k, punch(ph / 0.5), 0) : fightSt(k, 0, punch((ph - 0.5) / 0.5)); };
    const hookJ = (t) => (t < 1.28 ? 0 : punch(seg(t, 1.28, 2.28)));
    const cyc = (k) => (t) => (t < T0 ? fightSt(k, 0, hookJ(t), { dy: t < 1.2 ? 0.5 * breathe(t, HX[k] * 0.01) : 0 }) : combo(k, t, T0, P[k]));
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => standP(x, { lean: 0.2, head: 0.3 }), 0.4], [e + 0.45, (tt) => slumpP(x), 0.4], [sitAt, () => sitP(x), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs;
    const CONT_T = 19.25, CONT0 = CONT_T - 0.66 * PER2;
    const fin = (t) => {
      if (t < 18.85) { const w = easeInOut(seg(t, CLIMB_T, 18.85)), ar = armRoot(xo, standHipY(STANCE_L), 0.12); return fightSt('obs', 0, 0, { lean: -0.1 * w, dx: -8 * w, back: P2([ar[0] + 24, ar[1] + 20], [ar[0] - 26, ar[1] + 14], w) }); }
      if (t < 19.3) return fightSt('obs', 0, easeIn(seg(t, 18.85, 19.0)), { lean: 0.1, dx: 12 });
      const hy = standHipY(STAND_L), up = easeOut(seg(t, 19.4, 19.8));
      return mixP(fightSt('obs', 0, 1, { lean: 0.1, dx: 12 }), standP(xo + 18, { head: -0.25, lean: -0.04, hands: [[xo + 64, hy - 250], [xo - 6, hy - 240]], prefF: 'fwd', prefB: 'back' }), up);
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => standP(xd), 0.4], [RUN.disc.end + 0.5, () => hipsP(xd), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => kneelAt(xo + 20, { lean: 1.1, head: 0.55, hands: [[xo + 128, FLOOR - 13], [xo + 112, FLOOR - 13]] }), 0.3, easeIn],
        [FALL_HIT, (tt) => kneelAt(xo + 20, { lean: 1.1, head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9), hands: [[xo + 128, FLOOR - 13], [xo + 112, FLOOR - 13]] }), 0.1],
        [14.85, () => standP(xo, { head: -0.1 }), 0.4],
        [15.15, () => fightSt('obs', 0, 0), 0.22],
        [REGRAB_T, (tt) => combo('obs', tt, REGRAB_T, PER2), 0.06],
        [CLIMB_T, fin, 0.01],
        [CONT_T, (tt) => combo('obs', tt, CONT0, PER2), 0.12],
      ], t),
    };
    let REPS_REF = null;
    const swing = (k, t) => { let a = 0; if (!REPS_REF) return 0; for (const e of REPS_REF[k]) { const d = t - e; if (d >= 0 && d < 3) a += 0.05 * Math.exp(-d * 2.4) * Math.sin(d * 6.5); } return a; };
    function bag(c, k, t, lv) {
      const lit = litOf(lv), bx = HX[k] + BXo;
      c.save(); c.lineCap = 'round';
      if (k === 'obs' && t >= BREAK_T) {   // corrente arrebenta e o saco voa e cai
        const u = seg(t, BREAK_T, 19.4), cy0 = BAG_TOP + BAG_H / 2, restY = FLOOR - BAG_H / 2 + 4;
        const cx = bx + 46 * easeOut(u), cy = lerp(cy0 - 24 * Math.sin(Math.PI * Math.min(1, u * 1.5)), restY, easeIn(u)), r = 0.42 * easeOut(seg(t, 19.25, 19.7)) + 0.2 * easeOut(u);
        const sw = 0.25 * Math.exp(-(t - BREAK_T) * 2) * Math.sin((t - BREAK_T) * 7);
        strokePts(c, [[bx, CHAIN_TOP], [bx + Math.sin(sw) * 200, BAG_TOP - 200 + 200 * (1 - Math.cos(sw))]], 6 + 6, OUT); strokePts(c, [[bx, CHAIN_TOP], [bx + Math.sin(sw) * 200, BAG_TOP - 200]], 6, metalC(lit));
        c.translate(cx, cy); c.rotate(r); c.fillStyle = rgb([78, 78, 84], lit); c.strokeStyle = OUT; c.lineWidth = 5; c.beginPath(); c.roundRect(-BAG_W / 2, -BAG_H / 2, BAG_W, BAG_H, 22); c.fill(); c.stroke();
        c.fillStyle = rgb([58, 58, 63], lit); c.fillRect(-BAG_W / 2 + 3, -18, BAG_W - 6, 36); c.restore(); return;
      }
      const a = swing(k, t);
      c.translate(bx, CHAIN_TOP); c.rotate(-a);
      strokePts(c, [[0, 0], [0, BAG_TOP - CHAIN_TOP]], 6 + 6, OUT); strokePts(c, [[0, 0], [0, BAG_TOP - CHAIN_TOP]], 6, metalC(lit));
      c.translate(0, BAG_TOP - CHAIN_TOP); c.fillStyle = rgb([78, 78, 84], lit); c.strokeStyle = OUT; c.lineWidth = 5; c.beginPath(); c.roundRect(-BAG_W / 2, 0, BAG_W, BAG_H, 22); c.fill(); c.stroke();
      c.fillStyle = rgb([58, 58, 63], lit); c.fillRect(-BAG_W / 2 + 3, BAG_H / 2 - 18, BAG_W - 6, 36); c.restore();
    }
    return {
      view: 'side', part: 'arms', HX, CX: (k) => HX[k] + 105, P, PER2, repPh: [0.11, 0.61], payRep: 19.0, contT: CONT_T, cont0: CONT0, stateOf,
      setReps(R) { REPS_REF = R; },
      cam: { wide: { cx: 650, cy: 960, s: 0.82, sy: 950 }, single: { cy: FLOOR - 230, s: 1.5, sy: 830 }, duel: { cy: FLOOR - 230, s: 1.42, sy: 820, bias: 30 } },
      crowdX: [625, 668, 735], crowdSc: 0.85, metaY: FLOOR - 540,
      drawBack(c, k, t, lv) { bag(c, k, t, lv); },
      drawFront(c, k, t, lv, st, R) {
        if (!st.glove) return; const lit = litOf(lv);
        for (const [h, col] of [[R.armB[2], rgb([92, 92, 98], lit)], [R.armF[2], rgb([120, 120, 126], lit)]]) { disc(c, h, 18 + D.ol, OUT); disc(c, h, 18, col); }
      },
      painSpots: (R) => [[R.arm, -2.5]],
      burst(c, t) { sparks(c, [HX.obs + BXo, BAG_TOP - 6], t - BREAK_T); },
      thuds: [[6.9, 0.3, 'motiv'], [FALL_HIT, 1.0, 'obs'], [19.4, 1.0, 'obs']],
      clanks: [[BREAK_T + 0.02, 0.6]],
    };
  }


  // =====================================================================================
  // TEMAS DE LADO (rodada 1): remo, bike, kettlebell, corda naval
  // =====================================================================================
  const TAU = 2 * Math.PI;
  function leg2(hip, an, sgn = 1) {   // perna de 2 segmentos: joelho para a frente/cima
    const dx = an[0] - hip[0], dy = an[1] - hip[1], d = clamp(Math.hypot(dx, dy), 8, D.thigh + D.shin - 0.5), a = Math.atan2(dx, dy);
    const A = Math.acos(clamp((D.thigh * D.thigh + d * d - D.shin * D.shin) / (2 * D.thigh * d), -1, 1));
    const fT = a + sgn * A, knee = [hip[0] + Math.sin(fT) * D.thigh, hip[1] + Math.cos(fT) * D.thigh];
    return [fT, Math.atan2(an[0] - knee[0], an[1] - knee[1])];
  }
  const legsTo = (hip, aF, aB) => { const [fT, fS] = leg2(hip, aF), [bT, bS] = leg2(hip, aB); return { fT, fS, bT, bS }; };
  const armRootP = (x, hy, lean) => [x + Math.sin(lean) * (D.torso - 12), hy - Math.cos(lean) * (D.torso - 12)];
  const kneePain = (R) => [[R.legF[1], -1.9], [R.legB[1], -2.6]];
  const sideCam = (wcx, ws, cyS, sS, cyD, sD) => ({ wide: { cx: wcx, cy: 960, s: ws, sy: 950 }, single: { cy: cyS, s: sS, sy: 1168 - (FLOOR - cyS) * sS }, duel: { cy: cyD, s: sD, sy: 1140 - (FLOOR - cyD) * sD, bias: 30 } });

  // ---------- REMO (de lado; dói nas pernas; no fim o monitor estoura) ----------
  function REMO() {
    const HX = { motiv: -40, disc: 340, ego: 720, obs: 1100 }, P = { motiv: 0.55, disc: 1.0, ego: 0.8, obs: 0.85 }, N2 = 8, PER2 = 3.1 / N2;
    const HY = FLOOR - 62, ANK = (k) => [HX[k] + 225, FLOOR - 70], REST_H = (k) => [HX[k] + 262, FLOOR - 92], FLY = (k) => [HX[k] + 290, FLOOR - 80];
    function rowSt(k, legsU, backU, armsU, o = {}) {
      const x0 = HX[k], sx = lerp(x0 + 122, x0 + 72, legsU) + (o.dx || 0), lean = o.L ?? lerp(0.42, -0.42, backU);
      const ar = armRootP(sx, HY, lean), h = P2([ar[0] + 104, ar[1] + 34], [ar[0] + 36, ar[1] + 26], armsU), an = ANK(k);
      return { x: sx, hipY: HY, lean, head: o.head ?? -0.1, legs: legsTo([sx, HY], an, [an[0] - 6, an[1] + 2]), hands: o.hands || [h, [h[0] - 8, h[1] + 4]], prefF: o.pref || 'back', prefB: o.pref || 'back', prop: o.prop || [h[0] + 4, h[1]] };
    }
    const stroke = (ph) => (ph < 0.42 ? [smooth(seg(ph, 0, 0.26)), smooth(seg(ph, 0.08, 0.32)), smooth(seg(ph, 0.2, 0.42))]
      : [1 - smooth(seg(ph, 0.62, 1.0)), 1 - smooth(seg(ph, 0.52, 0.8)), 1 - smooth(seg(ph, 0.44, 0.62))]);
    const rowAt = (k, ph) => { const [a, b, c] = stroke(ph); return rowSt(k, a, b, c); };
    const hookPh = (t) => (t < 1.1 ? 0 : t < 1.52 ? 0.42 * seg(t, 1.1, 1.52) : t < 1.7 ? 0.42 : t < 2.7 ? lerp(0.42, 1.0, seg(t, 1.7, 2.7)) : 0);
    const cyc = (k) => (t) => (t < T0 ? rowAt(k, hookPh(t)) : rowAt(k, phOf(t, T0, P[k])));
    const restHands = (k, L, u) => { const sx = lerp(HX[k] + 122, HX[k] + 72, u), ar = armRootP(sx, HY, L); return [[ar[0] + 46, FLOOR - 92], [ar[0] + 36, FLOOR - 88]]; };
    const slumpR = (k, L) => rowSt(k, 0.5, 0, 0, { L, head: 0.6, prop: REST_H(k), hands: restHands(k, L, 0.5), pref: 'down' });
    const quit = (k, sitAt) => { const e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => slumpR(k, 0.7), 0.4], [sitAt, () => slumpR(k, 0.95), 0.8]], t); };
    const xo = HX.obs, CONT_T = 19.25, CONT0 = CONT_T - 0.42 * PER2;
    const fin = (t) => {
      if (t < 18.75) return mixSt(rowAt('obs', phOf(CLIMB_T, REGRAB_T, PER2)), rowSt('obs', 0, 0, 0, { L: 0.6 }), easeInOut(seg(t, CLIMB_T, 18.75)));
      if (t < BREAK_T) { const u = easeOut(seg(t, 18.75, BREAK_T)); return rowSt('obs', u, u, smooth(seg(t, 18.85, BREAK_T)), { L: lerp(0.6, -0.62, u) }); }
      return rowSt('obs', 1, 1, 1, { L: -0.62 });
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => rowSt('disc', 0.6, 0.5, 0, { L: 0.04, head: -0.12, prop: REST_H('disc'), hands: [[HX.disc + 150, FLOOR - 150], [HX.disc + 140, FLOOR - 146]], pref: 'down' }), 0.45]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => rowSt('obs', 0.1, 0, 0, { L: 1.05, head: 0.8, prop: REST_H('obs'), hands: [[xo + 170, FLOOR - 40], [xo + 160, FLOOR - 36]], pref: 'down' }), 0.3, easeIn],
        [FALL_HIT, (tt) => rowSt('obs', 0.1, 0, 0, { L: 1.05 + 0.03 * Math.sin(tt * 5), head: 0.8, prop: REST_H('obs'), hands: [[xo + 170, FLOOR - 40], [xo + 160, FLOOR - 36]], pref: 'down' }), 0.1],
        [14.9, () => rowSt('obs', 0, 0, 0, { L: 0.3, head: -0.15, prop: REST_H('obs'), hands: restHands('obs', 0.3, 0), pref: 'down' }), 0.4],
        [15.15, () => rowSt('obs', 0, 0, 0), 0.25],
        [REGRAB_T, (tt) => rowAt('obs', phOf(tt, REGRAB_T, PER2)), 0.06],
        [CLIMB_T, fin, 0.01],
        [CONT_T, (tt) => rowAt('obs', phOf(tt, CONT0, PER2)), 0.15],
      ], t),
    };
    const spin = (k, t) => hits(k, t) * 0.03;
    return {
      view: 'side', part: 'legs', HX, CX: (k) => HX[k] + 150, P, PER2, repPh: [0.2], payRep: 18.85, contT: CONT_T, cont0: CONT0, stateOf,
      cam: sideCam(690, 0.7, FLOOR - 140, 2.0, FLOOR - 140, 1.35), crowdX: [770, 850, 930], crowdSc: 0.85, metaY: FLOOR - 330,
      drawBack(c, k, t, lv, st) {
        const lit = litOf(lv), x0 = HX[k], fl = FLY(k);
        c.strokeStyle = OUT; c.lineWidth = 4; c.fillStyle = plateC(lit);
        c.fillRect(x0 - 14, FLOOR - 40, 300, 10); c.strokeRect(x0 - 14, FLOOR - 40, 300, 10);
        for (const xx of [x0 - 6, x0 + 250]) { c.fillRect(xx, FLOOR - 30, 12, 30); c.strokeRect(xx, FLOOR - 30, 12, 30); }
        c.save(); c.translate(x0 + 228, FLOOR - 60); c.rotate(-0.35); c.fillStyle = metalC(lit); c.fillRect(-7, -28, 14, 50); c.strokeRect(-7, -28, 14, 50); c.restore();
        c.strokeStyle = OUT; c.lineWidth = 5; c.fillStyle = plateC(lit * 0.9); c.beginPath(); c.arc(fl[0], fl[1], 44, 0, TAU); c.fill(); c.stroke();
        c.strokeStyle = metalC(lit * 0.8); c.lineWidth = 3; const sp = spin(k, t); for (let i = 0; i < 6; i++) { const a = sp + i * TAU / 6; c.beginPath(); c.moveTo(fl[0], fl[1]); c.lineTo(fl[0] + Math.cos(a) * 34, fl[1] + Math.sin(a) * 34); c.stroke(); }
        strokePts(c, [[x0 + 282, FLOOR - 118], [x0 + 266, FLOOR - 196]], 6 + 6, OUT); strokePts(c, [[x0 + 282, FLOOR - 118], [x0 + 266, FLOOR - 196]], 6, plateC(lit));
        const pay = k === 'obs' && t >= BREAK_T, scr = pay ? mixC([40, 40, 44], ACC, 0.9 * Math.exp(-(t - BREAK_T) * 1.2) + 0.2) : [34, 34, 38];
        c.fillStyle = rgb(scr, lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(x0 + 242, FLOOR - 226, 48, 34, 5); c.fill(); c.stroke();
        c.fillStyle = `rgba(244,242,238,${(0.85 * lit).toFixed(3)})`; c.font = '700 12px "Space Mono", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(pay ? 'MAX' : String(Math.floor(hits(k, t) / 10)), x0 + 266, FLOOR - 209);
        c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(st.x - 28, HY + 8, 56, 12, 4); c.fill(); c.stroke();
        strokePts(c, [[x0 + 266, FLOOR - 84], st.prop], 3 + 4, OUT); strokePts(c, [[x0 + 266, FLOOR - 84], st.prop], 3, metalC(lit));
      },
      drawFront(c, k, t, lv, st) { const lit = litOf(lv), h = st.prop; c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.roundRect(h[0] - 5, h[1] - 16, 10, 32, 4); c.fill(); c.stroke(); },
      painSpots: kneePain,
      burst(c, t) { sparks(c, [HX.obs + 266, FLOOR - 230], t - BREAK_T, null, 10); },
      thuds: [[FALL_HIT, 0.7, 'obs']],
      clanks: [[FALL_T + 0.25, 0.5], [RUN.motiv.end + 0.3, 0.35], [RUN.ego.end + 0.3, 0.35]],
    };
  }

  // ---------- BIKE (de lado; dói nas pernas; no fim o sprint em pé solta faísca do volante) ----------
  function BIKE() {
    const HX = { motiv: 180, disc: 480, ego: 780, obs: 1080 }, P = { motiv: 0.34, disc: 0.6, ego: 0.48, obs: 0.5 }, N2 = 10, PER2 = 3.1 / N2;
    const SAD = (k) => [HX[k], FLOOR - 212], CR = (k) => [HX[k] + 46, FLOOR - 104], BARP = (k) => [HX[k] + 116, FLOOR - 262], FLYW = (k) => [HX[k] + 132, FLOOR - 106];
    const hookRev = (t) => easeInOut(seg(t, 0.9, 1.5));
    const thOf = (k, t) => (k === 'obs' ? TAU * (hookRev(t) + (clamp(t, T0, FALL_T) - T0) / P.obs + Math.max(0, t - REGRAB_T) / PER2)
      : TAU * (hookRev(t) + (clamp(t, T0, RUN[k].end) - T0) / P[k]));
    function rideSt(k, t, o = {}) {
      const th = thOf(k, t), s = SAD(k), up = o.up || 0, hip = [s[0] + 22 * up, s[1] - 8 - 30 * up], lean = (o.L ?? 0.62) - 0.2 * up;
      const c = CR(k), r = 40, pF = [c[0] + r * Math.cos(th), c[1] + r * Math.sin(th)], pB = [c[0] - r * Math.cos(th), c[1] - r * Math.sin(th)];
      const b = BARP(k);
      return { x: hip[0], hipY: hip[1], lean, head: o.head ?? -0.3, legs: legsTo(hip, [pF[0] - 6, pF[1] - 12], [pB[0] - 6, pB[1] - 12]), hands: o.hands || [[b[0], b[1]], [b[0] - 8, b[1] + 2]], prefF: 'down', prefB: 'down', prop: [th] };
    }
    const cyc = (k) => (t) => rideSt(k, t);
    const slumpB = (k, t, L, hang) => rideSt(k, t, { L, head: 0.55, hands: hang ? [[HX[k] + 92, FLOOR - 170], [HX[k] + 84, FLOOR - 166]] : null });
    const quit = (k, sitAt) => { const e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, (tt) => slumpB(k, tt, 1.0, false), 0.4], [sitAt, (tt) => slumpB(k, tt, 1.1, true), 0.8]], t); };
    const CONT_T = 19.35, CONT0 = REGRAB_T;
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => rideSt('disc', tt, { L: 0.18, head: -0.1, hands: [[HX.disc + 64, FLOOR - 224], [HX.disc + 56, FLOOR - 220]] }), 0.45]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, (tt) => slumpB('obs', tt, 1.15, true), 0.3, easeIn],
        [FALL_HIT, (tt) => Object.assign(slumpB('obs', tt, 1.15 + 0.03 * Math.sin(tt * 5), true), { head: 0.8 }), 0.1],
        [14.9, (tt) => rideSt('obs', tt, { L: 0.5, head: -0.2 }), 0.45],
        [REGRAB_T, cyc('obs'), 0.05],
        [CLIMB_T, (tt) => rideSt('obs', tt, { up: easeOut(seg(tt, CLIMB_T, 18.75)) }), 0.05],
        [CONT_T, cyc('obs'), 0.3],
      ], t),
    };
    function frame(c, k, lv) {
      const lit = litOf(lv), x0 = HX[k], s = SAD(k), cr = CR(k), b = BARP(k), fw = FLYW(k);
      c.strokeStyle = OUT; c.lineWidth = 4; c.fillStyle = plateC(lit); c.fillRect(x0 - 62, FLOOR - 12, 244, 12); c.strokeRect(x0 - 62, FLOOR - 12, 244, 12);
      for (const P of [[[x0 + 4, s[1] + 10], [x0 + 30, FLOOR - 12]], [[cr[0], cr[1]], [x0 + 30, FLOOR - 12]], [[b[0] - 6, b[1] + 8], [fw[0] - 8, fw[1] - 30]], [[cr[0], cr[1]], [fw[0] - 8, fw[1] - 30]], [[fw[0], fw[1]], [x0 + 160, FLOOR - 12]]])
        { strokePts(c, P, 12 + 8, OUT); strokePts(c, P, 12, plateC(lit)); }
      strokePts(c, [[b[0] - 6, b[1] + 8], [b[0] + 6, b[1]]], 8 + 8, OUT); strokePts(c, [[b[0] - 6, b[1] + 8], [b[0] + 6, b[1]]], 8, metalC(lit));
      c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(s[0] - 26, s[1] - 2, 52, 12, 5); c.fill(); c.stroke();
    }
    function wheel(c, k, t, lv, th) { const lit = litOf(lv), fw = FLYW(k); c.strokeStyle = OUT; c.lineWidth = 5; c.fillStyle = plateC(lit * 0.9); c.beginPath(); c.arc(fw[0], fw[1], 46, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = metalC(lit * 0.8); c.lineWidth = 3; for (let i = 0; i < 5; i++) { const a = th * 1.6 + i * TAU / 5; c.beginPath(); c.moveTo(fw[0], fw[1]); c.lineTo(fw[0] + Math.cos(a) * 36, fw[1] + Math.sin(a) * 36); c.stroke(); } }
    function crank(c, k, lv, th, front) { const lit = litOf(lv), cr = CR(k), a = front ? th : th + Math.PI, p = [cr[0] + 40 * Math.cos(a), cr[1] + 40 * Math.sin(a)];
      strokePts(c, [cr, p], 7 + 7, OUT); strokePts(c, [cr, p], 7, metalC(lit)); c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 3; c.fillRect(p[0] - 11, p[1] - 4, 22, 8); c.strokeRect(p[0] - 11, p[1] - 4, 22, 8); }
    return {
      view: 'side', part: 'legs', HX, CX: (k) => HX[k] + 50, P, PER2, repPh: [0], payRep: 18.75, contT: CONT_T, cont0: CONT0, stateOf,
      cam: sideCam(690, 0.88, FLOOR - 200, 1.55, FLOOR - 200, 1.42), crowdX: [668, 705, 742], crowdSc: 0.85, metaY: FLOOR - 440,
      drawBack(c, k, t, lv, st) { frame(c, k, lv); wheel(c, k, t, lv, st.prop[0]); crank(c, k, lv, st.prop[0], false); },
      drawFront(c, k, t, lv, st) { crank(c, k, lv, st.prop[0], true); },
      painSpots: kneePain,
      burst(c, t) { const fw = FLYW('obs'); for (let i = 0; i < 3; i++) sparks(c, [fw[0] + 30, fw[1] + 20], t - BREAK_T - i * 0.12, null, 7); },
      thuds: [],
      clanks: [],
    };
  }

  // ---------- KETTLEBELL (de lado; dói nos braços; no fim leva o kettlebell acima da cabeça) ----------
  function KB() {
    const HX = { motiv: 150, disc: 450, ego: 750, obs: 1050 }, P = { motiv: 0.55, disc: 1.0, ego: 0.8, obs: 0.85 }, N2 = 6, PER2 = 3.1 / N2;
    function swingSt(k, h, alpha, o = {}) {
      const x = HX[k], hip = [x - 34 * h, lerp(FLOOR - 172, FLOOR - 150, h)], lean = lerp(-0.04, 1.0, h);
      const ar = armRootP(hip[0], hip[1], lean), hand = [ar[0] + Math.sin(alpha) * 108, ar[1] + Math.cos(alpha) * 108];
      return { x: hip[0], hipY: hip[1], lean, head: o.head ?? -0.5 * h, legs: legsTo(hip, [x + 18, FLOOR - 16], [x - 14, FLOOR - 16]), hands: [hand, [hand[0] - 4, hand[1] + 2]], prefF: 'down', prefB: 'down', prop: o.prop || [hand[0], hand[1], alpha] };
    }
    const swing = (ph) => {   // [h, alpha]: pendurado → dobra o quadril → estoura → flutua → volta
      if (ph < 0.35) return [lerp(0.15, 1, easeInOut(ph / 0.35)), lerp(0.1, -0.4, easeInOut(ph / 0.35))];
      if (ph < 0.6) { const u = seg(ph, 0.35, 0.6); return [1 - easeOut(u), lerp(-0.4, 1.5, easeOut(seg(ph, 0.38, 0.6)))]; }
      if (ph < 0.72) return [0, 1.5];
      const u = easeInOut(seg(ph, 0.72, 1)); return [0.15 * u, lerp(1.5, 0.1, u)];
    };
    const swAt = (k, ph) => { const [h, a] = swing(ph); return swingSt(k, h, a); };
    const hookPh = (t) => (t < 0.9 ? 0 : t < 1.5 ? 0.6 * seg(t, 0.9, 1.5) : t < 2.2 ? lerp(0.6, 1, seg(t, 1.5, 2.2)) : 0);
    const cyc = (k) => (t) => (t < T0 ? swAt(k, hookPh(t)) : swAt(k, phOf(t, T0, P[k])));
    const floorKB = (x) => [x + 40, FLOOR - 64, 0];
    const putDown = (k) => withProp(swingSt(k, 1, -0.05), floorKB(HX[k]));
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => putDown(k), 0.4], [e + 0.45, () => withProp(slumpP(x), floorKB(x)), 0.4], [sitAt, () => withProp(sitP(x), floorKB(x)), 0.8]], t); };
    const xo = HX.obs, CONT_T = 19.3, CONT0 = CONT_T - 0.66 * PER2;
    const fin = (t) => {
      if (t < 18.75) return mixSt(swAt('obs', phOf(CLIMB_T, REGRAB_T, PER2)), swingSt('obs', 1, -0.4), easeInOut(seg(t, CLIMB_T, 18.75)));
      if (t < BREAK_T) { const u = seg(t, 18.75, BREAK_T); return swingSt('obs', 1 - easeOut(u), lerp(-0.4, 2.62, easeOut(u)), { head: -0.2 * easeOut(u) }); }
      return swingSt('obs', 0, 2.62, { head: -0.25 });
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => putDown('disc'), 0.45], [RUN.disc.end + 0.5, () => withProp(hipsP(HX.disc), floorKB(HX.disc)), 0.4]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => withProp(kneelAt(xo + 20, { lean: 1.1, head: 0.55, hands: [[xo + 128, FLOOR - 13], [xo + 112, FLOOR - 13]] }), floorKB(xo)), 0.3, easeIn],
        [FALL_HIT, (tt) => withProp(kneelAt(xo + 20, { lean: 1.1, head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9), hands: [[xo + 128, FLOOR - 13], [xo + 112, FLOOR - 13]] }), floorKB(xo)), 0.1],
        [14.85, () => withProp(standP(xo, { head: -0.1 }), floorKB(xo)), 0.35],
        [15.1, () => swingSt('obs', 1, -0.05), 0.25],
        [REGRAB_T, (tt) => swAt('obs', phOf(tt, REGRAB_T, PER2)), 0.08],
        [CLIMB_T, fin, 0.01],
        [CONT_T, (tt) => swAt('obs', phOf(tt, CONT0, PER2)), 0.18],
      ], t),
    };
    return {
      view: 'side', part: 'arms', HX, CX: (k) => HX[k] + 40, P, PER2, repPh: [0.45], payRep: 18.85, contT: CONT_T, cont0: CONT0, stateOf,
      cam: { wide: { cx: 650, cy: 960, s: 0.9, sy: 950 }, single: { cy: FLOOR - 215, s: 1.5, sy: 845 }, duel: { cy: FLOOR - 215, s: 1.42, sy: 830, bias: 30 } },
      crowdX: [628, 672, 712], crowdSc: 0.85, metaY: FLOOR - 470,
      drawBack() {},
      drawFront(c, k, t, lv, st) {
        const lit = litOf(lv), [hx, hy, a] = st.prop, cx = hx + Math.sin(a) * 26, cy = hy + Math.cos(a) * 26;
        c.lineWidth = 5; c.strokeStyle = OUT; c.beginPath(); c.arc(hx + Math.sin(a) * 8, hy + Math.cos(a) * 8, 11, 0, TAU); c.stroke(); c.lineWidth = 3; c.strokeStyle = metalC(lit); c.stroke();
        c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, 21, 0, TAU); c.fill(); c.stroke();
      },
      painSpots: (R) => [[R.arm, -2.5]],
      burst(c, t) { const st = stateOf.obs(BREAK_T), [hx, hy, a] = st.prop; sparks(c, [hx + Math.sin(a) * 26, hy + Math.cos(a) * 26], t - BREAK_T); },
      thuds: [[FALL_HIT, 1.0, 'obs']],
      clanks: [[FALL_T + 0.25, 0.6], [RUN.motiv.end + 0.38, 0.4], [RUN.ego.end + 0.38, 0.4], [RUN.disc.end + 0.42, 0.25]],
    };
  }

  // ---------- CORDA NAVAL (de lado; dói nos braços; no fim a onda gigante sacode a âncora) ----------
  function NAVAL() {
    const HX = { motiv: 0, disc: 360, ego: 720, obs: 1080 }, P = { motiv: 0.36, disc: 0.62, ego: 0.5, obs: 0.52 }, N2 = 10, PER2 = 3.1 / N2;
    const ANC = (k) => [HX[k] + 275, FLOOR - 20];
    function waveSt(k, a, o = {}) {
      const x = HX[k], hip = [x, FLOOR - 140], lean = o.L ?? 0.32, ar = armRootP(hip[0], hip[1], lean), base = [ar[0] + 66, hip[1] - 4], amp = o.amp ?? 34;
      return { x, hipY: hip[1], lean, head: o.head ?? -0.1, legs: legsTo(hip, [x + 42, FLOOR - 16], [x - 36, FLOOR - 16]),
        hands: o.hands || [[base[0], base[1] - amp * a], [base[0] - 10, base[1] + amp * a]], prefF: 'down', prefB: 'down', prop: [o.drop ? 0 : 1] };
    }
    const wv = (k, t, t0, per) => waveSt(k, Math.sin(TAU * (t - t0) / per));
    const hookA = (t) => (t < 0.9 ? 0 : t < 2.1 ? Math.sin(TAU * (t - 0.9) / 0.6) * (1 - seg(t, 1.8, 2.1)) : 0);
    const cyc = (k) => (t) => (t < T0 ? waveSt(k, hookA(t)) : wv(k, t, T0, P[k]));
    const dropped = (s) => Object.assign(s, { prop: [0] });
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => dropped(standP(x, { lean: 0.2, head: 0.3 })), 0.35], [e + 0.4, () => dropped(slumpP(x)), 0.4], [sitAt, () => dropped(sitP(x)), 0.8]], t); };
    const xo = HX.obs, CONT_T = 19.2, CONT0 = CONT_T;
    const fin = (t) => {
      const ar = armRootP(xo, FLOOR - 140, 0.32);
      if (t < 18.8) { const u = easeInOut(seg(t, CLIMB_T, 18.8)); return waveSt('obs', 0, { L: lerp(0.32, 0.05, u), hands: [P2([ar[0] + 66, FLOOR - 144], [ar[0] + 58, ar[1] - 46], u), P2([ar[0] + 56, FLOOR - 144], [ar[0] + 48, ar[1] - 40], u)] }); }
      const u = easeIn(seg(t, 18.8, BREAK_T)); return waveSt('obs', 0, { L: lerp(0.05, 0.55, u), hands: [P2([ar[0] + 58, ar[1] - 46], [ar[0] + 92, FLOOR - 60], u), P2([ar[0] + 48, ar[1] - 40], [ar[0] + 82, FLOOR - 58], u)] });
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => dropped(standP(HX.disc)), 0.4], [RUN.disc.end + 0.45, () => dropped(hipsP(HX.disc)), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => dropped(kneelAt(xo + 20, { lean: 1.1, head: 0.55, hands: [[xo + 128, FLOOR - 13], [xo + 112, FLOOR - 13]] })), 0.3, easeIn],
        [FALL_HIT, (tt) => dropped(kneelAt(xo + 20, { lean: 1.1, head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9), hands: [[xo + 128, FLOOR - 13], [xo + 112, FLOOR - 13]] })), 0.1],
        [14.85, () => dropped(standP(xo, { head: -0.1 })), 0.35],
        [15.1, () => waveSt('obs', 0), 0.25],
        [REGRAB_T, (tt) => wv('obs', tt, REGRAB_T, PER2), 0.06],
        [CLIMB_T, fin, 0.01],
        [CONT_T, (tt) => wv('obs', tt, CONT0, PER2), 0.12],
      ], t),
    };
    function rope(c, k, t, lv, st, R, i) {
      const lit = litOf(lv), A = ANC(k), pts = [];
      if (st.prop[0] < 0.5) { const s0 = [HX[k] + 70, FLOOR - 12 - i * 3]; for (let j = 0; j <= 20; j++) { const u = j / 20; pts.push([lerp(s0[0], A[0], u), lerp(s0[1], A[1], u) + 4 * Math.sin(Math.PI * u)]); } }
      else {
        const H = i ? R.armB[2] : R.armF[2], ty = st.hands[i][1];
        for (let j = 0; j <= 20; j++) { const u = j / 20, past = stateOf[k](Math.max(0, t - u * 0.45)), py = past.prop[0] > 0.5 ? past.hands[i][1] : ty;
          pts.push([lerp(H[0], A[0], u), lerp(H[1], A[1], u) + (py - ty) * Math.pow(1 - u, 1.2)]); }
      }
      c.lineJoin = 'round'; strokePts(c, pts, 10 + 8, OUT); strokePts(c, pts, 10, rgb(i ? [120, 120, 126] : [168, 168, 174], lit));
    }
    return {
      view: 'side', part: 'arms', HX, CX: (k) => HX[k] + 115, P, PER2, repPh: [0.25, 0.75], payRep: BREAK_T, contT: CONT_T, cont0: CONT0, stateOf,
      cam: sideCam(655, 0.73, FLOOR - 160, 1.75, FLOOR - 160, 1.4), crowdX: [690, 745, 800], crowdSc: 0.85, metaY: FLOOR - 400,
      drawBack(c, k, t, lv, st, R) {
        const lit = litOf(lv), A = ANC(k), hitT = k === 'obs' ? BREAK_T + 0.3 : 99, sh = t > hitT ? 6 * Math.exp(-(t - hitT) * 6) * Math.sin((t - hitT) * 50) : 0;
        c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(A[0] - 6 + sh, FLOOR - 36, 34, 36, 6); c.fill(); c.stroke();
        c.lineWidth = 4; c.strokeStyle = metalC(lit); c.beginPath(); c.arc(A[0] + sh, A[1], 8, 0, TAU); c.stroke();
        rope(c, k, t, lv, st, R, 1);
      },
      drawFront(c, k, t, lv, st, R) { rope(c, k, t, lv, st, R, 0); },
      painSpots: (R) => [[R.arm, -2.5]],
      burst(c, t) { const A = ANC('obs'); sparks(c, [A[0] + 10, A[1] - 20], t - BREAK_T - 0.3, null, 9); },
      thuds: [[FALL_HIT, 1.0, 'obs'], [BREAK_T, 0.8, 'obs']],
      clanks: [[BREAK_T + 0.3, 0.6]],
    };
  }

  // =====================================================================================
  // TEMAS DE LADO (rodada 1, lote 2): esteira, box jump, levantamento terra, supino
  // =====================================================================================
  const kfMix = (KF, ph) => { let i = 0; while (i < KF.length - 2 && ph >= KF[i + 1][0]) i++; const A = KF[i], B = KF[i + 1], u = easeInOut(seg(ph, A[0], B[0])); return A.map((v, j) => (j === 0 ? ph : lerp(v, B[j], u))); };

  // ---------- ESTEIRA (de lado; dói nas pernas; ela cai da esteira e volta correndo mais rápido) ----------
  function RUNT() {
    const HX = { motiv: 160, disc: 460, ego: 760, obs: 1060 }, P = { motiv: 0.42, disc: 0.62, ego: 0.52, obs: 0.54 }, N2 = 10, PER2 = 3.1 / N2;
    const BELT = FLOOR - 44;
    function runSt(k, ph, o = {}) {
      const x0 = HX[k], sp = o.sprint || 0, hx = x0 + 40, hy = BELT - 150 - 7 * Math.abs(Math.sin(TAU * ph)) + 10 * sp, lean = 0.14 + 0.2 * sp;
      const foot = (i) => { const f = ph + 0.5 * i; return [hx - 58 * Math.cos(TAU * f), BELT - 15 - 52 * Math.max(0, Math.sin(TAU * f)) * (1 + 0.3 * sp)]; };
      const ar = armRootP(hx, hy, lean), sw = Math.sin(TAU * ph);
      return { x: hx, hipY: hy, lean, head: -0.15, legs: legsTo([hx, hy], foot(0), foot(1)), hands: [[ar[0] + 22 + 36 * sw, ar[1] + 62 - 16 * sw], [ar[0] + 22 - 36 * sw, ar[1] + 62 + 16 * sw]], prefF: 'back', prefB: 'back' };
    }
    const deckSt = (k, L, head, hands) => { const x0 = HX[k], hip = [x0 + 50, BELT - 155 + (L > 0.5 ? 8 : 0)]; return { x: hip[0], hipY: hip[1], lean: L, head, legs: legsTo(hip, [x0 + 58, BELT - 15], [x0 + 40, BELT - 15]), hands, prefF: 'down', prefB: 'down' }; };
    const railSt = (k, L) => deckSt(k, L, 0.5, [[HX[k] + 140, FLOOR - 190], [HX[k] + 132, FLOOR - 186]]);
    const hookPh = (t) => (t < 0.9 ? 0.25 : 0.25 + (t - 0.9) / 0.6);
    const cyc = (k) => (t) => runSt(k, t < T0 ? (t < 0.9 ? 0.25 : hookPh(t)) : phOf(t, T0, P[k]));
    const quit = (k, sitAt) => { const e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => railSt(k, 0.75), 0.45], [sitAt, () => railSt(k, 0.95), 0.8]], t); };
    const xo = HX.obs, CONT_T = 19.0, CONT0 = REGRAB_T;
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => deckSt('disc', 0.0, -0.08, [[HX.disc + 66, BELT - 172], [HX.disc + 56, BELT - 176]]), 0.45]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => kneelAt(xo - 100, { lean: 1.1, head: 0.55, hands: [[xo + 8, FLOOR - 13], [xo - 8, FLOOR - 13]] }), 0.3, easeIn],
        [FALL_HIT, (tt) => kneelAt(xo - 100, { lean: 1.1, head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9), hands: [[xo + 8, FLOOR - 13], [xo - 8, FLOOR - 13]] }), 0.1],
        [14.85, () => standP(xo - 90, { head: -0.1 }), 0.35],
        [REGRAB_T - 0.2, (tt) => runSt('obs', phOf(tt, REGRAB_T, PER2)), 0.3],
        [CLIMB_T, (tt) => runSt('obs', phOf(tt, REGRAB_T, PER2), { sprint: easeOut(seg(tt, CLIMB_T, 18.8)) }), 0.05],
      ], t),
    };
    return {
      view: 'side', part: 'legs', HX, CX: (k) => HX[k] + 50, P, PER2, repPh: [0, 0.5], payRep: BREAK_T, contT: CONT_T, cont0: CONT0, stateOf,
      cam: sideCam(665, 0.88, FLOOR - 200, 1.55, FLOOR - 200, 1.42), crowdX: [652, 690, 728], crowdSc: 0.85, metaY: FLOOR - 440,
      drawBack(c, k, t, lv) {
        const lit = litOf(lv), x0 = HX[k], pay = k === 'obs' && t >= BREAK_T;
        c.strokeStyle = OUT; c.lineWidth = 4; c.fillStyle = plateC(lit); c.beginPath(); c.roundRect(x0 - 72, BELT, 250, 30, 8); c.fill(); c.stroke();
        c.fillStyle = rgb([30, 30, 34], lit); c.fillRect(x0 - 64, BELT + 2, 234, 8);
        const run = k === 'obs' ? !(t > FALL_T && t < REGRAB_T) : t < RUN[k].end;
        const off = run ? (t * (k === 'obs' && t > REGRAB_T ? 420 : 260)) % 40 : 0;
        c.fillStyle = rgb([120, 120, 126], lit); for (let xx = x0 - 60 - off; xx < x0 + 168; xx += 40) if (xx > x0 - 64) c.fillRect(xx, BELT + 4, 14, 3);
        strokePts(c, [[x0 + 172, BELT], [x0 + 160, FLOOR - 224]], 10 + 8, OUT); strokePts(c, [[x0 + 172, BELT], [x0 + 160, FLOOR - 224]], 10, plateC(lit));
        strokePts(c, [[x0 + 160, FLOOR - 190], [x0 + 88, FLOOR - 186]], 7 + 7, OUT); strokePts(c, [[x0 + 160, FLOOR - 190], [x0 + 88, FLOOR - 186]], 7, metalC(lit));
        const scr = pay ? mixC([40, 40, 44], ACC, 0.9 * Math.exp(-(t - BREAK_T) * 1.2) + 0.2) : [34, 34, 38];
        c.fillStyle = rgb(scr, lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(x0 + 132, FLOOR - 254, 56, 32, 5); c.fill(); c.stroke();
        c.fillStyle = `rgba(244,242,238,${(0.85 * lit).toFixed(3)})`; c.font = '700 12px "Space Mono", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(pay ? 'MAX' : (k === 'obs' && t > REGRAB_T ? '18 km/h' : '10 km/h'), x0 + 160, FLOOR - 238);
      },
      drawFront() {},
      painSpots: kneePain,
      burst(c, t) { sparks(c, [HX.obs + 160, FLOOR - 258], t - BREAK_T, null, 10); },
      thuds: [[FALL_HIT, 1.0, 'obs']],
      clanks: [],
    };
  }

  // ---------- BOX JUMP (de lado; dói nas pernas; ela erra o salto, cai e volta; no fim salta uma pilha mais alta) ----------
  function BOX() {
    const HX = { motiv: 150, disc: 440, ego: 730, obs: 1020 }, P = { motiv: 0.62, disc: 1.1, ego: 0.85, obs: 0.9 }, N2 = 5, PER2 = 3.1 / N2;
    const BH = (k, t) => (k === 'obs' ? lerp(90, 170, easeOut(seg(t, 18.3, 18.5))) : 90);
    function jumpSt(k, ph, t) {
      const x0 = HX[k], top = FLOOR - BH(k, t), bx = x0 + 105;
      const KF = [
        [0.00, x0, FLOOR - 172, 0.02, x0 + 6, FLOOR - 16, 0],
        [0.18, x0 - 10, FLOOR - 128, 0.55, x0 + 8, FLOOR - 16, -1],
        [0.30, x0 + 52, top - 232, 0.15, x0 + 74, top - 96, 1],
        [0.42, bx, top - 126, 0.45, bx + 10, top - 16, 0.5],
        [0.58, bx, top - 172, 0.02, bx + 6, top - 16, 0],
        [0.80, x0 + 36, FLOOR - 150, 0.1, x0 + 18, FLOOR - 16, 0],
        [1.00, x0, FLOOR - 172, 0.02, x0 + 6, FLOOR - 16, 0],
      ];
      const [, hx, hy, lean, fx, fy, hm] = kfMix(KF, ph), ar = armRootP(hx, hy, lean);
      const hd = hm < 0 ? P2([ar[0] + 16, ar[1] + 108], [ar[0] - 46, ar[1] + 92], -hm) : P2([ar[0] + 16, ar[1] + 108], [ar[0] + 84, ar[1] - 30], hm);
      return { x: hx, hipY: hy, lean, head: -0.2 * lean, legs: legsTo([hx, hy], [fx, fy], [fx - 16, fy]), hands: [hd, [hd[0] - 8, hd[1] + 4]], prefF: 'down', prefB: 'down' };
    }
    const hookPh = (t) => (t < 0.9 ? 0 : t < 1.5 ? 0.42 * seg(t, 0.9, 1.5) : t < 2.6 ? lerp(0.42, 1, seg(t, 1.5, 2.6)) : 0);
    const cyc = (k) => (t) => jumpSt(k, t < T0 ? hookPh(t) : phOf(t, T0, P[k]), t);
    const quit = (k, sitAt) => { const x = HX[k] - 10, e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => standP(x, { lean: 0.2, head: 0.3 }), 0.5], [e + 0.5, () => slumpP(x), 0.4], [sitAt, () => sitP(x), 0.8]], t); };
    const xo = HX.obs, CONT_T = 19.25, CONT0 = CONT_T - 0.58 * PER2;
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => standP(HX.disc - 10), 0.5], [RUN.disc.end + 0.55, () => hipsP(HX.disc - 10), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, (tt) => jumpSt('obs', 0.22, tt), 0.12],
        [FALL_T + 0.14, () => kneelAt(xo - 8, { lean: 1.1, head: 0.55, hands: [[xo + 100, FLOOR - 13], [xo + 84, FLOOR - 13]] }), 0.16, easeIn],
        [FALL_HIT, (tt) => kneelAt(xo - 8, { lean: 1.1, head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9), hands: [[xo + 100, FLOOR - 13], [xo + 84, FLOOR - 13]] }), 0.1],
        [14.85, () => standP(xo, { head: -0.1 }), 0.4],
        [REGRAB_T, (tt) => jumpSt('obs', phOf(tt, REGRAB_T, PER2), tt), 0.1],
        [CLIMB_T, (tt) => jumpSt('obs', tt < BREAK_T ? 0.42 * easeIn(seg(tt, CLIMB_T, BREAK_T)) : lerp(0.42, 0.58, seg(tt, BREAK_T, CONT_T)), tt), 0.1],
        [CONT_T, (tt) => jumpSt('obs', phOf(tt, CONT0, PER2), tt), 0.05],
      ], t),
    };
    function box(c, x, y, h, lit) { c.fillStyle = rgb([92, 86, 80], lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(x, y, 104, h, 5); c.fill(); c.stroke(); c.strokeStyle = rgb([60, 56, 52], lit); c.lineWidth = 3; c.beginPath(); c.moveTo(x + 8, y + h / 2); c.lineTo(x + 96, y + h / 2); c.stroke(); }
    return {
      view: 'side', part: 'legs', HX, CX: (k) => HX[k] + 60, P, PER2, repPh: [0.42], payRep: BREAK_T, contT: CONT_T, cont0: CONT0, stateOf,
      cam: { wide: { cx: 645, cy: 960, s: 0.92, sy: 950 }, single: { cy: FLOOR - 220, s: 1.5, sy: 845 }, duel: { cy: FLOOR - 230, s: 1.42, sy: 820, bias: 30 } },
      crowdX: [640, 684], crowdSc: 0.85, metaY: FLOOR - 470,
      drawBack(c, k, t, lv) { const lit = litOf(lv), x = HX[k] + 53, h2 = BH(k, t) - 90; box(c, x, FLOOR - 90, 90, lit); if (h2 > 1) box(c, x, FLOOR - 90 - h2, h2, lit); },
      drawFront() {},
      painSpots: kneePain,
      burst(c, t) { sparks(c, [HX.obs + 105, FLOOR - 186], t - BREAK_T, null, 10); },
      thuds: [[FALL_T + 0.14, 0.6, 'obs'], [FALL_HIT, 1.0, 'obs'], [BREAK_T, 0.9, 'obs']],
      clanks: [],
    };
  }

  // ---------- LEVANTAMENTO TERRA (de lado; dói nas pernas; no fim tira do chão anilhas maiores) ----------
  function TERRA() {
    const HX = { motiv: 180, disc: 460, ego: 740, obs: 1020 }, P = { motiv: 0.6, disc: 1.05, ego: 0.85, obs: 0.9 }, N2 = 6, PER2 = 3.1 / N2;
    const RAD = (k, t) => (k === 'obs' ? lerp(44, 58, easeOut(seg(t, 18.3, 18.5))) : 44);
    function liftSt(k, u, t, o = {}) {
      const x0 = HX[k], r = RAD(k, t), hip = [lerp(x0 - 22, x0 + 4, u), lerp(FLOOR - 104 - (r - 44), FLOOR - 172, u)], lean = lerp(1.02, -0.04, u);
      const ar = armRootP(hip[0], hip[1], lean), bar = [lerp(x0 + 40, ar[0] + 8, u), lerp(FLOOR - r, ar[1] + 110, u)];
      return { x: hip[0], hipY: hip[1], lean, head: -0.45 * (1 - u), legs: legsTo(hip, [x0 + 22, FLOOR - 16], [x0 + 6, FLOOR - 16]), hands: [bar, [bar[0] - 4, bar[1] + 2]], prefF: 'down', prefB: 'down', prop: o.prop || [bar[0], bar[1], r] };
    }
    const liftU = (ph) => (ph < 0.36 ? easeInOut(ph / 0.36) : ph < 0.48 ? 1 : ph < 0.8 ? 1 - easeInOut((ph - 0.48) / 0.32) : 0);
    const hookU = (t) => (t < 0.9 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.9, 1.5)) : t < 1.75 ? 1 : 1 - easeInOut(seg(t, 1.75, 2.6)));
    const cyc = (k) => (t) => liftSt(k, t < T0 ? hookU(t) : liftU(phOf(t, T0, P[k])), t);
    const floorBar = (k, t) => [HX[k] + 40, FLOOR - RAD(k, t), RAD(k, t)];
    const quit = (k, sitAt) => { const x = HX[k] - 30, e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, (tt) => withProp(standP(x, { lean: 0.2, head: 0.3 }), floorBar(k, tt)), 0.35, easeIn], [e + 0.45, (tt) => withProp(slumpP(x), floorBar(k, tt)), 0.4], [sitAt, (tt) => withProp(sitP(x), floorBar(k, tt)), 0.8]], t); };
    const xo = HX.obs, CONT_T = 19.25, CONT0 = CONT_T - 0.42 * PER2;
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => liftSt('disc', 0, tt), 0.5], [RUN.disc.end + 0.55, (tt) => withProp(hipsP(HX.disc - 30), floorBar('disc', tt)), 0.4]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, (tt) => withProp(kneelAt(xo - 30, { lean: 1.1, head: 0.55, hands: [[xo + 78, FLOOR - 13], [xo + 62, FLOOR - 13]] }), floorBar('obs', tt)), 0.3, easeIn],
        [FALL_HIT, (tt) => withProp(kneelAt(xo - 30, { lean: 1.1, head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9), hands: [[xo + 78, FLOOR - 13], [xo + 62, FLOOR - 13]] }), floorBar('obs', tt)), 0.1],
        [14.85, (tt) => withProp(standP(xo - 20, { head: -0.1 }), floorBar('obs', tt)), 0.35],
        [15.1, (tt) => liftSt('obs', 0, tt), 0.25],
        [REGRAB_T, (tt) => liftSt('obs', liftU(phOf(tt, REGRAB_T, PER2)), tt), 0.06],
        [CLIMB_T, (tt) => liftSt('obs', tt < 18.6 ? 0 : easeOut(seg(tt, 18.6, BREAK_T)), tt), 0.12],
        [CONT_T, (tt) => liftSt('obs', liftU(phOf(tt, CONT0, PER2)), tt), 0.08],
      ], t),
    };
    return {
      view: 'side', part: 'legs', HX, CX: (k) => HX[k] + 15, P, PER2, repPh: [0.22], payRep: 18.8, contT: CONT_T, cont0: CONT0, stateOf,
      cam: { wide: { cx: 615, cy: 960, s: 0.95, sy: 950 }, single: { cy: FLOOR - 200, s: 1.6, sy: 848 }, duel: { cy: FLOOR - 210, s: 1.45, sy: 835, bias: 30 } },
      crowdX: [610, 650, 690], crowdSc: 0.85, metaY: FLOOR - 450,
      drawBack() {},
      drawFront(c, k, t, lv, st) {
        const lit = litOf(lv), [x, y, r] = st.prop;
        c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 5; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
        c.strokeStyle = rgb([84, 84, 90], lit); c.lineWidth = 3; c.beginPath(); c.arc(x, y, r * 0.68, 0, TAU); c.stroke();
        c.fillStyle = metalC(lit); c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill(); c.stroke();
      },
      painSpots: kneePain,
      burst(c, t) { const st = stateOf.obs(BREAK_T); sparks(c, [st.prop[0], st.prop[1] - st.prop[2]], t - BREAK_T, null, 10); },
      thuds: [[FALL_HIT, 1.0, 'obs']],
      clanks: [[FALL_T + 0.28, 1.0], [RUN.motiv.end + 0.33, 0.6], [RUN.ego.end + 0.33, 0.6], [RUN.disc.end + 0.45, 0.3]],
    };
  }

  // ---------- SUPINO (de lado, deitada no banco; dói nos braços; no fim empurra anilhas maiores) ----------
  function SUPINO() {
    const HX = { motiv: 170, disc: 470, ego: 770, obs: 1070 }, P = { motiv: 0.6, disc: 1.05, ego: 0.85, obs: 0.9 }, N2 = 6, PER2 = 3.1 / N2;
    const BY = FLOOR - 72, RAD = (k, t) => (k === 'obs' ? lerp(36, 48, easeOut(seg(t, 18.3, 18.5))) : 36);
    const RACKP = (k, t) => [HX[k] + 52, BY - 142, RAD(k, t)];
    function pressSt(k, u, t, o = {}) {
      const x0 = HX[k], hip = [x0 - 42, BY - 18], lean = Math.PI / 2, ar = armRootP(hip[0], hip[1], lean);
      const bar = [ar[0] + 6, lerp(ar[1] - 34, ar[1] - 112, u)];
      const [fT, fS] = leg2(hip, [x0 - 112, FLOOR - 16], -1), [bT, bS] = leg2(hip, [x0 - 98, FLOOR - 16], -1);
      return { x: hip[0], hipY: hip[1], lean, head: 0, legs: { fT, fS, bT, bS }, hands: [bar, [bar[0] - 4, bar[1] + 2]], prefF: 'down', prefB: 'down', prop: o.prop || [bar[0], bar[1], RAD(k, t)] };
    }
    function sitB(k, t, L, head) {
      const x0 = HX[k], hip = [x0 - 24, BY - 18], ar = armRootP(hip[0], hip[1], L);
      return { x: hip[0], hipY: hip[1], lean: L, head, legs: legsTo(hip, [x0 + 40, FLOOR - 16], [x0 + 26, FLOOR - 16]), hands: [[ar[0] + 56, BY - 30], [ar[0] + 46, BY - 26]], prefF: 'down', prefB: 'down', prop: RACKP(k, t) };
    }
    const prU = (ph) => (ph < 0.4 ? 1 - easeInOut(ph / 0.4) : ph < 0.48 ? 0 : ph < 0.75 ? easeOut((ph - 0.48) / 0.27) : 1);
    const hookU = (t) => (t < 0.6 ? 1 : t < 1.1 ? 1 - easeInOut(seg(t, 0.6, 1.1)) : easeOut(seg(t, 1.1, 1.5)));
    const cyc = (k) => (t) => pressSt(k, t < T0 ? hookU(t) : prU(phOf(t, T0, P[k])), t);
    const quit = (k, sitAt) => { const e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, (tt) => pressSt(k, 1, tt, { prop: RACKP(k, tt) }), 0.3], [e + 0.35, (tt) => sitB(k, tt, 0.55, 0.6), 0.6], [sitAt, (tt) => sitB(k, tt, 0.8, 0.8), 0.8]], t); };
    const xo = HX.obs, CONT_T = 19.25, CONT0 = CONT_T - 0.8 * PER2;
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => pressSt('disc', 1, tt, { prop: RACKP('disc', tt) }), 0.3], [RUN.disc.end + 0.35, (tt) => sitB('disc', tt, 0.05, -0.08), 0.6]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, (tt) => pressSt('obs', 0.6, tt, { prop: RACKP('obs', tt) }), 0.22, easeIn],
        [FALL_T + 0.25, (tt) => sitB('obs', tt, 0.75 + 0.03 * Math.sin(tt * 5), 0.8), 0.4],
        [14.95, (tt) => pressSt('obs', 1, tt, { prop: RACKP('obs', tt) }), 0.4],
        [15.25, (tt) => pressSt('obs', 1, tt), 0.15],
        [REGRAB_T, (tt) => pressSt('obs', prU(phOf(tt, REGRAB_T, PER2)), tt), 0.06],
        [CLIMB_T, (tt) => pressSt('obs', tt < 18.7 ? 1 - easeInOut(seg(tt, CLIMB_T, 18.7)) : easeOut(seg(tt, 18.7, BREAK_T)), tt), 0.1],
        [CONT_T, (tt) => pressSt('obs', prU(phOf(tt, CONT0, PER2)), tt), 0.08],
      ], t),
    };
    return {
      view: 'side', part: 'arms', HX, CX: (k) => HX[k], P, PER2, repPh: [0.6], payRep: 18.85, contT: CONT_T, cont0: CONT0, stateOf,
      cam: { wide: { cx: 620, cy: 960, s: 0.9, sy: 950 }, single: { cy: FLOOR - 150, s: 1.9, sy: 885 }, duel: { cy: FLOOR - 150, s: 1.5, sy: 915, bias: 30 } },
      crowdX: [690, 740, 790], crowdSc: 0.85, metaY: FLOOR - 340,
      drawBack(c, k, t, lv) {
        const lit = litOf(lv), x0 = HX[k];
        c.strokeStyle = OUT; c.lineWidth = 4; c.fillStyle = plateC(lit);
        for (const xx of [x0 - 62, x0 + 92]) { c.fillRect(xx, BY, 12, FLOOR - BY); c.strokeRect(xx, BY, 12, FLOOR - BY); }
        c.beginPath(); c.roundRect(x0 - 76, BY - 8, 190, 16, 6); c.fill(); c.stroke();
        strokePts(c, [[x0 + 62, FLOOR], [x0 + 62, BY - 160]], 10 + 8, OUT); strokePts(c, [[x0 + 62, FLOOR], [x0 + 62, BY - 160]], 10, plateC(lit));
        strokePts(c, [[x0 + 62, BY - 142], [x0 + 44, BY - 150]], 6 + 6, OUT); strokePts(c, [[x0 + 62, BY - 142], [x0 + 44, BY - 150]], 6, metalC(lit));
      },
      drawFront(c, k, t, lv, st) {
        const lit = litOf(lv), [x, y, r] = st.prop;
        c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 5; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
        c.strokeStyle = rgb([84, 84, 90], lit); c.lineWidth = 3; c.beginPath(); c.arc(x, y, r * 0.66, 0, TAU); c.stroke();
        c.fillStyle = metalC(lit); c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 8, 0, TAU); c.fill(); c.stroke();
      },
      painSpots: (R) => [[R.arm, -1.9]],
      burst(c, t) { const st = stateOf.obs(BREAK_T); sparks(c, [st.prop[0], st.prop[1] - st.prop[2]], t - BREAK_T, null, 10); },
      thuds: [],
      clanks: [[FALL_T + 0.22, 0.8], [RUN.motiv.end + 0.3, 0.5], [RUN.ego.end + 0.3, 0.5], [RUN.disc.end + 0.3, 0.3], [15.3, 0.3]],
    };
  }

  // ---------- POLICHINELO (de frente; dói nas pernas; no clímax um salto estrela gigante) ----------
  function POLI() {
    const HX = FRONT_HX, P = { motiv: 0.4, disc: 0.75, ego: 0.58, obs: 0.6 }, N2 = 9, PER2 = 3.1 / N2, AIR = 26;
    const jjU = (ph) => (ph < 0.4 ? easeInOut(ph / 0.4) : ph < 0.5 ? 1 : ph < 0.9 ? 1 - easeInOut((ph - 0.5) / 0.4) : 0);
    const jjAir = (ph) => (ph < 0.4 ? Math.sin(Math.PI * ph / 0.4) : ph >= 0.5 && ph < 0.9 ? Math.sin(Math.PI * (ph - 0.5) / 0.4) : 0);
    function jackF(x, u, o = {}) {
      const cr = o.crouch || 0, air = o.air || 0, hy = STAND_HY + 12 * u + 70 * cr - air + (o.dy || 0), tk = lerp(1, 0.92, cr);
      const shY = hy - (D.torso - 10) * tk, r = 110 - 14 * cr, th = o.th ?? lerp(0.22, 3.3, u), ax = lerp(20, 80, o.sp ?? u);
      return { front: true, x, hipY: hy, torsoK: tk, nod: (o.nod || 0) + 8 * cr, hands: [[x - 23 - r * Math.sin(th), shY + r * Math.cos(th)], [x + 23 + r * Math.sin(th), shY + r * Math.cos(th)]],
        ankles: [[x - ax, FLOOR - 17 - air], [x + ax, FLOOR - 17 - air]], feetDown: air > 3 };
    }
    const jackAt = (x, ph) => jackF(x, jjU(ph), { air: AIR * jjAir(ph) });
    const hookU = (t) => (t < 0.9 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.9, 1.5)) : t < 1.75 ? 1 : 1 - easeInOut(seg(t, 1.75, 2.4)));
    const hookAir = (t) => (t > 0.9 && t < 1.5 ? AIR * Math.sin(Math.PI * seg(t, 0.9, 1.5)) : t > 1.75 && t < 2.4 ? 0.8 * AIR * Math.sin(Math.PI * seg(t, 1.75, 2.4)) : 0);
    const cyc = (k) => (t) => (t < T0 ? jackF(HX[k], hookU(t), { air: hookAir(t), dy: t < 0.9 ? 0.5 * breathe(t, HX[k] * 0.01) : 0 }) : jackAt(HX[k], phOf(t, T0, P[k])));
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => landF(x), 0.3], [e + 0.6, () => slumpF(x), 0.4], [sitAt, () => sitF(x), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.45, CONT0 = CONT_T - 0.45 * PER2;
    const star = (t) => {   // agacha, explode num salto estrela altíssimo, aterrissa aberta e volta ao ritmo
      const cr = t < 18.78 ? easeInOut(seg(t, CLIMB_T, 18.78)) : t < 18.84 ? 1 - easeOut(seg(t, 18.78, 18.84)) : t < 19.2 ? 0 : 0.45 * Math.sin(Math.PI * seg(t, 19.2, 19.42));
      const air = Math.abs(t - 19.0) < 0.2 ? 130 * (1 - ((t - 19.0) / 0.2) ** 2) : 0;
      const sp = t < 18.8 ? 0 : easeOut(seg(t, 18.8, 18.95));
      const th = t < 18.78 ? lerp(0.22, 0.6, cr) : t < 19.2 ? lerp(0.6, 2.35, easeOut(seg(t, 18.78, 18.95))) : lerp(2.35, 3.3, easeInOut(seg(t, 19.2, 19.45)));
      return jackF(xo, 1, { crouch: cr, air, sp, th, nod: t > 18.9 && t < 19.2 ? -10 : 0 });
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => standF(xd), 0.3], [RUN.disc.end + 0.45, () => hipsF(xd), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => kneelF(xo, { nod: 10 }), 0.3, easeIn],
        [FALL_HIT, kneelBreath(xo), 0.1],
        [14.85, () => standF(xo, { nod: -6 }), 0.4],
        [REGRAB_T, (tt) => jackAt(xo, phOf(tt, REGRAB_T, PER2)), 0.1],
        [CLIMB_T, star, 0.1],
        [CONT_T, (tt) => jackAt(xo, phOf(tt, CONT0, PER2)), 0.05],
      ], t),
    };
    return {
      view: 'front', part: 'legs', HX, CX: (k) => HX[k], P, PER2, repPh: [0.4], payRep: 19.2, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 480,
      drawBack() {}, drawFront() {},
      painSpots: (R) => [[R.legs[0][1], -2.6], [R.legs[1][1], -0.54]],
      burst(c, t, so) { const st = so.obs(BREAK_T); sparks(c, [xo, st.hipY - 250], t - BREAK_T, null, 12); },
      thuds: [[RUN.motiv.end + 0.3, 0.4, 'motiv'], [FALL_HIT, 1.0, 'obs'], [RUN.ego.end + 0.3, 0.4, 'ego'], [19.2, 1.0, 'obs']],
      clanks: [],
    };
  }

  // ---------- PARALELAS / DIPS (de frente; dói nos braços; no clímax empurra tão forte que as mãos saem da barra) ----------
  function DIPS() {
    const HX = FRONT_HX, P = { motiv: 0.5, disc: 0.95, ego: 0.72, obs: 0.78 }, N2 = 7, PER2 = 3.1 / N2, GY = FLOOR - 250, GW = 64;
    function dipF(x, d, o = {}) {
      const lift = o.lift || 0, shY = GY - 108 + 62 * d - lift, hy = shY + (D.torso - 10), gy = GY - (o.free ? lift : 0), sw = 3 * Math.sin((o.sw || 0));
      return { front: true, x, hipY: hy, nod: 7 * d + (o.nod || 0), hands: [[x - GW - (o.free ? 0.15 * lift : 0), gy], [x + GW + (o.free ? 0.15 * lift : 0), gy]],
        ankles: [[x + 5 + sw, hy + 157], [x - 5 + sw, hy + 156]], feetDown: true };
    }
    const dD = (ph) => (ph < 0.45 ? easeInOut(ph / 0.45) : ph < 0.52 ? 1 : ph < 0.82 ? 1 - easeOut((ph - 0.52) / 0.3) : 0);
    const hookD = (t) => (t < 0.85 ? 0 : t < 1.2 ? easeInOut(seg(t, 0.85, 1.2)) : t < 1.5 ? 1 - easeOut(seg(t, 1.2, 1.5)) : 0);
    const cyc = (k) => (t) => (t < T0 ? dipF(HX[k], hookD(t), { sw: t * 2.2 + HX[k] }) : dipF(HX[k], dD(phOf(t, T0, P[k])), { sw: t * 2.2 }));
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => dipF(x, 1.05), 0.2, easeIn], [e + 0.2, () => landF(x), 0.25, easeIn], [e + 0.75, () => slumpF(x), 0.4], [sitAt, () => sitF(x), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.4, CONT0 = CONT_T;
    const fin = (t) => {
      if (t < 18.75) return dipF(xo, 1.1 * easeInOut(seg(t, CLIMB_T, 18.75)));
      if (t < 18.92) return dipF(xo, 1.1 * (1 - easeOut(seg(t, 18.75, 18.92))));
      const lift = Math.abs(t - 19.0) < 0.08 ? 46 * (1 - ((t - 19.0) / 0.08) ** 2) : 0;
      return dipF(xo, t < 19.08 ? 0 : 0.3 * Math.sin(Math.PI * seg(t, 19.08, 19.4)), { lift, free: true, nod: t < 19.1 ? -8 : 0 });
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => dipF(xd, 0), 0.25], [RUN.disc.end + 0.35, () => landF(xd), 0.3], [RUN.disc.end + 0.75, () => standF(xd), 0.3], [RUN.disc.end + 1.05, () => hipsF(xd), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => dipF(xo, 1.15), 0.15, easeIn],
        [FALL_T + 0.15, () => kneelF(xo, { nod: 10 }), 0.15, easeIn],
        [FALL_HIT, kneelBreath(xo), 0.1],
        [14.85, () => standF(xo, { nod: -6 }), 0.35],
        [15.1, () => dipF(xo, 0), 0.25],
        [REGRAB_T, (tt) => dipF(xo, dD(phOf(tt, REGRAB_T, PER2)), { sw: tt * 2.2 }), 0.06],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => dipF(xo, dD(phOf(tt, CONT0, PER2)), { sw: tt * 2.2 }), 0.05],
      ], t),
    };
    function station(c, x, lit) {
      for (const s of [-1, 1]) {
        const px = x + s * GW;
        c.fillStyle = metalC(lit * 0.75); c.strokeStyle = OUT; c.lineWidth = 4;
        c.beginPath(); c.roundRect(px + s * 7 - 7, GY + 8, 14, FLOOR - GY - 12, 4); c.fill(); c.stroke();
        c.fillStyle = plateC(lit); c.beginPath(); c.roundRect(px + s * 7 - 26, FLOOR - 12, 52, 13, 4); c.fill(); c.stroke();
        c.fillStyle = metalC(lit); c.beginPath(); c.arc(px, GY, 13, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = plateC(lit); c.beginPath(); c.arc(px, GY, 5, 0, TAU); c.fill();
      }
    }
    return {
      view: 'front', part: 'arms', HX, CX: (k) => HX[k], P, PER2, repPh: [0.75], payRep: 18.9, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [612, 656, 700], crowdSc: 0.85, metaY: FLOOR - 520,
      drawBack(c, k, t, lv) { station(c, HX[k], litOf(lv)); },
      drawFront() {},
      painSpots: (R) => [[R.arms[0][1], -2.45], [R.arms[1][1], -0.69]],
      burst(c, t) { sparks(c, [xo - GW, GY - 20], t - BREAK_T, null, 7); sparks(c, [xo + GW, GY - 20], t - BREAK_T, null, 7); },
      thuds: [[RUN.motiv.end + 0.45, 0.45, 'motiv'], [FALL_HIT, 1.0, 'obs'], [RUN.ego.end + 0.45, 0.45, 'ego'], [RUN.disc.end + 0.65, 0.3, 'disc']],
      clanks: [[FALL_T + 0.05, 0.6], [15.33, 0.4], [19.08, 0.8]],
    };
  }

  // ---------- WALL BALL (bola na parede; dói nas pernas; no clímax acerta o alvo com tudo) ----------
  function WALL() {
    const HX = FRONT_HX, P = { motiv: 0.6, disc: 1.1, ego: 0.85, obs: 0.9 }, N2 = 5, PER2 = 3.1 / N2, TGT = FLOOR - 445, BR = 25;
    function wbF(x, d, o = {}) {   // d: agachamento 0..1; arm: 0 bola no peito, 1 braços em cima
      const hy = lerp(STAND_HY, FLOOR - 100, d) + (o.dy || 0), tk = lerp(1, 0.9, d), shY = hy - (D.torso - 10) * tk, arm = o.arm || 0;
      const hY = lerp(shY + 34, shY - 104, arm), hands = [[x - 24 + 6 * arm, hY], [x + 24 - 6 * arm, hY]];
      return { front: true, x, hipY: hy, torsoK: tk, nod: lerp(0, 6, d) - 6 * arm + (o.nod || 0), elbDn: true, hands, ankles: [[x - 38, FLOOR - 17], [x + 38, FLOOR - 17]], prop: [x, hY - 4, 0] };
    }
    const shOf = (s) => s.hipY - (D.torso - 10) * s.torsoK;
    const flight = (ph, y0, y1, top) => (ph < 0.78 ? lerp(y0, top, easeOut(seg(ph, 0.56, 0.78))) : lerp(top, y1, easeIn(seg(ph, 0.78, 1))));
    const wbAt = (x, ph) => {
      const d = ph < 0.35 ? easeInOut(ph / 0.35) : ph < 0.55 ? 1 - easeOut((ph - 0.35) / 0.2) : 0;
      const arm = ph < 0.45 ? 0 : ph < 0.58 ? easeOut((ph - 0.45) / 0.13) : ph < 0.66 ? 1 : 1 - easeInOut(seg(ph, 0.66, 0.92));
      const s = wbF(x, d, { arm }), sh = shOf(s);
      if (ph >= 0.56) s.prop = [x, flight(ph, sh - 112, sh + 30, TGT), ph >= 0.78 ? 1 - seg(ph, 0.78, 0.9) : 0];
      return s;
    };
    const floorBall = (k) => [HX[k] + (k === 'obs' ? 0 : 80), FLOOR - BR, 0];
    const hookPh = (t) => clamp((t - 0.6) / 1.15, 0, 1);
    const cyc = (k) => (t) => (t < T0 ? wbAt(HX[k], hookPh(t) >= 1 ? 0 : hookPh(t)) : wbAt(HX[k], phOf(t, T0, P[k])));
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => withProp(slumpF(x), floorBall(k)), 0.35, easeIn], [sitAt, () => withProp(sitF(x), floorBall(k)), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.3, CONT0 = CONT_T;
    const fin = (t) => {
      const d = t < 18.68 ? easeInOut(seg(t, CLIMB_T, 18.68)) : t < 18.8 ? 1 - easeOut(seg(t, 18.68, 18.8)) : 0;
      const arm = t < 18.74 ? 0 : t < 18.84 ? easeOut(seg(t, 18.74, 18.84)) : t < 19.0 ? 1 : 1 - easeInOut(seg(t, 19.0, 19.22));
      const s = wbF(xo, d, { arm, nod: t > 18.84 && t < 19.1 ? -10 : 0 }), sh = shOf(s);
      if (t >= 18.82) s.prop = [xo, t < 19.0 ? lerp(sh - 112, TGT, easeOut(seg(t, 18.82, 19.0))) : lerp(TGT, sh + 30, easeIn(seg(t, 19.0, 19.3))), t >= 19.0 ? 1.6 * (1 - seg(t, 19.0, 19.25)) : 0];
      return s;
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => wbF(xd, 0), 0.3], [RUN.disc.end + 0.45, () => withProp(hipsF(xd), floorBall('disc')), 0.4]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => withProp(kneelF(xo, { nod: 10 }), floorBall('obs')), 0.3, easeIn],
        [FALL_HIT, kneelBreath(xo, { prop: floorBall('obs') }), 0.1],
        [14.85, () => wbF(xo, 0.6), 0.45],
        [REGRAB_T, (tt) => wbAt(xo, phOf(tt, REGRAB_T, PER2)), 0.12],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => wbAt(xo, phOf(tt, CONT0, PER2)), 0.04],
      ], t),
    };
    function target(c, x, lit, glow) {
      c.save(); c.lineWidth = 5; c.strokeStyle = rgb([226, 224, 218], lit * (0.55 + 0.45 * Math.min(1, glow)));
      c.beginPath(); c.arc(x, TGT, 36, 0, TAU); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(x, TGT, 18, 0, TAU); c.stroke();
      c.strokeStyle = rgb([226, 224, 218], lit * 0.35); c.beginPath(); c.moveTo(x - 70, TGT); c.lineTo(x - 46, TGT); c.moveTo(x + 46, TGT); c.lineTo(x + 70, TGT); c.stroke();
      if (glow > 0.01) { c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, TGT, 0, x, TGT, 90); g.addColorStop(0, `rgba(255,255,255,${(0.35 * Math.min(1, glow)).toFixed(3)})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - 90, TGT - 90, 180, 180); }
      c.restore();
    }
    return {
      view: 'front', part: 'legs', HX, CX: (k) => HX[k], P, PER2, repPh: [0.78], payRep: BREAK_T, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 540,
      drawBack(c, k, t, lv, st) { target(c, HX[k], litOf(lv), st.prop ? st.prop[2] : 0); },
      drawFront(c, k, t, lv, st) {
        const lit = litOf(lv), [x, y] = st.prop;
        c.fillStyle = plateC(lit * 1.1); c.strokeStyle = OUT; c.lineWidth = 5; c.beginPath(); c.arc(x, y, BR, 0, TAU); c.fill(); c.stroke();
        c.strokeStyle = rgb([110, 110, 116], lit); c.lineWidth = 3; c.beginPath(); c.arc(x, y, BR - 7, 0.4, 2.6); c.stroke(); c.beginPath(); c.arc(x, y, BR - 7, 3.5, 5.7); c.stroke();
      },
      painSpots: (R) => [[R.legs[0][1], -2.6], [R.legs[1][1], -0.54]],
      burst(c, t) { sparks(c, [xo, TGT], t - BREAK_T, null, 12); },
      thuds: [[RUN.motiv.end + 0.35, 0.35, 'motiv'], [FALL_T + 0.3, 0.6, 'obs'], [FALL_HIT, 1.0, 'obs'], [RUN.ego.end + 0.35, 0.35, 'ego']],
      clanks: [],
    };
  }

  // ---------- ROSCA DIRETA (de frente, com barra; dói nos braços; no fim põe anilhas maiores) ----------
  function ROSCA() {
    const HX = FRONT_HX, P = { motiv: 0.42, disc: 0.85, ego: 0.62, obs: 0.66 }, N2 = 8, PER2 = 3.1 / N2;
    const PR = (k, t) => (k === 'obs' ? lerp(36, 52, easeOut(seg(t, 18.3, 18.5))) : 36);
    function curlF(k, u, t, o = {}) {
      const x = HX[k], hy = STAND_HY + (o.dy || 0), shY = hy - (D.torso - 10), tr = o.tr || 0;
      const ps = lerp(0.15, 2.7, u), hx = 31.4 + 56 * Math.sin(ps), y = shY + 59.4 + 56 * Math.cos(ps) + tr;   // cotovelo parado ao lado do corpo
      return { front: true, x, hipY: hy, nod: -3 * u + (o.nod || 0), elbDn: true, hands: [[x - hx, y], [x + hx, y]], ankles: [[x - 22, FLOOR - 17], [x + 22, FLOOR - 17]], prop: [x, y, PR(k, t)] };
    }
    const cU = (ph) => (ph < 0.38 ? easeInOut(ph / 0.38) : ph < 0.46 ? 1 : ph < 0.9 ? 1 - easeInOut((ph - 0.46) / 0.44) : 0);
    const hookU = (t) => (t < 0.85 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.85, 1.5)) : t < 1.7 ? 1 : 1 - easeInOut(seg(t, 1.7, 2.5)));
    const cyc = (k) => (t) => curlF(k, t < T0 ? hookU(t) : cU(phOf(t, T0, P[k])), t, { dy: t < 0.85 ? 0.5 * breathe(t, HX[k] * 0.01) : 0 });
    const floorBar = (k, t) => [HX[k] + 4, FLOOR - PR(k, t), PR(k, t)];
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, (tt) => withProp(slumpF(x), floorBar(k, tt)), 0.35, easeIn], [sitAt, (tt) => withProp(sitF(x), floorBar(k, tt)), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.3, CONT0 = CONT_T;
    const fin = (t) => { const u = t < 18.95 ? easeInOut(seg(t, CLIMB_T, 18.95)) : t < 19.1 ? 1 : 1 - easeInOut(seg(t, 19.1, 19.3)); return curlF('obs', u, t, { tr: t < 18.95 ? 2.5 * Math.sin(t * 70) : 0, nod: t > 18.95 && t < 19.15 ? -6 : 0 }); };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => curlF('disc', 0, tt), 0.3], [RUN.disc.end + 0.4, (tt) => withProp(hipsF(xd), floorBar('disc', tt)), 0.45]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, (tt) => withProp(kneelF(xo, { nod: 10 }), floorBar('obs', tt)), 0.3, easeIn],
        [FALL_HIT, (tt) => withProp(kneelBreath(xo)(tt), floorBar('obs', tt)), 0.1],
        [14.85, () => { const s = landF(xo); return withProp(s, [xo, s.hands[0][1] + 2, 36]); }, 0.35],
        [15.15, (tt) => curlF('obs', 0, tt), 0.25],
        [REGRAB_T, (tt) => curlF('obs', cU(phOf(tt, REGRAB_T, PER2)), tt), 0.06],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => curlF('obs', cU(phOf(tt, CONT0, PER2)), tt), 0.05],
      ], t),
    };
    function bar(c, p, lit) {
      const [x, y, r] = p, L = 112; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - L, y); c.lineTo(x + L, y); c.lineWidth = 10 + 8; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 10; c.strokeStyle = metalC(lit); c.stroke();
      for (const s of [-1, 1]) { const px = x + s * 92; c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(px - 11, y - r, 22, 2 * r, 6); c.fill(); c.stroke(); c.fillStyle = metalC(lit); c.fillRect(px - s * 18 - 4, y - 8, 8, 16); }
    }
    return {
      view: 'front', part: 'arms', HX, CX: (k) => HX[k], P, PER2, repPh: [0.3], payRep: 18.9, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 470,
      drawBack() {},
      drawFront(c, k, t, lv, st) { bar(c, st.prop, litOf(lv)); },
      painSpots: (R) => [[R.arms[0][1], Math.PI + 0.25], [R.arms[1][1], -0.25]],
      burst(c, t, so) { const st = so.obs(BREAK_T); sparks(c, [st.prop[0], st.prop[1]], t - BREAK_T, null, 10); },
      thuds: [[FALL_HIT, 1.0, 'obs'], [6.9, 0.3, 'motiv']],
      clanks: [[RUN.motiv.end + 0.33, 0.7], [FALL_T + 0.3, 1.0], [RUN.ego.end + 0.33, 0.7], [RUN.disc.end + 0.75, 0.3], [18.32, 0.5]],
    };
  }

  // ---------- ELEVAÇÃO LATERAL (de frente, halteres; dói nos braços; no fim halteres maiores e braços em Y) ----------
  function LATERAL() {
    const HX = FRONT_HX, P = { motiv: 0.45, disc: 0.9, ego: 0.65, obs: 0.7 }, N2 = 8, PER2 = 3.1 / N2;
    const DR = (k, t) => (k === 'obs' ? lerp(17, 25, easeOut(seg(t, 18.3, 18.5))) : 17);
    function latF(k, u, t, o = {}) {
      const x = HX[k], hy = STAND_HY + (o.dy || 0), shY = hy - (D.torso - 10), th = o.th ?? lerp(0.2, Math.PI / 2 + 0.04, u), r = 114 - 8 * clamp(th / 1.6), tr = o.tr || 0;
      const hl = [x - 23 - r * Math.sin(th), shY + r * Math.cos(th) + tr], hr = [x + 23 + r * Math.sin(th), shY + r * Math.cos(th) - tr];
      return { front: true, x, hipY: hy, nod: (o.nod || 0) - 3 * u, hands: [hl, hr], ankles: [[x - 22, FLOOR - 17], [x + 22, FLOOR - 17]], prop: [...hl, ...hr, DR(k, t)] };
    }
    const lU = (ph) => (ph < 0.38 ? easeInOut(ph / 0.38) : ph < 0.46 ? 1 : ph < 0.9 ? 1 - easeInOut((ph - 0.46) / 0.44) : 0);
    const hookU = (t) => (t < 0.85 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.85, 1.5)) : t < 1.7 ? 1 : 1 - easeInOut(seg(t, 1.7, 2.5)));
    const cyc = (k) => (t) => latF(k, t < T0 ? hookU(t) : lU(phOf(t, T0, P[k])), t, { dy: t < 0.85 ? 0.5 * breathe(t, HX[k] * 0.01) : 0 });
    const floorDB = (k, t) => [HX[k] - 74, FLOOR - DR(k, t), HX[k] + 74, FLOOR - DR(k, t), DR(k, t)];
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, (tt) => withProp(slumpF(x), floorDB(k, tt)), 0.35, easeIn], [sitAt, (tt) => withProp(sitF(x), floorDB(k, tt)), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.35, CONT0 = CONT_T;
    const sides = (k, t) => { const s = standF(HX[k]); return withProp(s, [...s.hands[0], ...s.hands[1], DR(k, t)]); };
    const fin = (t) => {
      if (t < 18.95) return latF('obs', 0, t, { th: lerp(0.2, 2.55, easeInOut(seg(t, CLIMB_T, 18.95))), tr: 2.5 * Math.sin(t * 70) });
      if (t < 19.1) return latF('obs', 1, t, { th: 2.55, nod: -6 });
      return latF('obs', 0, t, { th: lerp(2.55, 0.2, easeInOut(seg(t, 19.1, CONT_T))) });
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => latF('disc', 0, tt), 0.3], [RUN.disc.end + 0.35, (tt) => sides('disc', tt), 0.45]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, (tt) => withProp(kneelF(xo, { nod: 10 }), floorDB('obs', tt)), 0.3, easeIn],
        [FALL_HIT, (tt) => withProp(kneelBreath(xo)(tt), floorDB('obs', tt)), 0.1],
        [14.85, (tt) => withProp(standF(xo, { nod: -6 }), floorDB('obs', tt)), 0.35],
        [15.05, (tt) => { const s = landF(xo); return withProp(s, [...s.hands[0], ...s.hands[1], DR('obs', tt)]); }, 0.18],
        [15.22, (tt) => latF('obs', 0, tt), 0.18],
        [REGRAB_T, (tt) => latF('obs', lU(phOf(tt, REGRAB_T, PER2)), tt), 0.06],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => latF('obs', lU(phOf(tt, CONT0, PER2)), tt), 0.05],
      ], t),
    };
    function db(c, x, y, r, lit) {   // halter visto de frente (a anilha encara a câmera)
      c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = rgb([92, 92, 98], lit); c.lineWidth = 3; c.beginPath(); c.arc(x, y, r * 0.6, 0, TAU); c.stroke();
      c.fillStyle = metalC(lit); c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill();
    }
    return {
      view: 'front', part: 'arms', HX, CX: (k) => HX[k], P, PER2, repPh: [0.3], payRep: 18.9, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 480,
      drawBack() {},
      drawFront(c, k, t, lv, st) { const lit = litOf(lv), p = st.prop; db(c, p[0], p[1], p[4], lit); db(c, p[2], p[3], p[4], lit); },
      painSpots: (R) => [[R.sh[0], -2.45], [R.sh[1], -0.69]],
      burst(c, t, so) { const p = so.obs(BREAK_T).prop; sparks(c, [p[0], p[1]], t - BREAK_T, null, 7); sparks(c, [p[2], p[3]], t - BREAK_T, null, 7); },
      thuds: [[FALL_HIT, 1.0, 'obs'], [6.9, 0.3, 'motiv']],
      clanks: [[RUN.motiv.end + 0.33, 0.7], [FALL_T + 0.3, 1.0], [RUN.ego.end + 0.33, 0.7], [RUN.disc.end + 0.75, 0.3], [18.32, 0.5]],
    };
  }

  // ---------- SALTO LATERAL SOBRE O CONE (de frente; dói nas pernas; no clímax um salto grupado) ----------
  function SALTO() {
    const HX = FRONT_HX, P = { motiv: 0.5, disc: 0.9, ego: 0.7, obs: 0.72 }, N2 = 9, PER2 = 3.1 / N2, SW = 64, AIR = 66;
    function hopF(x, s, o = {}) {   // s: -1 esquerda .. 1 direita
      const cr = o.cr || 0, air = o.air || 0, cx = x + SW * s, hy = STAND_HY + 46 * cr - air + (o.dy || 0), tk = lerp(1, 0.93, cr);
      const shY = hy - (D.torso - 10) * tk, th = lerp(0.35, 2.4, o.arm || 0), tuck = o.tuck || 0;
      const ay = lerp(FLOOR - 17 - air, hy + 86, tuck), ax = lerp(15, 30, tuck);
      return { front: true, x: cx, hipY: hy, torsoK: tk, nod: 10 * cr + (o.nod || 0), hands: [[cx - 23 - 100 * Math.sin(th), shY + 100 * Math.cos(th)], [cx + 23 + 100 * Math.sin(th), shY + 100 * Math.cos(th)]],
        ankles: [[cx - ax, ay], [cx + ax, ay]], feetDown: air > 3, kneeUp: tuck > 0.3 };
    }
    const hopAt = (x, ph) => {
      const half = ph < 0.5 ? 0 : 1, h = (ph - 0.5 * half) * 2, fl = seg(h, 0.12, 0.82), air = h > 0.12 && h < 0.82 ? AIR * Math.sin(Math.PI * fl) : 0;
      const cr = h < 0.12 ? 1 - easeOut(h / 0.12) : h > 0.82 ? easeOut((h - 0.82) / 0.18) : 0, e = easeInOut(fl);
      return hopF(x, half ? 1 - 2 * e : -1 + 2 * e, { cr: 0.55 * cr, air, arm: 0.35 * Math.sin(Math.PI * fl) });
    };
    const hook = (x, t) => (t < 0.84 ? hopF(x, -1, { dy: 0.5 * breathe(t, x * 0.01) }) : t < 1.62 ? hopAt(x, 0.5 * seg(t, 0.84, 1.62)) : t < 2.3 ? hopF(x, 1, { cr: 0.55 * (1 - easeOut(seg(t, 1.62, 1.9))) }) : hopAt(x, 0.56 + 0.44 * seg(t, 2.3, T0)));
    const cyc = (k) => (t) => (t < T0 ? hook(HX[k], t) : hopAt(HX[k], phOf(t, T0, P[k])));
    const quit = (k, sitAt) => { const x = HX[k] - SW - 6, e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => landF(x), 0.3], [e + 0.6, () => slumpF(x), 0.4], [sitAt, () => sitF(x), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.42, CONT0 = CONT_T - 0.5 * PER2;
    const tuckJ = (t) => {   // agacha na esquerda e passa o cone num salto grupado altíssimo
      if (t < 18.78) return hopF(xo, -1, { cr: easeInOut(seg(t, CLIMB_T, 18.78)) });
      if (t < 19.22) { const u = seg(t, 18.78, 19.22), air = 150 * Math.sin(Math.PI * u); return hopF(xo, -1 + 2 * easeInOut(u), { air, tuck: Math.sin(Math.PI * u), arm: Math.sin(Math.PI * u), nod: -6 }); }
      return hopF(xo, 1, { cr: 0.8 * (1 - easeInOut(seg(t, 19.22, CONT_T))) + 0.55 * easeInOut(seg(t, 19.22, CONT_T)) });
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => standF(xd - SW - 6), 0.3], [RUN.disc.end + 0.45, () => hipsF(xd - SW - 6), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => kneelF(xo + SW + 6, { nod: 10 }), 0.3, easeIn],
        [FALL_HIT, kneelBreath(xo + SW + 6), 0.1],
        [14.85, () => standF(xo + SW, { nod: -6 }), 0.4],
        [REGRAB_T, (tt) => hopAt(xo, phOf(tt, REGRAB_T - 0.5 * PER2, PER2)), 0.1],
        [CLIMB_T, tuckJ, 0.12],
        [CONT_T, (tt) => hopAt(xo, phOf(tt, CONT0, PER2)), 0.04],
      ], t),
    };
    function cone(c, x, lit) {
      c.fillStyle = rgb([104, 104, 110], lit); c.strokeStyle = OUT; c.lineWidth = 4; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(x - 24, FLOOR - 4); c.lineTo(x - 6, FLOOR - 58); c.lineTo(x + 6, FLOOR - 58); c.lineTo(x + 24, FLOOR - 4); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = rgb([236, 234, 228], lit); c.beginPath(); c.moveTo(x - 15, FLOOR - 30); c.lineTo(x - 11, FLOOR - 42); c.lineTo(x + 11, FLOOR - 42); c.lineTo(x + 15, FLOOR - 30); c.closePath(); c.fill();
      c.fillStyle = plateC(lit); c.beginPath(); c.roundRect(x - 32, FLOOR - 8, 64, 9, 3); c.fill(); c.stroke();
    }
    return {
      view: 'front', part: 'legs', HX, CX: (k) => HX[k], P, PER2, repPh: [0.41, 0.91], payRep: 19.22, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 470,
      drawBack(c, k, t, lv) { cone(c, HX[k], litOf(lv)); },
      drawFront() {},
      painSpots: (R) => [[R.legs[0][1], -2.6], [R.legs[1][1], -0.54]],
      burst(c, t) { sparks(c, [xo, FLOOR - 70], t - BREAK_T, null, 12); },
      thuds: [[RUN.motiv.end + 0.3, 0.4, 'motiv'], [FALL_HIT, 1.0, 'obs'], [RUN.ego.end + 0.3, 0.4, 'ego'], [19.22, 1.0, 'obs']],
      clanks: [],
    };
  }

  // ---------- ABDOMINAL (de lado, deitada no colchonete; dói no abdômen; no clímax senta e dá um soco no ar) ----------
  function ABDO() {
    const HX = { motiv: 175, disc: 475, ego: 775, obs: 1075 }, P = { motiv: 0.5, disc: 0.95, ego: 0.72, obs: 0.76 }, N2 = 7, PER2 = 3.1 / N2, HY = FLOOR - 14;
    PREF.up = (c) => -c[1] + 0.25 * c[0];
    const knees = (x) => legsTo([x, HY], [x + 112, FLOOR - 16], [x + 104, FLOOR - 16]);
    function sitSt(x, u, o = {}) {
      const lean = lerp(-1.45, 0.32, u) + (o.dl || 0), tv = [Math.sin(lean), -Math.cos(lean)], nrm = [Math.cos(lean), Math.sin(lean)], R0 = D.torso + D.headR + 9;
      const ar = armRootP(x, HY, lean), dx = x + 62 - ar[0], dy = FLOOR - 82 - ar[1], dl = Math.hypot(dx, dy) || 1;   // braços esticados para os joelhos
      const hb = [ar[0] + 110 * dx / dl, ar[1] + 110 * dy / dl];
      return { x, hipY: HY, lean, head: o.head ?? -0.12 * u, legs: knees(x), hands: o.hands || [hb, [hb[0] - 6, hb[1] + 3]], prefF: o.prefF || 'down', prefB: o.prefB || 'down' };
    }
    const lieFlat = (x) => ({ x, hipY: HY, lean: -1.47, head: 0.1, legs: legsTo([x, HY], [x + 156, FLOOR - 15], [x + 150, FLOOR - 14]), hands: [[x + 18, FLOOR - 12], [x + 8, FLOOR - 11]], prefF: 'up', prefB: 'up' });
    const sU = (ph) => (ph < 0.38 ? easeInOut(ph / 0.38) : ph < 0.46 ? 1 : ph < 0.88 ? 1 - easeInOut((ph - 0.46) / 0.42) : 0);
    const hookU = (t) => (t < 0.85 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.85, 1.5)) : t < 1.7 ? 1 : 1 - easeInOut(seg(t, 1.7, 2.5)));
    const cyc = (k) => (t) => sitSt(HX[k], t < T0 ? hookU(t) : sU(phOf(t, T0, P[k])), { dl: t < 0.85 ? 0.01 * Math.sin(t * 2.2 + HX[k]) : 0 });
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => sitSt(x, 0, { head: 0.25 }), 0.35, easeIn], [e + 0.5, () => lieFlat(x), 0.6], [sitAt, () => lieFlat(x), 0.1]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.4, CONT0 = CONT_T;
    const belly = (x, tt) => sitSt(x, 0.04 + 0.02 * Math.sin(tt * 5), { head: 0.3, hands: [[x - 42, FLOOR - 44], [x - 54, FLOOR - 40]] });
    const fin = (t) => {
      if (t < 18.62) return sitSt(xo, 0);
      if (t < 18.92) return sitSt(xo, 1.1 * easeOut(seg(t, 18.62, 18.92)));
      const s = t < 19.15 ? sitSt(xo, 1.1) : sitSt(xo, 1.1 * (1 - easeInOut(seg(t, 19.15, CONT_T)))), ar = armRootP(s.x, s.hipY, s.lean);
      const pu = t < 19.0 ? easeOut(seg(t, 18.92, 19.0)) : t < 19.15 ? 1 : 1 - easeInOut(seg(t, 19.15, 19.32));
      s.hands = [P2(s.hands[0], [ar[0] + 24, ar[1] - 112], pu), s.hands[1]]; s.prefF = pu > 0.5 ? 'fwd' : 'down'; s.head = -0.2 * pu;
      return s;
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => sitSt(xd, 1), 0.3], [RUN.disc.end + 0.35, () => sitSt(xd, 0.92, { hands: [[xd + 62, FLOOR - 74], [xd + 54, FLOOR - 70]], prefF: 'down', prefB: 'down', head: 0.05 }), 0.45]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, (tt) => belly(xo, tt), 0.3, easeIn],
        [FALL_HIT, (tt) => belly(xo, tt), 0.1],
        [14.85, () => sitSt(xo, 0), 0.4],
        [REGRAB_T, (tt) => sitSt(xo, sU(phOf(tt, REGRAB_T, PER2))), 0.06],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => sitSt(xo, sU(phOf(tt, CONT0, PER2))), 0.05],
      ], t),
    };
    return {
      view: 'side', part: 'core', HX, CX: (k) => HX[k], P, PER2, repPh: [0.32], payRep: 18.92, contT: CONT_T, cont0: CONT0, stateOf,
      cam: sideCam(625, 0.9, FLOOR - 125, 2.0, FLOOR - 140, 1.55),
      crowdX: [585, 630, 675], crowdSc: 0.85, metaY: FLOOR - 330,
      drawBack() {}, drawFront() {},
      painSpots: (R) => { const m = P2(R.hip, R.sh, 0.45), a = Math.atan2(R.sh[1] - R.hip[1], R.sh[0] - R.hip[0]) + Math.PI / 2; return [[m, a]]; },
      burst(c, t, so) { const h = so.obs(BREAK_T).hands[0]; sparks(c, h, t - BREAK_T, null, 10); },
      thuds: [[RUN.motiv.end + 0.4, 0.4, 'motiv'], [FALL_T + 0.3, 0.8, 'obs'], [RUN.ego.end + 0.4, 0.4, 'ego']],
      clanks: [],
    };
  }

  // ---------- AFUNDO COM HALTERES (de lado; dói nas pernas; no clímax um afundo saltado trocando as pernas no ar) ----------
  function AFUNDO() {
    const HX = { motiv: 150, disc: 450, ego: 750, obs: 1050 }, P = { motiv: 0.62, disc: 1.1, ego: 0.85, obs: 0.9 }, N2 = 5, PER2 = 3.1 / N2;
    const KF = (x) => [
      [0.00, x, FLOOR - 172, 0.02, x + 6, x - 4],
      [0.20, x + 22, FLOOR - 160, 0.05, x + 105, x - 22],
      [0.48, x + 42, FLOOR - 104, 0.08, x + 105, x - 22],
      [0.56, x + 42, FLOOR - 104, 0.08, x + 105, x - 22],
      [0.78, x + 22, FLOOR - 160, 0.05, x + 105, x - 22],
      [1.00, x, FLOOR - 172, 0.02, x + 6, x - 4],
    ];
    function lungeSt(x, ph, o = {}) {
      const [, hx, hy0, lean, fx, bx] = kfMix(KF(x), ph), lift = ph < 0.2 ? 26 * Math.sin(Math.PI * ph / 0.2) : ph > 0.78 ? 26 * Math.sin(Math.PI * (ph - 0.78) / 0.22) : 0;
      const hy = hy0 - (o.air || 0), aF = o.aF || [fx, FLOOR - 16 - lift - (o.air || 0)], aB = o.aB || [bx, FLOOR - 16 - (o.air || 0)], ar = armRootP(hx, hy, lean);
      const h1 = [ar[0] + 10, ar[1] + 106], h2 = [ar[0] + 2, ar[1] + 108];
      return { x: hx, hipY: hy, lean, head: o.head ?? -0.05, legs: legsTo([hx, hy], aF, aB), hands: [h1, h2], prefF: 'down', prefB: 'down', prop: [...h1, ...h2] };
    }
    const hookPh = (t) => (t < 0.75 ? 0 : t < 1.5 ? 0.5 * seg(t, 0.75, 1.5) : t < 1.75 ? 0.5 : t < 2.6 ? lerp(0.5, 1, seg(t, 1.75, 2.6)) : 0);
    const cyc = (k) => (t) => lungeSt(HX[k], t < T0 ? hookPh(t) : phOf(t, T0, P[k]));
    const floorDB = (x) => [x + 34, FLOOR - 16, x + 14, FLOOR - 16];
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => withProp(standP(x, { lean: 0.2, head: 0.3 }), floorDB(x)), 0.45], [e + 0.5, () => withProp(slumpP(x), floorDB(x)), 0.4], [sitAt, () => withProp(sitP(x), floorDB(x)), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.5, CONT0 = CONT_T;
    const jump = (t) => {   // desce fundo, salta, troca as pernas no ar e aterrissa no afundo invertido
      if (t < 18.85) return lungeSt(xo, lerp(0.2, 0.52, easeInOut(seg(t, CLIMB_T, 18.85))));
      if (t < 19.15) { const u = seg(t, 18.85, 19.15), air = 90 * Math.sin(Math.PI * u), sw = easeInOut(seg(t, 19.0, 19.13));
        return lungeSt(xo, 0.52, { air, aF: [lerp(xo + 105, xo - 22, sw), FLOOR - 16 - air * 0.8 - 24 * Math.sin(Math.PI * sw)], aB: [lerp(xo - 22, xo + 105, sw), FLOOR - 16 - air * 0.8], head: -0.2 }); }
      const u = seg(t, 19.15, CONT_T), s = lungeSt(xo, lerp(0.52, 1, easeInOut(u)), { aF: [lerp(xo - 22, xo - 4, easeInOut(seg(u, 0.4, 1))), FLOOR - 16], aB: [lerp(xo + 105, xo + 6, easeInOut(seg(u, 0.4, 1))), FLOOR - 16 - (u > 0.4 && u < 1 ? 22 * Math.sin(Math.PI * seg(u, 0.4, 1)) : 0)] });
      return s;
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => lungeSt(xd, 0), 0.5], [RUN.disc.end + 0.55, () => withProp(hipsP(xd), floorDB(xd)), 0.4]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => withProp(kneelAt(xo + 20, { lean: 1.0, head: 0.55, hands: [[xo + 118, FLOOR - 13], [xo + 102, FLOOR - 13]] }), floorDB(xo)), 0.3, easeIn],
        [FALL_HIT, (tt) => withProp(kneelAt(xo + 20, { lean: 1.0, head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9), hands: [[xo + 118, FLOOR - 13], [xo + 102, FLOOR - 13]] }), floorDB(xo)), 0.1],
        [14.85, () => withProp(standP(xo, { head: -0.1, lean: 0.3, hands: [[xo + 40, FLOOR - 40], [xo + 22, FLOOR - 36]] }), floorDB(xo)), 0.35],
        [15.15, () => lungeSt(xo, 0), 0.25],
        [REGRAB_T, (tt) => lungeSt(xo, phOf(tt, REGRAB_T, PER2)), 0.06],
        [CLIMB_T, jump, 0.1],
        [CONT_T, (tt) => lungeSt(xo, phOf(tt, CONT0, PER2)), 0.05],
      ], t),
    };
    function db(c, x, y, lit) { c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 16, 0, TAU); c.fill(); c.stroke(); c.fillStyle = metalC(lit); c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); }
    return {
      view: 'side', part: 'legs', HX, CX: (k) => HX[k] + 45, P, PER2, repPh: [0.5], payRep: 19.15, contT: CONT_T, cont0: CONT0, stateOf,
      cam: { wide: { cx: 645, cy: 960, s: 0.9, sy: 950 }, single: { cy: FLOOR - 200, s: 1.55, sy: 848 }, duel: { cy: FLOOR - 210, s: 1.42, sy: 835, bias: 30 } },
      crowdX: [650, 690], crowdSc: 0.85, metaY: FLOOR - 460,
      drawBack(c, k, t, lv, st) { db(c, st.prop[2], st.prop[3], litOf(lv) * 0.8); },
      drawFront(c, k, t, lv, st) { db(c, st.prop[0], st.prop[1], litOf(lv)); },
      painSpots: kneePain,
      burst(c, t) { sparks(c, [xo + 42, FLOOR - 40], t - BREAK_T, null, 12); },
      thuds: [[FALL_HIT, 1.0, 'obs'], [19.15, 0.9, 'obs']],
      clanks: [[FALL_T + 0.3, 0.8], [RUN.motiv.end + 0.4, 0.5], [RUN.ego.end + 0.4, 0.5], [RUN.disc.end + 0.6, 0.3]],
    };
  }

  // ---------- REMADA CURVADA (de lado, com barra; dói nos braços; no fim anilhas maiores) ----------
  function REMADA() {
    const HX = { motiv: 160, disc: 450, ego: 740, obs: 1030 }, P = { motiv: 0.55, disc: 1.0, ego: 0.8, obs: 0.85 }, N2 = 7, PER2 = 3.1 / N2;
    const RAD = (k, t) => (k === 'obs' ? lerp(40, 54, easeOut(seg(t, 18.3, 18.5))) : 40);
    function rowSt(k, u, t, o = {}) {
      const x0 = HX[k], hip = [x0 - 10, FLOOR - 150], lean = 1.0 + (o.dl || 0), ar = armRootP(hip[0], hip[1], lean), tr = o.tr || 0;
      const bar = P2([ar[0] + 6, ar[1] + 112], [hip[0] + 40, hip[1] + 6], u); bar[1] += tr;
      return { x: hip[0], hipY: hip[1], lean, head: -0.5 + (o.head || 0), legs: legsTo(hip, [x0 + 8, FLOOR - 16], [x0 - 2, FLOOR - 16]), hands: [bar, [bar[0] - 4, bar[1] + 2]], prefF: 'back', prefB: 'back', prop: [bar[0], bar[1], RAD(k, t)] };
    }
    const rU = (ph) => (ph < 0.35 ? easeInOut(ph / 0.35) : ph < 0.45 ? 1 : ph < 0.85 ? 1 - easeInOut((ph - 0.45) / 0.4) : 0);
    const hookU = (t) => (t < 0.85 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.85, 1.5)) : t < 1.7 ? 1 : 1 - easeInOut(seg(t, 1.7, 2.5)));
    const cyc = (k) => (t) => rowSt(k, t < T0 ? hookU(t) : rU(phOf(t, T0, P[k])), t, { dl: t < 0.85 ? 0.01 * Math.sin(t * 2.2 + HX[k]) : 0 });
    const floorBar = (k, t) => [HX[k] + 80, FLOOR - RAD(k, t), RAD(k, t)];
    const quit = (k, sitAt) => { const x = HX[k] - 10, e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, (tt) => withProp(standP(x, { lean: 0.25, head: 0.3 }), floorBar(k, tt)), 0.4, easeIn], [e + 0.45, (tt) => withProp(slumpP(x), floorBar(k, tt)), 0.4], [sitAt, (tt) => withProp(sitP(x), floorBar(k, tt)), 0.8]], t); };
    const xo = HX.obs, CONT_T = 19.35, CONT0 = CONT_T;
    const fin = (t) => { const u = t < 18.95 ? easeInOut(seg(t, CLIMB_T, 18.95)) : t < 19.1 ? 1 : 1 - easeInOut(seg(t, 19.1, CONT_T)); return rowSt('obs', u, t, { tr: t < 18.95 ? 2.5 * Math.sin(t * 70) : 0, head: t > 18.9 && t < 19.15 ? -0.15 : 0 }); };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => rowSt('disc', 0, tt), 0.3], [RUN.disc.end + 0.4, (tt) => withProp(hipsP(HX.disc - 10), floorBar('disc', tt)), 0.45]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, (tt) => withProp(kneelAt(xo, { lean: 1.1, head: 0.55, hands: [[xo + 106, FLOOR - 13], [xo + 90, FLOOR - 13]] }), floorBar('obs', tt)), 0.3, easeIn],
        [FALL_HIT, (tt) => withProp(kneelAt(xo, { lean: 1.1, head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9), hands: [[xo + 106, FLOOR - 13], [xo + 90, FLOOR - 13]] }), floorBar('obs', tt)), 0.1],
        [14.85, (tt) => withProp(standP(xo - 10, { head: -0.1 }), floorBar('obs', tt)), 0.35],
        [15.1, (tt) => rowSt('obs', 0, tt), 0.25],
        [REGRAB_T, (tt) => rowSt('obs', rU(phOf(tt, REGRAB_T, PER2)), tt), 0.06],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => rowSt('obs', rU(phOf(tt, CONT0, PER2)), tt), 0.05],
      ], t),
    };
    return {
      view: 'side', part: 'arms', HX, CX: (k) => HX[k] + 40, P, PER2, repPh: [0.3], payRep: 18.9, contT: CONT_T, cont0: CONT0, stateOf,
      cam: { wide: { cx: 635, cy: 960, s: 0.92, sy: 950 }, single: { cy: FLOOR - 175, s: 1.6, sy: 848 }, duel: { cy: FLOOR - 185, s: 1.45, sy: 835, bias: 30 } },
      crowdX: [615, 650, 685], crowdSc: 0.85, metaY: FLOOR - 420,
      drawBack() {},
      drawFront(c, k, t, lv, st) {
        const lit = litOf(lv), [x, y, r] = st.prop;
        c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 5; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
        c.strokeStyle = rgb([84, 84, 90], lit); c.lineWidth = 3; c.beginPath(); c.arc(x, y, r * 0.68, 0, TAU); c.stroke();
        c.fillStyle = metalC(lit); c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill(); c.stroke();
      },
      painSpots: (R) => [[R.armF[1], -1.9], [R.armB[1], -2.6]],
      burst(c, t, so) { const p = so.obs(BREAK_T).prop; sparks(c, [p[0], p[1]], t - BREAK_T, null, 10); },
      thuds: [[FALL_HIT, 1.0, 'obs']],
      clanks: [[FALL_T + 0.28, 1.0], [RUN.motiv.end + 0.38, 0.6], [RUN.ego.end + 0.38, 0.6], [RUN.disc.end + 0.75, 0.3], [18.32, 0.5]],
    };
  }

  // ---------- MARRETA NO PNEU (de frente; dói nos braços; no clímax o pneu pula) ----------
  function MARRETA() {
    const HX = FRONT_HX, P = { motiv: 0.6, disc: 1.1, ego: 0.85, obs: 0.9 }, N2 = 5, PER2 = 3.1 / N2, TY = FLOOR - 8;
    // [fase, mão x, mão y, cabeça da marreta x, y, agachamento]  (x relativo ao centro, y absoluto)
    const KF = [
      [0.00, 4, FLOOR - 150, 6, TY - 6, 0.7],
      [0.18, 70, FLOOR - 205, 150, FLOOR - 150, 0.4],
      [0.38, 40, FLOOR - 330, -22, FLOOR - 420, 0],
      [0.52, 8, FLOOR - 245, 10, FLOOR - 262, 0.45],
      [0.60, 4, FLOOR - 142, 6, TY - 6, 1],
      [1.00, 4, FLOOR - 150, 6, TY - 6, 0.7],
    ];
    function hamF(x, hand, head, cr, o = {}) {
      const hy = STAND_HY + 40 * cr + (o.dy || 0), tk = lerp(1, 0.9, cr), dx = head[0] - hand[0], dy = head[1] - hand[1], dl = Math.hypot(dx, dy);
      const h2 = dl > 30 ? [hand[0] + 20 * dx / dl, hand[1] + 20 * dy / dl] : [hand[0] + 6, hand[1] - 10];
      return { front: true, x, hipY: hy, torsoK: tk, nod: 12 * cr + (o.nod || 0), hands: [hand, h2], ankles: [[x - 44, FLOOR - 17], [x + 44, FLOOR - 17]], prop: [...hand, ...head] };
    }
    const hamAt = (x, ph, o = {}) => { const [, hx, hy, kx, ky, cr] = kfMix(KF, ph), bo = ph > 0.6 && ph < 0.72 ? 9 * Math.sin(Math.PI * seg(ph, 0.6, 0.72)) : 0; return hamF(x, [x + hx, hy], [x + kx, ky - bo], cr, o); };
    const hookPh = (t) => (t < 0.6 ? 0.6 : t < 1.5 ? lerp(0.0, 0.6, seg(t, 0.6, 1.5)) : 0.6);
    const cyc = (k) => (t) => hamAt(HX[k], t < T0 ? hookPh(t) : phOf(t, T0, P[k]), { dy: t < 0.6 ? 0.5 * breathe(t, HX[k] * 0.01) : 0 });
    const dropped = (x) => [x - 74, FLOOR - 20, x + 46, TY - 12];
    const sitTire = (x) => ({ front: true, x, hipY: FLOOR - 66, torsoK: 0.88, nod: 16, hands: [[x - 34, FLOOR - 70], [x + 34, FLOOR - 70]], ankles: [[x - 46, FLOOR - 17], [x + 46, FLOOR - 17]] });
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => withProp(slumpF(x), dropped(x)), 0.35, easeIn], [sitAt, () => withProp(sitF(x), dropped(x)), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.3, CONT0 = CONT_T - 0.72 * PER2;
    const fin = (t) => {
      if (t < 18.85) { const u = easeInOut(seg(t, CLIMB_T, 18.85)); const [, hx, hy, kx, ky, cr] = kfMix(KF, lerp(0, 0.38, u)); return hamF(xo, [xo + hx, hy], [xo + kx, ky], cr); }
      if (t < 19.0) return hamAt(xo, lerp(0.38, 0.6, easeIn(seg(t, 18.85, 19.0))));
      return hamAt(xo, 0.6 + 0.12 * seg(t, 19.0, CONT_T), { nod: 4 });
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => hamAt(xd, 0.6), 0.3], [RUN.disc.end + 0.4, () => withProp(hipsF(xd), dropped(xd)), 0.45]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => withProp(kneelF(xo, { nod: 10 }), dropped(xo)), 0.3, easeIn],
        [FALL_HIT, (tt) => withProp(kneelBreath(xo)(tt), dropped(xo)), 0.1],
        [14.85, () => withProp(standF(xo, { nod: -6 }), dropped(xo)), 0.35],
        [15.1, () => hamAt(xo, 0.6), 0.25],
        [REGRAB_T, (tt) => hamAt(xo, phOf(tt, REGRAB_T - 0.62 * PER2, PER2)), 0.08],
        [CLIMB_T, fin, 0.1],
        [CONT_T, (tt) => hamAt(xo, phOf(tt, CONT0, PER2)), 0.05],
      ], t),
    };
    function tire(c, x, lit, lift) {
      const y = TY - lift; c.save(); c.strokeStyle = OUT; c.lineWidth = 5;
      c.fillStyle = rgb([34, 34, 38], lit); c.beginPath(); c.ellipse(x, y + 26, 98, 20, 0, 0, Math.PI); c.lineTo(x - 98, y); c.ellipse(x, y, 98, 20, 0, Math.PI, 0, true); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = rgb([52, 52, 58], lit); c.beginPath(); c.ellipse(x, y, 98, 20, 0, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = rgb([16, 16, 18], lit); c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, 52, 9, 0, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = rgb([70, 70, 76], lit); c.lineWidth = 3; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(x + i * 26, y + 20 - Math.abs(i) * 2); c.lineTo(x + i * 26, y + 44 - Math.abs(i) * 2); c.stroke(); }
      c.restore();
    }
    function hammer(c, p, lit) {
      const [hx, hy, kx, ky] = p, a = Math.atan2(ky - hy, kx - hx);
      strokePts(c, [[hx, hy], [kx, ky]], 9 + 8, OUT); strokePts(c, [[hx, hy], [kx, ky]], 9, rgb([176, 174, 168], lit));
      c.save(); c.translate(kx, ky); c.rotate(a + Math.PI / 2); c.fillStyle = metalC(lit * 0.85); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(-30, -15, 60, 30, 6); c.fill(); c.stroke(); c.restore();
    }
    const lift = (k, t) => (k === 'obs' && t > BREAK_T && t < BREAK_T + 0.35 ? 26 * Math.sin(Math.PI * seg(t, BREAK_T, BREAK_T + 0.35)) : 0);
    return {
      view: 'front', part: 'arms', HX, CX: (k) => HX[k], P, PER2, repPh: [0.6], payRep: BREAK_T, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 500,
      drawBack() {},
      drawFront(c, k, t, lv, st) { const lit = litOf(lv); tire(c, HX[k], lit, lift(k, t)); hammer(c, st.prop, lit); },
      painSpots: (R) => [[R.sh[0], -2.45], [R.sh[1], -0.69]],
      burst(c, t) { sparks(c, [xo + 6, TY - 10], t - BREAK_T, null, 12); },
      thuds: [[FALL_HIT, 1.0, 'obs'], [BREAK_T, 1.0, 'obs'], [6.9, 0.3, 'motiv']],
      clanks: [[RUN.motiv.end + 0.3, 0.6], [FALL_T + 0.3, 0.9], [RUN.ego.end + 0.3, 0.6], [RUN.disc.end + 0.7, 0.3]],
    };
  }

  // ---------- BURPEE (de frente; dói nas pernas; no clímax um salto altíssimo) ----------
  function BURPEE() {
    const HX = FRONT_HX, P = { motiv: 0.8, disc: 1.45, ego: 1.1, obs: 1.15 }, N2 = 4, PER2 = 3.1 / N2;
    const stand = (x) => standF(x);
    const squatH = (x) => ({ front: true, x, hipY: FLOOR - 92, torsoK: 0.78, nod: 18, hands: [[x - 40, FLOOR - 17], [x + 40, FLOOR - 17]], ankles: [[x - 38, FLOOR - 17], [x + 38, FLOOR - 17]], kneeUp: true });
    const plank = (x) => ({ front: true, x, hipY: FLOOR - 70, torsoK: 0.4, nod: 8, thighK: 0.3, shinK: 0.3, hands: [[x - 44, FLOOR - 17], [x + 44, FLOOR - 17]], ankles: [[x - 14, FLOOR - 40], [x + 14, FLOOR - 40]] });
    const jumpUp = (x, air) => { const hy = STAND_HY - air, shY = hy - (D.torso - 10); return { front: true, x, hipY: hy, nod: -6, hands: [[x - 10, shY - 112], [x + 10, shY - 112]], ankles: [[x - 18, FLOOR - 17 - air], [x + 18, FLOOR - 17 - air]], feetDown: true }; };
    const land = (x) => { const s = landF(x); s.hands = [[x - 60, s.hipY - 20], [x + 60, s.hipY - 20]]; return s; };
    const KP = (x, air = 46) => [[0, stand(x)], [0.14, squatH(x)], [0.28, plank(x)], [0.42, squatH(x)], [0.58, jumpUp(x, air)], [0.72, land(x)], [0.86, stand(x)], [1, stand(x)]];
    const kp = { motiv: KP(HX.motiv), disc: KP(HX.disc), ego: KP(HX.ego), obs: KP(HX.obs), obsBig: KP(HX.obs, 150) };
    const bAt = (key, ph) => { const K = kp[key]; let i = 0; while (i < K.length - 2 && ph >= K[i + 1][0]) i++; const A = K[i], B = K[i + 1], v = seg(ph, A[0], B[0]); return mixF(A[1], B[1], i === 3 ? easeOut(v) : i === 4 ? easeIn(v) : easeInOut(v)); };
    const hookPh = (t) => (t < 0.4 ? 0 : t < 1.5 ? 0.58 * seg(t, 0.4, 1.5) : t < 2.8 ? lerp(0.58, 1, seg(t, 1.5, 2.8)) : 0);
    const cyc = (k) => (t) => bAt(k, t < T0 ? hookPh(t) : phOf(t, T0, P[k]));
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => plank(x), 0.3], [e + 0.35, () => ({ ...plank(x), hipY: FLOOR - 40, nod: 22, torsoK: 0.3 }), 0.3, easeIn], [sitAt, () => sitF(x), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.25, CONT0 = CONT_T - 0.72 * PER2;
    const stateOf = {
      motiv: quit('motiv', 6.4), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => stand(xd), 0.35], [RUN.disc.end + 0.45, () => hipsF(xd), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => kneelF(xo, { nod: 10 }), 0.3, easeIn],
        [FALL_HIT, kneelBreath(xo), 0.1],
        [14.85, () => stand(xo), 0.4],
        [REGRAB_T, (tt) => bAt('obs', phOf(tt, REGRAB_T, PER2)), 0.1],
        [CLIMB_T, () => squatH(xo), 0.25],
        [18.75, (tt) => bAt('obsBig', lerp(0.42, 0.72, seg(tt, 18.75, CONT_T))), 0.02],
        [CONT_T, (tt) => bAt('obs', phOf(tt, CONT0, PER2)), 0.05],
      ], t),
    };
    return {
      view: 'front', part: 'legs', HX, CX: (k) => HX[k], P, PER2, repPh: [0.58], payRep: BREAK_T, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 480,
      drawBack() {}, drawFront() {},
      painSpots: (R) => [[R.legs[0][1], -2.6], [R.legs[1][1], -0.54]],
      burst(c, t, so) { const h = so.obs(BREAK_T).hands[0]; sparks(c, [h[0] + 10, h[1] - 10], t - BREAK_T, null, 12); },
      thuds: [[RUN.motiv.end + 0.65, 0.5, 'motiv'], [FALL_HIT, 1.0, 'obs'], [RUN.ego.end + 0.65, 0.5, 'ego'], [CONT_T, 1.0, 'obs']],
      clanks: [],
    };
  }

  // ---------- DESENVOLVIMENTO COM BARRA (de frente; dói nos braços; no fim anilhas maiores e um push press) ----------
  function DESENV() {
    const HX = FRONT_HX, P = { motiv: 0.45, disc: 0.9, ego: 0.65, obs: 0.7 }, N2 = 8, PER2 = 3.1 / N2;
    const PR = (k, t) => (k === 'obs' ? lerp(36, 52, easeOut(seg(t, 18.3, 18.5))) : 36);
    function ohpF(k, u, t, o = {}) {
      const x = HX[k], dip = o.dip || 0, hy = STAND_HY + 22 * dip + (o.dy || 0), shY = hy - (D.torso - 10), tr = o.tr || 0;
      const y = lerp(shY + 8, shY - 110, u) + tr, hx = lerp(54, 60, u);
      return { front: true, x, hipY: hy, nod: -4 * u + (o.nod || 0), hands: [[x - hx, y], [x + hx, y]], ankles: [[x - 24, FLOOR - 17], [x + 24, FLOOR - 17]], prop: [x, y, PR(k, t)] };
    }
    const oU = (ph) => (ph < 0.36 ? easeInOut(ph / 0.36) : ph < 0.46 ? 1 : ph < 0.88 ? 1 - easeInOut((ph - 0.46) / 0.42) : 0);
    const hookU = (t) => (t < 0.85 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.85, 1.5)) : t < 1.7 ? 1 : 1 - easeInOut(seg(t, 1.7, 2.5)));
    const cyc = (k) => (t) => ohpF(k, t < T0 ? hookU(t) : oU(phOf(t, T0, P[k])), t, { dy: t < 0.85 ? 0.5 * breathe(t, HX[k] * 0.01) : 0 });
    const floorBar = (k, t) => [HX[k] + 4, FLOOR - PR(k, t), PR(k, t)];
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, (tt) => withProp(slumpF(x), floorBar(k, tt)), 0.4, easeIn], [sitAt, (tt) => withProp(sitF(x), floorBar(k, tt)), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.35, CONT0 = CONT_T;
    const fin = (t) => {
      if (t < 18.78) return ohpF('obs', 0, t, { dip: easeInOut(seg(t, CLIMB_T, 18.78)) });
      if (t < 19.0) return ohpF('obs', easeOut(seg(t, 18.78, 19.0)), t, { dip: 1 - easeOut(seg(t, 18.78, 18.9)) });
      if (t < 19.12) return ohpF('obs', 1, t, { nod: -6 });
      return ohpF('obs', 1 - easeInOut(seg(t, 19.12, CONT_T)), t);
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => ohpF('disc', 0, tt), 0.3], [RUN.disc.end + 0.4, (tt) => withProp(hipsF(xd), floorBar('disc', tt)), 0.45]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, (tt) => withProp(kneelF(xo, { nod: 10 }), floorBar('obs', tt)), 0.3, easeIn],
        [FALL_HIT, (tt) => withProp(kneelBreath(xo)(tt), floorBar('obs', tt)), 0.1],
        [14.85, () => { const s = landF(xo); return withProp(s, [xo, s.hands[0][1] + 2, 36]); }, 0.35],
        [15.15, (tt) => ohpF('obs', 0, tt), 0.25],
        [REGRAB_T, (tt) => ohpF('obs', oU(phOf(tt, REGRAB_T, PER2)), tt), 0.06],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => ohpF('obs', oU(phOf(tt, CONT0, PER2)), tt), 0.05],
      ], t),
    };
    function bar(c, p, lit) {
      const [x, y, r] = p, L = 128; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - L, y); c.lineTo(x + L, y); c.lineWidth = 10 + 8; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 10; c.strokeStyle = metalC(lit); c.stroke();
      for (const s of [-1, 1]) { const px = x + s * 106; c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(px - 11, y - r, 22, 2 * r, 6); c.fill(); c.stroke(); c.fillStyle = metalC(lit); c.fillRect(px - s * 18 - 4, y - 8, 8, 16); }
    }
    return {
      view: 'front', part: 'arms', HX, CX: (k) => HX[k], P, PER2, repPh: [0.3], payRep: 18.95, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 520,
      drawBack() {},
      drawFront(c, k, t, lv, st) { bar(c, st.prop, litOf(lv)); },
      painSpots: (R) => [[R.arms[0][1], -2.45], [R.arms[1][1], -0.69]],
      burst(c, t, so) { const p = so.obs(BREAK_T).prop; sparks(c, [p[0], p[1]], t - BREAK_T, null, 10); },
      thuds: [[FALL_HIT, 1.0, 'obs'], [6.9, 0.3, 'motiv']],
      clanks: [[RUN.motiv.end + 0.38, 0.7], [FALL_T + 0.3, 1.0], [RUN.ego.end + 0.38, 0.7], [RUN.disc.end + 0.75, 0.3], [18.32, 0.5]],
    };
  }

  // ---------- PUXADA NO PULLEY (de frente, sentada; dói nos braços; no clímax puxa a barra até o peito com tudo) ----------
  function PUXADA() {
    const HX = FRONT_HX, P = { motiv: 0.5, disc: 0.95, ego: 0.72, obs: 0.76 }, N2 = 7, PER2 = 3.1 / N2, HY = FLOOR - 112, SHY = HY - (D.torso - 10), TOP = SHY - 84;
    const ANK = (x) => [[x - 46, FLOOR - 17], [x + 46, FLOOR - 17]];
    function pullF(x, u, o = {}) {
      const y = lerp(TOP, SHY + 6, u) + (o.tr || 0), hx = lerp(92, 80, u);
      return { front: true, x, hipY: HY, nod: (o.nod || 0) - 4 * (1 - u), thighK: 0.55, hands: [[x - hx, y], [x + hx, y]], ankles: ANK(x), prop: [x, y, 1] };
    }
    const slumpS = (x, o = {}) => ({ front: true, x, hipY: HY, torsoK: 0.92, nod: 16 + (o.dn || 0), thighK: 0.55, hands: [[x - 36, HY + 6], [x + 36, HY + 6]], ankles: ANK(x), prop: [x, TOP, 0] });
    const hipsS = (x) => ({ front: true, x, hipY: HY, nod: -3, thighK: 0.55, hands: [[x - 27, HY - 4], [x + 27, HY - 4]], ankles: ANK(x), prop: [x, TOP, 0] });
    const pU = (ph) => (ph < 0.36 ? easeInOut(ph / 0.36) : ph < 0.46 ? 1 : ph < 0.88 ? 1 - easeInOut((ph - 0.46) / 0.42) : 0);
    const hookU = (t) => (t < 0.85 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.85, 1.5)) : t < 1.7 ? 1 : 1 - easeInOut(seg(t, 1.7, 2.5)));
    const cyc = (k) => (t) => pullF(HX[k], t < T0 ? hookU(t) : pU(phOf(t, T0, P[k])));
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => slumpS(x), 0.35, easeIn], [sitAt, () => slumpS(x, { dn: 6 }), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.3, CONT0 = CONT_T;
    const fin = (t) => { const u = t < 18.95 ? easeInOut(seg(t, CLIMB_T, 18.95)) : t < 19.1 ? 1 : 1 - easeInOut(seg(t, 19.1, CONT_T)); return pullF(xo, u, { tr: t < 18.95 ? 2.5 * Math.sin(t * 70) : 0, nod: t > 18.95 && t < 19.15 ? -6 : 0 }); };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => pullF(xd, 0), 0.3], [RUN.disc.end + 0.35, () => hipsS(xd), 0.4]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => slumpS(xo, { dn: 4 }), 0.25, easeIn],
        [FALL_HIT, (tt) => slumpS(xo, { dn: 4 + 2 * Math.sin(tt * 5) }), 0.1],
        [14.85, () => pullF(xo, 0), 0.4],
        [REGRAB_T, (tt) => pullF(xo, pU(phOf(tt, REGRAB_T, PER2))), 0.06],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => pullF(xo, pU(phOf(tt, CONT0, PER2))), 0.05],
      ], t),
    };
    function seat(c, x, lit) {
      c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4;
      c.beginPath(); c.roundRect(x - 8, HY + 20, 16, FLOOR - HY - 28, 4); c.fill(); c.stroke();
      c.beginPath(); c.roundRect(x - 46, FLOOR - 11, 92, 11, 4); c.fill(); c.stroke();
      c.fillStyle = rgb([70, 70, 76], lit); c.beginPath(); c.roundRect(x - 52, HY + 9, 104, 15, 6); c.fill(); c.stroke();
    }
    function bar(c, p, lit) {
      const [x, y] = p; c.lineCap = 'round';
      const g = c.createLinearGradient(0, y, 0, y - 300); g.addColorStop(0, rgb([150, 150, 156], lit)); g.addColorStop(1, rgb([150, 150, 156], lit, 0));
      strokePts(c, [[x, y], [x, y - 300]], 4, g);
      const pts = [[x - 128, y + 16], [x - 108, y], [x + 108, y], [x + 128, y + 16]];
      strokePts(c, pts, 10 + 8, OUT); strokePts(c, pts, 10, metalC(lit));
    }
    return {
      view: 'front', part: 'arms', HX, CX: (k) => HX[k], P, PER2, repPh: [0.3], payRep: 18.95, contT: CONT_T, cont0: CONT0, stateOf,
      cam: { wide: FRONT_CAM.wide, single: { cy: FLOOR - 190, s: 1.55, sy: 845 }, duel: { cy: FLOOR - 190, s: 1.42, sy: 830, bias: 38 } },
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 440,
      drawBack(c, k, t, lv) { seat(c, HX[k], litOf(lv)); },
      drawFront(c, k, t, lv, st) { const lit = litOf(lv); c.fillStyle = rgb([70, 70, 76], lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(HX[k] - 62, HY + 2, 124, 15, 7); c.fill(); c.stroke(); bar(c, st.prop, lit); },
      painSpots: (R) => [[R.arms[0][1], -2.45], [R.arms[1][1], -0.69]],
      burst(c, t, so) { const p = so.obs(BREAK_T).prop; sparks(c, [p[0], p[1]], t - BREAK_T, null, 10); },
      thuds: [[FALL_HIT, 0.5, 'obs']],
      clanks: [[RUN.motiv.end + 0.3, 0.6], [FALL_T + 0.25, 0.9], [RUN.ego.end + 0.3, 0.6], [RUN.disc.end + 0.35, 0.3]],
    };
  }

  // ---------- ESCALADOR (de lado, em prancha; dói nas pernas; no clímax puxa os dois joelhos de uma vez) ----------
  function ESCAL() {
    const HX = { motiv: 175, disc: 465, ego: 755, obs: 1045 }, P = { motiv: 0.38, disc: 0.62, ego: 0.48, obs: 0.5 }, N2 = 10, PER2 = 3.1 / N2;
    function climbSt(k, ph, o = {}) {
      const x = HX[k], pop = o.pop || 0, hip = [x, FLOOR - 90 - 5 * Math.sin(TAU * 2 * ph) - pop], lean = 1.16;
      const foot = (i) => { const f = ((ph + 0.5 * i) % 1 + 1) % 1, d = o.both != null ? o.both : 0.5 - 0.5 * Math.cos(TAU * f); return [lerp(x - 150, x + 20, d), FLOOR - 16 - 26 * d - 0.5 * pop]; };
      return { x: hip[0], hipY: hip[1], lean, head: -0.55, legs: legsTo(hip, foot(0), foot(1)), hands: [[x + 92, FLOOR - 14], [x + 84, FLOOR - 13]], prefF: 'back', prefB: 'back' };
    }
    const prone = (x) => ({ x: x + 10, hipY: FLOOR - 18, lean: 1.5, head: -0.3, legs: legsTo([x + 10, FLOOR - 18], [x - 148, FLOOR - 14], [x - 142, FLOOR - 12]), hands: [[x + 84, FLOOR - 12], [x + 74, FLOOR - 12]], prefF: 'back', prefB: 'back' });
    const cyc = (k) => (t) => climbSt(k, phOf(t < 0.9 ? 0.9 : t, T0, P[k]));
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => prone(x), 0.4, easeIn], [sitAt, () => sitP(x + 20), 0.9]], t); };
    const xo = HX.obs, CONT_T = 19.3, CONT0 = CONT_T;
    const fin = (t) => {
      if (t < 18.85) return climbSt('obs', phOf(t, REGRAB_T, PER2));
      if (t < 19.0) return climbSt('obs', 0, { both: easeOut(seg(t, 18.85, 19.0)), pop: 18 * Math.sin(Math.PI * seg(t, 18.85, 19.15)) });
      return climbSt('obs', 0, { both: 1 - easeInOut(seg(t, 19.0, CONT_T)), pop: 18 * Math.sin(Math.PI * seg(t, 18.85, 19.15)) });
    };
    const kneelO = (tt) => kneelAt(xo + 10, { lean: 1.1, head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9), hands: [[xo + 96, FLOOR - 13], [xo + 86, FLOOR - 13]] });
    const stateOf = {
      motiv: quit('motiv', 6.4), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => standP(HX.disc + 60), 0.5], [RUN.disc.end + 0.55, () => hipsP(HX.disc + 60), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => kneelO(FALL_T), 0.3, easeIn],
        [FALL_HIT, kneelO, 0.1],
        [14.85, () => climbSt('obs', 0, { both: 0 }), 0.4],
        [REGRAB_T, (tt) => climbSt('obs', phOf(tt, REGRAB_T, PER2)), 0.1],
        [18.85, fin, 0.06],
        [CONT_T, (tt) => climbSt('obs', phOf(tt, CONT0, PER2)), 0.12],
      ], t),
    };
    return {
      view: 'side', part: 'legs', HX, CX: (k) => HX[k] - 20, P, PER2, repPh: [0, 0.5], payRep: BREAK_T, contT: CONT_T, cont0: CONT0, stateOf,
      cam: sideCam(590, 0.86, FLOOR - 120, 1.85, FLOOR - 130, 1.5),
      crowdX: [575, 615, 655], crowdSc: 0.85, metaY: FLOOR - 400,
      drawBack() {}, drawFront() {},
      painSpots: kneePain,
      burst(c, t) { sparks(c, [xo + 30, FLOOR - 50], t - BREAK_T, null, 12); },
      thuds: [[RUN.motiv.end + 0.4, 0.5, 'motiv'], [FALL_HIT, 1.0, 'obs'], [RUN.ego.end + 0.4, 0.5, 'ego'], [19.15, 0.7, 'obs']],
      clanks: [],
    };
  }

  // ---------- SPRINT COM PARAQUEDAS (de lado; dói nas pernas; no clímax o paraquedas abre ainda maior e ela acelera) ----------
  function SPRINT() {
    const HX = { motiv: 230, disc: 520, ego: 810, obs: 1100 }, P = { motiv: 0.42, disc: 0.62, ego: 0.52, obs: 0.54 }, N2 = 10, PER2 = 3.1 / N2;
    function runSt(k, ph, o = {}) {
      const x0 = HX[k], sp = o.sprint || 0, hx = x0 + 40, hy = FLOOR - 150 - 7 * Math.abs(Math.sin(TAU * ph)) + 10 * sp, lean = 0.26 + 0.16 * sp;
      const foot = (i) => { const f = ph + 0.5 * i; return [hx - 58 * Math.cos(TAU * f), FLOOR - 15 - 52 * Math.max(0, Math.sin(TAU * f)) * (1 + 0.3 * sp)]; };
      const ar = armRootP(hx, hy, lean), sw = Math.sin(TAU * ph);
      return { x: hx, hipY: hy, lean, head: -0.2, legs: legsTo([hx, hy], foot(0), foot(1)), hands: [[ar[0] + 22 + 36 * sw, ar[1] + 62 - 16 * sw], [ar[0] + 22 - 36 * sw, ar[1] + 62 + 16 * sw]], prefF: 'back', prefB: 'back' };
    }
    const hookPh = (t) => (t < 0.9 ? 0.25 : 0.25 + (t - 0.9) / 0.6);
    const cyc = (k) => (t) => runSt(k, t < T0 ? hookPh(t) : phOf(t, T0, P[k]));
    const quit = (k, sitAt) => { const e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => slumpP(HX[k] + 30), 0.5], [sitAt, () => sitP(HX[k] + 40), 0.8]], t); };
    const xo = HX.obs, CONT_T = 19.0, CONT0 = REGRAB_T;
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => standP(HX.disc + 40), 0.5], [RUN.disc.end + 0.55, () => hipsP(HX.disc + 40), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => kneelAt(xo + 60, { lean: 1.1, head: 0.55, hands: [[xo + 150, FLOOR - 13], [xo + 136, FLOOR - 13]] }), 0.3, easeIn],
        [FALL_HIT, (tt) => kneelAt(xo + 60, { lean: 1.1, head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9), hands: [[xo + 150, FLOOR - 13], [xo + 136, FLOOR - 13]] }), 0.1],
        [14.85, () => standP(xo + 40, { head: -0.1 }), 0.35],
        [REGRAB_T - 0.2, (tt) => runSt('obs', phOf(tt, REGRAB_T, PER2)), 0.3],
        [CLIMB_T, (tt) => runSt('obs', phOf(tt, REGRAB_T, PER2), { sprint: easeOut(seg(tt, CLIMB_T, 18.8)) }), 0.05],
      ], t),
    };
    const running = (k, t) => (k === 'obs' ? !(t > FALL_T && t < REGRAB_T) : t < RUN[k].end);
    const inflOf = (k, t) => {
      if (k !== 'obs') return t < RUN[k].end ? 1 : Math.exp(-(t - RUN[k].end) * 4);
      if (t < FALL_T) return 1; if (t < REGRAB_T) return Math.exp(-(t - FALL_T) * 4);
      return smooth(seg(t, REGRAB_T, REGRAB_T + 0.45));
    };
    const sizeOf = (k, t) => (k === 'obs' ? 1 + 0.45 * easeOut(seg(t, 18.85, 19.0)) : 1);
    function chute(c, k, t, lv, st) {
      const lit = litOf(lv), inf = inflOf(k, t), sz = sizeOf(k, t), hx = HX[k] + 40, fl = 3 * Math.sin(t * 13 + HX[k]) * inf;
      const cx = lerp(hx - 120, hx - 165 - 30 * (sz - 1), inf), cy = lerp(FLOOR - 9, FLOOR - 178 - 20 * (sz - 1), inf) + fl, rv = lerp(8, 52 * sz, inf), rh = lerp(46, 34 * sz, inf);
      const anchor = [st.x - 6, st.hipY - 8];
      c.save(); c.lineCap = 'round';
      c.strokeStyle = rgb([200, 200, 196], lit * 0.8); c.lineWidth = 2.5;
      for (const yy of [cy - rv * 0.92, cy, cy + rv * 0.92]) { c.beginPath(); c.moveTo(cx + 2, yy); c.lineTo(anchor[0], anchor[1]); c.stroke(); }
      c.fillStyle = rgb([168, 168, 172], lit); c.strokeStyle = OUT; c.lineWidth = 4;
      c.beginPath(); c.ellipse(cx, cy, rh, rv, 0, Math.PI / 2, Math.PI * 1.5); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = rgb([110, 110, 116], lit); c.lineWidth = 2.5; for (const f of [0.35, 0.7]) { c.beginPath(); c.ellipse(cx, cy, rh * f, rv, 0, Math.PI / 2, Math.PI * 1.5); c.stroke(); }
      c.fillStyle = rgb([40, 40, 44], lit); c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.ellipse(cx, cy, Math.max(2, rh * 0.16), rv, 0, -Math.PI / 2, Math.PI / 2); c.closePath(); c.fill(); c.stroke();
      c.restore();
      if (running(k, t)) { const off = (t * (k === 'obs' && t > REGRAB_T ? 520 : 340)) % 46; c.fillStyle = rgb([120, 120, 126], lit); for (let xx = hx + 110 - off; xx > hx - 120; xx -= 46) c.fillRect(xx, FLOOR + 5, 16, 3); }
    }
    return {
      view: 'side', part: 'legs', HX, CX: (k) => HX[k] - 20, P, PER2, repPh: [0, 0.5], payRep: BREAK_T, contT: CONT_T, cont0: CONT0, stateOf,
      cam: sideCam(645, 0.86, FLOOR - 190, 1.5, FLOOR - 190, 1.35),
      crowdX: [610, 650], crowdSc: 0.85, metaY: FLOOR - 430,
      drawBack(c, k, t, lv, st) { chute(c, k, t, lv, st); },
      drawFront() {},
      painSpots: kneePain,
      burst(c, t) { sparks(c, [HX.obs + 40 - 195, FLOOR - 198], t - BREAK_T, null, 12); },
      thuds: [[FALL_HIT, 1.0, 'obs']],
      clanks: [],
    };
  }

  // ---------- STEP-UP NO BANCO (de lado; dói nas pernas; no fim sobe num banco mais alto) ----------
  function STEPUP() {
    const HX = { motiv: 150, disc: 445, ego: 740, obs: 1035 }, P = { motiv: 0.7, disc: 1.2, ego: 0.95, obs: 1.0 }, N2 = 5, PER2 = 3.1 / N2;
    const BH = (k, t) => (k === 'obs' ? lerp(70, 120, easeOut(seg(t, 18.3, 18.5))) : 70);
    function stepSt(k, ph, t, o = {}) {
      const x0 = HX[k], top = FLOOR - BH(k, t) - 16;
      const KF = [
        [0.00, x0, FLOOR - 172, 0.03, x0 + 6, FLOOR - 16, x0 - 4, FLOOR - 16],
        [0.15, x0 + 10, FLOOR - 168, 0.25, x0 + 72, top, x0 - 4, FLOOR - 16],
        [0.42, x0 + 66, top - 156, 0.08, x0 + 76, top, x0 + 40, top - 34],
        [0.52, x0 + 70, top - 156, 0.03, x0 + 76, top, x0 + 62, top],
        [0.66, x0 + 30, FLOOR - 170, 0.15, x0 + 76, top, x0 - 4, FLOOR - 16],
        [0.82, x0 + 4, FLOOR - 172, 0.05, x0 + 6, FLOOR - 16, x0 - 4, FLOOR - 16],
        [1.00, x0, FLOOR - 172, 0.03, x0 + 6, FLOOR - 16, x0 - 4, FLOOR - 16],
      ];
      const [, hx, hy, lean, fx, fy0, bx, by0] = kfMix(KF, ph);
      const lf = (a, b, amp) => (ph > a && ph < b ? amp * Math.sin(Math.PI * seg(ph, a, b)) : 0);
      const fy = fy0 - lf(0, 0.15, 40) - lf(0.66, 0.82, 40), by = by0 - lf(0.52, 0.66, 30);
      const ar = armRootP(hx, hy, lean), sw = 12 * Math.sin(TAU * ph), up = o.up || 0;
      const hands = [P2([ar[0] + 10 + sw, ar[1] + 104], [ar[0] + 50, ar[1] - 100], up), P2([ar[0] + 2 - sw, ar[1] + 106], [ar[0] + 40, ar[1] - 102], up)];
      return { x: hx, hipY: hy, lean, head: -0.1 - 0.2 * up, legs: legsTo([hx, hy], [fx, fy], [bx, by]), hands, prefF: up > 0.5 ? 'fwd' : 'down', prefB: up > 0.5 ? 'fwd' : 'down' };
    }
    const hookPh = (t) => (t < 0.6 ? 0 : t < 1.5 ? 0.52 * seg(t, 0.6, 1.5) : t < 2.6 ? lerp(0.52, 1, seg(t, 1.5, 2.6)) : 0);
    const cyc = (k) => (t) => stepSt(k, t < T0 ? hookPh(t) : phOf(t, T0, P[k]), t);
    const sitBox = (k) => { const x0 = HX[k], hip = [x0 + 80, FLOOR - 97]; return { x: hip[0], hipY: hip[1], lean: 0.35, head: 0.5, legs: legsTo(hip, [x0 + 168, FLOOR - 16], [x0 + 158, FLOOR - 15]), hands: [[x0 + 128, FLOOR - 96], [x0 + 118, FLOOR - 94]], prefF: 'down', prefB: 'down' }; };
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => slumpP(x), 0.5], [sitAt, () => sitBox(k), 0.8]], t); };
    const xo = HX.obs, CONT_T = 19.6, CONT0 = CONT_T;
    const fin = (t) => {
      const ph = t < 19.0 ? 0.52 * easeInOut(seg(t, CLIMB_T, 19.0)) : t < 19.2 ? 0.52 : lerp(0.52, 1, seg(t, 19.2, CONT_T));
      const up = t < 18.92 ? 0 : t < 19.0 ? easeOut(seg(t, 18.92, 19.0)) : t < 19.15 ? 1 : 1 - easeInOut(seg(t, 19.15, 19.3));
      return stepSt('obs', ph, t, { up });
    };
    const kneelO = (tt) => kneelAt(xo - 20, { lean: 0.9, head: 0.5 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9), hands: [[xo + 62, FLOOR - 88], [xo + 52, FLOOR - 86]] });
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => stepSt('disc', 0, tt), 0.4], [RUN.disc.end + 0.45, () => hipsP(HX.disc), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => kneelO(FALL_T), 0.3, easeIn],
        [FALL_HIT, kneelO, 0.1],
        [14.85, () => standP(xo), 0.4],
        [REGRAB_T, (tt) => stepSt('obs', phOf(tt, REGRAB_T, PER2), tt), 0.1],
        [CLIMB_T, fin, 0.12],
        [CONT_T, (tt) => stepSt('obs', phOf(tt, CONT0, PER2), tt), 0.05],
      ], t),
    };
    function box(c, x, y, w, h, lit) { c.fillStyle = rgb([92, 92, 98], lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(x, y, w, h, 5); c.fill(); c.stroke(); c.strokeStyle = rgb([62, 62, 68], lit); c.lineWidth = 3; c.beginPath(); c.moveTo(x + 8, y + h / 2); c.lineTo(x + w - 8, y + h / 2); c.stroke(); }
    return {
      view: 'side', part: 'legs', HX, CX: (k) => HX[k] + 50, P, PER2, repPh: [0.4], payRep: 18.95, contT: CONT_T, cont0: CONT0, stateOf,
      cam: { wide: { cx: 645, cy: 960, s: 0.9, sy: 950 }, single: { cy: FLOOR - 235, s: 1.42, sy: 845 }, duel: { cy: FLOOR - 245, s: 1.32, sy: 830, bias: 30 } },
      crowdX: [610, 650, 690], crowdSc: 0.85, metaY: FLOOR - 470,
      drawBack(c, k, t, lv) { const lit = litOf(lv), x = HX[k] + 40, h2 = BH(k, t) - 70; box(c, x, FLOOR - 70, 110, 70, lit); if (h2 > 1) box(c, x + 4, FLOOR - 70 - h2, 102, h2, lit); },
      drawFront() {},
      painSpots: kneePain,
      burst(c, t) { sparks(c, [xo + 75, FLOOR - 140], t - BREAK_T, null, 12); },
      thuds: [[FALL_T + 0.15, 0.5, 'obs'], [FALL_HIT, 1.0, 'obs']],
      clanks: [[18.32, 0.4]],
    };
  }

  // ---------- AGACHAMENTO BÚLGARO (de lado, pé de trás no banco, com halteres; dói nas pernas) ----------
  function BULGARO() {
    const HX = { motiv: 190, disc: 480, ego: 770, obs: 1060 }, P = { motiv: 0.6, disc: 1.05, ego: 0.85, obs: 0.9 }, N2 = 6, PER2 = 3.1 / N2;
    const DR = (k, t) => (k === 'obs' ? lerp(16, 24, easeOut(seg(t, 18.3, 18.5))) : 16);
    function bulgSt(k, d, t, o = {}) {
      const x0 = HX[k], hip = [lerp(x0 + 10, x0 - 5, d), lerp(FLOOR - 160, FLOOR - 100, d) - (o.lift || 0) + (o.tr || 0)], lean = lerp(0.15, 0.27, d);
      const ar = armRootP(hip[0], hip[1], lean), h1 = [ar[0] + 8, ar[1] + 106], h2 = [ar[0], ar[1] + 108];
      return { x: hip[0], hipY: hip[1], lean, head: -0.08, legs: legsTo(hip, [x0 + 60, FLOOR - 16], [x0 - 70, FLOOR - 76]), hands: [h1, h2], prefF: 'down', prefB: 'down', prop: [...h1, ...h2, DR(k, t)] };
    }
    const bD = (ph) => (ph < 0.4 ? easeInOut(ph / 0.4) : ph < 0.5 ? 1 : ph < 0.85 ? 1 - easeInOut((ph - 0.5) / 0.35) : 0);
    const hookD = (t) => (t < 0.85 ? 0 : t < 1.3 ? easeInOut(seg(t, 0.85, 1.3)) : t < 1.5 ? 1 - easeOut(seg(t, 1.3, 1.5)) : 0);
    const cyc = (k) => (t) => bulgSt(k, t < T0 ? hookD(t) : bD(phOf(t, T0, P[k])), t);
    const floorDB = (k, t) => [HX[k] + 34, FLOOR - DR(k, t), HX[k] + 14, FLOOR - DR(k, t), DR(k, t)];
    const sitBench = (k) => { const x0 = HX[k], hip = [x0 - 80, FLOOR - 71]; return { x: hip[0], hipY: hip[1], lean: 0.35, head: 0.5, legs: legsTo(hip, [x0 + 10, FLOOR - 16], [x0, FLOOR - 15]), hands: [[x0 - 30, FLOOR - 74], [x0 - 40, FLOOR - 72]], prefF: 'down', prefB: 'down' }; };
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, (tt) => withProp(slumpP(x + 10), floorDB(k, tt)), 0.5], [sitAt, (tt) => withProp(sitBench(k), floorDB(k, tt)), 0.8]], t); };
    const xo = HX.obs, CONT_T = 19.3, CONT0 = CONT_T;
    const fin = (t) => {
      if (t < 18.85) return bulgSt('obs', 1.08 * easeInOut(seg(t, CLIMB_T, 18.85)), t, { tr: 2.5 * Math.sin(t * 70) });
      if (t < 19.0) return bulgSt('obs', 1.08 * (1 - easeOut(seg(t, 18.85, 19.0))), t, { lift: 10 * easeOut(seg(t, 18.85, 19.0)) });
      return bulgSt('obs', 0, t, { lift: 10 * (1 - easeInOut(seg(t, 19.0, CONT_T))) });
    };
    const kneelO = (tt) => withProp(kneelAt(xo + 20, { lean: 1.0, head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9), hands: [[xo + 118, FLOOR - 13], [xo + 102, FLOOR - 13]] }), floorDB('obs', tt));
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => withProp(standP(HX.disc + 10), floorDB('disc', tt)), 0.5], [RUN.disc.end + 0.55, (tt) => withProp(hipsP(HX.disc + 10), floorDB('disc', tt)), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => kneelO(FALL_T), 0.3, easeIn],
        [FALL_HIT, kneelO, 0.1],
        [14.85, (tt) => withProp(standP(xo + 10, { head: -0.1, lean: 0.3, hands: [[xo + 50, FLOOR - 40], [xo + 32, FLOOR - 36]] }), floorDB('obs', tt)), 0.35],
        [15.15, (tt) => bulgSt('obs', 0, tt), 0.25],
        [REGRAB_T, (tt) => bulgSt('obs', bD(phOf(tt, REGRAB_T, PER2)), tt), 0.06],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => bulgSt('obs', bD(phOf(tt, CONT0, PER2)), tt), 0.05],
      ], t),
    };
    function db(c, x, y, r, lit) { c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke(); c.fillStyle = metalC(lit); c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); }
    function bench(c, x, lit) { c.fillStyle = rgb([92, 92, 98], lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(x - 122, FLOOR - 62, 84, 16, 6); c.fill(); c.stroke(); c.fillStyle = plateC(lit); c.beginPath(); c.roundRect(x - 88, FLOOR - 46, 14, 46, 3); c.fill(); c.stroke(); }
    return {
      view: 'side', part: 'legs', HX, CX: (k) => HX[k] - 20, P, PER2, repPh: [0.62], payRep: 18.95, contT: CONT_T, cont0: CONT0, stateOf,
      cam: { wide: { cx: 605, cy: 960, s: 0.9, sy: 950 }, single: { cy: FLOOR - 190, s: 1.6, sy: 848 }, duel: { cy: FLOOR - 200, s: 1.42, sy: 835, bias: 30 } },
      crowdX: [585, 625], crowdSc: 0.85, metaY: FLOOR - 430,
      drawBack(c, k, t, lv, st) { const lit = litOf(lv); bench(c, HX[k], lit); db(c, st.prop[2], st.prop[3], st.prop[4], lit * 0.8); },
      drawFront(c, k, t, lv, st) { db(c, st.prop[0], st.prop[1], st.prop[4], litOf(lv)); },
      painSpots: kneePain,
      burst(c, t) { sparks(c, [xo + 60, FLOOR - 40], t - BREAK_T, null, 12); },
      thuds: [[FALL_HIT, 1.0, 'obs']],
      clanks: [[FALL_T + 0.3, 0.8], [RUN.motiv.end + 0.4, 0.5], [RUN.ego.end + 0.4, 0.5], [RUN.disc.end + 0.6, 0.3], [18.32, 0.4]],
    };
  }

  // ---------- ELEVAÇÃO DE QUADRIL (hip thrust; de lado, costas no banco, barra no quadril; dói nas pernas) ----------
  function HIPTHRUST() {
    const HX = { motiv: 170, disc: 460, ego: 750, obs: 1040 }, P = { motiv: 0.55, disc: 1.0, ego: 0.8, obs: 0.85 }, N2 = 7, PER2 = 3.1 / N2;
    const RAD = (k, t) => (k === 'obs' ? lerp(38, 52, easeOut(seg(t, 18.3, 18.5))) : 38);
    function htSt(k, u, t, o = {}) {
      const x0 = HX[k], hip = [lerp(x0 + 30, x0 + 40, u), lerp(FLOOR - 42, FLOOR - 112, u) + (o.tr || 0) + (o.dy || 0)], sh = [x0 - 52, FLOOR - 90];
      const lean = Math.atan2(sh[0] - hip[0], -(sh[1] - hip[1])), r = RAD(k, t), bar = [hip[0] + 6, hip[1] - 20 - 0.2 * (r - 38)];
      return { x: hip[0], hipY: hip[1], lean, head: o.head ?? 0.55, legs: legsTo(hip, [x0 + 112, FLOOR - 16], [x0 + 102, FLOOR - 15]), hands: [[bar[0] - 4, bar[1]], [bar[0] - 10, bar[1] + 2]], prefF: 'up', prefB: 'up', prop: [bar[0], bar[1], r] };
    }
    PREF.up = (c) => -c[1] + 0.25 * c[0];
    const hU = (ph) => (ph < 0.35 ? easeInOut(ph / 0.35) : ph < 0.45 ? 1 : ph < 0.85 ? 1 - easeInOut((ph - 0.45) / 0.4) : 0);
    const hookU = (t) => (t < 0.85 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.85, 1.5)) : t < 1.7 ? 1 : 1 - easeInOut(seg(t, 1.7, 2.5)));
    const cyc = (k) => (t) => htSt(k, t < T0 ? hookU(t) : hU(phOf(t, T0, P[k])), t);
    const floorBar = (k, t) => [HX[k] + 150, FLOOR - RAD(k, t), RAD(k, t)];
    const flop = (k, extra) => (t) => withProp(Object.assign(htSt(k, 0, t, { head: 0.9 }), { hands: [[HX[k] + 10, FLOOR - 14], [HX[k] - 4, FLOOR - 12]], prefF: 'down', prefB: 'down' }, extra || {}), floorBar(k, t));
    const quit = (k, sitAt) => { const e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, flop(k), 0.4, easeIn], [sitAt, (tt) => withProp(sitP(HX[k] + 60), floorBar(k, tt)), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.35, CONT0 = CONT_T;
    const fin = (t) => { const u = t < 18.95 ? easeInOut(seg(t, CLIMB_T, 18.95)) : t < 19.1 ? 1 : 1 - easeInOut(seg(t, 19.1, CONT_T)); return htSt('obs', u, t, { tr: t < 18.95 ? 2.5 * Math.sin(t * 70) : 0, head: t > 18.9 && t < 19.15 ? 0.3 : 0.55 }); };
    const crushed = (tt) => htSt('obs', 0, tt, { dy: 16 + 1.5 * Math.sin(tt * 9), head: 0.8 });
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => htSt('disc', 0, tt), 0.3], [RUN.disc.end + 0.4, (tt) => withProp(sitP(xd + 60), floorBar('disc', tt)), 0.6], [RUN.disc.end + 1.0, (tt) => withProp(Object.assign(sitP(xd + 60), { lean: 0.15, head: -0.05, hands: [[xd + 52, FLOOR - 70], [xd + 44, FLOOR - 66]] }), floorBar('disc', tt)), 0.4]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, crushed, 0.25, easeIn],
        [FALL_HIT, crushed, 0.1],
        [14.85, (tt) => htSt('obs', 0, tt), 0.35],
        [REGRAB_T, (tt) => htSt('obs', hU(phOf(tt, REGRAB_T, PER2)), tt), 0.06],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => htSt('obs', hU(phOf(tt, CONT0, PER2)), tt), 0.05],
      ], t),
    };
    function bench(c, x, lit) { c.fillStyle = rgb([92, 92, 98], lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(x - 132, FLOOR - 82, 104, 18, 6); c.fill(); c.stroke(); c.fillStyle = plateC(lit); for (const px of [x - 120, x - 50]) { c.beginPath(); c.roundRect(px, FLOOR - 64, 12, 64, 3); c.fill(); c.stroke(); } }
    return {
      view: 'side', part: 'legs', HX, CX: (k) => HX[k] + 5, P, PER2, repPh: [0.3], payRep: 18.95, contT: CONT_T, cont0: CONT0, stateOf,
      cam: sideCam(610, 0.9, FLOOR - 135, 1.75, FLOOR - 145, 1.45),
      crowdX: [590, 630], crowdSc: 0.85, metaY: FLOOR - 330,
      drawBack(c, k, t, lv) { bench(c, HX[k], litOf(lv)); },
      drawFront(c, k, t, lv, st) {
        const lit = litOf(lv), [x, y, r] = st.prop;
        c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 5; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
        c.strokeStyle = rgb([84, 84, 90], lit); c.lineWidth = 3; c.beginPath(); c.arc(x, y, r * 0.68, 0, TAU); c.stroke();
        c.fillStyle = metalC(lit); c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill(); c.stroke();
      },
      painSpots: kneePain,
      burst(c, t, so) { const p = so.obs(BREAK_T).prop; sparks(c, [p[0], p[1]], t - BREAK_T, null, 10); },
      thuds: [[FALL_T + 0.25, 0.8, 'obs']],
      clanks: [[FALL_T + 0.25, 1.0], [RUN.motiv.end + 0.4, 0.6], [RUN.ego.end + 0.4, 0.6], [RUN.disc.end + 0.45, 0.3], [18.32, 0.5]],
    };
  }

  // ---------- CORDA INFINITA (de frente; mão sobre mão numa corda que não acaba; dói nos braços) ----------
  function CORDAINF() {
    const HX = FRONT_HX, P = { motiv: 0.5, disc: 0.9, ego: 0.7, obs: 0.72 }, N2 = 8, PER2 = 3.1 / N2;
    const SHY = STAND_HY - (D.torso - 10), TOPY = SHY - 100, BOT = STAND_HY - 6;
    function handAt(x, f, s) {   // f: fase da mão (0..0.6 puxa, 0.6..1 volta pelo lado)
      if (f < 0.6) return [x + s * 7, lerp(TOPY, BOT, easeInOut(f / 0.6))];
      const u = (f - 0.6) / 0.4; return [x + s * (7 + 34 * Math.sin(Math.PI * u)), lerp(BOT, TOPY, easeInOut(u))];
    }
    function ropeF(x, ph, o = {}) {
      const dip = o.dip || 0, hy = STAND_HY + 30 * dip, h = o.hands || [handAt(x, ph % 1, -1), handAt(x, (ph + 0.5) % 1, 1)];
      return { front: true, x, hipY: hy, nod: (o.nod || 0) - 5, torsoK: lerp(1, 0.94, dip), hands: h, ankles: [[x - 26, FLOOR - 17], [x + 26, FLOOR - 17]], prop: [o.speed ?? 1] };
    }
    const cyc = (k) => (t) => ropeF(HX[k], phOf(t < 0.6 ? 0.6 : t, T0, P[k]));
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => withProp(slumpF(x), [0]), 0.4, easeIn], [sitAt, () => withProp(sitF(x), [0]), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.3, CONT0 = CONT_T;
    const fin = (t) => {
      if (t < 18.8) { const u = easeInOut(seg(t, CLIMB_T, 18.8)), h0 = ropeF(xo, phOf(CLIMB_T, REGRAB_T, PER2)).hands; return ropeF(xo, 0, { hands: [P2(h0[0], [xo - 7, TOPY - 6], u), P2(h0[1], [xo + 7, TOPY - 24], u)], speed: 1 - u }); }
      const u = easeIn(seg(t, 18.8, 19.0)), back = easeInOut(seg(t, 19.05, CONT_T));
      const top = [[xo - 7, TOPY - 6], [xo + 7, TOPY - 24]], low = [[xo - 7, BOT + 10], [xo + 7, BOT - 8]];
      const tgt = [handAt(xo, 0, -1), handAt(xo, 0.5, 1)];
      return ropeF(xo, 0, { hands: [P2(P2(top[0], low[0], u), tgt[0], back), P2(P2(top[1], low[1], u), tgt[1], back)], dip: u * (1 - back), speed: t < 19.0 ? 3 : 1 });
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => withProp(standF(xd), [0]), 0.35], [RUN.disc.end + 0.4, () => withProp(hipsF(xd), [0]), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => withProp(kneelF(xo, { nod: 10 }), [0]), 0.3, easeIn],
        [FALL_HIT, (tt) => withProp(kneelBreath(xo)(tt), [0]), 0.1],
        [14.85, () => withProp(standF(xo, { nod: -6 }), [0]), 0.35],
        [REGRAB_T, (tt) => ropeF(xo, phOf(tt, REGRAB_T, PER2)), 0.15],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => ropeF(xo, phOf(tt, CONT0, PER2)), 0.05],
      ], t),
    };
    const ropeOff = { motiv: 0, disc: 0, ego: 0, obs: 0 };
    function rope(c, k, t, lv, st) {
      const lit = litOf(lv), x = HX[k], top = TOPY - 260, spd = (k === 'obs' && t > REGRAB_T ? 520 : 300) * (st.prop ? st.prop[0] : 0);
      const g = c.createLinearGradient(0, top, 0, TOPY); g.addColorStop(0, rgb([214, 210, 200], lit, 0)); g.addColorStop(1, rgb([214, 210, 200], lit));
      strokePts(c, [[x, top], [x, FLOOR - 40]], 9, g);
      const off = (t * spd) % 26; c.fillStyle = rgb([120, 118, 112], lit);
      for (let y = TOPY - 40 + off; y < FLOOR - 48; y += 26) c.fillRect(x - 4, y, 8, 3);
    }
    function machine(c, x, lit) { c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(x - 36, FLOOR - 50, 72, 50, 8); c.fill(); c.stroke(); c.fillStyle = metalC(lit); c.beginPath(); c.arc(x, FLOOR - 34, 9, 0, TAU); c.fill(); c.stroke(); }
    return {
      view: 'front', part: 'arms', HX, CX: (k) => HX[k], P, PER2, repPh: [0.05, 0.55], payRep: 18.98, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 470,
      drawBack() {},
      drawFront(c, k, t, lv, st) { rope(c, k, t, lv, st); machine(c, HX[k], litOf(lv)); },
      painSpots: (R) => [[R.sh[0], -2.45], [R.sh[1], -0.69]],
      burst(c, t) { sparks(c, [xo, FLOOR - 56], t - BREAK_T, null, 12); },
      thuds: [[FALL_HIT, 1.0, 'obs'], [6.9, 0.3, 'motiv']],
      clanks: [],
    };
  }

  // ---------- CADEIRA EXTENSORA (de lado, sentada; dói nas pernas; no fim mais peso na alavanca) ----------
  function EXTENSORA() {
    const HX = { motiv: 160, disc: 450, ego: 740, obs: 1030 }, P = { motiv: 0.5, disc: 0.95, ego: 0.75, obs: 0.8 }, N2 = 7, PER2 = 3.1 / N2, HY = FLOOR - 132;
    const RAD = (k, t) => (k === 'obs' ? lerp(30, 44, easeOut(seg(t, 18.3, 18.5))) : 30);
    function extSt(k, u, t, o = {}) {
      const x0 = HX[k], th = lerp(0.12, Math.PI / 2 - 0.06, u) + (o.tr || 0), lean = o.lean ?? -0.12;
      return { x: x0, hipY: HY, lean, head: o.head ?? 0.05, legs: { fT: Math.PI / 2, fS: th, bT: Math.PI / 2 - 0.04, bS: th - 0.05 }, hands: o.hands || [[x0 + 14, HY + 10], [x0 + 4, HY + 12]], prefF: 'down', prefB: 'down', prop: [th, RAD(k, t)] };
    }
    const eU = (ph) => (ph < 0.35 ? easeInOut(ph / 0.35) : ph < 0.45 ? 1 : ph < 0.85 ? 1 - easeInOut((ph - 0.45) / 0.4) : 0);
    const hookU = (t) => (t < 0.85 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.85, 1.5)) : t < 1.7 ? 1 : 1 - easeInOut(seg(t, 1.7, 2.5)));
    const cyc = (k) => (t) => extSt(k, t < T0 ? hookU(t) : eU(phOf(t, T0, P[k])), t);
    const knees = (x0) => [[x0 + 92, HY + 6], [x0 + 84, HY + 8]];
    const slump = (k, dn = 0) => (t) => extSt(k, 0, t, { lean: 0.35 + dn, head: 0.55, hands: knees(HX[k]) });
    const quit = (k, sitAt) => { const e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, slump(k), 0.4, easeIn], [sitAt, slump(k, 0.1), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.35, CONT0 = CONT_T;
    const fin = (t) => { const u = t < 18.95 ? easeInOut(seg(t, CLIMB_T, 18.95)) : t < 19.1 ? 1 : 1 - easeInOut(seg(t, 19.1, CONT_T)); return extSt('obs', u, t, { tr: t < 18.95 ? 0.03 * Math.sin(t * 70) : 0, lean: t > 18.85 && t < 19.15 ? -0.22 : -0.12, head: t > 18.85 && t < 19.15 ? -0.15 : 0.05 }); };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => extSt('disc', 0, tt), 0.3], [RUN.disc.end + 0.35, (tt) => extSt('disc', 0, tt, { lean: -0.05, head: -0.05, hands: knees(xd) }), 0.4]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, (tt) => extSt('obs', 0, tt, { lean: 0.55, head: 0.6, hands: knees(xo) }), 0.25, easeIn],
        [FALL_HIT, (tt) => extSt('obs', 0, tt, { lean: 0.55 + 0.03 * Math.sin(tt * 5), head: 0.6, hands: knees(xo) }), 0.1],
        [14.85, (tt) => extSt('obs', 0, tt), 0.35],
        [REGRAB_T, (tt) => extSt('obs', eU(phOf(tt, REGRAB_T, PER2)), tt), 0.06],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => extSt('obs', eU(phOf(tt, CONT0, PER2)), tt), 0.05],
      ], t),
    };
    function machine(c, k, t, lv, st) {
      const lit = litOf(lv), x0 = HX[k];
      c.fillStyle = rgb([70, 70, 76], lit); c.strokeStyle = OUT; c.lineWidth = 4;
      c.beginPath(); c.roundRect(x0 - 46, HY - 150, 18, 150, 6); c.fill(); c.stroke();
      c.beginPath(); c.roundRect(x0 - 40, HY + 10, 120, 16, 6); c.fill(); c.stroke();
      c.fillStyle = plateC(lit); c.beginPath(); c.roundRect(x0 + 2, HY + 26, 16, FLOOR - HY - 30, 4); c.fill(); c.stroke();
      c.beginPath(); c.roundRect(x0 - 40, FLOOR - 11, 120, 11, 4); c.fill(); c.stroke();
    }
    function lever(c, k, t, lv, st) {
      const lit = litOf(lv), x0 = HX[k], th = st.prop ? st.prop[0] : 0.12, r = st.prop ? st.prop[1] : 30, kn = [x0 + 82, HY], pad = [kn[0] + Math.sin(th) * 88, kn[1] + Math.cos(th) * 88];
      const back = [kn[0] - Math.sin(th) * 40, kn[1] - Math.cos(th) * 40];
      strokePts(c, [back, pad], 9 + 8, OUT); strokePts(c, [back, pad], 9, metalC(lit));
      c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.arc(back[0], back[1], r * 0.6, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = metalC(lit); c.beginPath(); c.arc(kn[0], kn[1], 7, 0, TAU); c.fill(); c.stroke();
    }
    function pad(c, k, t, lv, st) { const lit = litOf(lv), th = st.prop ? st.prop[0] : 0.12, p = [HX[k] + 82 + Math.sin(th) * 88, HY + Math.cos(th) * 88]; c.fillStyle = rgb([70, 70, 76], lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.arc(p[0], p[1], 15, 0, TAU); c.fill(); c.stroke(); }
    return {
      view: 'side', part: 'legs', HX, CX: (k) => HX[k] + 60, P, PER2, repPh: [0.3], payRep: 18.95, contT: CONT_T, cont0: CONT0, stateOf,
      cam: { wide: { cx: 655, cy: 960, s: 0.88, sy: 950 }, single: { cy: FLOOR - 180, s: 1.6, sy: 848 }, duel: { cy: FLOOR - 190, s: 1.42, sy: 835, bias: 30 } },
      crowdX: [645, 680], crowdSc: 0.85, metaY: FLOOR - 430,
      drawBack(c, k, t, lv, st) { machine(c, k, t, lv, st); lever(c, k, t, lv, st); },
      drawFront(c, k, t, lv, st) { pad(c, k, t, lv, st); },
      painSpots: kneePain,
      burst(c, t, so) { const th = so.obs(BREAK_T).prop[0]; sparks(c, [HX.obs + 82 + Math.sin(th) * 88, HY + Math.cos(th) * 88], t - BREAK_T, null, 10); },
      thuds: [],
      clanks: [[FALL_T + 0.2, 0.8], [RUN.motiv.end + 0.3, 0.5], [RUN.ego.end + 0.3, 0.5], [RUN.disc.end + 0.3, 0.3], [18.32, 0.5]],
    };
  }

  // ---------- MESA FLEXORA (de lado, deitada de bruços; dói nas pernas; no fim mais peso) ----------
  function FLEXORA() {
    const HX = { motiv: 150, disc: 470, ego: 790, obs: 1110 }, P = { motiv: 0.5, disc: 0.95, ego: 0.75, obs: 0.8 }, N2 = 7, PER2 = 3.1 / N2, HY = FLOOR - 94;
    const RAD = (k, t) => (k === 'obs' ? lerp(28, 42, easeOut(seg(t, 18.3, 18.5))) : 28);
    function curlSt(k, u, t, o = {}) {
      const x0 = HX[k], fS = -Math.PI / 2 - u * (Math.PI / 2 + 0.7) + (o.tr || 0), lean = 1.42;
      return { x: x0, hipY: HY, lean, head: o.head ?? -0.35, legs: { fT: -Math.PI / 2, fS, bT: -Math.PI / 2 + 0.03, bS: fS + 0.05 }, hands: o.hands || [[x0 + 128, FLOOR - 58], [x0 + 118, FLOOR - 56]], prefF: 'down', prefB: 'down', prop: [fS, RAD(k, t)] };
    }
    const cU = (ph) => (ph < 0.36 ? easeInOut(ph / 0.36) : ph < 0.46 ? 1 : ph < 0.86 ? 1 - easeInOut((ph - 0.46) / 0.4) : 0);
    const hookU = (t) => (t < 0.85 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.85, 1.5)) : t < 1.7 ? 1 : 1 - easeInOut(seg(t, 1.7, 2.5)));
    const cyc = (k) => (t) => curlSt(k, t < T0 ? hookU(t) : cU(phOf(t, T0, P[k])), t);
    const flat = (k, o = {}) => (t) => curlSt(k, 0, t, Object.assign({ head: 0.45, hands: [[HX[k] + 120, FLOOR - 30], [HX[k] + 110, FLOOR - 28]] }, o));
    const quit = (k, sitAt) => { const e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, flat(k), 0.4, easeIn], [sitAt, flat(k, { head: 0.55 }), 0.6]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.35, CONT0 = CONT_T;
    const fin = (t) => { const u = t < 18.95 ? easeInOut(seg(t, CLIMB_T, 18.95)) : t < 19.1 ? 1 : 1 - easeInOut(seg(t, 19.1, CONT_T)); return curlSt('obs', u, t, { tr: t < 18.95 ? 0.03 * Math.sin(t * 70) : 0, head: t > 18.9 && t < 19.15 ? -0.6 : -0.35 }); };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => curlSt('disc', 0, tt), 0.3], [RUN.disc.end + 0.35, (tt) => curlSt('disc', 0, tt, { head: -0.1, hands: [[xd + 150, FLOOR - 128], [xd + 140, FLOOR - 126]] }), 0.45]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, flat('obs'), 0.25, easeIn],
        [FALL_HIT, (tt) => curlSt('obs', 0.06 + 0.04 * Math.sin(tt * 5), tt, { head: 0.5, hands: [[xo + 120, FLOOR - 30], [xo + 110, FLOOR - 28]] }), 0.1],
        [14.85, (tt) => curlSt('obs', 0, tt), 0.35],
        [REGRAB_T, (tt) => curlSt('obs', cU(phOf(tt, REGRAB_T, PER2)), tt), 0.06],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => curlSt('obs', cU(phOf(tt, CONT0, PER2)), tt), 0.05],
      ], t),
    };
    function bench(c, x0, lit) {
      c.fillStyle = rgb([70, 70, 76], lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(x0 - 66, FLOOR - 82, 220, 16, 6); c.fill(); c.stroke();
      c.fillStyle = plateC(lit); for (const px of [x0 - 40, x0 + 120]) { c.beginPath(); c.roundRect(px, FLOOR - 66, 14, 66, 3); c.fill(); c.stroke(); }
    }
    function lever(c, k, lv, st) {
      const lit = litOf(lv), x0 = HX[k], fS = st.prop ? st.prop[0] : -Math.PI / 2, r = st.prop ? st.prop[1] : 28, kn = [x0 - 82, HY + 6];
      const pad = [kn[0] + Math.sin(fS) * 86, kn[1] + Math.cos(fS) * 86 + 12], back = [kn[0] - Math.sin(fS) * 34, kn[1] - Math.cos(fS) * 34 + 20];
      strokePts(c, [back, [pad[0], pad[1] - 4]], 8 + 8, OUT); strokePts(c, [back, [pad[0], pad[1] - 4]], 8, metalC(lit));
      c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.arc(back[0], back[1], r * 0.7, 0, TAU); c.fill(); c.stroke();
      return pad;
    }
    return {
      view: 'side', part: 'legs', HX, CX: (k) => HX[k], P, PER2, repPh: [0.3], payRep: 18.95, contT: CONT_T, cont0: CONT0, stateOf,
      cam: sideCam(635, 0.82, FLOOR - 120, 1.65, FLOOR - 130, 1.42),
      crowdX: [600, 640, 680], crowdSc: 0.85, metaY: FLOOR - 300,
      drawBack(c, k, t, lv, st) { bench(c, HX[k], litOf(lv)); lever(c, k, lv, st); },
      drawFront(c, k, t, lv, st) { const lit = litOf(lv), fS = st.prop ? st.prop[0] : -Math.PI / 2, kn = [HX[k] - 82, HY + 6], p = [kn[0] + Math.sin(fS) * 70, kn[1] + Math.cos(fS) * 70 + 14]; c.fillStyle = rgb([70, 70, 76], lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.arc(p[0], p[1], 13, 0, TAU); c.fill(); c.stroke(); },
      painSpots: (R) => [[R.legF[1], -1.6], [R.legB[1], -2.2]],
      burst(c, t, so) { const fS = so.obs(BREAK_T).prop[0]; sparks(c, [HX.obs - 82 + Math.sin(fS) * 78, HY + Math.cos(fS) * 78], t - BREAK_T, null, 10); },
      thuds: [],
      clanks: [[FALL_T + 0.2, 0.8], [RUN.motiv.end + 0.3, 0.5], [RUN.ego.end + 0.3, 0.5], [RUN.disc.end + 0.3, 0.3], [18.32, 0.5]],
    };
  }

  // ---------- REMADA NO TRX (de lado, corpo inclinado para trás; dói nos braços) ----------
  function TRX() {
    const HX = { motiv: 150, disc: 440, ego: 730, obs: 1020 }, P = { motiv: 0.55, disc: 1.0, ego: 0.8, obs: 0.85 }, N2 = 7, PER2 = 3.1 / N2;
    function trxSt(k, u, o = {}) {
      const x0 = HX[k], th = lerp(0.75, 0.33, u) + (o.dth || 0), an = [x0 + 120, FLOOR - 16];
      const hip = [an[0] - 158 * Math.sin(th), an[1] - 158 * Math.cos(th)], lean = -th, ar = armRootP(hip[0], hip[1], lean);
      const far = [ar[0] + 112 * 0.42, ar[1] - 112 * 0.9], near = [ar[0] + 30, ar[1] + 22], h = P2(far, near, u);
      h[1] += o.tr || 0;
      return { x: hip[0], hipY: hip[1], lean, head: 0.15 - 0.25 * u, legs: legsTo(hip, an, [an[0] - 8, an[1] + 1]), hands: [h, [h[0] - 6, h[1] + 3]], prefF: 'back', prefB: 'back', prop: [h[0], h[1], 1] };
    }
    const tU = (ph) => (ph < 0.36 ? easeInOut(ph / 0.36) : ph < 0.46 ? 1 : ph < 0.86 ? 1 - easeInOut((ph - 0.46) / 0.4) : 0);
    const hookU = (t) => (t < 0.85 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.85, 1.5)) : t < 1.7 ? 1 : 1 - easeInOut(seg(t, 1.7, 2.5)));
    const cyc = (k) => (t) => trxSt(k, t < T0 ? hookU(t) : tU(phOf(t, T0, P[k])));
    const hang = (k) => [HX[k] + 70, FLOOR - 330, 0];
    const quit = (k, sitAt) => { const x = HX[k] + 90, e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => withProp(standP(x, { lean: 0.2, head: 0.3 }), hang(k)), 0.5], [e + 0.5, () => withProp(slumpP(x), hang(k)), 0.4], [sitAt, () => withProp(sitP(x), hang(k)), 0.8]], t); };
    const xo = HX.obs, CONT_T = 19.35, CONT0 = CONT_T;
    const fin = (t) => { const u = t < 18.95 ? easeInOut(seg(t, CLIMB_T, 18.95)) : t < 19.1 ? 1 : 1 - easeInOut(seg(t, 19.1, CONT_T)); return trxSt('obs', u, { tr: t < 18.95 ? 2.5 * Math.sin(t * 70) : 0, dth: t > 18.9 && t < 19.15 ? -0.06 : 0 }); };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => withProp(standP(HX.disc + 90), hang('disc')), 0.5], [RUN.disc.end + 0.55, () => withProp(hipsP(HX.disc + 90), hang('disc')), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => withProp(sitP(xo + 60), hang('obs')), 0.3, easeIn],
        [FALL_HIT, (tt) => withProp(Object.assign(sitP(xo + 60), { head: 0.75 + 0.04 * Math.sin(tt * 5), hipY: FLOOR - 17 + 1.5 * Math.sin(tt * 9) }), hang('obs')), 0.1],
        [14.85, () => withProp(standP(xo + 100, { head: -0.1 }), hang('obs')), 0.35],
        [15.1, () => trxSt('obs', 0), 0.28],
        [REGRAB_T, (tt) => trxSt('obs', tU(phOf(tt, REGRAB_T, PER2))), 0.06],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => trxSt('obs', tU(phOf(tt, CONT0, PER2))), 0.05],
      ], t),
    };
    function strap(c, k, lv, st) {
      const lit = litOf(lv), p = st.prop || hang(k), top = [HX[k] + 70, FLOOR - 720], dx = top[0] - p[0], dy = top[1] - p[1], dl = Math.hypot(dx, dy), end = [p[0] + dx / dl * 320, p[1] + dy / dl * 320];
      const g = c.createLinearGradient(p[0], p[1], end[0], end[1]); g.addColorStop(0, rgb([170, 170, 176], lit)); g.addColorStop(1, rgb([170, 170, 176], lit, 0));
      strokePts(c, [p, end], 7, g);
      c.fillStyle = metalC(lit); c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.roundRect(p[0] - 6, p[1] - 12, 12, 24, 4); c.fill(); c.stroke();
    }
    return {
      view: 'side', part: 'arms', HX, CX: (k) => HX[k] + 25, P, PER2, repPh: [0.3], payRep: 18.95, contT: CONT_T, cont0: CONT0, stateOf,
      cam: { wide: { cx: 610, cy: 960, s: 0.9, sy: 950 }, single: { cy: FLOOR - 200, s: 1.5, sy: 848 }, duel: { cy: FLOOR - 210, s: 1.38, sy: 835, bias: 30 } },
      crowdX: [620, 660], crowdSc: 0.85, metaY: FLOOR - 450,
      drawBack(c, k, t, lv, st) { strap(c, k, lv, st); },
      drawFront() {},
      painSpots: (R) => [[R.armF[1], -1.9], [R.armB[1], -2.6]],
      burst(c, t, so) { const p = so.obs(BREAK_T).prop; sparks(c, [p[0], p[1]], t - BREAK_T, null, 10); },
      thuds: [[FALL_T + 0.3, 1.0, 'obs'], [RUN.motiv.end + 0.95, 0.3, 'motiv']],
      clanks: [],
    };
  }

  // ---------- AGACHAMENTO SUMÔ COM KETTLEBELL (de frente; dói nas pernas; no fim kettlebell maior e um saltinho) ----------
  function SUMO() {
    const HX = FRONT_HX, P = { motiv: 0.55, disc: 1.0, ego: 0.8, obs: 0.85 }, N2 = 6, PER2 = 3.1 / N2;
    const KR = (k, t) => (k === 'obs' ? lerp(24, 34, easeOut(seg(t, 18.3, 18.5))) : 24);
    function sumoF(k, d, t, o = {}) {
      const x = HX[k], air = o.air || 0, hy = lerp(STAND_HY + 10, FLOOR - 100, d) - air + (o.tr || 0), shY = hy - (D.torso - 10);
      const hd = [[x - 8, shY + 110], [x + 8, shY + 110]];
      return { front: true, x, hipY: hy, nod: 6 * d + (o.nod || 0), torsoK: lerp(1, 0.95, d), hands: hd, ankles: [[x - 70, FLOOR - 17 - air], [x + 70, FLOOR - 17 - air]], feetDown: air > 3, prop: [x, shY + 110, KR(k, t)] };
    }
    const sD = (ph) => (ph < 0.42 ? easeInOut(ph / 0.42) : ph < 0.5 ? 1 : ph < 0.85 ? 1 - easeInOut((ph - 0.5) / 0.35) : 0);
    const hookD = (t) => (t < 0.85 ? 0 : t < 1.3 ? easeInOut(seg(t, 0.85, 1.3)) : t < 1.5 ? 1 - easeOut(seg(t, 1.3, 1.5)) : 0);
    const cyc = (k) => (t) => sumoF(k, t < T0 ? hookD(t) : sD(phOf(t, T0, P[k])), t);
    const floorKB = (k, t) => [HX[k], FLOOR - KR(k, t) - 36, KR(k, t)];
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, (tt) => withProp(slumpF(x), floorKB(k, tt)), 0.4, easeIn], [sitAt, (tt) => withProp(sitF(x), floorKB(k, tt)), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.35, CONT0 = CONT_T;
    const fin = (t) => {
      if (t < 18.85) return sumoF('obs', 1.08 * easeInOut(seg(t, CLIMB_T, 18.85)), t, { tr: 2.5 * Math.sin(t * 70) });
      const air = Math.abs(t - 19.0) < 0.12 ? 34 * (1 - ((t - 19.0) / 0.12) ** 2) : 0;
      if (t < 19.0) return sumoF('obs', 1.08 * (1 - easeOut(seg(t, 18.85, 18.97))), t, { air, nod: -6 });
      return sumoF('obs', 0, t, { air });
    };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => sumoF('disc', 0.6, tt), 0.35], [RUN.disc.end + 0.4, (tt) => withProp(hipsF(xd), floorKB('disc', tt)), 0.45]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, (tt) => withProp(kneelF(xo, { nod: 10 }), floorKB('obs', tt)), 0.3, easeIn],
        [FALL_HIT, (tt) => withProp(kneelBreath(xo)(tt), floorKB('obs', tt)), 0.1],
        [14.85, (tt) => withProp(standF(xo, { nod: -6 }), floorKB('obs', tt)), 0.3],
        [15.05, (tt) => sumoF('obs', 0.8, tt), 0.25],
        [REGRAB_T, (tt) => sumoF('obs', sD(phOf(tt, REGRAB_T, PER2)), tt), 0.12],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => sumoF('obs', sD(phOf(tt, CONT0, PER2)), tt), 0.05],
      ], t),
    };
    function kb(c, p, lit) {
      const [x, y, r] = p, cy = y + 6 + r * 1.05;
      c.strokeStyle = OUT; c.lineWidth = 8 + 8; c.beginPath(); c.arc(x, cy - r * 0.55, r * 0.62, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
      c.strokeStyle = metalC(lit); c.lineWidth = 8; c.stroke();
      c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.arc(x, cy, r, 0, TAU); c.fill(); c.stroke();
    }
    return {
      view: 'front', part: 'legs', HX, CX: (k) => HX[k], P, PER2, repPh: [0.62], payRep: 18.97, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 470,
      drawBack() {},
      drawFront(c, k, t, lv, st) { kb(c, st.prop, litOf(lv)); },
      painSpots: (R) => [[R.legs[0][1], -2.6], [R.legs[1][1], -0.54]],
      burst(c, t, so) { const p = so.obs(BREAK_T).prop; sparks(c, [p[0], p[1] + 6 + p[2]], t - BREAK_T, null, 10); },
      thuds: [[FALL_HIT, 1.0, 'obs'], [19.12, 0.8, 'obs'], [6.9, 0.3, 'motiv']],
      clanks: [[RUN.motiv.end + 0.38, 0.6], [FALL_T + 0.3, 0.9], [RUN.ego.end + 0.38, 0.6], [RUN.disc.end + 0.8, 0.3]],
    };
  }

  // ---------- ELEVAÇÃO DE PERNAS PENDURADA (de lado, na barra; dói no abdômen; no clímax leva o pé até a barra) ----------
  function PENDURADA() {
    const HX = { motiv: 150, disc: 445, ego: 740, obs: 1035 }, P = { motiv: 0.55, disc: 1.0, ego: 0.8, obs: 0.85 }, N2 = 7, PER2 = 3.1 / N2, BY = FLOOR - 400;
    function hangSt(k, u, o = {}) {
      const x0 = HX[k], hands = [x0 + 10, BY + 6], lean = -0.16 * Math.min(u, 1) + (o.sw || 0), ar = [hands[0] - 2, hands[1] + 110];
      const hip = [ar[0] - Math.sin(lean) * (D.torso - 12), ar[1] + Math.cos(lean) * (D.torso - 12)], a = u * Math.PI / 2 + (o.tr || 0);
      return { x: hip[0], hipY: hip[1], lean, head: 0.12 * u, legs: { fT: a, fS: a, bT: a - 0.04, bS: a - 0.04 }, hands: [hands, [hands[0] - 6, hands[1] + 2]], prefF: 'back', prefB: 'back' };
    }
    const lU = (ph) => (ph < 0.36 ? easeInOut(ph / 0.36) : ph < 0.46 ? 1 : ph < 0.86 ? 1 - easeInOut((ph - 0.46) / 0.4) : 0);
    const hookU = (t) => (t < 0.85 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.85, 1.5)) : t < 1.7 ? 1 : 1 - easeInOut(seg(t, 1.7, 2.5)));
    const cyc = (k) => (t) => hangSt(k, t < T0 ? hookU(t) : lU(phOf(t, T0, P[k])), { sw: 0.02 * Math.sin(t * 2.3 + HX[k]) });
    const quit = (k, sitAt) => { const x = HX[k] + 6, e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, () => standP(x, { lean: 0.15, head: 0.3 }), 0.3, easeIn], [e + 0.4, () => slumpP(x), 0.4], [sitAt, () => sitP(x + 20), 0.8]], t); };
    const xo = HX.obs, CONT_T = 19.4, CONT0 = CONT_T;
    const fin = (t) => { const u = t < 18.95 ? 1.62 * easeInOut(seg(t, CLIMB_T, 18.95)) : t < 19.1 ? 1.62 : 1.62 * (1 - easeInOut(seg(t, 19.1, CONT_T))); return hangSt('obs', u, { tr: t < 18.95 ? 0.03 * Math.sin(t * 70) : 0 }); };
    const kneelO = (tt) => kneelAt(xo + 10, { lean: 1.0, head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9), hands: [[xo + 100, FLOOR - 13], [xo + 86, FLOOR - 13]] });
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => standP(HX.disc + 6), 0.35], [RUN.disc.end + 0.45, () => hipsP(HX.disc + 6), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, () => kneelO(FALL_T), 0.3, easeIn],
        [FALL_HIT, kneelO, 0.1],
        [14.85, () => standP(xo + 6, { head: -0.2 }), 0.3],
        [15.1, () => hangSt('obs', 0), 0.25],
        [REGRAB_T, (tt) => hangSt('obs', lU(phOf(tt, REGRAB_T, PER2))), 0.06],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => hangSt('obs', lU(phOf(tt, CONT0, PER2))), 0.05],
      ], t),
    };
    function station(c, x0, lit) {
      c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4;
      c.beginPath(); c.roundRect(x0 + 112, BY - 14, 16, FLOOR - BY + 14, 4); c.fill(); c.stroke();
      c.beginPath(); c.roundRect(x0 + 96, FLOOR - 11, 48, 11, 4); c.fill(); c.stroke();
      strokePts(c, [[x0 + 10, BY], [x0 + 120, BY]], 10 + 8, OUT); strokePts(c, [[x0 + 10, BY], [x0 + 120, BY]], 10, metalC(lit));
      c.fillStyle = metalC(lit); c.beginPath(); c.arc(x0 + 10, BY, 9, 0, TAU); c.fill(); c.stroke();
    }
    return {
      view: 'side', part: 'core', HX, CX: (k) => HX[k] + 60, P, PER2, repPh: [0.3], payRep: 18.95, contT: CONT_T, cont0: CONT0, stateOf,
      cam: { wide: { cx: 650, cy: 960, s: 0.9, sy: 950 }, single: { cy: FLOOR - 230, s: 1.45, sy: 845 }, duel: { cy: FLOOR - 240, s: 1.35, sy: 830, bias: 30 } },
      crowdX: [600, 640, 680], crowdSc: 0.85, metaY: FLOOR - 480,
      drawBack(c, k, t, lv) { station(c, HX[k], litOf(lv)); },
      drawFront() {},
      painSpots: (R) => { const m = P2(R.hip, R.sh, 0.45), a = Math.atan2(R.sh[1] - R.hip[1], R.sh[0] - R.hip[0]) + Math.PI / 2; return [[m, a]]; },
      burst(c, t) { sparks(c, [xo + 40, BY + 10], t - BREAK_T, null, 12); },
      thuds: [[RUN.motiv.end + 0.3, 0.5, 'motiv'], [FALL_HIT, 1.0, 'obs'], [RUN.ego.end + 0.3, 0.5, 'ego'], [RUN.disc.end + 0.35, 0.3, 'disc']],
      clanks: [],
    };
  }

  // ---------- ARRANCO OLÍMPICO (de frente; do chão para cima da cabeça num movimento; dói nas pernas) ----------
  function ARRANCO() {
    const HX = FRONT_HX, P = { motiv: 0.85, disc: 1.45, ego: 1.15, obs: 1.2 }, N2 = 4, PER2 = 3.1 / N2;
    const PR = (k, t) => (k === 'obs' ? lerp(38, 52, easeOut(seg(t, 18.3, 18.5))) : 38);
    const KP = (x) => {
      const P0 = { front: true, x, hipY: FLOOR - 110, torsoK: 0.8, nod: 14, hands: [[x - 95, FLOOR - 40], [x + 95, FLOOR - 40]], ankles: [[x - 48, FLOOR - 17], [x + 48, FLOOR - 17]] };
      const P1 = { front: true, x, hipY: STAND_HY - 6, hands: [[x - 95, STAND_HY - 8], [x + 95, STAND_HY - 8]], ankles: [[x - 40, FLOOR - 23], [x + 40, FLOOR - 23]], feetDown: true };
      const P2 = { front: true, x, hipY: STAND_HY - 10, nod: -4, hands: [[x - 92, STAND_HY - 90], [x + 92, STAND_HY - 90]], ankles: [[x - 40, FLOOR - 25], [x + 40, FLOOR - 25]], feetDown: true };
      const P3 = { front: true, x, hipY: FLOOR - 112, torsoK: 0.95, nod: 4, hands: [[x - 100, FLOOR - 280], [x + 100, FLOOR - 280]], ankles: [[x - 52, FLOOR - 17], [x + 52, FLOOR - 17]] };
      const P4 = { front: true, x, hipY: STAND_HY, nod: -2, hands: [[x - 100, STAND_HY - 170], [x + 100, STAND_HY - 170]], ankles: [[x - 34, FLOOR - 17], [x + 34, FLOOR - 17]] };
      const P5 = { front: true, x, hipY: STAND_HY, hands: [[x - 95, STAND_HY - 6], [x + 95, STAND_HY - 6]], ankles: [[x - 34, FLOOR - 17], [x + 34, FLOOR - 17]] };
      return [[0, P0], [0.25, P1], [0.38, P2], [0.5, P3], [0.72, P4], [0.86, P5], [1, P0]];
    };
    const kps = { motiv: KP(HX.motiv), disc: KP(HX.disc), ego: KP(HX.ego), obs: KP(HX.obs) };
    function snAt(k, ph, t, o = {}) {
      const K = kps[k]; let i = 0; while (i < K.length - 2 && ph >= K[i + 1][0]) i++;
      const A = K[i], B = K[i + 1], v = seg(ph, A[0], B[0]), s = mixF(A[1], B[1], i === 2 ? easeIn(v) : easeInOut(v));
      if (o.tr) { s.hands = s.hands.map((h) => [h[0], h[1] + o.tr]); }
      return withProp(s, [HX[k], s.hands[0][1], PR(k, t)]);
    }
    const hookPh = (t) => (t < 0.5 ? 0 : t < 1.5 ? 0.5 * seg(t, 0.5, 1.5) : t < 2.9 ? lerp(0.5, 1, seg(t, 1.5, 2.9)) : 0);
    const cyc = (k) => (t) => snAt(k, t < T0 ? hookPh(t) : phOf(t, T0, P[k]), t);
    const floorBar = (k, t) => [HX[k], FLOOR - PR(k, t), PR(k, t)];
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, (tt) => withProp(slumpF(x), floorBar(k, tt)), 0.45, easeIn], [sitAt, (tt) => withProp(sitF(x), floorBar(k, tt)), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.45, CONT0 = CONT_T - 0.72 * PER2;
    const fin = (t) => (t < 19.0 ? snAt('obs', 0.5 * easeInOut(seg(t, CLIMB_T, 19.0)), t) : snAt('obs', lerp(0.5, 0.72, easeInOut(seg(t, 19.05, CONT_T))), t, { tr: t < 19.25 ? 3 * Math.sin(t * 60) * (1 - seg(t, 19.0, 19.25)) : 0 }));
    const stateOf = {
      motiv: quit('motiv', 6.4), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => withProp(standF(xd), floorBar('disc', tt)), 0.45], [RUN.disc.end + 0.5, (tt) => withProp(hipsF(xd), floorBar('disc', tt)), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, (tt) => withProp(kneelF(xo, { nod: 10 }), floorBar('obs', tt)), 0.3, easeIn],
        [FALL_HIT, (tt) => withProp(kneelBreath(xo)(tt), floorBar('obs', tt)), 0.1],
        [14.85, (tt) => withProp(standF(xo, { nod: -6 }), floorBar('obs', tt)), 0.3],
        [15.1, (tt) => snAt('obs', 0, tt), 0.28],
        [REGRAB_T, (tt) => snAt('obs', phOf(tt, REGRAB_T, PER2), tt), 0.06],
        [CLIMB_T, fin, 0.1],
        [CONT_T, (tt) => snAt('obs', phOf(tt, CONT0, PER2), tt), 0.05],
      ], t),
    };
    function bar(c, p, lit) {
      const [x, y, r] = p, L = 140; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - L, y); c.lineTo(x + L, y); c.lineWidth = 10 + 8; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 10; c.strokeStyle = metalC(lit); c.stroke();
      for (const s of [-1, 1]) { const px = x + s * 120; c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(px - 11, y - r, 22, 2 * r, 6); c.fill(); c.stroke(); }
    }
    return {
      view: 'front', part: 'legs', HX, CX: (k) => HX[k], P, PER2, repPh: [0.5], payRep: 19.0, contT: CONT_T, cont0: CONT0, stateOf, cam: FRONT_CAM,
      crowdX: [632, 690, 748], crowdSc: 0.85, metaY: FLOOR - 520,
      drawBack() {},
      drawFront(c, k, t, lv, st) { bar(c, st.prop, litOf(lv)); },
      painSpots: (R) => [[R.legs[0][1], -2.6], [R.legs[1][1], -0.54]],
      burst(c, t, so) { const p = so.obs(BREAK_T).prop; sparks(c, [p[0], p[1] - 20], t - BREAK_T, null, 12); },
      thuds: [[FALL_HIT, 1.0, 'obs'], [6.9, 0.3, 'motiv']],
      clanks: [[RUN.motiv.end + 0.45, 0.8], [FALL_T + 0.3, 1.0], [RUN.ego.end + 0.45, 0.8], [RUN.disc.end + 0.45, 0.4], [18.32, 0.5]],
    };
  }

  // ---------- REMADA SENTADA NO CABO (de lado; dói nos braços; no clímax a pilha de peso bate no topo) ----------
  function REMCABO() {
    const HX = { motiv: 110, disc: 400, ego: 690, obs: 980 }, P = { motiv: 0.55, disc: 1.0, ego: 0.8, obs: 0.85 }, N2 = 7, PER2 = 3.1 / N2, HY = FLOOR - 62;
    function rowSt(k, u, o = {}) {
      const x0 = HX[k], lean = lerp(0.35, -0.1, u) + (o.dl || 0), ar = armRootP(x0, HY, lean);
      const h = P2([ar[0] + 110, ar[1] + 14], [ar[0] + 34, ar[1] + 52], u); h[1] += o.tr || 0;
      return { x: x0, hipY: HY, lean, head: o.head ?? -0.05, legs: legsTo([x0, HY], [x0 + 152, FLOOR - 58], [x0 + 146, FLOOR - 56]), hands: o.hands || [h, [h[0] - 5, h[1] + 3]], prefF: 'back', prefB: 'back', prop: o.hands ? [x0 + 178, FLOOR - 62, o.stack ?? 0] : [h[0], h[1], o.stack ?? u] };
    }
    const rU = (ph) => (ph < 0.36 ? easeInOut(ph / 0.36) : ph < 0.46 ? 1 : ph < 0.86 ? 1 - easeInOut((ph - 0.46) / 0.4) : 0);
    const hookU = (t) => (t < 0.85 ? 0 : t < 1.5 ? easeInOut(seg(t, 0.85, 1.5)) : t < 1.7 ? 1 : 1 - easeInOut(seg(t, 1.7, 2.5)));
    const cyc = (k) => (t) => rowSt(k, t < T0 ? hookU(t) : rU(phOf(t, T0, P[k])));
    const shins = (x0) => [[x0 + 100, FLOOR - 82], [x0 + 92, FLOOR - 80]];
    const slump = (k, d = 0) => () => rowSt(k, 0, { dl: 0.3 + d, head: 0.6, hands: shins(HX[k]), stack: 0 });
    const quit = (k, sitAt) => { const e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, slump(k), 0.4, easeIn], [sitAt, slump(k, 0.1), 0.8]], t); };
    const xd = HX.disc, xo = HX.obs, CONT_T = 19.35, CONT0 = CONT_T;
    const fin = (t) => { const u = t < 18.95 ? easeInOut(seg(t, CLIMB_T, 18.95)) : t < 19.1 ? 1 : 1 - easeInOut(seg(t, 19.1, CONT_T)); const s = rowSt('obs', u, { tr: t < 18.95 ? 2.5 * Math.sin(t * 70) : 0, head: t > 18.9 && t < 19.15 ? -0.25 : -0.05 }); s.prop[2] = u * (t < 19.15 ? 1.47 : 1); return s; };
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => rowSt('disc', 0), 0.3], [RUN.disc.end + 0.35, () => rowSt('disc', 0, { dl: -0.3, head: 0, hands: [[xd + 74, FLOOR - 84], [xd + 66, FLOOR - 82]], stack: 0 }), 0.45]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, slump('obs', 0.15), 0.25, easeIn],
        [FALL_HIT, (tt) => rowSt('obs', 0, { dl: 0.45 + 0.03 * Math.sin(tt * 5), head: 0.6, hands: shins(xo), stack: 0 }), 0.1],
        [14.85, () => rowSt('obs', 0), 0.35],
        [REGRAB_T, (tt) => rowSt('obs', rU(phOf(tt, REGRAB_T, PER2))), 0.06],
        [CLIMB_T, fin, 0.08],
        [CONT_T, (tt) => rowSt('obs', rU(phOf(tt, CONT0, PER2))), 0.05],
      ], t),
    };
    function machine(c, k, lv, st) {
      const lit = litOf(lv), x0 = HX[k], tx = x0 + 186, stk = st.prop ? st.prop[2] : 0, sy = FLOOR - 76 - 150 * stk;
      c.fillStyle = rgb([44, 44, 48], lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(tx, FLOOR - 330, 36, 330, 6); c.fill(); c.stroke();
      c.fillStyle = plateC(lit * 1.2); c.beginPath(); c.roundRect(tx + 4, sy, 28, 70, 4); c.fill(); c.stroke();
      c.fillStyle = rgb([70, 70, 76], lit); c.beginPath(); c.roundRect(x0 - 34, FLOOR - 50, 90, 14, 5); c.fill(); c.stroke();
      c.beginPath(); c.roundRect(x0 + 160, FLOOR - 96, 14, 82, 4); c.fill(); c.stroke();
      if (st.prop && st.prop[0] > 0) { strokePts(c, [[st.prop[0], st.prop[1]], [tx, FLOOR - 60]], 4, rgb([170, 170, 176], lit)); }
    }
    return {
      view: 'side', part: 'arms', HX, CX: (k) => HX[k] + 90, P, PER2, repPh: [0.3], payRep: 18.95, contT: CONT_T, cont0: CONT0, stateOf,
      cam: sideCam(635, 0.9, FLOOR - 150, 1.65, FLOOR - 160, 1.42),
      crowdX: [610, 650], crowdSc: 0.85, metaY: FLOOR - 380,
      drawBack(c, k, t, lv, st) { machine(c, k, lv, st); },
      drawFront(c, k, t, lv, st) { if (st.prop && st.prop[0] > 0) { const lit = litOf(lv); c.fillStyle = metalC(lit); c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.roundRect(st.prop[0] - 5, st.prop[1] - 13, 10, 26, 4); c.fill(); c.stroke(); } },
      painSpots: (R) => [[R.armF[1], -1.9], [R.armB[1], -2.6]],
      burst(c, t) { sparks(c, [HX.obs + 204, FLOOR - 320], t - BREAK_T, null, 12); },
      thuds: [],
      clanks: [[FALL_T + 0.25, 0.9], [RUN.motiv.end + 0.3, 0.6], [RUN.ego.end + 0.3, 0.6], [RUN.disc.end + 0.3, 0.3], [19.0, 1.0]],
    };
  }

  // ---------- PRANCHA LATERAL COM ELEVAÇÃO DE QUADRIL (dói no abdômen; no clímax abre a perna em estrela) ----------
  function PRANCHALAT() {
    const HX = { motiv: 175, disc: 465, ego: 755, obs: 1045 }, P = { motiv: 0.5, disc: 0.95, ego: 0.75, obs: 0.8 }, N2 = 7, PER2 = 3.1 / N2;
    function plankSt(k, d, o = {}) {
      const x = HX[k], hip = [x, FLOOR - 62 + 36 * d], sh = [x + 92, FLOOR - 104], lean = Math.atan2(sh[0] - hip[0], -(sh[1] - hip[1])), ar = armRootP(hip[0], hip[1], lean);
      const up = o.armUp ?? 1, top = P2([ar[0] + 14, ar[1] + 60], [ar[0] + 8, ar[1] - 112], up), star = o.star || 0;
      return { x: hip[0], hipY: hip[1], lean, head: -0.25, legs: legsTo(hip, [x - 150 + 20 * star, FLOOR - 18 - 120 * star], [x - 154, FLOOR - 16]), hands: [top, [x + 150, FLOOR - 14]], prefF: up > 0.5 ? 'fwd' : 'down', prefB: 'down' };
    }
    const dD = (ph) => (ph < 0.4 ? easeInOut(ph / 0.4) : ph < 0.48 ? 1 : ph < 0.88 ? 1 - easeInOut((ph - 0.48) / 0.4) : 0);
    const cyc = (k) => (t) => plankSt(k, dD(phOf(t < 0.7 ? 0.7 : t, T0 - 0.2, P[k])));
    const lieSide = (k, extra) => () => Object.assign(plankSt(k, 1.25, { armUp: 0 }), { head: 0.3 }, extra || {});
    const quit = (k, sitAt) => { const x = HX[k], e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, lieSide(k), 0.35, easeIn], [sitAt, () => sitP(x + 10), 0.9]], t); };
    const xo = HX.obs, CONT_T = 19.35, CONT0 = CONT_T;
    const fin = (t) => { const st = t < 18.95 ? easeInOut(seg(t, CLIMB_T + 0.1, 18.95)) : t < 19.12 ? 1 : 1 - easeInOut(seg(t, 19.12, CONT_T)); return plankSt('obs', -0.15 * st, { star: st }); };
    const stateOf = {
      motiv: quit('motiv', 6.3), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, () => standP(HX.disc + 40), 0.5], [RUN.disc.end + 0.55, () => hipsP(HX.disc + 40), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, lieSide('obs'), 0.25, easeIn],
        [FALL_HIT, (tt) => Object.assign(plankSt('obs', 1.25, { armUp: 0 }), { head: 0.35 + 0.04 * Math.sin(tt * 5) }), 0.1],
        [14.85, () => plankSt('obs', 0), 0.4],
        [REGRAB_T, (tt) => plankSt('obs', dD(phOf(tt, REGRAB_T, PER2))), 0.08],
        [CLIMB_T, fin, 0.1],
        [CONT_T, (tt) => plankSt('obs', dD(phOf(tt, CONT0, PER2))), 0.05],
      ], t),
    };
    return {
      view: 'side', part: 'core', HX, CX: (k) => HX[k] - 10, P, PER2, repPh: [0.7], payRep: 18.95, contT: CONT_T, cont0: CONT0, stateOf,
      cam: sideCam(590, 0.86, FLOOR - 140, 1.75, FLOOR - 150, 1.45),
      crowdX: [575, 615, 655], crowdSc: 0.85, metaY: FLOOR - 400,
      drawBack() {}, drawFront() {},
      painSpots: (R) => { const m = P2(R.hip, R.sh, 0.4), a = Math.atan2(R.sh[1] - R.hip[1], R.sh[0] - R.hip[0]) - Math.PI / 2; return [[m, a]]; },
      burst(c, t, so) { const st = so.obs(BREAK_T); sparks(c, [st.x - 40, st.hipY - 60], t - BREAK_T, null, 12); },
      thuds: [[RUN.motiv.end + 0.35, 0.4, 'motiv'], [FALL_T + 0.25, 0.9, 'obs'], [RUN.ego.end + 0.35, 0.4, 'ego']],
      clanks: [],
    };
  }

  // ---------- FARMER WALK (de lado, caminhando com kettlebells pesados; dói nos braços) ----------
  function FARMER() {
    const HX = { motiv: 170, disc: 460, ego: 750, obs: 1040 }, P = { motiv: 0.6, disc: 0.95, ego: 0.8, obs: 0.82 }, N2 = 8, PER2 = 3.1 / N2;
    const KR = (k, t) => (k === 'obs' ? lerp(22, 32, easeOut(seg(t, 18.3, 18.5))) : 22);
    function walkSt(k, ph, t, o = {}) {
      const x0 = HX[k], hx = x0 + 20, hy = FLOOR - 170 + 3 * Math.abs(Math.sin(TAU * ph)) + (o.dy || 0), lean = 0.06;
      const foot = (i) => { const f = ph + 0.5 * i; return [hx - 34 * Math.cos(TAU * f), FLOOR - 15 - 16 * Math.max(0, Math.sin(TAU * f))]; };
      const ar = armRootP(hx, hy, lean), sw = 4 * Math.sin(TAU * ph), h1 = [ar[0] + 8 + sw, ar[1] + 110], h2 = [ar[0] - sw, ar[1] + 111];
      return { x: hx, hipY: hy, lean, head: -0.08, legs: legsTo([hx, hy], foot(0), foot(1)), hands: [h1, h2], prefF: 'down', prefB: 'down', prop: [...h1, ...h2, KR(k, t)] };
    }
    const cyc = (k) => (t) => walkSt(k, t < 0.9 ? 0 : phOf(t, 0.9, P[k]), t);
    const floorKB = (k, t) => [HX[k] + 56, FLOOR - KR(k, t) - 30, HX[k] + 36, FLOOR - KR(k, t) - 30, KR(k, t)];
    const quit = (k, sitAt) => { const x = HX[k] + 20, e = RUN[k].end; return (t) => seqSt([[0, cyc(k)], [e, (tt) => withProp(slumpP(x), floorKB(k, tt)), 0.45, easeIn], [sitAt, (tt) => withProp(sitP(x), floorKB(k, tt)), 0.8]], t); };
    const xo = HX.obs, CONT_T = 19.0, CONT0 = REGRAB_T;
    const stateOf = {
      motiv: quit('motiv', 6.2), ego: quit('ego', SIT_EGO),
      disc: (t) => seqSt([[0, cyc('disc')], [RUN.disc.end, (tt) => withProp(standP(HX.disc + 20), floorKB('disc', tt)), 0.45], [RUN.disc.end + 0.5, (tt) => withProp(hipsP(HX.disc + 20), floorKB('disc', tt)), 0.35]], t),
      obs: (t) => seqSt([
        [0, cyc('obs')],
        [FALL_T, (tt) => withProp(kneelAt(xo + 10, { lean: 1.0, head: 0.55, hands: [[xo + 104, FLOOR - 13], [xo + 90, FLOOR - 13]] }), floorKB('obs', tt)), 0.3, easeIn],
        [FALL_HIT, (tt) => withProp(kneelAt(xo + 10, { lean: 1.0, head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9), hands: [[xo + 104, FLOOR - 13], [xo + 90, FLOOR - 13]] }), floorKB('obs', tt)), 0.1],
        [14.85, (tt) => withProp(standP(xo + 20, { lean: 0.35, head: 0.1, hands: [[xo + 70, FLOOR - 70], [xo + 50, FLOOR - 66]] }), floorKB('obs', tt)), 0.35],
        [15.15, (tt) => walkSt('obs', 0, tt), 0.25],
        [REGRAB_T, (tt) => walkSt('obs', phOf(tt, REGRAB_T, PER2), tt, { dy: tt > 18.85 && tt < 19.2 ? -8 * Math.sin(Math.PI * seg(tt, 18.85, 19.2)) : 0 }), 0.08],
      ], t),
    };
    function kb(c, x, y, r, lit) {
      const cy = y + 6 + r * 1.05;
      c.strokeStyle = OUT; c.lineWidth = 7 + 8; c.beginPath(); c.arc(x, cy - r * 0.55, r * 0.6, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); c.strokeStyle = metalC(lit); c.lineWidth = 7; c.stroke();
      c.fillStyle = plateC(lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.arc(x, cy, r, 0, TAU); c.fill(); c.stroke();
    }
    const walking = (k, t) => (k === 'obs' ? !(t > FALL_T && t < REGRAB_T) : t < RUN[k].end);
    return {
      view: 'side', part: 'arms', HX, CX: (k) => HX[k] + 20, P, PER2, repPh: [0, 0.5], payRep: BREAK_T, contT: CONT_T, cont0: CONT0, stateOf,
      cam: sideCam(625, 0.92, FLOOR - 200, 1.6, FLOOR - 205, 1.45),
      crowdX: [620, 660], crowdSc: 0.85, metaY: FLOOR - 430,
      drawBack(c, k, t, lv, st) {
        const lit = litOf(lv), p = st.prop; kb(c, p[2], p[3], p[4], lit * 0.8);
        if (walking(k, t)) { const off = (t * (k === 'obs' && t > REGRAB_T ? 260 : 170)) % 46; c.fillStyle = rgb([120, 120, 126], lit); for (let xx = HX[k] + 140 - off; xx > HX[k] - 100; xx -= 46) c.fillRect(xx, FLOOR + 5, 16, 3); }
      },
      drawFront(c, k, t, lv, st) { const p = st.prop; kb(c, p[0], p[1], p[4], litOf(lv)); },
      painSpots: (R) => [[R.armF[1], -1.0], [R.armB[1], -2.2]],
      burst(c, t, so) { const p = so.obs(BREAK_T).prop; sparks(c, [p[0], p[1] + 30], t - BREAK_T, null, 10); },
      thuds: [[FALL_HIT, 1.0, 'obs']],
      clanks: [[FALL_T + 0.3, 1.0], [RUN.motiv.end + 0.45, 0.6], [RUN.ego.end + 0.45, 0.6], [RUN.disc.end + 0.45, 0.3], [18.32, 0.5]],
    };
  }

  const TH = { agach: AGACH, corda: CORDA, halter: HALTER, saco: SACO, remo: REMO, bike: BIKE, kb: KB, naval: NAVAL, run: RUNT, box: BOX, terra: TERRA, supino: SUPINO, poli: POLI, dips: DIPS, wall: WALL, rosca: ROSCA, lateral: LATERAL, salto: SALTO, abdo: ABDO, afundo: AFUNDO, remada: REMADA, marreta: MARRETA, burpee: BURPEE, desenv: DESENV, puxada: PUXADA, escalador: ESCAL, sprint: SPRINT, step: STEPUP, bulgaro: BULGARO, hipthrust: HIPTHRUST, cordainf: CORDAINF, extensora: EXTENSORA, flexora: FLEXORA, trx: TRX, sumo: SUMO, pendurada: PENDURADA, arranco: ARRANCO, remcabo: REMCABO, pranchalat: PRANCHALAT, farmer: FARMER }[THEME]();
  const PART = TH.part, HX = TH.HX, CX = TH.CX, PER2 = TH.PER2, stateOf = TH.stateOf;
  for (const k of KS) RUN[k].P = TH.P[k];

  // eventos de repetição (som, soco de câmera, dor)
  const REPS = { motiv: [], ego: [], disc: [], obs: [] };
  for (const k of KS) { const end = k === 'obs' ? FALL_T : RUN[k].end; for (let n = 0; n < 400; n++) { const ev = TH.repPh.map((ph) => T0 + RUN[k].P * (n + ph)).filter((x) => x < end); if (!ev.length) break; REPS[k].push(...ev.map((x) => +x.toFixed(3))); } }
  for (let n = 0; n < 400; n++) { const ev = TH.repPh.map((ph) => REGRAB_T + PER2 * (n + ph)).filter((x) => x < CLIMB_T); if (!ev.length) break; REPS.obs.push(...ev.map((x) => +x.toFixed(3))); }
  REPS.obs.push(TH.payRep);
  for (let n = 0; n < 400; n++) { const ev = TH.repPh.map((ph) => TH.cont0 + PER2 * (n + ph)).filter((x) => x >= TH.contT + 0.02 && x < 25); if (TH.cont0 + PER2 * n > 25) break; REPS.obs.push(...ev.map((x) => +x.toFixed(3))); }
  if (TH.setReps) TH.setReps(REPS);
  const PAIN_EV = [...REPS.obs, FALL_HIT].sort((a, b) => a - b);
  const lastOf = (arr, t) => { let ls = -9; for (const x of arr) if (x <= t) ls = x; return ls; };
  const MOANS = [lastOf(REPS.obs, 13.35) + 0.02, FALL_HIT + 0.04, 15.27, lastOf(REPS.obs, 18.4) + 0.02];
  const THUDS = TH.thuds;

  // ---------- cenário comum ----------
  function drawGear(c, k, t, lv) {   // colchonete de treino
    const lit = litOf(lv); c.fillStyle = rgb([44, 44, 48], lit); c.strokeStyle = OUT; c.lineWidth = 3;
    c.beginPath(); c.roundRect(CX(k) - 130, FLOOR - 7, 260, 9, 4); c.fill(); c.stroke();
  }
  function drawCrowd(c, t) {
    const X = TH.crowdX;
    for (let i = 0; i < X.length; i++) {
      const show = smooth(seg(t, CROWD[0] + i * 0.07, CROWD[0] + 0.3 + i * 0.07)) * (1 - smooth(seg(t, CROWD[1] + i * 0.08, CROWD[1] + 0.3 + i * 0.08)));
      if (show <= 0.01) continue;
      const cheer = seg(t, FALL_HIT + 0.3, FALL_HIT + 0.5) * (1 - seg(t, 15.2, 15.5));
      const x = X[i] - (1 - show) * 50, sc = TH.crowdSc, ph = Math.sin((t + i * 1.3) * 2.4) * 3, jump = cheer * Math.abs(Math.sin((t + i * 0.7) * 9)) * 12;
      c.save(); c.globalAlpha = show * 0.75; c.translate(x, FLOOR - jump); c.scale(sc, sc);
      c.lineWidth = 4; c.strokeStyle = 'rgba(214,212,206,0.5)'; c.fillStyle = '#141416'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(-22, 0); c.lineTo(-24, -150); c.quadraticCurveTo(-26, -196, 0, -198); c.quadraticCurveTo(26, -196, 24, -150); c.lineTo(22, 0); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.arc(2, -226, 22, 0, Math.PI * 2); c.fill(); c.stroke();
      c.lineCap = 'round'; c.lineWidth = 14; c.strokeStyle = '#141416'; c.beginPath(); c.moveTo(14, -182); c.lineTo(40, -160); c.lineTo(46 + 0.3 * ph, -214 + ph - 20 * cheer); c.stroke();
      c.lineWidth = 4; c.strokeStyle = 'rgba(214,212,206,0.5)'; c.stroke();
      c.fillStyle = '#e8e6e0'; c.fillRect(40 + 0.3 * ph, -236 + ph - 20 * cheer, 14, 24);
      c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(47, -224 + ph - 20 * cheer, 0, 47, -224 + ph - 20 * cheer, 40); g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(7, -264 + ph - 20 * cheer, 80, 80);
      c.restore();
    }
  }
  function drawMeta(c, t) {
    const MA = 1 - shotAt(t).amt; if (MA <= 0.01) return;
    const hit = t >= RUN.disc.end, flash = hit ? Math.exp(-(t - RUN.disc.end) * 4) : 0;
    const label = hit ? 'META ✓' : 'META 1.000';
    c.save(); c.globalAlpha = MA; c.font = '700 22px "Space Mono", monospace'; const tw = c.measureText(label).width;
    const px = CX('disc') - tw / 2 - 13, py = TH.metaY;
    c.fillStyle = `rgba(${Math.round(20 + 200 * flash)},${Math.round(20 + 200 * flash)},${Math.round(22 + 200 * flash)},0.92)`;
    c.beginPath(); c.roundRect(px, py, tw + 26, 36, 18); c.fill(); c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,0.8)'; c.stroke();
    c.fillStyle = flash > 0.5 ? '#111' : '#f2f2f2'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(label, px + 13, py + 19); c.restore();
  }
  function dust(c, x, t0, t, big) {
    const a = t - t0; if (a < 0 || a > 0.7) return;
    const u = a / 0.7, r = (40 + 120 * easeOut(u)) * big;
    c.save(); c.globalAlpha = 0.35 * (1 - u);
    const g = c.createRadialGradient(x, FLOOR - 6, 0, x, FLOOR - 6, r); g.addColorStop(0, 'rgba(200,198,192,0.8)'); g.addColorStop(1, 'rgba(200,198,192,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(x, FLOOR - 6, r, r * 0.35, 0, 0, Math.PI * 2); c.fill(); c.restore();
  }

  // ---------- luz ----------
  const level = {
    motiv: track([[0, 1.0], [3.0, 1.0], [3.2, 1.3], [5.5, 1.3], [6.2, 0.5], [6.9, 0.08]]),
    disc: track([[0, 1.0], [3.0, 1.0], [3.3, 0.7], [6.5, 0.7], [6.7, 1.1], [10.4, 1.1], [11.0, 0.55]]),
    ego: track([[0, 1.0], [3.0, 1.0], [3.3, 0.7], [10.5, 0.7], [10.8, 1.15], [17.2, 1.15], [17.8, 0.45], [18.5, 0.2]]),
    obs: track([[0, 1.0], [3.0, 1.0], [3.3, 0.7], [10.5, 0.7], [10.8, 1.15], [13.9, 1.15], [14.2, 0.72], [15.1, 0.72], [15.5, 1.2], [18.9, 1.2], [19.05, 1.6], [20.4, 1.3]]),
  };

  // ---------- câmera por planos ----------
  const SHOTS = [[0, 'wide'], [2.9, 'motiv'], [6.6, 'disc'], [10.6, 'duel'], [19.6, 'wide']];
  const FOCUS = { motiv: ['motiv'], disc: ['disc'], duel: ['ego', 'obs'] };
  const bias = track([[0, 0], [13.7, 0], [14.0, 1], [15.5, 1], [16.6, 0], [17.1, -1], [17.9, -1], [18.25, 0], [18.6, 1]]);
  function frameOf(n, t) {
    const C0 = TH.cam;
    if (n === 'wide') return C0.wide;
    if (n === 'duel') { const mid = (CX('ego') + CX('obs')) / 2; return { cx: mid + C0.duel.bias * bias(t), cy: C0.duel.cy, s: C0.duel.s, sy: C0.duel.sy }; }
    return { cx: CX(n), cy: C0.single.cy, s: C0.single.s, sy: C0.single.sy };
  }
  function shotAt(t) {
    let i = 0; while (i < SHOTS.length - 1 && t >= SHOTS[i + 1][0]) i++;
    const cur = SHOTS[i], prev = i > 0 ? SHOTS[i - 1] : cur, u = i > 0 ? easeInOut(seg(t, cur[0], cur[0] + 0.55)) : 1;
    const A = frameOf(prev[1], t), B = frameOf(cur[1], t);
    const f = { cx: lerp(A.cx, B.cx, u), cy: lerp(A.cy, B.cy, u), s: Math.exp(lerp(Math.log(A.s), Math.log(B.s), u)), sy: lerp(A.sy, B.sy, u) };
    const za = (n) => (n === 'wide' ? 0 : 1), amt = lerp(za(prev[1]), za(cur[1]), u);
    const k = cur[1] !== 'wide' ? cur[1] : prev[1] !== 'wide' ? prev[1] : null;
    return { f, amt, k, foc: k ? FOCUS[k] : [], ts: cur[0], pk: prev[1] };
  }
  function camAt(t) {
    const S = shotAt(t), f = S.f;
    let s = f.s * (t < 2.9 ? lerp(1.08, 1.0, easeOut(seg(t, 1.5, 2.4))) : 1);
    const pk = S.k === 'duel' ? 'obs' : S.k;
    let punch = 0; if (pk) for (const ts of REPS[pk]) { const d = t - ts; if (d >= 0 && d < 0.4) punch += (S.k === 'duel' ? 0.01 : 0.016) * Math.exp(-d * 13) * S.amt; }
    s *= 1 + punch;
    let ox = 540 - f.cx * s, oy = f.sy - f.cy * s;
    const k1 = t >= 1.5 ? Math.exp(-(t - 1.5) * 9) : 0, k2 = t >= BREAK_T ? Math.exp(-(t - BREAK_T) * 5) : 0, k3 = t >= FALL_HIT ? Math.exp(-(t - FALL_HIT) * 8) : 0;
    ox += 15 * k1 * Math.sin((t - 1.5) * 70) + 24 * k2 * Math.sin((t - BREAK_T) * 60) + 16 * k3 * Math.sin((t - FALL_HIT) * 66);
    oy += 10 * k1 * Math.cos((t - 1.5) * 83) + 18 * k2 * Math.cos((t - BREAK_T) * 73) + 14 * k3 * Math.cos((t - FALL_HIT) * 79);
    return { s, ox, oy };
  }
  const toScreen = (p, C) => [p[0] * C.s + C.ox, p[1] * C.s + C.oy];
  // ---------- texto ----------
  const CAPS = [
    { s: -1, e: 2.85, lines: [[-1, [['QUATRO PRANCHAS LATERAIS.']]], [0.3, [['SÓ '], ['UM', 'obs'], [' NÃO ENCOSTA.']]]] },
    { s: 3.0, e: 5.5, lines: [[3.0, [['A MOTIVAÇÃO']]], [3.35, [['COMEÇA A MIL.']]]] },
    { s: 5.6, e: 6.5, lines: [[5.6, [['E PARA NO']]], [5.85, [['PRIMEIRO CANSAÇO.']]]] },
    { s: 6.8, e: 9.9, lines: [[6.8, [['A DISCIPLINA']]], [7.15, [['FAZ NO RITMO.']]]] },
    { s: 10.0, e: 10.75, lines: [[10.0, [['BATE A META']]], [10.25, [['E PARA.']]]] },
    { s: 10.9, e: 12.3, lines: [[10.9, [['O EGO E A OBSESSÃO']]], [11.4, [['PASSAM DA META.']]]] },
    { s: 12.4, e: 13.72, lines: [[12.4, [['O ABDÔMEN DELA']]], [12.8, [['QUEIMA.', 'obs']]]] },
    { s: 13.8, e: 14.6, lines: [[13.8, [['ELA PARA']]], [14.0, [['PRIMEIRO.']]]] },
    { s: 14.65, e: REGRAB_T - 0.1, lines: [[14.65, [['O EGO PASSA']]], [14.9, [['NA FRENTE.']]]] },
    { s: REGRAB_T - 0.05, e: PASS_T - 0.1, lines: [[REGRAB_T - 0.05, [['MAS ELA VOLTA']]], [REGRAB_T + 0.3, [['MAIS RÁPIDO.']]]] },
    { s: PASS_T - 0.05, e: 17.2, lines: [[PASS_T - 0.05, [['E PASSA']]], [PASS_T + 0.2, [['O EGO.']]]] },
    { s: 17.3, e: 18.2, lines: [[17.3, [['SEM PLATEIA,']]], [17.6, [['O EGO DEITA.']]]] },
    { s: 18.25, e: 18.95, lines: [[18.25, [['ELA NÃO PARA.']]]] },
    { s: 21.0, e: 99, big: true, lines: [[21.0, [['QUEIMA? SOBE O QUADRIL.']]]] },
  ];
  const capEl = document.getElementById('cap');
  const capLines = capEl ? [capEl.querySelector('.l1'), capEl.querySelector('.l2')] : [];
  const WSTEP = 0.11;
  const wordsOf = (segs) => { const out = []; for (const [txt, col] of segs) for (const w of txt.split(' ')) if (w) out.push([w, col || '']); return out; };
  const lenOf = (segs) => segs.reduce((a, s) => a + s[0].length, 0);
  function renderCaptions(t) {
    if (!capEl) return;
    const cap = CAPS.find((c) => t >= c.s && t < c.e) || null;
    if (!cap) { capEl.style.opacity = '0'; return; }
    capEl.style.opacity = String(1 - smooth(seg(t, cap.e - 0.15, cap.e)));
    capEl.className = cap.big ? 'cap big' : 'cap';
    cap.lines.forEach(([ls, segs], i) => {
      const ws = wordsOf(segs);
      capLines[i].innerHTML = ws.map(([w, col], j) => {
        const age = t - (ls + j * WSTEP);
        if (age < 0) return '';
        const sc = 1 + 0.55 * Math.exp(-age * 16) * Math.cos(age * 30), op = clamp(age / 0.06), y = 22 * Math.exp(-age * 18);
        return `<span class="w ${col ? 'c-' + col : ''}" style="opacity:${op.toFixed(3)};transform:translateY(${y.toFixed(1)}px) scale(${sc.toFixed(3)})">${w}</span>`;
      }).join(' ');
    });
    for (let i = cap.lines.length; i < capLines.length; i++) capLines[i].innerHTML = '';
  }
  const hud = {}; for (const k of KS) hud[k] = document.getElementById('n-' + k);
  const fmt = (n) => Math.floor(n).toLocaleString('pt-BR');

  // ---------- desenho ----------
  function drawObjects(c, t, lv) {
    c.fillStyle = '#1b1b1e'; c.fillRect(-600, FLOOR, W + 1300, 900);
    c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(-600, FLOOR - 2, W + 1300, 4);
    for (const k of KS) {
      const a = 0.22 * Math.min(1.3, lv[k]) * (k === 'obs' ? 1 + 0.8 * smooth(seg(t, BREAK_T, BREAK_T + 0.5)) : 1), hy = FLOOR - 200;
      c.save(); c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(CX(k), hy, 0, CX(k), hy, 300); g.addColorStop(0, rgb(COL[k], 1, a)); g.addColorStop(1, rgb(COL[k], 1, 0));
      c.fillStyle = g; c.fillRect(CX(k) - 320, hy - 320, 640, 640); c.restore();
    }
    drawCrowd(c, t);
    for (const k of KS) drawGear(c, k, t, lv[k]);
    drawMeta(c, t);
    for (const k of ['motiv', 'disc', 'ego', 'obs']) {
      const st = stateOf[k](t);
      const light = clamp(0.3 + 0.7 * Math.min(1, lv[k] / 0.85));
      c.save(); c.translate(st.x + (st.front ? 0 : 10), FLOOR + 2); c.scale(1, 0.16);
      const sg = c.createRadialGradient(0, 0, 0, 0, 0, 80); sg.addColorStop(0, 'rgba(0,0,0,0.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = sg; c.beginPath(); c.arc(0, 0, 80, 0, Math.PI * 2); c.fill(); c.restore();
      let hurt = null, sd = 9;
      if (k === 'obs') {
        const h = hurtOf(t); sd = t - lastOf(PAIN_EV, t); const th = sd < 1 ? Math.exp(-sd * 7) : 0;
        { if (st.front) st.nod = (st.nod || 0) + 9 * h * th; else { st.head = (st.head || 0) + 0.24 * h * th; st.lean = (st.lean || 0) + 0.04 * h * th; } }
        hurt = { a: h * (0.8 + 0.2 * th), g: h * (0.1 + 0.32 * th) * clamp(light) };
      }
      const R = st.front ? rigF(st) : rigP(st);
      TH.drawBack(c, k, t, lv[k], st, R);
      if (st.front) drawFigF(c, R, light, COL[k], hurt); else drawFigure(c, R, light, COL[k], hurt);
      TH.drawFront(c, k, t, lv[k], st, R);
      if (hurt && hurt.a > 0.4 && sd >= 0 && sd < 0.34) {   // tracinhos de dor
        const u = sd / 0.34; c.save(); c.strokeStyle = rgb(ACC, 1, (1 - u) * hurt.a * light); c.lineWidth = 6; c.lineCap = 'round';
        for (const [E, a0] of TH.painSpots(R)) for (let i = -1; i <= 1; i++) { const an = a0 + i * 0.42, r0 = 40 + 16 * easeOut(u), r1 = r0 + 18; c.beginPath(); c.moveTo(E[0] + Math.cos(an) * r0, E[1] + Math.sin(an) * r0); c.lineTo(E[0] + Math.cos(an) * r1, E[1] + Math.sin(an) * r1); c.stroke(); }
        c.restore();
      }
    }
    TH.burst(c, t, stateOf);
    for (const [tt, big, k] of THUDS) dust(c, k === 'obs' ? stateOf.obs(tt).x : CX(k), tt, t, 0.5 + 0.6 * big);
  }
  function beamS(c, x, yb, a, col) {
    c.save(); c.filter = 'blur(12px)';
    const cc = mixC([255, 252, 246], col || [255, 252, 246], 0.55);
    const g = c.createLinearGradient(0, -60, 0, yb); g.addColorStop(0, rgb(cc, 1, a * 1.3)); g.addColorStop(1, rgb(cc, 1, a * 0.4));
    c.fillStyle = g; c.beginPath(); c.moveTo(x - 26, -60); c.lineTo(x + 26, -60); c.lineTo(x + 175, yb); c.lineTo(x - 175, yb); c.closePath(); c.fill(); c.restore();
  }
  const NAMES = { motiv: '1 · MOTIVAÇÃO', disc: '2 · DISCIPLINA', ego: '3 · EGO', obs: '4 · OBSESSÃO' };
  function pill(c, x, k, t, alpha) {   // placar embaixo do personagem em foco
    const nm = NAMES[k];
    let n = fmt(hits(k, t)); if (k === 'disc') n = t >= RUN.disc.end ? `${n} ✓ META` : `${n} / 1.000`;
    const popT = k === 'obs' ? PASS_T : k === 'ego' ? EGO_PASS : -9, pop = t >= popT ? 1 + 0.35 * Math.exp(-(t - popT) * 7) : 1;
    const red = k === 'obs' ? smooth(seg(t, PASS_T, PASS_T + 0.2)) : 0, dim = k === 'ego' ? 1 - 0.5 * smooth(seg(t, RUN.ego.end, RUN.ego.end + 0.5)) : 1;
        c.save(); c.globalAlpha = alpha * dim; c.font = '700 24px "Space Mono", monospace'; const tw = c.measureText(nm).width;
    c.beginPath(); c.roundRect(x - tw / 2 - 16, 1178, tw + 32, 40, 20); c.fillStyle = 'rgba(12,12,14,0.85)'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(244,242,238,0.8)'; c.stroke();
    c.fillStyle = '#f4f2ee'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(nm, x, 1199);
    c.restore();   // sem número embaixo (pedido do usuário: só o nome)
  }

  function renderAt(t) {
    COL.obs = mixC(NEU, ACC, smooth(seg(t, BREAK_T - 0.2, BREAK_T + 0.4)));
    const C = camAt(t);
    const lv = { disc: level.disc(t), obs: level.obs(t), motiv: level.motiv(t), ego: level.ego(t) };
    const SH = shotAt(t); if (SH.k) for (const k of KS) if (!SH.foc.includes(k)) lv[k] *= 1 - 0.7 * SH.amt;
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H); lc.setTransform(C.s, 0, 0, C.s, C.ox, C.oy);
    drawObjects(lc, t, lv);

    const c = ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#060607'); bg.addColorStop(0.45, '#232224'); bg.addColorStop(1, '#0c0c0d');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.setTransform(C.s, 0, 0, C.s, C.ox, C.oy);
    c.save(); c.filter = 'blur(22px)'; c.fillStyle = 'rgba(255,250,240,0.04)';
    c.beginPath(); c.moveTo(-300, -500); c.lineTo(-120, -500); c.lineTo(900, FLOOR); c.lineTo(160, FLOOR); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(1200, -500); c.lineTo(1380, -500); c.lineTo(940, FLOOR); c.lineTo(320, FLOOR); c.closePath(); c.fill(); c.restore();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const floorS = toScreen([0, FLOOR], C)[1];
    c.save(); c.beginPath(); c.rect(0, floorS, W, H - floorS); c.clip();
    c.globalAlpha = 0.16; c.translate(0, 2 * floorS); c.scale(1, -1); c.drawImage(layer, 0, 0); c.restore();
    c.drawImage(layer, 0, 0);
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const k of KS) {
      const fl = toScreen([CX(k), FLOOR + 10], C);
      const a = 0.12 * Math.min(1.4, lv[k]);
      if (a > 0.004) beamS(c, fl[0], fl[1], a, COL[k]);
    }
    c.restore();
    const top = c.createLinearGradient(0, 120, 0, 560); top.addColorStop(0, 'rgba(0,0,0,0.6)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, 0, W, 560);
    const bot = c.createLinearGradient(0, 1100, 0, 1340); bot.addColorStop(0, 'rgba(0,0,0,0)'); bot.addColorStop(0.5, 'rgba(0,0,0,0.6)'); bot.addColorStop(1, 'rgba(0,0,0,0.75)');
    c.fillStyle = bot; c.fillRect(0, 1100, W, H - 1100);
    const ui = c.createLinearGradient(0, 1300, 0, 1420); ui.addColorStop(0, 'rgba(4,4,5,0)'); ui.addColorStop(1, 'rgba(4,4,5,0.94)');
    c.fillStyle = ui; c.fillRect(0, 1300, W, H - 1300);

    renderCaptions(t);
    for (const k of KS) if (hud[k]) hud[k].textContent = k === 'disc' && t >= RUN.disc.end ? `${fmt(hits(k, t))} ✓` : fmt(hits(k, t));
    const fadeLab = (id, a, b, d) => { const el = document.getElementById(id); if (el) el.style.opacity = String((1 - SH.amt) * (1 - d * smooth(seg(t, a, b)))); };
    fadeLab('lab-obs', 99, 100, 0);
    const pills = (key, a) => { if (key === 'duel') { for (const k of ['ego', 'obs']) pill(c, clamp(toScreen([CX(k), FLOOR], C)[0], 190, 890), k, t, a); } else pill(c, 540, key, t, a); };
    if (SH.k && SH.amt > 0.02) {
      const fresh = SH.pk !== 'wide' && SH.pk !== SH.k;   // troca entre dois zooms: o placar antigo some, o novo entra
      if (fresh && t < SH.ts + 0.3) pills(SH.pk, SH.amt * (1 - smooth(seg(t, SH.ts, SH.ts + 0.25))));
      pills(SH.k, SH.amt * (fresh ? smooth(seg(t, SH.ts + 0.35, SH.ts + 0.6)) : 1));
    }
    fadeLab('lab-motiv', 6.2, 6.8, 0.6); fadeLab('lab-disc', 11.0, 11.6, 0.4); fadeLab('lab-ego', 17.9, 18.5, 0.6);
  }

  const typing = [];
  for (const cap of CAPS) for (const [ls, segs] of cap.lines) wordsOf(segs).forEach((w, j) => { const tt = ls + j * WSTEP; if (tt >= 0 && tt < cap.e) typing.push(+tt.toFixed(3)); });
  window.__schedule = { theme: THEME, shots: SHOTS, focus: FOCUS, slam: 1.5, motivQuit: RUN.motiv.end, egoQuit: RUN.ego.end, meta: RUN.disc.end, payoff: BREAK_T, fall: FALL_HIT, regrab: null,
    reps: REPS, thuds: THUDS, clanks: TH.clanks, moans: MOANS, crowd: CROWD, cheer: [FALL_HIT + 0.6, 15.2], words: typing };
  window.__renderAt = renderAt; window.__dbg = { stateOf, rigP, rigF, HX };
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
