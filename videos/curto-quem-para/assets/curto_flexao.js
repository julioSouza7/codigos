// Formato curto (flexao): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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

  const D = { headR: 30, limb: 22, torsoW: 25, ol: 5, torso: 100, uArm: 60, fArm: 56, thigh: 82, shin: 78, foot: 20 };
  const OUT = '#0e0e10';
  const WHITE = [247, 247, 245], BACK = [196, 196, 200], DARK = [88, 88, 94], DARKB = [62, 62, 68];
  const ACC = [214, 80, 66];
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

  // ================= CURTO · FLEXÕES NO TELHADO, À NOITE, NA CHUVA — "QUEM PARA POR ÚLTIMO?" =================
  // Sem cortes secos: a câmera desliza entre planos, gira para o outro lado (troca de ângulo) e borra no movimento.
  // Loop: o fim é uma aproximação lenta que termina exatamente no 1º quadro (ela tremendo embaixo da flexão).
  const DUR = 25.0, TAU = 2 * Math.PI, TEASE = 1.4, END0 = 23.4;
  const ACCB = [168, 62, 52];
  const KS = ['motiv', 'ego', 'disc', 'obs'];
  const NAMES = { motiv: 'MOTIVAÇÃO', ego: 'EGO', disc: 'DISCIPLINA', obs: 'OBSESSÃO' };
  const X = { motiv: 190, ego: 500, disc: 810, obs: 1120 };

  // ---------- boneco de lado ----------
  function drawSide(c, R, light, o = {}) {
    const f = rgb(mixC(DARK, WHITE, light)), b = rgb(mixC(DARKB, BACK, light)), ra = o.red || 0;
    const fR = ra > 0.001 ? rgb(mixC(mixC(DARK, WHITE, light), mixC(DARK, ACC, light), ra)) : f;
    const bR = ra > 0.001 ? rgb(mixC(mixC(DARKB, BACK, light), mixC(DARKB, ACCB, light), ra)) : b;
    if (light > 0.5) { c.save(); c.globalAlpha = 0.5 * (light - 0.5) * 2; c.filter = 'blur(8px)'; for (const L of [R.legB, R.armB, R.legF, R.armF, [R.hip, R.sh]]) strokePts(c, L, D.limb + 14, 'rgb(214,212,206)'); disc(c, R.head, D.headR + 9, 'rgb(214,212,206)'); c.restore(); }
    if (ra > 0.3) { c.save(); c.globalAlpha = 0.45 * ra; c.filter = 'blur(10px)'; for (const L of [R.armB, R.armF]) strokePts(c, L, D.limb + 20, rgb(ACC)); c.restore(); }
    limb(c, R.legB, D.limb, b); limb(c, R.armB, D.limb, bR);
    strokePts(c, [R.hip, R.sh], D.torsoW + 2 * D.ol, OUT); strokePts(c, R.legF, D.limb + 2 * D.ol, OUT);
    strokePts(c, [R.hip, R.sh], D.torsoW, f); strokePts(c, R.legF, D.limb, f);
    disc(c, R.head, D.headR + D.ol, OUT); disc(c, R.head, D.headR, f);
    limb(c, R.armF, D.limb, fR);
  }
  function leg2(hip, an) {
    const dx = an[0] - hip[0], dy = an[1] - hip[1], d = clamp(Math.hypot(dx, dy), 8, D.thigh + D.shin - 0.5), a = Math.atan2(dx, dy);
    const A = Math.acos(clamp((D.thigh * D.thigh + d * d - D.shin * D.shin) / (2 * D.thigh * d), -1, 1)), fT = a + A, knee = [hip[0] + Math.sin(fT) * D.thigh, hip[1] + Math.cos(fT) * D.thigh];
    return [fT, Math.atan2(an[0] - knee[0], an[1] - knee[1])];
  }
  const legsTo = (hip, aF, aB) => { const [fT, fS] = leg2(hip, aF), [bT, bS] = leg2(hip, aB); return { fT, fS, bT, bS }; };
  const mixL = (a, b, u) => ({ fT: lerp(a.fT, b.fT, u), fS: lerp(a.fS, b.fS, u), bT: lerp(a.bT, b.bT, u), bS: lerp(a.bS, b.bS, u) });
  const mixP = (A, B, u) => ({ x: lerp(A.x, B.x, u), hipY: lerp(A.hipY, B.hipY, u), lean: lerp(A.lean, B.lean, u), head: lerp(A.head || 0, B.head || 0, u),
    legs: mixL(A.legs, B.legs, u), hands: [P2(A.hands[0], B.hands[0], u), P2(A.hands[1], B.hands[1], u)], prefF: u < 0.5 ? A.prefF : B.prefF, prefB: u < 0.5 ? A.prefB : B.prefB });
  function seqSt(keys, t) {
    let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const cur = keys[i][1](t); if (i === 0) return cur;
    const t1 = keys[i][0], dur = keys[i][2] || 0.3, ease = keys[i][3] || easeInOut, u = ease(seg(t, t1, t1 + dur));
    return u >= 1 ? cur : mixP(keys[i - 1][1](t1), cur, u);
  }
  const phOf = (t, t0, P) => (((t - t0) / P) % 1 + 1) % 1;

  // ---------- poses ----------
  function pushSt(k, p, o = {}) {   // p: 0 peito perto do chão, 1 braços estendidos
    const x = X[k], A = [x - 140, FLOOR - 16], al = lerp(0.1, 0.464, p) + (o.sag || 0), d = [Math.cos(al), -Math.sin(al)];
    const hip = [A[0] + 158 * d[0], A[1] + 158 * d[1] + (o.dy || 0)], j = o.jit || 0;
    return { x: hip[0], hipY: hip[1], lean: Math.PI / 2 - al, head: o.head ?? -0.35, legs: legsTo(hip, A, [A[0] - 6, A[1] + 1]),
      hands: [[x + 84 + j, FLOOR - 14], [x + 74 - j, FLOOR - 13]], prefF: 'back', prefB: 'back' };
  }
  const flatSt = (k, o = {}) => pushSt(k, -0.25, Object.assign({ head: 0.3 }, o));
  const kneelSit = (k, o = {}) => { const x = X[k], hip = [x - 20, FLOOR - 44 + (o.dy || 0)]; return { x: hip[0], hipY: hip[1], lean: 0.55, head: o.head ?? 0.6, legs: { fT: 1.2, fS: -1.6, bT: 1.15, bS: -1.62 }, hands: [[x + 66, FLOOR - 16], [x + 54, FLOOR - 15]], prefF: 'down', prefB: 'down' }; };
  const kneelUp = (k) => { const x = X[k], hip = [x - 10, FLOOR - 95]; return { x: hip[0], hipY: hip[1], lean: 0.04, head: -0.05, legs: { fT: 0, fS: -1.85, bT: 0.04, bS: -1.82 }, hands: [[x + 22, FLOOR - 84], [x + 12, FLOOR - 82]], prefF: 'down', prefB: 'down' }; };

  // ---------- tempos ----------
  const pushP = (ph) => (ph < 0.45 ? 1 - easeInOut(ph / 0.45) : ph < 0.52 ? 0 : easeInOut((ph - 0.52) / 0.48));
  const CYC = { motiv: [TEASE, 0.36, 9, 0.95, 0.5], ego: [TEASE, 0.52, 14, 0.95, 0.42], disc: [TEASE, 0.66, 17, 1.05, 0.62], obs: [TEASE, 0.6, 26] };
  const FAIL0 = {}, DROP = {}, LAND = {};
  for (const k of ['motiv', 'ego', 'disc']) { const [t0, P, n, fd] = CYC[k]; FAIL0[k] = +(t0 + P * n).toFixed(3); DROP[k] = +(FAIL0[k] + fd).toFixed(3); LAND[k] = +(DROP[k] + 0.2).toFixed(3); }
  const failP = (k, t) => { const u = seg(t, FAIL0[k], DROP[k]), pm = CYC[k][4]; return u < 0.3 ? 1 - easeInOut(u / 0.3) : u < 0.62 ? pm * easeOut((u - 0.3) / 0.32) : pm - 0.06 * Math.abs(Math.sin((u - 0.62) * 30)); };
  const STRUG0 = +(TEASE + 0.6 * 26).toFixed(3), COLL = 18.2, REGRAB = 18.85, PUSH0 = 19.25, PUSH1 = END0 + 0.15, PP = 0.42, PAIN0 = 12.6;
  const pain = (t) => (t < TEASE || t > END0 ? 1 : smooth(seg(t, PAIN0, PAIN0 + 1.5)));
  const shakeAmt = (t) => (t < TEASE || t > END0 ? 1 : 0.25 + 0.75 * smooth(seg(t, PAIN0 + 1.5, STRUG0 + 0.6)));
  const painHold = (t) => { const a = shakeAmt(t); return pushSt('obs', 0.15 + 0.03 * Math.sin(t * 2.6), { dy: 2.2 * a * Math.sin(t * 61), sag: 0.012 * a * Math.sin(t * 47), jit: 2 * a * Math.sin(t * 53), head: -0.15 }); };
  const rep = (k, t, o) => pushSt(k, pushP(phOf(t, CYC[k][0], CYC[k][1])), o);
  const failSt = (k) => (t) => pushSt(k, failP(k, t), { dy: t > FAIL0[k] + 0.3 ? 2.6 * Math.sin(t * 57) : 0, head: 0.05 });
  const fallKeys = (k, end) => [[DROP[k], (tt) => flatSt(k), 0.2, easeIn], [LAND[k] + 0.55, end, 0.6]];
  const stateOf = {
    motiv: (t) => seqSt([[0, (tt) => rep('motiv', tt, { head: -0.45 - 0.1 * Math.sin(tt * 7) })], [FAIL0.motiv, failSt('motiv'), 0.06], ...fallKeys('motiv', () => kneelSit('motiv'))], t),
    ego: (t) => seqSt([[0, (tt) => rep('ego', tt, { head: -0.55 + 0.15 * Math.sin(tt * 1.5) })], [FAIL0.ego, failSt('ego'), 0.06], ...fallKeys('ego', () => kneelSit('ego'))], t),
    disc: (t) => seqSt([[0, (tt) => rep('disc', tt)], [FAIL0.disc, failSt('disc'), 0.06], ...fallKeys('disc', () => kneelUp('disc'))], t),
    obs: (t) => seqSt([
      [0, painHold],
      [TEASE, (tt) => rep('obs', tt), 0.3],
      [STRUG0, (tt) => { const u = seg(tt, STRUG0, COLL), a = shakeAmt(tt); const p = u < 0.18 ? 1 - easeInOut(u / 0.18) : u < 0.55 ? 0.42 * easeOut((u - 0.18) / 0.37) : 0.42 - 0.07 * Math.abs(Math.sin((u - 0.55) * 26)); return pushSt('obs', p, { dy: 2.6 * a * Math.sin(tt * 57), jit: 2.4 * a * Math.sin(tt * 49), head: 0.05 }); }, 0.06],
      [COLL, (tt) => flatSt('obs', { head: 0.25 + 0.04 * Math.sin(tt * 5) }), 0.16, easeIn],
      [REGRAB, () => pushSt('obs', 1, { head: -0.5 }), 0.32, easeOut],
      [PUSH0, (tt) => pushSt('obs', pushP(phOf(tt, PUSH0, PP)), { head: -0.4 }), 0.06],
      [PUSH1, (tt) => painHold(tt - DUR), 0.55],
    ], t),
  };
  const REPS = {}; for (const k of KS) { const [t0, P, n] = CYC[k]; REPS[k] = []; for (let i = 0; i < n; i++) REPS[k].push(+(t0 + P * (i + 0.75)).toFixed(3)); }
  const PUSHES = []; for (let n = 0; ; n++) { const ts = PUSH0 + PP * (n + 0.75); if (ts >= PUSH1) break; PUSHES.push(+ts.toFixed(3)); }

  // ---------- câmera: transições suaves, trocas de ângulo (gira para o outro lado), borrão no movimento ----------
  const F0 = { cx: X.obs + 70, cy: FLOOR - 62, s: 2.9, r: -0.05, fx: 1 };
  const SH = [
    [0.0, F0, 0],
    [TEASE, { cx: 660, cy: FLOOR - 150, s: 0.8, r: 0, fx: 1 }, 0.7],
    [2.7, { cx: X.motiv - 10, cy: FLOOR - 95, s: 2.0, r: 0.04, fx: 1 }, 0.6],
    [3.7, { cx: X.motiv + 10, cy: FLOOR - 90, s: 2.2, r: -0.03, fx: -1 }, 0.45],
    [FAIL0.motiv + 0.05, { cx: X.motiv + 60, cy: FLOOR - 66, s: 2.8, r: 0.05, fx: -1 }, 0.45],
    [LAND.motiv + 0.05, { cx: X.motiv + 10, cy: FLOOR - 70, s: 2.1, r: 0.0, fx: -1 }, 0.3],
    [6.6, { cx: X.ego, cy: FLOOR - 95, s: 2.1, r: -0.05, fx: -1 }, 0.65],
    [7.7, { cx: X.ego + 40, cy: FLOOR - 80, s: 2.6, r: 0.07, fx: 1 }, 0.45],
    [FAIL0.ego + 0.05, { cx: X.ego + 60, cy: FLOOR - 66, s: 2.8, r: -0.04, fx: 1 }, 0.45],
    [LAND.ego + 0.05, { cx: X.ego, cy: FLOOR - 75, s: 2.0, r: 0.02, fx: 1 }, 0.3],
    [10.6, { cx: X.disc, cy: FLOOR - 95, s: 2.1, r: 0.04, fx: 1 }, 0.65],
    [11.7, { cx: X.disc + 30, cy: FLOOR - 90, s: 1.6, r: -0.02, fx: -1 }, 0.45],
    [FAIL0.disc + 0.05, { cx: X.disc + 60, cy: FLOOR - 66, s: 2.6, r: 0.05, fx: -1 }, 0.45],
    [LAND.disc + 0.2, { cx: 660, cy: FLOOR - 160, s: 0.82, r: 0, fx: -1 }, 0.75],
    [15.3, { cx: X.obs, cy: FLOOR - 95, s: 2.2, r: -0.05, fx: -1 }, 0.7],
    [16.2, { cx: X.obs + 10, cy: FLOOR - 90, s: 1.8, r: 0.03, fx: 1 }, 0.45],
    [STRUG0, { cx: X.obs + 70, cy: FLOOR - 58, s: 3.2, r: 0.06, fx: 1 }, 0.5],
    [COLL, { cx: X.obs + 50, cy: FLOOR - 36, s: 3.5, r: 0.08, fx: 1 }, 0.22],
    [REGRAB, { cx: X.obs + 10, cy: FLOOR - 110, s: 1.9, r: -0.03, fx: 1 }, 0.38],
    [20.0, { cx: 660, cy: FLOOR - 160, s: 0.82, r: 0, fx: 1 }, 0.75],
    [21.0, { cx: X.obs, cy: FLOOR - 95, s: 2.3, r: 0.05, fx: -1 }, 0.45],
    [22.2, { cx: X.obs - 50, cy: FLOOR - 120, s: 1.5, r: -0.02, fx: 1 }, 0.45],
    [END0, F0, DUR - END0],
  ];
  const lerpCam = (A, B, e) => {
    let fx = lerp(A.fx, B.fx, e);
    if (A.fx * B.fx < 0) { const cs = Math.cos(Math.PI * e); fx = (cs >= 0 ? A.fx : B.fx) * Math.max(0.3, Math.abs(cs)); }
    return { cx: lerp(A.cx, B.cx, e), cy: lerp(A.cy, B.cy, e), s: Math.exp(lerp(Math.log(A.s), Math.log(B.s), e)), r: lerp(A.r, B.r, e), fx };
  };
  function heldCam(i, t) {   // plano i parado (com leve deriva)
    const [t0, F] = SH[i], t1 = i < SH.length - 1 ? SH[i + 1][0] : DUR, last = i === SH.length - 1, u = last ? 0 : (t - t0) / (t1 - t0);
    return { cx: F.cx, cy: F.cy, s: F.s * (1 + 0.04 * u), r: F.r * (1 - 0.25 * u), fx: F.fx };
  }
  function camBase(t) {
    let i = 0; while (i < SH.length - 1 && t >= SH[i + 1][0]) i++;
    const [t0, , d] = SH[i], G = heldCam(i, t);
    if (i > 0 && d > 0) { const u = seg(t, t0, t0 + d); if (u < 1) return lerpCam(heldCam(i - 1, t0), G, easeInOut(u)); }
    return G;
  }
  const IMPACTS = [[LAND.motiv, 1], [LAND.ego, 1], [LAND.disc, 0.8], [COLL + 0.16, 0.8], [REGRAB + 0.1, 1.6]];
  function camAt(t) {
    const C = camBase(t); let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const k = a * Math.exp(-dd * 9); ox += 15 * k * Math.sin(dd * 70); oy += 12 * k * Math.cos(dd * 83); } }
    for (const ts of PUSHES) { const dd = t - ts; if (dd >= 0 && dd < 0.3) C.s *= 1 + 0.012 * Math.exp(-dd * 14); }
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];

  // ---------- cenário: telhado, cidade ao fundo, lua, chuva ----------
  const BLD = (() => { const r = mulberry32(4242), out = []; let x = -1400; while (x < 2600) { const w = 90 + r() * 170, h = 120 + r() * 520; const wins = []; for (let yy = 30; yy < h - 20; yy += 34) for (let xx = 16; xx < w - 22; xx += 28) if (r() < 0.22) wins.push([xx, yy, 0.35 + 0.65 * r()]); out.push({ x, w, h, wins, tone: 20 + r() * 12 }); x += w + 6 + r() * 30; } return out; })();
  function drawBG(c, C, t) {
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#07070a'); sky.addColorStop(0.55, '#16161b'); sky.addColorStop(1, '#0b0b0d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    const lightning = t >= REGRAB ? Math.exp(-(t - REGRAB) * 5) : 0;
    const M = matOf(Object.assign({}, C, { cx: C.cx * 0.45 + 340, cy: C.cy * 0.45 + 560, ox: C.ox * 0.3, oy: C.oy * 0.3 }), 0.5);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    // lua
    const mx = 1500, my = 120; const mg = c.createRadialGradient(mx, my, 0, mx, my, 260); mg.addColorStop(0, 'rgba(240,238,230,0.35)'); mg.addColorStop(1, 'rgba(240,238,230,0)'); c.fillStyle = mg; c.fillRect(mx - 260, my - 260, 520, 520);
    c.fillStyle = '#e9e7df'; c.beginPath(); c.arc(mx, my, 70, 0, TAU); c.fill();
    const base = 1180;
    for (const b of BLD) {
      c.fillStyle = `rgb(${b.tone + 40 * lightning},${b.tone + 40 * lightning},${b.tone + 4 + 40 * lightning})`; c.fillRect(b.x, base - b.h, b.w, b.h + 900);
      for (const [wx, wy, a] of b.wins) { c.fillStyle = `rgba(236,232,218,${(0.32 * a).toFixed(3)})`; c.fillRect(b.x + wx, base - b.h + wy, 12, 16); }
    }
    if (lightning > 0.02) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgba(230,232,240,${(0.35 * lightning).toFixed(3)})`; c.fillRect(0, 0, W, H); }
  }
  function drawRoof(c, t) {
    // mureta do telhado
    c.fillStyle = '#26262b'; c.fillRect(-1400, FLOOR - 96, 4000, 96); c.fillStyle = '#3a3a40'; c.fillRect(-1400, FLOOR - 104, 4000, 12);
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; for (let x = -1400; x < 2600; x += 120) { c.beginPath(); c.moveTo(x, FLOOR - 92); c.lineTo(x, FLOOR); c.stroke(); }
    // caixa d'água e antena (só aparecem nos planos abertos)
    c.fillStyle = '#1e1e23'; c.strokeStyle = OUT; c.lineWidth = 5; c.beginPath(); c.roundRect(-330, FLOOR - 360, 190, 260, 10); c.fill(); c.stroke();
    c.fillRect(-310, FLOOR - 100, 16, 100); c.fillRect(-176, FLOOR - 100, 16, 100);
    c.strokeStyle = '#2c2c32'; c.lineWidth = 6; c.beginPath(); c.moveTo(1470, FLOOR - 100); c.lineTo(1470, FLOOR - 620); c.moveTo(1430, FLOOR - 520); c.lineTo(1510, FLOOR - 520); c.moveTo(1440, FLOOR - 440); c.lineTo(1500, FLOOR - 440); c.stroke();
    // piso molhado
    const g = c.createLinearGradient(0, FLOOR, 0, FLOOR + 500); g.addColorStop(0, '#1c1c20'); g.addColorStop(1, '#0d0d0f'); c.fillStyle = g; c.fillRect(-1400, FLOOR, 4000, 1400);
    c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(-1400, FLOOR - 2, 4000, 3);
    for (const k of KS) {   // poça embaixo de cada um, com gotas (período que fecha o loop)
      const x = X[k] - 20; c.save(); c.fillStyle = 'rgba(150,152,160,0.10)'; c.beginPath(); c.ellipse(x, FLOOR + 14, 190, 16, 0, 0, TAU); c.fill(); c.restore();
      const r = mulberry32(77 + X[k]);
      for (let i = 0; i < 5; i++) { const px = x + (r() - 0.5) * 330, per = 25 / (14 + Math.floor(r() * 8)), ph = (((t + r() * per) % per) + per) % per, u = ph / per;
        c.strokeStyle = `rgba(210,212,220,${(0.35 * (1 - u)).toFixed(3)})`; c.lineWidth = 2; c.beginPath(); c.ellipse(px, FLOOR + 12 + r() * 10, 6 + 26 * u, 2 + 6 * u, 0, 0, TAU); c.stroke(); }
    }
  }
  function beam(c, x, a) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(14px)';
    const g = c.createLinearGradient(0, -200, 0, FLOOR); g.addColorStop(0, `rgba(255,250,240,${(a * 1.1).toFixed(3)})`); g.addColorStop(1, `rgba(255,250,240,${(a * 0.35).toFixed(3)})`);
    c.fillStyle = g; c.beginPath(); c.moveTo(x - 26, -200); c.lineTo(x + 26, -200); c.lineTo(x + 210, FLOOR); c.lineTo(x - 210, FLOOR); c.closePath(); c.fill(); c.restore();
  }
  function splash(c, k, t) {   // água espirrando quando o peito bate no chão
    const t0 = k === 'obs' ? COLL + 0.16 : LAND[k]; const a = t - t0; if (a < 0 || a > 0.7) return;
    const x = X[k] + 70, r = mulberry32(900 + X[k]);
    for (let i = 0; i < 14; i++) { const vx = (r() - 0.5) * 420, vy = -(160 + r() * 320), px = x + vx * a, py = FLOOR - 10 + vy * a + 900 * a * a; if (py > FLOOR + 4) continue;
      c.fillStyle = `rgba(214,216,224,${(0.8 * (1 - a / 0.7)).toFixed(3)})`; c.beginPath(); c.ellipse(px, py, 4, 7, Math.atan2(vy + 1800 * a, vx), 0, TAU); c.fill(); }
    c.strokeStyle = `rgba(214,216,224,${(0.5 * (1 - a / 0.7)).toFixed(3)})`; c.lineWidth = 3; c.beginPath(); c.ellipse(x, FLOOR + 8, 30 + 200 * a, 6 + 22 * a, 0, 0, TAU); c.stroke();
  }
  const RAIN = (() => { const r = mulberry32(5150), out = []; for (let i = 0; i < 170; i++) out.push({ x: r() * 1500 - 210, y0: r() * 2300, m: 10 + Math.floor(r() * 5), len: 30 + r() * 50, a: 0.12 + r() * 0.22, w: 1.5 + r() * 1.5 }); return out; })();
  function drawRain(c, t, C) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.lineCap = 'round';
    for (const d of RAIN) { const L = 2300, v = L * d.m / DUR, y = ((d.y0 + v * t) % L + L) % L - 150, x = d.x + 0.22 * (y + 150) * (C.fx < 0 ? -1 : 1);
      c.strokeStyle = `rgba(220,224,232,${d.a.toFixed(3)})`; c.lineWidth = d.w; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 0.22 * d.len * (C.fx < 0 ? -1 : 1), y + d.len); c.stroke(); }
  }
  const lightOf = (k, t) => (k === 'obs' ? 1 : t > DROP[k] + 0.7 ? 0.55 : 1);
  const textOn = (t) => Math.max(t < 2.1 ? 1 : 0, t >= 23.3 ? 1 : 0, t >= 14.0 && t < 15.7 ? 1 : 0, t >= 18.85 && t < 23.3 ? 1 : 0);
  function label(c, k, t, M, C) {
    const out = k !== 'obs' && t > DROP[k] + 0.1, red = k === 'obs' && (t < TEASE || t > REGRAB) ? 1 : 0, p = proj(M, [X[k] - 10, FLOOR - 250]);
    const hide = Math.max(C.s > 1.5 ? textOn(t) : 0, 1 - smooth(seg(p[1], 330, 420)));
    if (hide > 0.99) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (out ? 0.35 : 1) * (1 - hide); c.font = `700 ${Math.round(clamp(14 * C.s, 20, 34))}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], p[0], p[1]); c.fillStyle = red ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], p[0], p[1]); c.restore();
  }

  function drawWorld(c, t, C, M) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    for (const k of KS) beam(c, X[k] - 20, k === 'obs' ? (t > REGRAB || t < TEASE ? 0.15 : 0.1) : (lightOf(k, t) > 0.9 ? 0.08 : 0.035));
    if (t > REGRAB || t < TEASE) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(X.obs, FLOOR - 90, 0, X.obs, FLOOR - 90, 380); g.addColorStop(0, 'rgba(214,80,66,0.2)'); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(X.obs - 400, FLOOR - 480, 800, 800); c.restore(); }
    drawRoof(c, t);
    for (const k of KS) {
      const st = stateOf[k](t), R = rigP(st), light = lightOf(k, t);
      c.save(); c.translate(st.x, FLOOR + 3); c.scale(1, 0.14); const sg = c.createRadialGradient(0, 0, 0, 0, 0, 190); sg.addColorStop(0, 'rgba(0,0,0,0.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.beginPath(); c.arc(0, 0, 190, 0, TAU); c.fill(); c.restore();
      const o = {}; if (k === 'obs') o.red = pain(t);
      drawSide(c, R, light, o);
      if (k === 'obs' && o.red > 0.4) {   // tracinhos de dor nos cotovelos a cada esforço
        const evs = [0.3, ...REPS.obs.filter((x) => x > PAIN0 + 0.4), STRUG0 + 0.6, COLL, REGRAB + 0.2, ...PUSHES, DUR - 0.6]; let sd = 9; for (const e of evs) if (t >= e) sd = t - e;
        if (sd < 0.34) { const u = sd / 0.34; c.save(); c.strokeStyle = rgb(ACC, 1, 1 - u); c.lineWidth = 6; c.lineCap = 'round';
          for (const [E, a0] of [[R.armF[1], -1.9], [R.armB[1], -2.6]]) for (let i = -1; i <= 1; i++) { const an = a0 + i * 0.42, r0 = 36 + 16 * easeOut(u), r1 = r0 + 18; c.beginPath(); c.moveTo(E[0] + Math.cos(an) * r0, E[1] + Math.sin(an) * r0); c.lineTo(E[0] + Math.cos(an) * r1, E[1] + Math.sin(an) * r1); c.stroke(); }
          c.restore(); }
      }
      splash(c, k, t);
    }
  }

  // ---------- textos (HTML) ----------
  const $ = (id) => document.getElementById(id);
  const pop = (t, t0) => (t < t0 ? 0 : 1 + 0.35 * Math.exp(-(t - t0) * 14) * Math.cos((t - t0) * 30));
  function show(el, vis, sc) { if (!el) return; el.style.opacity = String(clamp(vis)); el.style.transform = `translateX(-50%) scale(${sc.toFixed(3)})`; }
  function renderText(t) {
    const win = (a, b) => (t >= a && t < b ? smooth(seg(t, a, a + 0.08)) * (1 - smooth(seg(t, b - 0.12, b))) : 0);
    const hookOn = t < 2.1 ? 1 - smooth(seg(t, 1.9, 2.1)) : smooth(seg(t, 23.3, 23.4));
    show($('hook'), hookOn, t < 2.1 ? 1 : (pop(t, 23.3) || 1)); show($('sub'), hookOn, 1);
    show($('c0'), win(14.0, 15.65), pop(t, 14.0) || 1); show($('c1'), win(18.9, 20.85), pop(t, 18.9) || 1); show($('c2'), win(21.0, 23.25), pop(t, 21.0) || 1);
  }

  const lastM = { M: null };
  function renderAt(t) {
    t = clamp(t, 0, DUR - 1e-4);
    const C = camAt(t), M = matOf(C), P = camAt(Math.max(0, t - 1 / 30)), MP = matOf(P);
    const q = [C.cx, C.cy], d1 = proj(M, q), d0 = proj(MP, q), sp = Math.hypot(d1[0] - d0[0], d1[1] - d0[1]) + 900 * Math.abs(Math.log(C.s / P.s)) + 260 * Math.abs(C.fx - P.fx);
    const blur = t < 0.04 ? 0 : clamp((sp - 24) * 0.045, 0, 4.5);
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H);
    drawBG(lc, C, t);
    drawWorld(lc, t, C, M);
    const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
    if (blur > 0.6) { c.save(); c.filter = `blur(${blur.toFixed(1)}px)`; c.drawImage(layer, 0, 0); c.restore(); } else c.drawImage(layer, 0, 0);
    for (const k of KS) label(c, k, t, M, C);
    drawRain(c, t, C);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const fl = t >= REGRAB ? Math.exp(-(t - REGRAB) * 7) : 0;
    if (fl > 0.01) { c.fillStyle = `rgba(255,255,255,${(0.55 * fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    renderText(t);
  }

  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), flips: SH.slice(1).filter((s, i) => (s[1].fx || 1) !== (SH[i][1].fx || 1)).map((s) => s[0]),
    drops: DROP, lands: LAND, fails: FAIL0, reps: REPS, coll: COLL + 0.16, regrab: REGRAB, pushes: PUSHES, push1: PUSH1, hookPop: 23.3, c0: 14.0, c1: 18.9, c2: 21.0, tease: TEASE, end0: END0, pain0: PAIN0, strug: STRUG0,
    moans: [14.9, STRUG0 + 0.55, COLL + 0.2, 20.4, 22.3] };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
