// Formato curto (paralelas): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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

  // ================= CURTO · PARALELAS DEBAIXO DO VIADUTO, À NOITE, COM CARROS PASSANDO EM CIMA =================
  // Sem frases, sem cortes secos, sem trocar de lado. O EGO é o mais forte (braços vermelhos de dor, os braços cedem, ele cai de joelhos,
  // um caminhão passa em cima sacudindo o viaduto e ele sobe de volta). Loop: o fim termina exatamente no 1º quadro (o ego tremendo embaixo).
  const DUR = 25.0, TAU = 2 * Math.PI, TEASE = 1.4, END0 = 23.4;
  const ACCB = [168, 62, 52];
  const KS = ['motiv', 'ego', 'disc', 'obs'];
  const NAMES = { motiv: 'MOTIVAÇÃO', ego: 'EGO', disc: 'DISCIPLINA', obs: 'OBSESSÃO' };
  const X = { motiv: 150, disc: 450, obs: 750, ego: 1050 };
  const HERO = 'ego';   // o mais forte (pedido do usuário em 29/11): vermelho de dor, desaba, levanta e não para

  // ---------- boneco de lado ----------
  function drawSide(c, R, light, o = {}) {
    const f = rgb(mixC(DARK, WHITE, light)), b = rgb(mixC(DARKB, BACK, light)), ra = o.red || 0;
    const fR = ra > 0.001 ? rgb(mixC(mixC(DARK, WHITE, light), mixC(DARK, ACC, light), ra)) : f;
    const bR = ra > 0.001 ? rgb(mixC(mixC(DARKB, BACK, light), mixC(DARKB, ACCB, light), ra)) : b;
    const legsRed = o.part === 'legs', fA = legsRed ? f : fR, bA = legsRed ? b : bR, fL = legsRed ? fR : f, bL = legsRed ? bR : b;
    if (light > 0.5) { c.save(); c.globalAlpha = 0.5 * (light - 0.5) * 2; c.filter = 'blur(8px)'; for (const L of [R.legB, R.armB, R.legF, R.armF, [R.hip, R.sh]]) strokePts(c, L, D.limb + 14, 'rgb(214,212,206)'); disc(c, R.head, D.headR + 9, 'rgb(214,212,206)'); c.restore(); }
    if (ra > 0.3) { c.save(); c.globalAlpha = 0.45 * ra; c.filter = 'blur(10px)'; for (const L of (legsRed ? [R.legB, R.legF] : [R.armB, R.armF])) strokePts(c, L, D.limb + 20, rgb(ACC)); c.restore(); }
    limb(c, R.legB, D.limb, bL); limb(c, R.armB, D.limb, bA);
    strokePts(c, [R.hip, R.sh], D.torsoW + 2 * D.ol, OUT); strokePts(c, R.legF, D.limb + 2 * D.ol, OUT);
    strokePts(c, [R.hip, R.sh], D.torsoW, f); strokePts(c, R.legF, D.limb, fL);
    disc(c, R.head, D.headR + D.ol, OUT); disc(c, R.head, D.headR, f);
    if (o.mid) o.mid();
    limb(c, R.armF, D.limb, fA);
  }
  function leg2(hip, an) {
    const dx = an[0] - hip[0], dy = an[1] - hip[1], d = clamp(Math.hypot(dx, dy), 8, D.thigh + D.shin - 0.5), a = Math.atan2(dx, dy);
    const A = Math.acos(clamp((D.thigh * D.thigh + d * d - D.shin * D.shin) / (2 * D.thigh * d), -1, 1)), fT = a + A, knee = [hip[0] + Math.sin(fT) * D.thigh, hip[1] + Math.cos(fT) * D.thigh];
    return [fT, Math.atan2(an[0] - knee[0], an[1] - knee[1])];
  }
  const legsTo = (hip, aF, aB) => { const [fT, fS] = leg2(hip, aF), [bT, bS] = leg2(hip, aB); return { fT, fS, bT, bS }; };
  const mixL = (a, b, u) => ({ fT: lerp(a.fT, b.fT, u), fS: lerp(a.fS, b.fS, u), bT: lerp(a.bT, b.bT, u), bS: lerp(a.bS, b.bS, u) });
  const mixP = (A, B, u) => ({ x: lerp(A.x, B.x, u), hipY: lerp(A.hipY, B.hipY, u), lean: lerp(A.lean, B.lean, u), head: lerp(A.head || 0, B.head || 0, u),
    legs: mixL(A.legs, B.legs, u), hands: [P2(A.hands[0], B.hands[0], u), P2(A.hands[1], B.hands[1], u)], prefF: u < 0.5 ? A.prefF : B.prefF, prefB: u < 0.5 ? A.prefB : B.prefB,
    prop: A.prop && B.prop ? A.prop.map((v, i) => lerp(v, B.prop[i], u)) : (u < 0.5 ? A.prop : B.prop) });
  function seqSt(keys, t) {
    let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const cur = keys[i][1](t); if (i === 0) return cur;
    const t1 = keys[i][0], dur = keys[i][2] || 0.3, ease = keys[i][3] || easeInOut, u = ease(seg(t, t1, t1 + dur));
    return u >= 1 ? cur : mixP(keys[i - 1][1](t1), cur, u);
  }
  const phOf = (t, t0, P) => (((t - t0) / P) % 1 + 1) % 1;


  // ---------- poses: paralelas (de lado). As duas barras se sobrepõem: a de trás fica atrás do corpo, a da frente na frente ----------
  const BARY = FLOOR - 205;
  function dipSt(k, p, o = {}) {   // p = 1 em cima (braços esticados), 0 embaixo
    const x = X[k], lean = lerp(0.46, 0.12, p) + (o.L || 0), ar = [x + 4 + 46 * (1 - p), BARY - 6 - lerp(54, 108, p) + (o.dy || 0)];
    const hip = [ar[0] - Math.sin(lean) * (D.torso - 12), ar[1] + Math.cos(lean) * (D.torso - 12)], sw = o.sw || 0;
    return { x: hip[0], hipY: hip[1], lean, head: o.head ?? -0.05, legs: { fT: 0.3 + sw, fS: -1.15 + sw, bT: 0.12 + sw, bS: -1.3 + sw }, hands: [[x + 6 + (o.jit || 0), BARY - 6], [x - 2, BARY - 8]], prefF: 'back', prefB: 'back' };
  }
  const dropSt = (k) => { const x = X[k], hip = [x - 4, FLOOR - 156]; return { x: hip[0], hipY: hip[1], lean: 0.2, head: 0.3, legs: legsTo(hip, [x + 22, FLOOR - 16], [x - 18, FLOOR - 15]), hands: [[x + 34, BARY + 50], [x + 22, BARY + 54]], prefF: 'back', prefB: 'back' }; };
  const kneelSit = (k) => { const x = X[k], hip = [x - 20, FLOOR - 44]; return { x: hip[0], hipY: hip[1], lean: 0.55, head: 0.6, legs: { fT: 1.2, fS: -1.6, bT: 1.15, bS: -1.62 }, hands: [[x + 66, FLOOR - 16], [x + 54, FLOOR - 15]], prefF: 'down', prefB: 'down' }; };
  const kneelUp = (k) => { const x = X[k], hip = [x - 10, FLOOR - 95]; return { x: hip[0], hipY: hip[1], lean: 0.04, head: -0.05, legs: { fT: 0, fS: -1.85, bT: 0.04, bS: -1.82 }, hands: [[x + 22, FLOOR - 84], [x + 12, FLOOR - 82]], prefF: 'down', prefB: 'down' }; };
  const handsKnees = (k) => { const x = X[k] - 10, hip = [x, FLOOR - 150]; return { x, hipY: hip[1], lean: 0.95, head: 0.2, legs: legsTo(hip, [x + 14, FLOOR - 16], [x - 10, FLOOR - 15]), hands: [[x + 62, FLOOR - 92], [x + 50, FLOOR - 88]], prefF: 'back', prefB: 'back' }; };

  // ---------- tempos ----------
  const CYC = { motiv: [TEASE, 0.75, 4, 1.0], disc: [TEASE, 0.8, 9, 1.0], obs: [TEASE, 0.85, 13, 1.05], ego: [TEASE, 0.8, 20] };
  const FAIL0 = {}, DROP = {}, LAND = {};
  for (const k of ['motiv', 'disc', 'obs']) { const [t0, P, n, fd] = CYC[k]; FAIL0[k] = +(t0 + P * n).toFixed(3); DROP[k] = +(FAIL0[k] + fd).toFixed(3); LAND[k] = +(DROP[k] + 0.18).toFixed(3); }
  const STRUG0 = +(TEASE + 0.8 * 20).toFixed(3), COLL = 18.2, REGRAB = 18.85, PUSH0 = 19.3, PUSH1 = END0 + 0.15, PP = 0.56, PAIN0 = 12.6;
  const pain = (t) => (t < TEASE || t > END0 ? 1 : smooth(seg(t, PAIN0, PAIN0 + 1.5)));
  const shakeAmt = (t) => (t < TEASE || t > END0 ? 1 : 0.25 + 0.75 * smooth(seg(t, PAIN0 + 1.5, STRUG0 + 0.6)));
  const dipP = (ph) => 0.5 + 0.5 * Math.cos(TAU * ph);
  const painHold = (t) => { const a = shakeAmt(t); return dipSt(HERO, 0.26 + 0.06 * Math.sin(t * 2.6) + 0.02 * a * Math.sin(t * 53), { dy: 2 * a * Math.sin(t * 61), jit: 2 * a * Math.sin(t * 43), head: 0.12, sw: 0.04 * Math.sin(t * 1.9) }); };
  const rep = (k, t, o) => dipSt(k, dipP(phOf(t, CYC[k][0], CYC[k][1])), o);
  const failSt = (k) => (t) => { const u = seg(t, FAIL0[k], DROP[k]); return dipSt(k, lerp(dipP(phOf(t, CYC[k][0], CYC[k][1] * (1 + 0.8 * u))), 0.1, easeOut(u)), { dy: t > FAIL0[k] + 0.25 ? 2.4 * Math.sin(t * 57) : 0, jit: 2 * u * Math.sin(t * 49), head: 0.15 }); };
  const fallKeys = (k, end) => [[DROP[k], () => dropSt(k), 0.18, easeIn], [LAND[k] + 0.5, end, 0.7]];
  const stateOf = {
    motiv: (t) => seqSt([[0, (tt) => rep('motiv', tt, { head: -0.12 - 0.08 * Math.sin(tt * 7) })], [FAIL0.motiv, failSt('motiv'), 0.06], ...fallKeys('motiv', () => kneelSit('motiv'))], t),
    disc: (t) => seqSt([[0, (tt) => rep('disc', tt)], [FAIL0.disc, failSt('disc'), 0.06], ...fallKeys('disc', () => handsKnees('disc'))], t),
    obs: (t) => seqSt([[0, (tt) => rep('obs', tt, { head: -0.1 })], [FAIL0.obs, failSt('obs'), 0.06], ...fallKeys('obs', () => kneelUp('obs'))], t),
    [HERO]: (t) => seqSt([
      [0, painHold],
      [TEASE, (tt) => rep(HERO, tt), 0.3],
      [STRUG0, (tt) => { const u = seg(tt, STRUG0, COLL), a = shakeAmt(tt); return dipSt(HERO, lerp(dipP(phOf(tt, TEASE, CYC.ego[1] * (1 + 0.9 * u))), 0.12, easeIn(u)), { dy: 2.6 * a * Math.sin(tt * 57), jit: 2.4 * a * Math.sin(tt * 49), head: 0.15 }); }, 0.06],
      [COLL, () => dropSt(HERO), 0.16, easeIn],
      [COLL + 0.3, (tt) => kneelSit(HERO), 0.25],
      [REGRAB, () => dipSt(HERO, 1, { head: -0.25 }), 0.32, easeOut],
      [PUSH0, (tt) => dipSt(HERO, dipP(phOf(tt, PUSH0, PP)), { head: -0.12 }), 0.1],
      [PUSH1, (tt) => painHold(tt - DUR), 0.55],
    ], t),
  };
  const REPS = {}; for (const k of KS) { const [t0, P, n] = CYC[k]; REPS[k] = []; for (let i = 0; i < n; i++) REPS[k].push(+(t0 + P * (i + 0.75)).toFixed(3)); }
  const PUSHES = []; for (let n = 0; ; n++) { const ts = PUSH0 + PP * (n + 0.75); if (ts >= PUSH1) break; PUSHES.push(+ts.toFixed(3)); }

  // ---------- câmera: transições suaves, sem trocar de lado ----------
  const F0 = { cx: X[HERO] + 30, cy: FLOOR - 235, s: 2.35, r: -0.05, fx: 1 };
  const SH = [
    [0.0, F0, 0],
    [TEASE, { cx: 600, cy: FLOOR - 290, s: 0.76, r: 0, fx: 1 }, 0.7],
    [2.5, { cx: X.motiv + 20, cy: FLOOR - 250, s: 1.8, r: 0.04, fx: 1 }, 0.6],
    [3.3, { cx: X.motiv + 40, cy: FLOOR - 150, s: 2.4, r: -0.07, fx: 1 }, 0.5],
    [FAIL0.motiv + 0.05, { cx: X.motiv + 30, cy: FLOOR - 230, s: 2.6, r: 0.05, fx: 1 }, 0.4],
    [LAND.motiv + 0.05, { cx: X.motiv + 20, cy: FLOOR - 160, s: 2.0, r: 0.0, fx: 1 }, 0.3],
    [6.4, { cx: X.disc + 20, cy: FLOOR - 250, s: 1.8, r: -0.05, fx: 1 }, 0.65],
    [7.4, { cx: X.disc + 40, cy: FLOOR - 140, s: 2.5, r: 0.06, fx: 1 }, 0.5],
    [FAIL0.disc + 0.05, { cx: X.disc + 30, cy: FLOOR - 230, s: 2.6, r: -0.04, fx: 1 }, 0.4],
    [LAND.disc + 0.05, { cx: X.disc + 20, cy: FLOOR - 170, s: 2.0, r: 0.02, fx: 1 }, 0.3],
    [10.4, { cx: X.obs + 20, cy: FLOOR - 250, s: 1.8, r: 0.04, fx: 1 }, 0.65],
    [11.3, { cx: X.obs + 40, cy: FLOOR - 140, s: 2.4, r: -0.06, fx: 1 }, 0.5],
    [FAIL0.obs + 0.05, { cx: X.obs + 30, cy: FLOOR - 230, s: 2.6, r: 0.06, fx: 1 }, 0.4],
    [LAND.obs + 0.2, { cx: 600, cy: FLOOR - 300, s: 0.8, r: 0, fx: 1 }, 0.75],
    [15.3, { cx: X[HERO] + 20, cy: FLOOR - 250, s: 1.8, r: -0.05, fx: 1 }, 0.7],
    [16.3, { cx: X[HERO] + 40, cy: FLOOR - 140, s: 2.5, r: 0.07, fx: 1 }, 0.5],
    [STRUG0, { cx: X[HERO] + 30, cy: FLOOR - 220, s: 2.8, r: -0.06, fx: 1 }, 0.5],
    [COLL, { cx: X[HERO] + 30, cy: FLOOR - 110, s: 2.9, r: 0.08, fx: 1 }, 0.22],
    [REGRAB, { cx: X[HERO] + 20, cy: FLOOR - 300, s: 1.45, r: -0.03, fx: 1 }, 0.38],
    [20.0, { cx: 600, cy: FLOOR - 320, s: 0.8, r: 0, fx: 1 }, 0.75],
    [21.0, { cx: X[HERO] + 40, cy: FLOOR - 200, s: 2.2, r: 0.06, fx: 1 }, 0.55],
    [22.2, { cx: X[HERO] + 10, cy: FLOOR - 310, s: 1.4, r: -0.03, fx: 1 }, 0.55],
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
  const IMPACTS = [[LAND.motiv, 1], [LAND.disc, 1], [LAND.obs, 0.8], [COLL + 0.16, 0.8], [REGRAB + 0.05, 2.0]];
  function camAt(t) {
    const C = camBase(t); let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const k = a * Math.exp(-dd * 9); ox += 15 * k * Math.sin(dd * 70); oy += 12 * k * Math.cos(dd * 83); } }
    for (const ts of PUSHES) { const dd = t - ts; if (dd >= 0 && dd < 0.3) C.s *= 1 + 0.012 * Math.exp(-dd * 14); }
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];




  // ---------- cenário: debaixo de um viaduto à noite, pilares, carros passando em cima ----------
  const visOf = (k, t) => (k === HERO ? 1 : t < TEASE ? 0 : t < END0 + 0.4 ? smooth(seg(t, TEASE, TEASE + 0.6)) : 1 - smooth(seg(t, END0 + 0.4, DUR - 0.15)));   // no close do começo/fim só o ego aparece (loop sem diferença)
  const WIN = (() => { const r = mulberry32(4417), out = []; for (let i = 0; i < 26; i++) { const bx = -900 + i * 120 + r() * 40, bh = 220 + r() * 480; out.push({ bx, bw: 90 + r() * 50, bh, lit: Array.from({ length: 24 }, () => r() < 0.14) }); } return out; })();
  const DECK = FLOOR - 1000, CP = 25 / 8, CAR0 = 0.4;   // um carro a cada 3,125 s (fecha o loop)
  const CARS = []; for (let i = 0; i < 8; i++) CARS.push(+((CAR0 + 1.0 + i * CP) % DUR).toFixed(3));
  const TRUCK = REGRAB - 0.3, TRV = 1100;
  const carX = (t) => { const ph = (((t - CAR0) % CP) + CP) % CP; return 2400 - ph * 1800; };
  function drawBG(c, C, t) {
    c.setTransform(1, 0, 0, 1, 0, 0); const g0 = c.createLinearGradient(0, 0, 0, H); g0.addColorStop(0, '#07070a'); g0.addColorStop(0.6, '#141419'); g0.addColorStop(1, '#0b0b0d'); c.fillStyle = g0; c.fillRect(0, 0, W, H);
    const M = matOf(Object.assign({}, C, { cx: C.cx * 0.6 + 260, cy: C.cy * 0.6 + 430, ox: C.ox * 0.4, oy: C.oy * 0.4 }), 0.65);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    const base = FLOOR * 0.6 + 430 + 60;
    c.save(); c.globalCompositeOperation = 'lighter'; const cg = c.createLinearGradient(0, base - 600, 0, base); cg.addColorStop(0, 'rgba(120,120,135,0)'); cg.addColorStop(1, 'rgba(120,120,135,0.1)'); c.fillStyle = cg; c.fillRect(-1800, base - 600, 5000, 600); c.restore();
    for (const b of WIN) {
      c.fillStyle = '#111115'; c.fillRect(b.bx, base - b.bh, b.bw, b.bh + 400);
      for (let j = 0; j < b.lit.length; j++) if (b.lit[j]) { const cx = j % 3, cy = Math.floor(j / 3); if (40 + cy * 46 > b.bh - 30) continue; c.fillStyle = 'rgba(236,232,214,0.28)'; c.fillRect(b.bx + 14 + cx * 26, base - b.bh + 30 + cy * 46, 14, 20); }
    }
  }
  function vehicle(c, x, big, t) {   // silhueta escura em cima do viaduto, farol para a esquerda
    const w = big ? 360 : 190, h = big ? 150 : 64, y = DECK - 150 - h;
    c.fillStyle = '#0c0c0f'; c.beginPath(); c.roundRect(x, y, w, h, big ? 8 : 18); c.fill();
    c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(10px)';
    const g = c.createLinearGradient(x, 0, x - 700, 0); g.addColorStop(0, `rgba(250,248,236,${big ? 0.5 : 0.3})`); g.addColorStop(1, 'rgba(250,248,236,0)'); c.fillStyle = g;
    c.beginPath(); c.moveTo(x, y + h - 30); c.lineTo(x - 700, y + h - 110); c.lineTo(x - 700, y + h + 40); c.lineTo(x, y + h - 10); c.closePath(); c.fill(); c.restore();
    c.fillStyle = 'rgba(255,252,240,0.95)'; c.fillRect(x - 4, y + h - 30, 8, 12);
  }
  function drawGround(c, t) {
    const truck = t > TRUCK - 0.2 && t < TRUCK + 4.2, jolt = t > REGRAB && t < REGRAB + 0.8 ? 6 * Math.exp(-(t - REGRAB) * 5) * Math.sin((t - REGRAB) * 60) : 0;
    vehicle(c, carX(t), false, t);
    if (truck) vehicle(c, 2300 - (t - TRUCK) * TRV, true, t);
    c.fillStyle = '#26262c'; c.fillRect(-1500, DECK - 160, 4200, 14);   // guarda-corpo
    for (let x = -1500; x < 2700; x += 60) c.fillRect(x, DECK - 150, 6, 150);
    c.fillStyle = '#1a1a1f'; c.fillRect(-1500, DECK + jolt, 4200, 170);   // laje do viaduto
    c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(-1500, DECK + jolt, 4200, 4);
    c.fillStyle = '#141418'; for (let x = -1500; x < 2700; x += 300) c.fillRect(x, DECK + 170 + jolt, 30, 40);
    for (const px of [-260, 300, 900, 1460]) {   // pilares de concreto
      c.fillStyle = '#18181d'; c.fillRect(px - 62, DECK + 160, 124, FLOOR - DECK - 160);
      c.fillStyle = 'rgba(255,255,255,0.04)'; c.fillRect(px - 62, DECK + 160, 12, FLOOR - DECK - 160);
      c.fillStyle = '#141418'; c.fillRect(px - 90, DECK + 160, 180, 40);
    }
    for (const k of KS) {   // luminária presa embaixo da laje, uma sobre cada um
      const vk = visOf(k, t); if (vk < 0.01) continue; const lx = X[k] + 10, on = k === HERO && t > REGRAB && t < REGRAB + 0.7 ? (Math.sin(t * 70) > 0 ? 1 : 0.4) : 1;
      c.save(); c.globalAlpha = vk;
      c.fillStyle = '#2a2a30'; c.fillRect(lx - 60, DECK + 170 + jolt, 120, 14);
      c.fillStyle = `rgba(250,248,236,${(0.35 + 0.65 * on).toFixed(3)})`; c.fillRect(lx - 52, DECK + 184 + jolt, 104, 5);
      c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(16px)'; const al = (k === HERO ? 0.15 : 0.1) * on * (lightOf(k, t) > 0.9 ? 1 : 0.5);
      const gl = c.createLinearGradient(0, DECK + 190, 0, FLOOR); gl.addColorStop(0, `rgba(255,248,232,${(al * 1.7).toFixed(3)})`); gl.addColorStop(1, `rgba(255,248,232,${(al * 0.5).toFixed(3)})`); c.fillStyle = gl;
      c.beginPath(); c.moveTo(lx - 52, DECK + 190); c.lineTo(lx + 52, DECK + 190); c.lineTo(lx + 230, FLOOR); c.lineTo(lx - 230, FLOOR); c.closePath(); c.fill(); c.restore();
      c.restore();
    }
    const g = c.createLinearGradient(0, FLOOR, 0, FLOOR + 520); g.addColorStop(0, '#1e1e23'); g.addColorStop(1, '#0a0a0c'); c.fillStyle = g; c.fillRect(-1500, FLOOR, 4200, 1400);   // chão de concreto
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(-1500, FLOOR - 2, 4200, 3);
    for (const k of KS) { c.fillStyle = 'rgba(160,162,170,0.08)'; c.beginPath(); c.ellipse(X[k] + 40, FLOOR + 40, 160, 14, 0, 0, TAU); c.fill(); }   // poças refletindo a luz
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; for (let x = -1400; x < 2700; x += 300) { c.beginPath(); c.moveTo(x, FLOOR); c.lineTo(x - 140, FLOOR + 420); c.stroke(); }
  }
  function bar(c, k, near, lit) {   // barra paralela: postes + tubo
    const x = X[k] + (near ? 4 : -4), y = BARY + (near ? 0 : -8), col = near ? [178, 178, 184] : [104, 104, 110];
    for (const px of [x - 66, x + 66]) { strokePts(c, [[px, y], [px, FLOOR]], 10 + 8, OUT); strokePts(c, [[px, y], [px, FLOOR]], 10, rgb(col.map((v) => v * 0.8), lit)); c.fillStyle = OUT; c.fillRect(px - 14, FLOOR - 6, 28, 8); }
    strokePts(c, [[x - 84, y], [x + 84, y]], 12 + 8, OUT); strokePts(c, [[x - 84, y], [x + 84, y]], 12, rgb(col, lit));
  }
  const DUST = (() => { const r = mulberry32(2290), out = []; for (let i = 0; i < 60; i++) out.push({ x: X.ego - 420 + r() * 840, d: r() * 0.9, v: 500 + r() * 500, s: 2 + r() * 3 }); return out; })();
  function dustFall(c, t) {   // poeira caindo da laje quando o caminhão passa
    const a = t - REGRAB; if (a < 0 || a > 2.6) return;
    for (const p of DUST) { const u = a - p.d; if (u < 0) continue; const y = DECK + 190 + p.v * u + 300 * u * u; if (y > FLOOR) continue; c.fillStyle = `rgba(214,212,206,${(0.5 * (1 - a / 2.6)).toFixed(3)})`; c.fillRect(p.x + 10 * Math.sin(u * 3 + p.d * 9), y, p.s, p.s * 2.5); }
  }
  function splash(c, k, t) {   // poeira do concreto quando cai
    const t0 = k === HERO ? COLL + 0.16 : LAND[k]; const a = t - t0; if (a < 0 || a > 0.7) return;
    const x = X[k] + 10; c.save(); c.globalAlpha = 0.32 * (1 - a / 0.7); const g = c.createRadialGradient(x, FLOOR - 10, 0, x, FLOOR - 10, 60 + 170 * a); g.addColorStop(0, 'rgba(190,188,182,0.8)'); g.addColorStop(1, 'rgba(190,188,182,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, FLOOR - 10, 60 + 170 * a, 24 + 44 * a, 0, 0, TAU); c.fill(); c.restore();
  }
  function drawFX() {}
  const lightOf = (k, t) => (k === HERO ? 1 : t > DROP[k] + 0.7 ? 0.55 : 1);
  const textOn = () => 0;   // sem frases na tela (pedido do usuário)
  function label(c, k, t, M, C) {
    const out = k !== HERO && t > DROP[k] + 0.1, red = k === HERO && (t < TEASE || t > REGRAB) ? 1 : 0, p = proj(M, [X[k] + 10, FLOOR - 470]);
    const hide = Math.max(C.s > 1.5 ? textOn(t) : 0, 1 - smooth(seg(p[1], 330, 420)));
    if (hide > 0.99) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (out ? 0.35 : 1) * (1 - hide); c.font = `700 ${Math.round(clamp(14 * C.s, 20, 34))}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], p[0], p[1]); c.fillStyle = red ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], p[0], p[1]); c.restore();
  }

  function drawWorld(c, t, C, M) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawGround(c, t);
    if (t > REGRAB || t < TEASE) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(X[HERO], FLOOR - 220, 0, X[HERO], FLOOR - 220, 400); g.addColorStop(0, 'rgba(214,80,66,0.2)'); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(X[HERO] - 420, FLOOR - 640, 840, 840); c.restore(); }
    for (const k of KS) {
      const vk = visOf(k, t); if (vk < 0.01) continue; c.save(); c.globalAlpha = vk;
      const st = stateOf[k](t), R = rigP(st), light = lightOf(k, t), lit = clamp(0.35 + 0.65 * light);
      c.save(); c.translate(X[k], FLOOR + 3); c.scale(1, 0.14); const sg = c.createRadialGradient(0, 0, 0, 0, 0, 200); sg.addColorStop(0, 'rgba(0,0,0,0.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.beginPath(); c.arc(0, 0, 200, 0, TAU); c.fill(); c.restore();
      bar(c, k, false, lit);
      const o = { mid: () => bar(c, k, true, lit) }; if (k === HERO) o.red = pain(t);
      drawSide(c, R, light, o);
      if (k === HERO && o.red > 0.4) {   // tracinhos de dor nos cotovelos a cada esforço
        const evs = [0.3, ...REPS[HERO].filter((x) => x > PAIN0 + 0.4), STRUG0 + 0.6, COLL, REGRAB + 0.2, ...PUSHES, DUR - 0.6]; let sd = 9; for (const e of evs) if (t >= e) sd = t - e;
        if (sd < 0.34) { const u = sd / 0.34; c.save(); c.strokeStyle = rgb(ACC, 1, 1 - u); c.lineWidth = 6; c.lineCap = 'round';
          for (const [E, a0] of [[R.armF[1], -1.9], [R.armB[1], -2.7]]) for (let i = -1; i <= 1; i++) { const an = a0 + i * 0.42, r0 = 34 + 16 * easeOut(u), r1 = r0 + 18; c.beginPath(); c.moveTo(E[0] + Math.cos(an) * r0, E[1] + Math.sin(an) * r0); c.lineTo(E[0] + Math.cos(an) * r1, E[1] + Math.sin(an) * r1); c.stroke(); }
          c.restore(); }
      }
      splash(c, k, t);
      c.restore();
    }
    dustFall(c, t);
  }

  // ---------- textos (HTML) ----------
  const $ = (id) => document.getElementById(id);
  const pop = (t, t0) => (t < t0 ? 0 : 1 + 0.35 * Math.exp(-(t - t0) * 14) * Math.cos((t - t0) * 30));
  function show(el, vis, sc) { if (!el) return; el.style.opacity = String(clamp(vis)); el.style.transform = `translateX(-50%) scale(${sc.toFixed(3)})`; }
  function renderText() {}   // sem frases na tela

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
    for (const k of KS) if (visOf(k, t) > 0.5) label(c, k, t, M, C);
    drawFX(c, t);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const fl = t >= REGRAB ? Math.exp(-(t - REGRAB) * 7) : 0;   // farol do caminhão passando em cima
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${(0.4 * fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    renderText(t);
  }

  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), flips: SH.slice(1).filter((s, i) => (s[1].fx || 1) !== (SH[i][1].fx || 1)).map((s) => s[0]),
    drops: DROP, lands: LAND, fails: FAIL0, reps: REPS, coll: COLL + 0.2, regrab: REGRAB, slam: REGRAB, pushes: PUSHES, cars: CARS, push1: PUSH1, hookPop: 23.3, c0: 14.0, c1: 18.9, c2: 21.0, tease: TEASE, end0: END0, pain0: PAIN0, strug: STRUG0,
    moans: [14.9, STRUG0 + 0.3, COLL + 0.2, 20.4, 22.3] };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
