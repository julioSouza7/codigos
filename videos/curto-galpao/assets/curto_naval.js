// Formato curto (naval): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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

  // ================= CURTO · CORDA NAVAL NUM GALPÃO VELHO, À NOITE, COM GOTEIRA =================
  // Sem frases, sem cortes secos, sem trocar de lado. O EGO é o mais forte (braços vermelhos de dor, desaba, volta batendo a corda com tudo).
  // Loop: o fim é uma aproximação lenta que termina exatamente no 1º quadro (o ego tremendo, quase largando a corda).
  const DUR = 25.0, TAU = 2 * Math.PI, TEASE = 1.4, END0 = 23.4;
  const ACCB = [168, 62, 52];
  const KS = ['motiv', 'ego', 'disc', 'obs'];
  const NAMES = { motiv: 'MOTIVAÇÃO', ego: 'EGO', disc: 'DISCIPLINA', obs: 'OBSESSÃO' };
  const X = { motiv: 60, disc: 360, obs: 660, ego: 960 };
  const HERO = 'ego';   // o mais forte (pedido do usuário em 29/11): vermelho de dor, desaba, levanta e não para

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
    legs: mixL(A.legs, B.legs, u), hands: [P2(A.hands[0], B.hands[0], u), P2(A.hands[1], B.hands[1], u)], prefF: u < 0.5 ? A.prefF : B.prefF, prefB: u < 0.5 ? A.prefB : B.prefB,
    prop: A.prop && B.prop ? A.prop.map((v, i) => lerp(v, B.prop[i], u)) : (u < 0.5 ? A.prop : B.prop) });
  function seqSt(keys, t) {
    let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const cur = keys[i][1](t); if (i === 0) return cur;
    const t1 = keys[i][0], dur = keys[i][2] || 0.3, ease = keys[i][3] || easeInOut, u = ease(seg(t, t1, t1 + dur));
    return u >= 1 ? cur : mixP(keys[i - 1][1](t1), cur, u);
  }
  const phOf = (t, t0, P) => (((t - t0) / P) % 1 + 1) % 1;


  // ---------- poses: corda naval (de lado) ----------
  const armRootP = (x, hy, lean) => [x + Math.sin(lean) * (D.torso - 12), hy - Math.cos(lean) * (D.torso - 12)];
  const ANC = (k) => [X[k] + 275, FLOOR - 20];
  function waveSt(k, a, o = {}) {
    const x = X[k], hip = [x, FLOOR - 140 + (o.dy || 0)], lean = o.L ?? 0.32, ar = armRootP(hip[0], hip[1], lean), base = [ar[0] + 66, hip[1] - 4], amp = o.amp ?? 34;
    return { x, hipY: hip[1], lean, head: o.head ?? -0.1, legs: legsTo(hip, [x + 42, FLOOR - 16], [x - 36, FLOOR - 16]),
      hands: o.hands || [[base[0], base[1] - amp * a], [base[0] - 10, base[1] + amp * a]], prefF: 'down', prefB: 'down', prop: [o.drop ? 0 : 1] };
  }
  const downSt = (k, o = {}) => { const x = X[k], hip = [x + 14, FLOOR - 95 + (o.dy || 0)]; return { x: hip[0], hipY: hip[1], lean: o.lean ?? 1.05, head: o.head ?? 0.55, legs: { fT: 0, fS: -1.85, bT: 0.04, bS: -1.82 }, hands: [[x + 118, FLOOR - 13], [x + 104, FLOOR - 13]], prefF: 'down', prefB: 'down', prop: [0] }; };
  const sitFloor = (k) => ({ x: X[k] - 30, hipY: FLOOR - 17, lean: 0.42, head: 0.75, legs: { fT: 2.3, fS: 0.8, bT: 2.15, bS: 0.7 }, hands: [[X[k] + 30, FLOOR - 62], [X[k] + 18, FLOOR - 58]], prefF: 'down', prefB: 'down', prop: [0] });
  const hipsUp = (k) => { const x = X[k], hip = [x, FLOOR - 170]; return { x, hipY: hip[1], lean: -0.03, head: -0.1, legs: legsTo(hip, [x + 8, FLOOR - 16], [x - 4, FLOOR - 15]), hands: [[x + 16, FLOOR - 186], [x + 6, FLOOR - 190]], prefF: 'back', prefB: 'back', prop: [0] }; };

  // ---------- tempos ----------
  const CYC = { motiv: [TEASE, 0.36, 9, 0.95, 0], disc: [TEASE, 0.5, 14, 1.0, 0], obs: [TEASE, 0.62, 18, 1.05, 0], ego: [TEASE, 0.52, 30] };
  const FAIL0 = {}, DROP = {}, LAND = {};
  for (const k of ['motiv', 'disc', 'obs']) { const [t0, P, n, fd] = CYC[k]; FAIL0[k] = +(t0 + P * n).toFixed(3); DROP[k] = +(FAIL0[k] + fd).toFixed(3); LAND[k] = +(DROP[k] + 0.25).toFixed(3); }
  const STRUG0 = +(TEASE + 0.52 * 30).toFixed(3), COLL = 18.2, REGRAB = 18.85, PUSH0 = 19.25, PUSH1 = END0 + 0.15, PP = 0.36, PAIN0 = 12.6;
  const pain = (t) => (t < TEASE || t > END0 ? 1 : smooth(seg(t, PAIN0, PAIN0 + 1.5)));
  const shakeAmt = (t) => (t < TEASE || t > END0 ? 1 : 0.25 + 0.75 * smooth(seg(t, PAIN0 + 1.5, STRUG0 + 0.6)));
  const wv = (k, t, t0, per, o = {}) => waveSt(k, Math.sin(TAU * (t - t0) / per), o);
  const painHold = (t) => { const a = shakeAmt(t); return waveSt(HERO, 0.25 * Math.sin(TAU * t / 1.25) + 0.05 * a * Math.sin(t * 53), { amp: 30, L: 0.4, dy: 2 * a * Math.sin(t * 61), head: 0.05 }); };
  const failSt = (k) => (t) => { const u = seg(t, FAIL0[k], DROP[k]), am = 1 - 0.8 * easeOut(u); return wv(k, t, CYC[k][0], CYC[k][1] * (1 + 0.8 * u), { amp: 34 * am, L: 0.32 + 0.15 * u, dy: t > FAIL0[k] + 0.3 ? 2.2 * Math.sin(t * 57) : 0, head: 0.1 }); };
  const fallKeys = (k, end) => [[DROP[k], () => downSt(k), 0.25, easeIn], [LAND[k] + 0.6, end, 0.7]];
  const SLAM = REGRAB + 0.3;
  const stateOf = {
    motiv: (t) => seqSt([[0, (tt) => wv('motiv', tt, TEASE, CYC.motiv[1], { head: -0.2 - 0.1 * Math.sin(tt * 7) })], [FAIL0.motiv, failSt('motiv'), 0.06], ...fallKeys('motiv', () => sitFloor('motiv'))], t),
    disc: (t) => seqSt([[0, (tt) => wv('disc', tt, TEASE, CYC.disc[1])], [FAIL0.disc, failSt('disc'), 0.06], ...fallKeys('disc', () => hipsUp('disc'))], t),
    obs: (t) => seqSt([[0, (tt) => wv('obs', tt, TEASE, CYC.obs[1], { head: -0.15 })], [FAIL0.obs, failSt('obs'), 0.06], ...fallKeys('obs', () => sitFloor('obs'))], t),
    [HERO]: (t) => seqSt([
      [0, painHold],
      [TEASE, (tt) => wv(HERO, tt, TEASE, CYC.ego[1]), 0.3],
      [STRUG0, (tt) => { const u = seg(tt, STRUG0, COLL), a = shakeAmt(tt); return wv(HERO, tt, TEASE, CYC.ego[1] * (1 + 0.9 * u), { amp: 34 * (1 - 0.75 * u), L: 0.32 + 0.12 * u, dy: 2.6 * a * Math.sin(tt * 57), head: 0.1 }); }, 0.06],
      [COLL, (tt) => downSt(HERO, { head: 0.55 + 0.04 * Math.sin(tt * 5), dy: 1.5 * Math.sin(tt * 9) }), 0.2, easeIn],
      [REGRAB, (tt) => { const u = seg(tt, REGRAB, SLAM), ar = armRootP(X[HERO], FLOOR - 140, 0.1); const up = [[ar[0] + 50, ar[1] - 60], [ar[0] + 40, ar[1] - 54]], dn = [[ar[0] + 96, FLOOR - 58], [ar[0] + 86, FLOOR - 56]];
        return waveSt(HERO, 0, { L: lerp(0.05, 0.6, easeIn(u)), head: -0.2, hands: u < 1 ? [P2(up[0], dn[0], easeIn(u)), P2(up[1], dn[1], easeIn(u))] : dn }); }, 0.3, easeOut],
      [PUSH0, (tt) => wv(HERO, tt, PUSH0, PP, { amp: 40, head: -0.15 }), 0.12],
      [PUSH1, (tt) => painHold(tt - DUR), 0.55],
    ], t),
  };
  const REPS = {}; for (const k of KS) { const [t0, P, n] = CYC[k]; REPS[k] = []; for (let i = 0; i < n; i++) REPS[k].push(+(t0 + P * (i + 0.25)).toFixed(3)); }
  const PUSHES = []; for (let n = 0; ; n++) { const ts = PUSH0 + PP * (n + 0.25); if (ts >= PUSH1) break; PUSHES.push(+ts.toFixed(3)); }

  // ---------- câmera: transições suaves, sem trocar de lado ----------
  const F0 = { cx: X[HERO] + 120, cy: FLOOR - 150, s: 2.3, r: -0.05, fx: 1 };
  const SH = [
    [0.0, F0, 0],
    [TEASE, { cx: 650, cy: FLOOR - 220, s: 0.74, r: 0, fx: 1 }, 0.7],
    [2.6, { cx: X.motiv + 110, cy: FLOOR - 150, s: 1.7, r: 0.04, fx: 1 }, 0.6],
    [3.5, { cx: X.motiv + 60, cy: FLOOR - 70, s: 2.2, r: -0.07, fx: 1 }, 0.5],
    [FAIL0.motiv + 0.05, { cx: X.motiv + 40, cy: FLOOR - 170, s: 2.5, r: 0.05, fx: 1 }, 0.45],
    [LAND.motiv + 0.05, { cx: X.motiv + 80, cy: FLOOR - 100, s: 2.0, r: 0.0, fx: 1 }, 0.3],
    [6.0, { cx: X.disc + 110, cy: FLOOR - 160, s: 1.8, r: -0.05, fx: 1 }, 0.65],
    [7.3, { cx: X.disc + 180, cy: FLOOR - 60, s: 2.3, r: 0.06, fx: 1 }, 0.5],
    [FAIL0.disc + 0.05, { cx: X.disc + 40, cy: FLOOR - 170, s: 2.5, r: -0.04, fx: 1 }, 0.45],
    [LAND.disc + 0.05, { cx: X.disc + 80, cy: FLOOR - 110, s: 2.0, r: 0.02, fx: 1 }, 0.3],
    [9.9, { cx: X.obs + 110, cy: FLOOR - 160, s: 1.8, r: 0.04, fx: 1 }, 0.65],
    [11.3, { cx: X.obs + 60, cy: FLOOR - 70, s: 2.2, r: -0.06, fx: 1 }, 0.5],
    [FAIL0.obs + 0.05, { cx: X.obs + 40, cy: FLOOR - 170, s: 2.5, r: 0.06, fx: 1 }, 0.45],
    [LAND.obs + 0.2, { cx: 650, cy: FLOOR - 230, s: 0.78, r: 0, fx: 1 }, 0.75],
    [15.3, { cx: X[HERO] + 100, cy: FLOOR - 160, s: 1.8, r: -0.05, fx: 1 }, 0.7],
    [16.3, { cx: X[HERO] + 180, cy: FLOOR - 60, s: 2.3, r: 0.07, fx: 1 }, 0.5],
    [STRUG0, { cx: X[HERO] + 40, cy: FLOOR - 170, s: 2.7, r: -0.06, fx: 1 }, 0.5],
    [COLL, { cx: X[HERO] + 60, cy: FLOOR - 80, s: 2.8, r: 0.08, fx: 1 }, 0.22],
    [REGRAB, { cx: X[HERO] + 130, cy: FLOOR - 200, s: 1.45, r: -0.03, fx: 1 }, 0.38],
    [20.0, { cx: 650, cy: FLOOR - 230, s: 0.78, r: 0, fx: 1 }, 0.75],
    [21.0, { cx: X[HERO] + 60, cy: FLOOR - 130, s: 2.2, r: 0.06, fx: 1 }, 0.55],
    [22.2, { cx: X[HERO] + 140, cy: FLOOR - 200, s: 1.4, r: -0.03, fx: 1 }, 0.55],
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
  const IMPACTS = [[LAND.motiv, 1], [LAND.disc, 1], [LAND.obs, 0.8], [COLL + 0.2, 0.8], [SLAM, 1.8]];
  function camAt(t) {
    const C = camBase(t); let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const k = a * Math.exp(-dd * 9); ox += 15 * k * Math.sin(dd * 70); oy += 12 * k * Math.cos(dd * 83); } }
    for (const ts of PUSHES) { const dd = t - ts; if (dd >= 0 && dd < 0.3) C.s *= 1 + 0.012 * Math.exp(-dd * 14); }
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];


  // ---------- cenário: galpão velho à noite, lâmpadas penduradas, goteira ----------
  const DRIPS = [[-120, 0.0], [210, 0.31], [470, 0.62], [705, 0.15], [890, 0.47], [1180, 0.78], [1420, 0.24]];
  const DP = 25 / 36;   // uma gota a cada ~0,7 s (fecha o loop)
  function drawBG(c, C, t) {
    c.setTransform(1, 0, 0, 1, 0, 0); const g0 = c.createLinearGradient(0, 0, 0, H); g0.addColorStop(0, '#08080a'); g0.addColorStop(1, '#101012'); c.fillStyle = g0; c.fillRect(0, 0, W, H);
    const M = matOf(Object.assign({}, C, { cx: C.cx * 0.6 + 260, cy: C.cy * 0.6 + 430, ox: C.ox * 0.4, oy: C.oy * 0.4 }), 0.65);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    c.fillStyle = '#18181c'; c.fillRect(-1600, -400, 4800, 2200);   // parede de chapa
    c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 6; for (let x = -1600; x < 3200; x += 46) { c.beginPath(); c.moveTo(x, -400); c.lineTo(x, 1800); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,0.03)'; for (let x = -1577; x < 3200; x += 46) c.fillRect(x, -400, 10, 2200);
    for (const wx of [-500, 300, 1100, 1900]) {   // janelões altos com a luz da lua
      c.fillStyle = '#2a2a31'; c.fillRect(wx, 0, 300, 220); c.strokeStyle = '#0d0d10'; c.lineWidth = 10; c.strokeRect(wx, 0, 300, 220); c.beginPath(); c.moveTo(wx + 150, 0); c.lineTo(wx + 150, 220); c.moveTo(wx, 110); c.lineTo(wx + 300, 110); c.stroke();
      c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(18px)'; const gb = c.createLinearGradient(wx, 220, wx + 380, 1300); gb.addColorStop(0, 'rgba(210,214,226,0.10)'); gb.addColorStop(1, 'rgba(210,214,226,0)'); c.fillStyle = gb;
      c.beginPath(); c.moveTo(wx, 220); c.lineTo(wx + 300, 220); c.lineTo(wx + 700, 1400); c.lineTo(wx + 260, 1400); c.closePath(); c.fill(); c.restore();
    }
    c.fillStyle = '#0e0e11'; for (let x = -1600; x < 3200; x += 400) { c.fillRect(x, -380, 26, 2200); }   // pilares
    c.strokeStyle = '#0c0c0f'; c.lineWidth = 16; c.beginPath(); for (let x = -1600; x < 3200; x += 400) { c.moveTo(x, -300); c.lineTo(x + 200, -380); c.lineTo(x + 400, -300); } c.stroke();   // tesouras do telhado
  }
  const visOf = (k, t) => (k === HERO ? 1 : t < TEASE ? 0 : t < END0 + 0.4 ? smooth(seg(t, TEASE, TEASE + 0.6)) : 1 - smooth(seg(t, END0 + 0.4, DUR - 0.15)));   // no close do começo/fim só o ego aparece (loop sem diferença)
  const swing = (k, t) => { const base = 0.035 * Math.sin(t * 1.3 + X[k] * 0.01), hit = t >= SLAM ? 0.28 * Math.exp(-(t - SLAM) * 1.6) * Math.sin((t - SLAM) * 5.5) * (k === HERO ? 1 : 0.6) : 0; return base + hit; };
  function lampAt(k, t) { const a = swing(k, t), top = [X[k] + 40, FLOOR - 900], len = 380; return [top[0] + Math.sin(a) * len, top[1] + Math.cos(a) * len, a]; }
  function drawGround(c, t) {
    for (const k of KS) {   // lâmpadas penduradas balançando
      const vk = visOf(k, t); if (vk < 0.01) continue; c.save(); c.globalAlpha = vk;
      const [lx, ly, a] = lampAt(k, t), flick = t >= SLAM && t < SLAM + 0.6 ? 0.55 + 0.45 * Math.abs(Math.sin(t * 60)) : 1;
      c.strokeStyle = '#2a2a30'; c.lineWidth = 3; c.beginPath(); c.moveTo(X[k] + 40, FLOOR - 1300); c.lineTo(lx, ly); c.stroke();
      c.save(); c.translate(lx, ly); c.rotate(-a); c.fillStyle = '#34343a'; c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.moveTo(-34, 26); c.lineTo(-12, 0); c.lineTo(12, 0); c.lineTo(34, 26); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = `rgba(250,246,232,${(0.95 * flick).toFixed(3)})`; c.beginPath(); c.arc(0, 28, 9, 0, TAU); c.fill(); c.restore();
      c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(16px)'; const al = (k === HERO ? 0.13 : 0.08) * flick * (lightOf(k, t) > 0.9 ? 1 : 0.45);
      const gl = c.createLinearGradient(0, ly, 0, FLOOR); gl.addColorStop(0, `rgba(255,248,232,${(al * 1.6).toFixed(3)})`); gl.addColorStop(1, `rgba(255,248,232,${(al * 0.4).toFixed(3)})`); c.fillStyle = gl;
      c.beginPath(); c.moveTo(lx - 30, ly + 26); c.lineTo(lx + 30, ly + 26); c.lineTo(lx + 230 + (lx - X[k] - 40) * 1.6, FLOOR); c.lineTo(lx - 230 + (lx - X[k] - 40) * 1.6, FLOOR); c.closePath(); c.fill(); c.restore();
      c.restore();
    }
    const g = c.createLinearGradient(0, FLOOR, 0, FLOOR + 500); g.addColorStop(0, '#202024'); g.addColorStop(1, '#0c0c0e'); c.fillStyle = g; c.fillRect(-1400, FLOOR, 4000, 1400);   // piso de concreto
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(-1400, FLOOR - 2, 4000, 3);
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; for (let x = -1400; x < 2600; x += 260) { c.beginPath(); c.moveTo(x, FLOOR); c.lineTo(x - 120, FLOOR + 400); c.stroke(); }
    for (const [dx, off] of DRIPS) {   // goteira: gota caindo + poça
      c.fillStyle = 'rgba(150,152,160,0.12)'; c.beginPath(); c.ellipse(dx, FLOOR + 12, 70, 9, 0, 0, TAU); c.fill();
      const ph = (((t / DP) + off) % 1 + 1) % 1, fall = Math.min(1, ph / 0.55), y = lerp(FLOOR - 1250, FLOOR + 6, fall * fall);
      if (ph < 0.55) { c.strokeStyle = 'rgba(214,218,228,0.55)'; c.lineWidth = 3; c.beginPath(); c.moveTo(dx, y - 26); c.lineTo(dx, y); c.stroke(); }
      else { const u = (ph - 0.55) / 0.45; c.strokeStyle = `rgba(214,218,228,${(0.5 * (1 - u)).toFixed(3)})`; c.lineWidth = 2; c.beginPath(); c.ellipse(dx, FLOOR + 10, 8 + 46 * u, 3 + 7 * u, 0, 0, TAU); c.stroke(); }
    }
  }
  function beam() {}
  function splash(c, k, t) {   // poeira do concreto quando cai de joelhos
    const t0 = k === HERO ? COLL + 0.2 : LAND[k]; const a = t - t0; if (a < 0 || a > 0.7) return;
    const x = X[k] + 60; c.save(); c.globalAlpha = 0.35 * (1 - a / 0.7); const g = c.createRadialGradient(x, FLOOR - 10, 0, x, FLOOR - 10, 60 + 170 * a); g.addColorStop(0, 'rgba(190,188,182,0.8)'); g.addColorStop(1, 'rgba(190,188,182,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, FLOOR - 10, 60 + 170 * a, 24 + 44 * a, 0, 0, TAU); c.fill(); c.restore();
  }
  function rope(c, k, t, lit, st, R, i) {
    const A = ANC(k), pts = [];
    if (!st.prop || st.prop[0] < 0.5) { const s0 = [X[k] + 70, FLOOR - 12 - i * 3]; for (let j = 0; j <= 20; j++) { const u = j / 20; pts.push([lerp(s0[0], A[0], u), lerp(s0[1], A[1], u) + 4 * Math.sin(Math.PI * u)]); } }
    else {
      const H = i ? R.armB[2] : R.armF[2], ty = st.hands[i][1];
      for (let j = 0; j <= 20; j++) { const u = j / 20, past = stateOf[k](((t - u * 0.45) % DUR + DUR) % DUR), py = past.prop && past.prop[0] > 0.5 ? past.hands[i][1] : ty;
        pts.push([lerp(H[0], A[0], u), lerp(H[1], A[1], u) + (py - ty) * Math.pow(1 - u, 1.2)]); }
    }
    c.lineJoin = 'round'; strokePts(c, pts, 10 + 8, OUT); strokePts(c, pts, 10, rgb(i ? [120, 120, 126] : [168, 168, 174], lit));
  }
  function anchor(c, k, t, lit) {
    const A = ANC(k), sh = k === HERO && t > SLAM ? 6 * Math.exp(-(t - SLAM) * 6) * Math.sin((t - SLAM) * 50) : 0;
    c.fillStyle = rgb([62, 62, 68], lit); c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.roundRect(A[0] - 6 + sh, FLOOR - 36, 34, 36, 6); c.fill(); c.stroke();
    c.lineWidth = 4; c.strokeStyle = rgb([150, 150, 156], lit); c.beginPath(); c.arc(A[0] + sh, A[1], 8, 0, TAU); c.stroke();
    if (k === HERO && t > SLAM && t < SLAM + 0.3) { const u = (t - SLAM) / 0.3; c.save(); c.strokeStyle = `rgba(255,255,255,${(1 - u).toFixed(3)})`; c.lineWidth = 5; c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const an = i * TAU / 9 + 0.2, r0 = 24 + 40 * easeOut(u), r1 = r0 + 20; c.beginPath(); c.moveTo(A[0] + 10 + Math.cos(an) * r0, A[1] - 20 + Math.sin(an) * r0); c.lineTo(A[0] + 10 + Math.cos(an) * r1, A[1] - 20 + Math.sin(an) * r1); c.stroke(); } c.restore(); }
  }
  function drawFX() {}
  const lightOf = (k, t) => (k === HERO ? 1 : t > DROP[k] + 0.7 ? 0.55 : 1);
  const textOn = () => 0;   // sem frases na tela (pedido do usuário)
  function label(c, k, t, M, C) {
    const out = k !== HERO && t > DROP[k] + 0.1, red = k === HERO && (t < TEASE || t > REGRAB) ? 1 : 0, p = proj(M, [X[k] + 20, FLOOR - 345]);
    const hide = Math.max(C.s > 1.5 ? textOn(t) : 0, 1 - smooth(seg(p[1], 330, 420)));
    if (hide > 0.99) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (out ? 0.35 : 1) * (1 - hide); c.font = `700 ${Math.round(clamp(14 * C.s, 20, 34))}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], p[0], p[1]); c.fillStyle = red ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], p[0], p[1]); c.restore();
  }

  function drawWorld(c, t, C, M) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    for (const k of KS) beam(c, X[k] - 20, k === HERO ? (t > REGRAB || t < TEASE ? 0.15 : 0.1) : (lightOf(k, t) > 0.9 ? 0.08 : 0.035));
    if (t > REGRAB || t < TEASE) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(X[HERO] + 60, FLOOR - 140, 0, X[HERO] + 60, FLOOR - 140, 380); g.addColorStop(0, 'rgba(214,80,66,0.2)'); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(X[HERO] - 400, FLOOR - 480, 800, 800); c.restore(); }
    drawGround(c, t);
    for (const k of KS) {
      const vk = visOf(k, t); if (vk < 0.01) continue; c.save(); c.globalAlpha = vk;
      const st = stateOf[k](t), R = rigP(st), light = lightOf(k, t);
      c.save(); c.translate(st.x, FLOOR + 3); c.scale(1, 0.14); const sg = c.createRadialGradient(0, 0, 0, 0, 0, 190); sg.addColorStop(0, 'rgba(0,0,0,0.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.beginPath(); c.arc(0, 0, 190, 0, TAU); c.fill(); c.restore();
      const o = {}; if (k === HERO) o.red = pain(t);
      const lit = clamp(0.35 + 0.65 * light); anchor(c, k, t, lit); rope(c, k, t, lit, st, R, 1);
      drawSide(c, R, light, o);
      rope(c, k, t, lit, st, R, 0);
      if (k === HERO && o.red > 0.4) {   // tracinhos de dor nos cotovelos a cada esforço
        const evs = [0.3, ...REPS[HERO].filter((x) => x > PAIN0 + 0.4), STRUG0 + 0.6, COLL, SLAM, ...PUSHES, DUR - 0.6]; let sd = 9; for (const e of evs) if (t >= e) sd = t - e;
        if (sd < 0.34) { const u = sd / 0.34; c.save(); c.strokeStyle = rgb(ACC, 1, 1 - u); c.lineWidth = 6; c.lineCap = 'round';
          for (const [E, a0] of [[R.armF[1], -1.9], [R.armB[1], -2.6]]) for (let i = -1; i <= 1; i++) { const an = a0 + i * 0.42, r0 = 36 + 16 * easeOut(u), r1 = r0 + 18; c.beginPath(); c.moveTo(E[0] + Math.cos(an) * r0, E[1] + Math.sin(an) * r0); c.lineTo(E[0] + Math.cos(an) * r1, E[1] + Math.sin(an) * r1); c.stroke(); }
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
    const fl = t >= SLAM ? Math.exp(-(t - SLAM) * 7) : 0;
    if (fl > 0.01) { c.fillStyle = `rgba(255,255,255,${(0.55 * fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    renderText(t);
  }

  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), flips: SH.slice(1).filter((s, i) => (s[1].fx || 1) !== (SH[i][1].fx || 1)).map((s) => s[0]),
    drops: DROP, lands: LAND, fails: FAIL0, reps: REPS, coll: COLL + 0.2, regrab: REGRAB, slam: SLAM, pushes: PUSHES, push1: PUSH1, hookPop: 23.3, c0: 14.0, c1: 18.9, c2: 21.0, tease: TEASE, end0: END0, pain0: PAIN0, strug: STRUG0,
    moans: [14.9, STRUG0 + 0.55, COLL + 0.2, 20.4, 22.3] };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
