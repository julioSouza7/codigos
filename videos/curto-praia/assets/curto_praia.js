// Formato curto (praia): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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

  // ================= CURTO · AGACHAMENTO COM SACO DE AREIA NA PRAIA, À NOITE =================
  // Sem frases, sem cortes secos, sem trocar de lado. O EGO é o mais forte (pernas vermelhas de dor, desaba na areia, levanta com a onda).
  // Loop: o fim é uma aproximação lenta que termina exatamente no 1º quadro (o ego tremendo no fundo do agachamento).
  const DUR = 25.0, TAU = 2 * Math.PI, TEASE = 1.4, END0 = 23.4;
  const ACCB = [168, 62, 52];
  const KS = ['motiv', 'ego', 'disc', 'obs'];
  const NAMES = { motiv: 'MOTIVAÇÃO', ego: 'EGO', disc: 'DISCIPLINA', obs: 'OBSESSÃO' };
  const X = { motiv: 240, disc: 500, obs: 760, ego: 1020 };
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


  // ---------- poses: agachamento com saco de areia nos ombros ----------
  const armRootP = (x, hy, lean) => [x + Math.sin(lean) * (D.torso - 12), hy - Math.cos(lean) * (D.torso - 12)];
  function sqSt(k, d, o = {}) {   // d: 0 em pé, 1 agachamento fundo
    const x = X[k], hip = [x - 30 * d, lerp(FLOOR - 170, FLOOR - 100, d) + (o.dy || 0)], lean = lerp(0.06, 0.48, d) + (o.dl || 0);
    const ar = armRootP(hip[0], hip[1], lean), nr = [Math.cos(lean), Math.sin(lean)], tv = [Math.sin(lean), -Math.cos(lean)];
    const bag = [ar[0] + nr[0] * 40 - tv[0] * 36, ar[1] + nr[1] * 40 - tv[1] * 36];
    return { x: hip[0], hipY: hip[1], lean, head: o.head ?? -0.22 * d, legs: legsTo(hip, [x + 12, FLOOR - 16], [x - 2, FLOOR - 15]),
      hands: [[bag[0] + nr[0] * 22, bag[1] + nr[1] * 22 + 4], [bag[0] + nr[0] * 14, bag[1] + nr[1] * 14 + 10]], prefF: 'down', prefB: 'down', prop: [bag[0], bag[1], 1, lean] };
  }
  const bagSand = (k) => [X[k] + 70, FLOOR - 16, 0, 0];
  const withBag = (s, p) => Object.assign(s, { prop: p });
  const downSt = (k, o = {}) => { const x = X[k], hip = [x - 6, FLOOR - 95 + (o.dy || 0)]; return withBag({ x: hip[0], hipY: hip[1], lean: o.lean ?? 1.0, head: o.head ?? 0.55, legs: { fT: 0, fS: -1.85, bT: 0.04, bS: -1.82 }, hands: [[x + 92, FLOOR - 13], [x + 78, FLOOR - 13]], prefF: 'down', prefB: 'down' }, bagSand(k)); };
  const sitSand = (k) => withBag({ x: X[k] - 40, hipY: FLOOR - 17, lean: 0.42, head: 0.75, legs: { fT: 2.3, fS: 0.8, bT: 2.15, bS: 0.7 }, hands: [[X[k] + 20, FLOOR - 62], [X[k] + 8, FLOOR - 58]], prefF: 'down', prefB: 'down' }, bagSand(k));
  const hipsUp = (k) => { const x = X[k], hip = [x, FLOOR - 170]; return withBag({ x, hipY: hip[1], lean: -0.03, head: -0.1, legs: legsTo(hip, [x + 8, FLOOR - 16], [x - 4, FLOOR - 15]), hands: [[x + 16, FLOOR - 186], [x + 6, FLOOR - 190]], prefF: 'back', prefB: 'back' }, bagSand(k)); };

  // ---------- tempos ----------
  const sqD = (ph) => (ph < 0.42 ? easeInOut(ph / 0.42) : ph < 0.5 ? 1 : ph < 0.88 ? 1 - easeInOut((ph - 0.5) / 0.38) : 0);
  const CYC = { motiv: [TEASE, 0.4, 8, 0.95, 0.45], disc: [TEASE, 0.56, 13, 1.0, 0.4], obs: [TEASE, 0.7, 16, 1.05, 0.55], ego: [TEASE, 0.62, 25] };
  const FAIL0 = {}, DROP = {}, LAND = {};
  for (const k of ['motiv', 'disc', 'obs']) { const [t0, P, n, fd] = CYC[k]; FAIL0[k] = +(t0 + P * n).toFixed(3); DROP[k] = +(FAIL0[k] + fd).toFixed(3); LAND[k] = +(DROP[k] + 0.25).toFixed(3); }
  const failD = (k, t) => { const u = seg(t, FAIL0[k], DROP[k]), pm = CYC[k][4]; return u < 0.3 ? easeInOut(u / 0.3) : u < 0.62 ? 1 - pm * easeOut((u - 0.3) / 0.32) : 1 - pm + 0.06 * Math.abs(Math.sin((u - 0.62) * 30)); };
  const STRUG0 = +(TEASE + 0.62 * 25).toFixed(3), COLL = 18.2, REGRAB = 18.85, PUSH0 = 19.3, PUSH1 = END0 + 0.15, PP = 0.46, PAIN0 = 12.6;
  const pain = (t) => (t < TEASE || t > END0 ? 1 : smooth(seg(t, PAIN0, PAIN0 + 1.5)));
  const shakeAmt = (t) => (t < TEASE || t > END0 ? 1 : 0.25 + 0.75 * smooth(seg(t, PAIN0 + 1.5, STRUG0 + 0.6)));
  const painHold = (t) => { const a = shakeAmt(t); return sqSt(HERO, 0.84 + 0.04 * Math.sin(t * 2.6), { dy: 2.4 * a * Math.sin(t * 61), dl: 0.012 * a * Math.sin(t * 47), head: -0.05 }); };
  const rep = (k, t, o) => sqSt(k, sqD(phOf(t, CYC[k][0], CYC[k][1])), o);
  const failSt = (k) => (t) => sqSt(k, failD(k, t), { dy: t > FAIL0[k] + 0.3 ? 2.6 * Math.sin(t * 57) : 0, head: 0.1 });
  const fallKeys = (k, end) => [[DROP[k], () => downSt(k), 0.25, easeIn], [LAND[k] + 0.6, end, 0.7]];
  const stateOf = {
    motiv: (t) => seqSt([[0, (tt) => rep('motiv', tt, { head: -0.35 - 0.1 * Math.sin(tt * 7) })], [FAIL0.motiv, failSt('motiv'), 0.06], ...fallKeys('motiv', () => sitSand('motiv'))], t),
    disc: (t) => seqSt([[0, (tt) => rep('disc', tt)], [FAIL0.disc, failSt('disc'), 0.06], ...fallKeys('disc', () => hipsUp('disc'))], t),
    obs: (t) => seqSt([[0, (tt) => rep('obs', tt, { head: -0.3 })], [FAIL0.obs, failSt('obs'), 0.06], ...fallKeys('obs', () => sitSand('obs'))], t),
    [HERO]: (t) => seqSt([
      [0, painHold],
      [TEASE, (tt) => rep(HERO, tt), 0.3],
      [STRUG0, (tt) => { const u = seg(tt, STRUG0, COLL), a = shakeAmt(tt); const d = u < 0.18 ? easeInOut(u / 0.18) : u < 0.55 ? 1 - 0.38 * easeOut((u - 0.18) / 0.37) : 0.62 + 0.07 * Math.abs(Math.sin((u - 0.55) * 26)); return sqSt(HERO, d, { dy: 2.8 * a * Math.sin(tt * 57), dl: 0.015 * a * Math.sin(tt * 49), head: 0.1 }); }, 0.06],
      [COLL, (tt) => downSt(HERO, { head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9) }), 0.2, easeIn],
      [REGRAB, () => sqSt(HERO, 0, { head: -0.35 }), 0.36, easeOut],
      [PUSH0, (tt) => sqSt(HERO, sqD(phOf(tt, PUSH0, PP)), { head: -0.2 }), 0.06],
      [PUSH1, (tt) => painHold(tt - DUR), 0.55],
    ], t),
  };
  const REPS = {}; for (const k of KS) { const [t0, P, n] = CYC[k]; REPS[k] = []; for (let i = 0; i < n; i++) REPS[k].push(+(t0 + P * (i + 0.7)).toFixed(3)); }
  const PUSHES = []; for (let n = 0; ; n++) { const ts = PUSH0 + PP * (n + 0.7); if (ts >= PUSH1) break; PUSHES.push(+ts.toFixed(3)); }

  // ---------- câmera: transições suaves, sem trocar de lado (inclinação, câmera baixa, close, plano aberto) ----------
  const F0 = { cx: X[HERO] + 45, cy: FLOOR - 140, s: 2.6, r: -0.05, fx: 1 };   // vizinha fora do quadro: 1º e último quadro iguais
  const SH = [
    [0.0, F0, 0],
    [TEASE, { cx: 640, cy: FLOOR - 190, s: 0.88, r: 0, fx: 1 }, 0.7],
    [2.6, { cx: X.motiv, cy: FLOOR - 170, s: 1.9, r: 0.04, fx: 1 }, 0.6],
    [3.4, { cx: X.motiv + 10, cy: FLOOR - 70, s: 2.3, r: -0.07, fx: 1 }, 0.5],
    [FAIL0.motiv + 0.05, { cx: X.motiv - 10, cy: FLOOR - 150, s: 2.6, r: 0.05, fx: 1 }, 0.45],
    [LAND.motiv + 0.05, { cx: X.motiv + 20, cy: FLOOR - 100, s: 2.0, r: 0.0, fx: 1 }, 0.3],
    [6.2, { cx: X.disc, cy: FLOOR - 170, s: 1.9, r: -0.05, fx: 1 }, 0.65],
    [7.4, { cx: X.disc + 10, cy: FLOOR - 230, s: 2.5, r: 0.06, fx: 1 }, 0.5],
    [FAIL0.disc + 0.05, { cx: X.disc - 10, cy: FLOOR - 140, s: 2.6, r: -0.04, fx: 1 }, 0.45],
    [LAND.disc + 0.05, { cx: X.disc + 20, cy: FLOOR - 110, s: 2.0, r: 0.02, fx: 1 }, 0.3],
    [9.9, { cx: X.obs, cy: FLOOR - 170, s: 2.0, r: 0.04, fx: 1 }, 0.65],
    [11.2, { cx: X.obs + 20, cy: FLOOR - 70, s: 2.2, r: -0.06, fx: 1 }, 0.5],
    [FAIL0.obs + 0.05, { cx: X.obs - 10, cy: FLOOR - 150, s: 2.6, r: 0.06, fx: 1 }, 0.45],
    [LAND.obs + 0.2, { cx: 640, cy: FLOOR - 200, s: 0.9, r: 0, fx: 1 }, 0.75],
    [15.3, { cx: X[HERO], cy: FLOOR - 170, s: 2.0, r: -0.05, fx: 1 }, 0.7],
    [16.3, { cx: X[HERO] + 10, cy: FLOOR - 70, s: 2.3, r: 0.07, fx: 1 }, 0.5],
    [STRUG0, { cx: X[HERO] - 10, cy: FLOOR - 150, s: 2.8, r: -0.06, fx: 1 }, 0.5],
    [COLL, { cx: X[HERO] + 30, cy: FLOOR - 70, s: 3.0, r: 0.08, fx: 1 }, 0.22],
    [REGRAB, { cx: X[HERO], cy: FLOOR - 200, s: 1.6, r: -0.03, fx: 1 }, 0.38],
    [20.0, { cx: 640, cy: FLOOR - 200, s: 0.9, r: 0, fx: 1 }, 0.75],
    [21.0, { cx: X[HERO] + 10, cy: FLOOR - 120, s: 2.3, r: 0.06, fx: 1 }, 0.55],
    [22.2, { cx: X[HERO] - 30, cy: FLOOR - 200, s: 1.5, r: -0.03, fx: 1 }, 0.55],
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
  const IMPACTS = [[LAND.motiv, 1], [LAND.disc, 1], [LAND.obs, 0.8], [COLL + 0.2, 0.8], [REGRAB + 0.1, 1.6]];
  function camAt(t) {
    const C = camBase(t); let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const k = a * Math.exp(-dd * 9); ox += 15 * k * Math.sin(dd * 70); oy += 12 * k * Math.cos(dd * 83); } }
    for (const ts of PUSHES) { const dd = t - ts; if (dd >= 0 && dd < 0.3) C.s *= 1 + 0.012 * Math.exp(-dd * 14); }
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];


  const visOf = (k, t) => (k === HERO ? 1 : t < TEASE ? 0 : t < END0 + 0.4 ? smooth(seg(t, TEASE, TEASE + 0.6)) : 1 - smooth(seg(t, END0 + 0.4, DUR - 0.15)));   // no close do começo/fim só o ego aparece (loop sem diferença)
  // ---------- cenário: praia à noite, lua, mar com ondas, areia ao vento ----------
  const WAVE = 25 / 4;   // período das ondas (fecha o loop)
  function drawBG(c, C, t) {
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#060609'); sky.addColorStop(0.5, '#15151b'); sky.addColorStop(1, '#0b0b0e');
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    const crash = t >= REGRAB ? Math.exp(-(t - REGRAB) * 3) : 0;
    const M = matOf(Object.assign({}, C, { cx: C.cx * 0.45 + 340, cy: C.cy * 0.45 + 560, ox: C.ox * 0.3, oy: C.oy * 0.3 }), 0.5);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    const mx = 1450, my = 180; const mg = c.createRadialGradient(mx, my, 0, mx, my, 300); mg.addColorStop(0, 'rgba(240,238,230,0.38)'); mg.addColorStop(1, 'rgba(240,238,230,0)'); c.fillStyle = mg; c.fillRect(mx - 300, my - 300, 600, 600);
    c.fillStyle = '#ebe9e1'; c.beginPath(); c.arc(mx, my, 74, 0, TAU); c.fill();
    const hz = 1060;   // horizonte
    const sea = c.createLinearGradient(0, hz, 0, hz + 900); sea.addColorStop(0, '#1d1d24'); sea.addColorStop(1, '#0e0e12'); c.fillStyle = sea; c.fillRect(-1600, hz, 4800, 1600);
    c.fillStyle = 'rgba(230,228,220,0.25)'; c.fillRect(-1600, hz - 1, 4800, 2);
    for (let i = 0; i < 26; i++) {   // reflexo da lua tremendo na água
      const y = hz + 14 + i * 22, w = 30 + i * 9 + 14 * Math.sin(t * 3 + i * 1.7); c.fillStyle = `rgba(236,234,226,${(0.32 - i * 0.011).toFixed(3)})`; c.fillRect(mx - w / 2 + 10 * Math.sin(t * 2 + i), y, w, 4);
    }
    for (let i = 0; i < 5; i++) {   // espuma das ondas, longe e discreta
      const ph = (((t / WAVE) + i / 5) % 1 + 1) % 1, y = lerp(hz + 40, hz + 330, easeIn(ph)), a = Math.sin(Math.PI * ph) * 0.3, r = mulberry32(60 + i);
      c.strokeStyle = `rgba(226,228,234,${a.toFixed(3)})`; c.lineWidth = 2 + 2 * ph;
      for (let x = -1500; x < 3000; x += 160 + r() * 140) { const w = 60 + r() * 120; c.beginPath(); c.moveTo(x, y + 3 * Math.sin(x)); c.lineTo(x + w, y + 3 * Math.sin(x + 1)); c.stroke(); }
    }
    c.fillStyle = '#121217'; c.beginPath(); c.moveTo(-900, hz); c.lineTo(-700, hz - 90); c.lineTo(-560, hz - 40); c.lineTo(-380, hz - 120); c.lineTo(-200, hz); c.closePath(); c.fill();   // morro distante
    if (crash > 0.02) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgba(226,228,236,${(0.22 * crash).toFixed(3)})`; c.fillRect(0, 0, W, H); }
  }
  function drawGround(c, t) {
    const shore = FLOOR - 60, crash = t >= REGRAB ? seg(t, REGRAB - 0.1, REGRAB + 1.4) : 0;
    if (crash > 0 && crash < 1) {   // a onda grande quebra quando o ego levanta: borrifo subindo atrás
      const r = mulberry32(4711), u = crash;
      for (let i = 0; i < 90; i++) { const x0 = -600 + r() * 2400, vy = 380 + r() * 520, vx = (r() - 0.5) * 120, tt = u * 1.5 - r() * 0.25; if (tt < 0) continue;
        const px = x0 + vx * tt, py = shore - vy * tt + 420 * tt * tt; if (py > shore) continue;
        c.fillStyle = `rgba(232,234,240,${(0.5 * (1 - u)).toFixed(3)})`; c.beginPath(); c.arc(px, py, 3 + 5 * r(), 0, TAU); c.fill(); }
      c.save(); c.globalAlpha = 0.28 * Math.sin(Math.PI * Math.min(1, u * 1.6)); const g = c.createLinearGradient(0, shore - 320, 0, shore); g.addColorStop(0, 'rgba(230,232,238,0)'); g.addColorStop(1, 'rgba(230,232,238,0.9)'); c.fillStyle = g; c.fillRect(-1400, shore - 320, 4000, 320); c.restore();
    }
    const wet = c.createLinearGradient(0, shore, 0, FLOOR); wet.addColorStop(0, '#26262c'); wet.addColorStop(1, '#2d2b2a'); c.fillStyle = wet; c.fillRect(-1400, shore, 4000, FLOOR - shore);
    const sand = c.createLinearGradient(0, FLOOR, 0, FLOOR + 500); sand.addColorStop(0, '#34322f'); sand.addColorStop(1, '#141413'); c.fillStyle = sand; c.fillRect(-1400, FLOOR, 4000, 1400);
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(-1400, FLOOR - 2, 4000, 3);
    const r = mulberry32(333); c.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 90; i++) { const x = -1300 + r() * 3800, y = FLOOR + 10 + r() * 300; c.fillRect(x, y, 3 + r() * 6, 2); }
  }
  function beam(c, x, a) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(14px)';
    const g = c.createLinearGradient(0, -200, 0, FLOOR); g.addColorStop(0, `rgba(255,250,240,${(a * 1.0).toFixed(3)})`); g.addColorStop(1, `rgba(255,250,240,${(a * 0.35).toFixed(3)})`);
    c.fillStyle = g; c.beginPath(); c.moveTo(x - 26, -200); c.lineTo(x + 26, -200); c.lineTo(x + 190, FLOOR); c.lineTo(x - 190, FLOOR); c.closePath(); c.fill(); c.restore();
  }
  function splash(c, k, t) {   // areia levantando quando cai de joelhos
    const t0 = k === HERO ? COLL + 0.2 : LAND[k]; const a = t - t0; if (a < 0 || a > 0.8) return;
    const x = X[k] + 30, r = mulberry32(900 + X[k]);
    for (let i = 0; i < 18; i++) { const vx = (r() - 0.5) * 380, vy = -(80 + r() * 240), px = x + vx * a, py = FLOOR - 8 + vy * a + 700 * a * a; if (py > FLOOR + 4) continue;
      c.fillStyle = `rgba(150,146,136,${(0.8 * (1 - a / 0.8)).toFixed(3)})`; c.beginPath(); c.arc(px, py, 3 + 3 * r(), 0, TAU); c.fill(); }
    c.save(); c.globalAlpha = 0.35 * (1 - a / 0.8); const g = c.createRadialGradient(x, FLOOR - 10, 0, x, FLOOR - 10, 60 + 160 * a); g.addColorStop(0, 'rgba(160,156,146,0.8)'); g.addColorStop(1, 'rgba(160,156,146,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, FLOOR - 10, 60 + 160 * a, 24 + 40 * a, 0, 0, TAU); c.fill(); c.restore();
  }
  function bagDraw(c, p, lit) {   // saco de areia abraçado no peito, ou deitado na areia
    const [x, y, on, ang] = p, w = lerp(72, 44, on), h = lerp(28, 62, on);
    c.save(); c.translate(x, y); c.rotate((ang || 0) * on); c.fillStyle = rgb([126, 122, 112], lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 12); c.fill(); c.stroke();
    c.strokeStyle = rgb([86, 82, 74], lit); c.lineWidth = 2.5; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(-w / 2 + 7, 0); c.lineTo(w / 2 - 7, 0); c.stroke(); c.restore();
  }
  const SANDP = (() => { const r = mulberry32(5150), out = []; for (let i = 0; i < 70; i++) out.push({ x0: r() * 1400, y: r() * 1920, m: 2 + Math.floor(r() * 3), a: 0.1 + r() * 0.2, s: 1.5 + r() * 2 }); return out; })();
  function drawFX(c, t) {   // areia ao vento (fecha o loop)
    c.setTransform(1, 0, 0, 1, 0, 0);
    for (const d of SANDP) { const L = 1400, v = L * d.m / DUR, x = ((d.x0 + v * t) % L + L) % L - 160, y = d.y + 14 * Math.sin(t * 2 + d.x0);
      c.fillStyle = `rgba(200,196,186,${d.a.toFixed(3)})`; c.fillRect(x, y, 8 * d.s, d.s); }
  }
  const lightOf = (k, t) => (k === HERO ? 1 : t > DROP[k] + 0.7 ? 0.55 : 1);
  const textOn = () => 0;   // sem frases na tela (pedido do usuário)
  function label(c, k, t, M, C) {
    const out = k !== HERO && t > DROP[k] + 0.1, red = k === HERO && (t < TEASE || t > REGRAB) ? 1 : 0, p = proj(M, [X[k] - 10, FLOOR - 335]);
    const hide = Math.max(C.s > 1.5 ? textOn(t) : 0, 1 - smooth(seg(p[1], 330, 420)));
    if (hide > 0.99) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (out ? 0.35 : 1) * (1 - hide); c.font = `700 ${Math.round(clamp(14 * C.s, 20, 34))}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], p[0], p[1]); c.fillStyle = red ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], p[0], p[1]); c.restore();
  }

  function drawWorld(c, t, C, M) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    for (const k of KS) if (visOf(k, t) > 0.01) beam(c, X[k] - 20, k === HERO ? (t > REGRAB || t < TEASE ? 0.15 : 0.1) : (lightOf(k, t) > 0.9 ? 0.08 : 0.035));
    if (t > REGRAB || t < TEASE) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(X[HERO], FLOOR - 150, 0, X[HERO], FLOOR - 150, 380); g.addColorStop(0, 'rgba(214,80,66,0.2)'); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(X[HERO] - 400, FLOOR - 480, 800, 800); c.restore(); }
    drawGround(c, t);
    for (const k of KS) {
      const vk = visOf(k, t); if (vk < 0.01) continue; c.save(); c.globalAlpha = vk;
      const st = stateOf[k](t), R = rigP(st), light = lightOf(k, t);
      c.save(); c.translate(st.x, FLOOR + 3); c.scale(1, 0.14); const sg = c.createRadialGradient(0, 0, 0, 0, 0, 190); sg.addColorStop(0, 'rgba(0,0,0,0.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.beginPath(); c.arc(0, 0, 190, 0, TAU); c.fill(); c.restore();
      const o = { part: 'legs' }; if (k === HERO) o.red = pain(t);
      const bl = clamp(0.35 + 0.65 * light);
      if (st.prop && st.prop[2] > 0.5) o.mid = () => bagDraw(c, st.prop, bl); else if (st.prop) bagDraw(c, st.prop, bl);
      drawSide(c, R, light, o);
      if (k === HERO && o.red > 0.4) {   // tracinhos de dor nos cotovelos a cada esforço
        const evs = [0.3, ...REPS[HERO].filter((x) => x > PAIN0 + 0.4), STRUG0 + 0.6, COLL, REGRAB + 0.2, ...PUSHES, DUR - 0.6]; let sd = 9; for (const e of evs) if (t >= e) sd = t - e;
        if (sd < 0.34) { const u = sd / 0.34; c.save(); c.strokeStyle = rgb(ACC, 1, 1 - u); c.lineWidth = 6; c.lineCap = 'round';
          for (const [E, a0] of [[R.legF[1], -1.6], [R.legB[1], -2.4]]) for (let i = -1; i <= 1; i++) { const an = a0 + i * 0.42, r0 = 36 + 16 * easeOut(u), r1 = r0 + 18; c.beginPath(); c.moveTo(E[0] + Math.cos(an) * r0, E[1] + Math.sin(an) * r0); c.lineTo(E[0] + Math.cos(an) * r1, E[1] + Math.sin(an) * r1); c.stroke(); }
          c.restore(); }
      }
      splash(c, k, t);
      c.restore();
    }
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
    const fl = t >= REGRAB ? Math.exp(-(t - REGRAB) * 7) : 0;
    if (fl > 0.01) { c.fillStyle = `rgba(255,255,255,${(0.55 * fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    renderText(t);
  }

  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), flips: SH.slice(1).filter((s, i) => (s[1].fx || 1) !== (SH[i][1].fx || 1)).map((s) => s[0]),
    drops: DROP, lands: LAND, fails: FAIL0, reps: REPS, coll: COLL + 0.2, regrab: REGRAB, pushes: PUSHES, push1: PUSH1, hookPop: 23.3, c0: 14.0, c1: 18.9, c2: 21.0, tease: TEASE, end0: END0, pain0: PAIN0, strug: STRUG0,
    moans: [14.9, STRUG0 + 0.55, COLL + 0.2, 20.4, 22.3] };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
