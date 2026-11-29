// Formato curto (quadra): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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

  // ================= CURTO · PULAR CORDA NUMA QUADRA DE RUA, À NOITE, COM ALAMBRADO E POSTE =================
  // Sem frases, sem cortes secos, sem trocar de lado. O EGO é o mais forte (pernas vermelhas de dor, a corda prende no pé, ele cai,
  // o poste apaga e acende de novo quando ele levanta e volta com pulo duplo). Loop: o fim termina exatamente no 1º quadro.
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


  // ---------- poses: pular corda (de lado) ----------
  const armRootP = (x, hy, lean) => [x + Math.sin(lean) * (D.torso - 12), hy - Math.cos(lean) * (D.torso - 12)];
  // ph = fase do pulo (0 = no chão). Corda: prop = [girando 0/1, fase da corda, pisada 0/1]
  function jumpSt(k, ph, o = {}) {
    const x = X[k] + (o.dx || 0), dbl = !!o.dbl, w0 = dbl ? 0.12 : 0.24, w1 = dbl ? 0.88 : 0.76;
    const air = ph > w0 && ph < w1 ? Math.sin(Math.PI * (ph - w0) / (w1 - w0)) : 0, hop = (o.hop ?? 22) * air;
    const land = ph <= w0 ? 1 - ph / w0 : ph >= w1 ? (ph - w1) / (1 - w1) : 0, bend = (o.bend ?? 12) * Math.pow(land, 1.5);
    const hip = [x, FLOOR - 168 - hop + bend + (o.dy || 0)], lean = (o.L ?? 0.07) + 0.03 * land, tuck = (dbl ? 26 : 8) * air;
    const rp = dbl ? (2 * ph) % 1 : ph, w = TAU * (o.wr ?? rp), ar = armRootP(hip[0], hip[1], lean);
    return { x, hipY: hip[1], lean, head: o.head ?? -0.06, legs: legsTo(hip, [x + 6 + tuck * 0.3, FLOOR - 16 - hop + tuck], [x - 8 + tuck * 0.2, FLOOR - 15 - hop + tuck]),
      hands: [[ar[0] + 34 + 7 * Math.sin(w), hip[1] + 2 - 7 * Math.cos(w)], [ar[0] + 22 + 7 * Math.sin(w), hip[1] + 6 - 7 * Math.cos(w)]], prefF: 'back', prefB: 'back', prop: [o.slack ? 0 : 1, rp, 0, 1] };
  }
  const downSt = (k, o = {}) => { const x = X[k] - 20, hip = [x + 14, FLOOR - 95 + (o.dy || 0)]; return { x: hip[0], hipY: hip[1], lean: o.lean ?? 1.05, head: o.head ?? 0.55, legs: { fT: 0, fS: -1.85, bT: 0.04, bS: -1.82 }, hands: [[x + 118, FLOOR - 13], [x + 104, FLOOR - 13]], prefF: 'down', prefB: 'down', prop: [0, 0.5, 0, 0] }; };
  const sitFloor = (k) => ({ x: X[k] - 50, hipY: FLOOR - 17, lean: 0.42, head: 0.75, legs: { fT: 2.3, fS: 0.8, bT: 2.15, bS: 0.7 }, hands: [[X[k] + 10, FLOOR - 62], [X[k] - 2, FLOOR - 58]], prefF: 'down', prefB: 'down', prop: [0, 0.5, 0, 0] });
  const hipsUp = (k) => { const x = X[k] - 10, hip = [x, FLOOR - 150]; return { x, hipY: hip[1], lean: 0.95, head: 0.2, legs: legsTo(hip, [x + 14, FLOOR - 16], [x - 10, FLOOR - 15]), hands: [[x + 62, FLOOR - 92], [x + 50, FLOOR - 88]], prefF: 'back', prefB: 'back', prop: [0, 0.5, 0, 0] }; };
  const caught = (k, o = {}) => { const s = jumpSt(k, 0.02, { hop: 0, bend: 16, L: 0.35, head: 0.2, dx: o.dx || 18 }); s.prop = [1, 0.46, 1, 0]; return s; };   // corda presa no pé, tropeçando para a frente

  // ---------- tempos ----------
  const CYC = { motiv: [TEASE, 0.5, 7, 1.0], disc: [TEASE, 0.46, 15, 1.0], obs: [TEASE, 0.44, 25, 1.05], ego: [TEASE, 0.42, 38] };
  const FAIL0 = {}, DROP = {}, LAND = {};
  for (const k of ['motiv', 'disc', 'obs']) { const [t0, P, n, fd] = CYC[k]; FAIL0[k] = +(t0 + P * n).toFixed(3); DROP[k] = +(FAIL0[k] + fd).toFixed(3); LAND[k] = +(DROP[k] + 0.32).toFixed(3); }
  const STRUG0 = +(TEASE + 0.42 * 38).toFixed(3), COLL = 18.2, REGRAB = 18.85, PUSH0 = 19.35, PUSH1 = END0 + 0.15, PP = 0.62, PAIN0 = 12.6;
  const pain = (t) => (t < TEASE || t > END0 ? 1 : smooth(seg(t, PAIN0, PAIN0 + 1.5)));
  const shakeAmt = (t) => (t < TEASE || t > END0 ? 1 : 0.25 + 0.75 * smooth(seg(t, PAIN0 + 1.5, STRUG0 + 0.6)));
  const painHold = (t) => { const a = shakeAmt(t); return jumpSt(HERO, phOf(t, 0, 0.5), { hop: 12 + 1.5 * a * Math.sin(t * 41), bend: 16, L: 0.12, dy: 1.8 * a * Math.sin(t * 61), head: 0.12 }); };
  const rep = (k, t, o) => jumpSt(k, phOf(t, CYC[k][0], CYC[k][1]), o);
  const failSt = (k) => (t) => { const u = seg(t, FAIL0[k], DROP[k]); return jumpSt(k, phOf(t, CYC[k][0], CYC[k][1] * (1 + 0.7 * u)), { hop: 22 * (1 - 0.6 * u), bend: 12 + 8 * u, L: 0.07 + 0.12 * u, dy: t > FAIL0[k] + 0.25 ? 2.4 * Math.sin(t * 57) : 0, head: 0.1 }); };
  const fallKeys = (k, end) => [[DROP[k], () => caught(k), 0.12, easeIn], [DROP[k] + 0.14, () => downSt(k), 0.22, easeIn], [LAND[k] + 0.6, end, 0.7]];
  const stateOf = {
    motiv: (t) => seqSt([[0, (tt) => rep('motiv', tt, { head: -0.12 - 0.08 * Math.sin(tt * 7) })], [FAIL0.motiv, failSt('motiv'), 0.06], ...fallKeys('motiv', () => sitFloor('motiv'))], t),
    disc: (t) => seqSt([[0, (tt) => rep('disc', tt)], [FAIL0.disc, failSt('disc'), 0.06], ...fallKeys('disc', () => hipsUp('disc'))], t),
    obs: (t) => seqSt([[0, (tt) => rep('obs', tt, { head: -0.1 })], [FAIL0.obs, failSt('obs'), 0.06], ...fallKeys('obs', () => downSt('obs', { head: 0.7 }))], t),
    [HERO]: (t) => seqSt([
      [0, painHold],
      [TEASE, (tt) => rep(HERO, tt), 0.3],
      [STRUG0, (tt) => { const u = seg(tt, STRUG0, COLL - 0.14), a = shakeAmt(tt); return jumpSt(HERO, phOf(tt, TEASE, CYC.ego[1] * (1 + 0.6 * u)), { hop: 22 * (1 - 0.6 * u), bend: 14 + 8 * u, L: 0.1 + 0.12 * u, dy: 2.6 * a * Math.sin(tt * 57), head: 0.12 }); }, 0.06],
      [COLL - 0.14, () => caught(HERO), 0.12, easeIn],
      [COLL, (tt) => downSt(HERO, { head: 0.6 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9) }), 0.2, easeIn],
      [REGRAB, () => { const s = jumpSt(HERO, 0, { hop: 0, bend: 26, L: 0.16, head: -0.25, wr: 0.62 }); s.prop = [1, 0.7, 0, 0]; return s; }, 0.32, easeOut],
      [PUSH0, (tt) => jumpSt(HERO, phOf(tt, PUSH0, PP), { dbl: true, hop: 50, bend: 18, head: -0.15 }), 0.14],
      [PUSH1, (tt) => painHold(tt - DUR), 0.55],
    ], t),
  };
  const REPS = {}; for (const k of KS) { const [t0, P, n] = CYC[k]; REPS[k] = []; for (let i = 0; i < n; i++) REPS[k].push(+(t0 + P * (i + 0.5)).toFixed(3)); }
  const PUSHES = []; for (let n = 0; ; n++) { const ts = PUSH0 + PP * (n + 0.5); if (ts >= PUSH1) break; PUSHES.push(+ts.toFixed(3)); }
  const WHIPS = []; for (const p of PUSHES) WHIPS.push(+(p - PP / 4).toFixed(3), +(p + PP / 4).toFixed(3));   // duas passadas da corda por pulo

  // ---------- câmera: transições suaves, sem trocar de lado ----------
  const F0 = { cx: X[HERO] + 30, cy: FLOOR - 175, s: 2.15, r: -0.05, fx: 1 };
  const SH = [
    [0.0, F0, 0],
    [TEASE, { cx: 600, cy: FLOOR - 230, s: 0.74, r: 0, fx: 1 }, 0.7],
    [2.6, { cx: X.motiv + 20, cy: FLOOR - 170, s: 1.7, r: 0.04, fx: 1 }, 0.6],
    [3.4, { cx: X.motiv + 50, cy: FLOOR - 60, s: 2.4, r: -0.07, fx: 1 }, 0.5],
    [FAIL0.motiv + 0.05, { cx: X.motiv + 40, cy: FLOOR - 150, s: 2.2, r: 0.05, fx: 1 }, 0.4],
    [LAND.motiv + 0.05, { cx: X.motiv + 30, cy: FLOOR - 110, s: 1.9, r: 0.0, fx: 1 }, 0.3],
    [6.4, { cx: X.disc + 20, cy: FLOOR - 170, s: 1.8, r: -0.05, fx: 1 }, 0.65],
    [7.3, { cx: X.disc + 60, cy: FLOOR - 55, s: 2.5, r: 0.06, fx: 1 }, 0.5],
    [FAIL0.disc + 0.05, { cx: X.disc + 40, cy: FLOOR - 150, s: 2.2, r: -0.04, fx: 1 }, 0.4],
    [LAND.disc + 0.05, { cx: X.disc + 20, cy: FLOOR - 120, s: 1.9, r: 0.02, fx: 1 }, 0.3],
    [10.3, { cx: X.obs + 20, cy: FLOOR - 170, s: 1.8, r: 0.04, fx: 1 }, 0.65],
    [11.3, { cx: X.obs + 50, cy: FLOOR - 60, s: 2.4, r: -0.06, fx: 1 }, 0.5],
    [FAIL0.obs + 0.05, { cx: X.obs + 40, cy: FLOOR - 150, s: 2.2, r: 0.06, fx: 1 }, 0.4],
    [LAND.obs + 0.2, { cx: 600, cy: FLOOR - 230, s: 0.78, r: 0, fx: 1 }, 0.75],
    [15.3, { cx: X[HERO] + 20, cy: FLOOR - 170, s: 1.8, r: -0.05, fx: 1 }, 0.7],
    [16.3, { cx: X[HERO] + 50, cy: FLOOR - 55, s: 2.5, r: 0.07, fx: 1 }, 0.5],
    [STRUG0, { cx: X[HERO] + 30, cy: FLOOR - 160, s: 2.6, r: -0.06, fx: 1 }, 0.5],
    [COLL, { cx: X[HERO] + 50, cy: FLOOR - 80, s: 2.8, r: 0.08, fx: 1 }, 0.22],
    [REGRAB, { cx: X[HERO] + 20, cy: FLOOR - 220, s: 1.45, r: -0.03, fx: 1 }, 0.38],
    [20.0, { cx: 600, cy: FLOOR - 240, s: 0.78, r: 0, fx: 1 }, 0.75],
    [21.0, { cx: X[HERO] + 40, cy: FLOOR - 120, s: 2.2, r: 0.06, fx: 1 }, 0.55],
    [22.2, { cx: X[HERO] + 10, cy: FLOOR - 230, s: 1.4, r: -0.03, fx: 1 }, 0.55],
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
  const IMPACTS = [[LAND.motiv, 1], [LAND.disc, 1], [LAND.obs, 0.8], [COLL + 0.2, 0.8], [REGRAB + 0.05, 1.4]];
  function camAt(t) {
    const C = camBase(t); let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const k = a * Math.exp(-dd * 9); ox += 15 * k * Math.sin(dd * 70); oy += 12 * k * Math.cos(dd * 83); } }
    for (const ts of PUSHES) { const dd = t - ts + PP / 2; if (dd >= 0 && dd < 0.3) C.s *= 1 + 0.014 * Math.exp(-dd * 14); }
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];



  // ---------- cenário: quadra de rua à noite, alambrado, postes, cidade ao fundo ----------
  const visOf = (k, t) => (k === HERO ? 1 : t < TEASE ? 0 : t < END0 + 0.4 ? smooth(seg(t, TEASE, TEASE + 0.6)) : 1 - smooth(seg(t, END0 + 0.4, DUR - 0.15)));   // no close do começo/fim só o ego aparece (loop sem diferença)
  const WIN = (() => { const r = mulberry32(7321), out = []; for (let i = 0; i < 26; i++) { const bx = -900 + i * 120 + r() * 40, bh = 260 + r() * 520; out.push({ bx, bw: 90 + r() * 50, bh, lit: Array.from({ length: 24 }, () => r() < 0.16) }); } return out; })();
  function lampOn(k, t) {   // o poste do ego falha quando ele cai e acende de novo quando ele levanta
    if (k !== HERO) return 1;
    if (t >= STRUG0 && t < COLL + 0.15) return Math.sin(t * 37) > 0.75 ? 0.6 : 1;
    if (t >= COLL + 0.15 && t < REGRAB) return 0.12 + (Math.sin(t * 53) > 0.85 ? 0.35 : 0);
    return 1;
  }
  function drawBG(c, C, t) {
    c.setTransform(1, 0, 0, 1, 0, 0); const g0 = c.createLinearGradient(0, 0, 0, H); g0.addColorStop(0, '#08080a'); g0.addColorStop(0.6, '#16161b'); g0.addColorStop(1, '#0c0c0e'); c.fillStyle = g0; c.fillRect(0, 0, W, H);
    const M = matOf(Object.assign({}, C, { cx: C.cx * 0.6 + 260, cy: C.cy * 0.6 + 430, ox: C.ox * 0.4, oy: C.oy * 0.4 }), 0.65);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    const base = FLOOR * 0.6 + 430 + 60;
    c.save(); c.globalCompositeOperation = 'lighter'; const cg = c.createLinearGradient(0, base - 700, 0, base); cg.addColorStop(0, 'rgba(120,120,135,0)'); cg.addColorStop(1, 'rgba(120,120,135,0.12)'); c.fillStyle = cg; c.fillRect(-1800, base - 700, 5000, 700); c.restore();
    for (const b of WIN) {   // prédios com poucas janelas acesas
      c.fillStyle = '#121216'; c.fillRect(b.bx, base - b.bh, b.bw, b.bh + 400);
      for (let j = 0; j < b.lit.length; j++) if (b.lit[j]) { const cx = j % 3, cy = Math.floor(j / 3); if (40 + cy * 46 > b.bh - 30) continue; c.fillStyle = 'rgba(236,232,214,0.32)'; c.fillRect(b.bx + 14 + cx * 26, base - b.bh + 30 + cy * 46, 14, 20); }
    }
    const hx = 1480, hb = base;   // tabela de basquete ao fundo
    c.fillStyle = '#2a2a30'; c.fillRect(hx - 8, hb - 520, 16, 520); c.fillRect(hx - 8, hb - 520, -90, 12);
    c.fillStyle = '#34343b'; c.strokeStyle = '#0e0e10'; c.lineWidth = 6; c.beginPath(); c.roundRect(hx - 118, hb - 600, 28, 160, 4); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(214,80,66,0.75)'; c.lineWidth = 7; c.beginPath(); c.moveTo(hx - 120, hb - 480); c.lineTo(hx - 210, hb - 480); c.stroke();
    c.strokeStyle = 'rgba(220,220,226,0.35)'; c.lineWidth = 3; for (let i = 0; i <= 4; i++) { const x0 = hx - 120 - i * 22.5; c.beginPath(); c.moveTo(x0, hb - 480); c.lineTo(hx - 140 - i * 12.5, hb - 410); c.stroke(); }
  }
  function drawGround(c, t) {
    c.save(); c.strokeStyle = 'rgba(150,150,160,0.16)'; c.lineWidth = 2; c.beginPath();   // alambrado (malha em losango)
    const top = FLOOR - 600, bot = FLOOR - 10, hgt = bot - top;
    for (let x = -1500; x < 2700; x += 36) { c.moveTo(x, top); c.lineTo(x + hgt, bot); c.moveTo(x + hgt, top); c.lineTo(x, bot); }
    c.stroke(); c.restore();
    c.fillStyle = '#26262c'; c.fillRect(-1500, top - 8, 4200, 12); for (let x = -1400; x < 2700; x += 400) { c.fillStyle = '#222228'; c.fillRect(x - 8, top - 10, 16, bot - top + 12); }
    for (const k of KS) {   // postes: um sobre cada um
      const lx = X[k] + 150, on = lampOn(k, t), vk = visOf(k, t); if (vk < 0.01) continue;
      c.save(); c.globalAlpha = vk;
      c.fillStyle = '#1e1e23'; c.fillRect(lx - 9, FLOOR - 820, 18, 820); c.fillRect(lx - 120, FLOOR - 830, 120, 14);
      c.fillStyle = '#2e2e34'; c.beginPath(); c.moveTo(lx - 150, FLOOR - 804); c.lineTo(lx - 100, FLOOR - 822); c.lineTo(lx - 50, FLOOR - 822); c.lineTo(lx - 40, FLOOR - 804); c.closePath(); c.fill();
      c.fillStyle = `rgba(252,248,234,${(0.25 + 0.75 * on).toFixed(3)})`; c.fillRect(lx - 138, FLOOR - 806, 92, 6);
      c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(16px)'; const al = (k === HERO ? 0.15 : 0.1) * on * (lightOf(k, t) > 0.9 ? 1 : 0.5);
      const gl = c.createLinearGradient(0, FLOOR - 800, 0, FLOOR); gl.addColorStop(0, `rgba(255,248,232,${(al * 1.7).toFixed(3)})`); gl.addColorStop(1, `rgba(255,248,232,${(al * 0.5).toFixed(3)})`); c.fillStyle = gl;
      c.beginPath(); c.moveTo(lx - 140, FLOOR - 800); c.lineTo(lx - 46, FLOOR - 800); c.lineTo(lx + 140, FLOOR); c.lineTo(lx - 330, FLOOR); c.closePath(); c.fill(); c.restore();
      for (let i = 0; i < 4; i++) {   // mariposas em volta da luz (fecham o loop)
        const a = TAU * t * (i + 2) / 5 + i * 1.7, mx = lx - 92 + Math.cos(a) * (34 + 10 * i), my = FLOOR - 780 + Math.sin(a * 1.3) * (18 + 6 * i);
        c.fillStyle = `rgba(236,234,226,${(0.7 * on).toFixed(3)})`; c.fillRect(mx, my, 4, 4);
      }
      c.restore();
    }
    const g = c.createLinearGradient(0, FLOOR, 0, FLOOR + 520); g.addColorStop(0, '#1f1f24'); g.addColorStop(1, '#0b0b0d'); c.fillStyle = g; c.fillRect(-1500, FLOOR, 4200, 1400);   // asfalto da quadra
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(-1500, FLOOR - 2, 4200, 3);
    c.fillStyle = 'rgba(236,234,226,0.22)'; c.fillRect(-1500, FLOOR + 56, 4200, 6);   // linha pintada
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; for (let x = -1400; x < 2700; x += 330) { c.beginPath(); c.moveTo(x, FLOOR); c.lineTo(x + 40, FLOOR + 30); c.lineTo(x + 10, FLOOR + 90); c.stroke(); }
  }
  function ropePts(st, R, which) {
    const H = which ? R.armB[2] : R.armF[2], [on, rp, step] = st.prop, th = TAU * rp, cx = st.x + 8, cy = st.hipY - 30;
    const ry = (a) => (Math.cos(a) >= 0 ? 215 : FLOOR - 4 - cy), at = (a, f) => [cx + 150 * f * Math.sin(a), cy - ry(a) * f * Math.cos(a)];
    const Ar = at(th, 1), Qr = at(th - 0.55, 0.55), As = [st.x + 210, FLOOR - 4], Qs = [H[0] + 30, FLOOR - 4], Ac = [st.x + 40, FLOOR - 40], Qc = [st.x + 70, FLOOR - 70];
    const A = P2(P2(As, Ar, on), Ac, step), Q = P2(P2(Qs, Qr, on), Qc, step), pts = [];
    const w = 24 * on * (1 - step) * (which ? -1 : 1);   // as duas metades abrem um laço fino (a corda não parece um bastão)
    for (let j = 0; j <= 20; j++) { const u = j / 20, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), d = u * u;
      const p = [a * H[0] + b * Q[0] + d * A[0], a * H[1] + b * Q[1] + d * A[1]], tg = [2 * (1 - u) * (Q[0] - H[0]) + 2 * u * (A[0] - Q[0]), 2 * (1 - u) * (Q[1] - H[1]) + 2 * u * (A[1] - Q[1])], tl = Math.hypot(tg[0], tg[1]) || 1;
      const off = w * Math.sqrt(Math.max(0, 1 - u)) * Math.min(1, u * 3.5); pts.push([p[0] - tg[1] / tl * off, p[1] + tg[0] / tl * off]); }
    return pts;
  }
  function rope(c, st, R, which, lit) {
    const col = which ? [130, 130, 136] : [214, 212, 206];
    if (which === 1 && st.prop[0] > 0.9 && st.prop[3] > 0.5) {   // rastro da ponta da corda (arco de velocidade)
      const th = TAU * st.prop[1], cx = st.x + 8, cy = st.hipY - 30, ry = (a) => (Math.cos(a) >= 0 ? 215 : FLOOR - 4 - cy);
      c.save(); c.lineCap = 'round'; for (let i = 0; i < 10; i++) { const a0 = th - i * 0.13, a1 = a0 - 0.13; c.strokeStyle = `rgba(226,224,218,${(0.32 * (1 - i / 10)).toFixed(3)})`; c.lineWidth = 5 - i * 0.3;
        c.beginPath(); c.moveTo(cx + 150 * Math.sin(a0), cy - ry(a0) * Math.cos(a0)); c.lineTo(cx + 150 * Math.sin(a1), cy - ry(a1) * Math.cos(a1)); c.stroke(); } c.restore();
    }
    const pts = ropePts(st, R, which); strokePts(c, pts, 6 + 8, OUT); strokePts(c, pts, 6, rgb(col, lit));
    const th = (st.prop[1] % 1 + 1) % 1;
    if (which === 0 && st.prop[0] > 0.9 && st.prop[3] > 0.5 && Math.abs(th - 0.5) < 0.07) { const A = pts[pts.length - 1]; c.save(); c.strokeStyle = 'rgba(236,234,226,0.7)'; c.lineWidth = 4; c.lineCap = 'round'; for (const dx of [-26, 26]) { c.beginPath(); c.moveTo(A[0] + dx, FLOOR - 6); c.lineTo(A[0] + dx * 1.6, FLOOR - 22); c.stroke(); } c.restore(); }
  }
  function splash(c, k, t) {   // poeira do asfalto quando cai
    const t0 = k === HERO ? COLL + 0.2 : LAND[k]; const a = t - t0; if (a < 0 || a > 0.7) return;
    const x = X[k] + 60; c.save(); c.globalAlpha = 0.32 * (1 - a / 0.7); const g = c.createRadialGradient(x, FLOOR - 10, 0, x, FLOOR - 10, 60 + 170 * a); g.addColorStop(0, 'rgba(190,188,182,0.8)'); g.addColorStop(1, 'rgba(190,188,182,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, FLOOR - 10, 60 + 170 * a, 24 + 44 * a, 0, 0, TAU); c.fill(); c.restore();
  }
  function drawFX() {}
  const lightOf = (k, t) => (k === HERO ? 0.6 + 0.4 * lampOn(k, t) : t > DROP[k] + 0.7 ? 0.55 : 1);
  const textOn = () => 0;   // sem frases na tela (pedido do usuário)
  function label(c, k, t, M, C) {
    const out = k !== HERO && t > DROP[k] + 0.1, red = k === HERO && (t < TEASE || t > REGRAB) ? 1 : 0, p = proj(M, [X[k] + 10, FLOOR - 405]);
    const hide = Math.max(C.s > 1.5 ? textOn(t) : 0, 1 - smooth(seg(p[1], 330, 420)));
    if (hide > 0.99) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (out ? 0.35 : 1) * (1 - hide); c.font = `700 ${Math.round(clamp(14 * C.s, 20, 34))}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], p[0], p[1]); c.fillStyle = red ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], p[0], p[1]); c.restore();
  }

  function drawWorld(c, t, C, M) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawGround(c, t);
    if (t > REGRAB || t < TEASE) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(X[HERO], FLOOR - 150, 0, X[HERO], FLOOR - 150, 380); g.addColorStop(0, 'rgba(214,80,66,0.2)'); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(X[HERO] - 400, FLOOR - 480, 800, 800); c.restore(); }
    for (const k of KS) {
      const vk = visOf(k, t); if (vk < 0.01) continue; c.save(); c.globalAlpha = vk;
      const st = stateOf[k](t), R = rigP(st), light = lightOf(k, t), lit = clamp(0.35 + 0.65 * light);
      const hop = clamp((FLOOR - 168 - st.hipY) / 60, 0, 1);
      c.save(); c.translate(st.x, FLOOR + 3); c.scale(1 - 0.3 * hop, 0.14); const sg = c.createRadialGradient(0, 0, 0, 0, 0, 170); sg.addColorStop(0, `rgba(0,0,0,${(0.55 - 0.25 * hop).toFixed(3)})`); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.beginPath(); c.arc(0, 0, 170, 0, TAU); c.fill(); c.restore();
      const o = { part: 'legs' }; if (k === HERO) o.red = pain(t);
      rope(c, st, R, 1, lit);
      drawSide(c, R, light, o);
      rope(c, st, R, 0, lit);
      if (k === HERO && o.red > 0.4) {   // tracinhos de dor nos joelhos a cada esforço
        const evs = [0.3, ...REPS[HERO].filter((x, i) => x > PAIN0 + 0.4 && i % 2 === 0), STRUG0 + 0.6, COLL, REGRAB + 0.2, ...PUSHES, DUR - 0.6]; let sd = 9; for (const e of evs) if (t >= e) sd = t - e;
        if (sd < 0.34) { const u = sd / 0.34; c.save(); c.strokeStyle = rgb(ACC, 1, 1 - u); c.lineWidth = 6; c.lineCap = 'round';
          for (const [E, a0] of [[R.legF[1], -0.4], [R.legB[1], -2.6]]) for (let i = -1; i <= 1; i++) { const an = a0 + i * 0.42, r0 = 34 + 16 * easeOut(u), r1 = r0 + 18; c.beginPath(); c.moveTo(E[0] + Math.cos(an) * r0, E[1] + Math.sin(an) * r0); c.lineTo(E[0] + Math.cos(an) * r1, E[1] + Math.sin(an) * r1); c.stroke(); }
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
    const fl = t >= REGRAB ? Math.exp(-(t - REGRAB) * 7) : 0;   // o poste acende de novo
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${(0.4 * fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    renderText(t);
  }

  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), flips: SH.slice(1).filter((s, i) => (s[1].fx || 1) !== (SH[i][1].fx || 1)).map((s) => s[0]),
    drops: DROP, lands: LAND, fails: FAIL0, reps: REPS, coll: COLL + 0.2, regrab: REGRAB, slam: REGRAB, pushes: PUSHES, whips: WHIPS, caught: Object.fromEntries(['motiv', 'disc', 'obs'].map((k) => [k, DROP[k]])), heroCaught: COLL - 0.14, push1: PUSH1, hookPop: 23.3, c0: 14.0, c1: 18.9, c2: 21.0, tease: TEASE, end0: END0, pain0: PAIN0, strug: STRUG0,
    moans: [14.9, STRUG0 + 0.3, COLL + 0.2, 20.4, 22.3] };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
