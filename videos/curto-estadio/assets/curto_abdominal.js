// Formato curto (abdominal): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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

  // ================= CURTO · ABDOMINAL NO GRAMADO DE UM ESTÁDIO VAZIO, À NOITE =================
  // Sem frases, sem cortes secos, sem trocar de lado. O EGO é o mais forte (barriga vermelha de dor, trava no meio, cai de costas;
  // os irrigadores do campo ligam e ele sobe de volta). Loop: o fim termina exatamente no 1º quadro (o ego travado no meio, tremendo).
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
    const legsRed = o.part === 'legs', core = o.part === 'core', fA = legsRed || core ? f : fR, bA = legsRed || core ? b : bR, fL = legsRed ? fR : f, bL = legsRed ? bR : b, fC = core ? fR : f;
    if (light > 0.5) { c.save(); c.globalAlpha = 0.5 * (light - 0.5) * 2; c.filter = 'blur(8px)'; for (const L of [R.legB, R.armB, R.legF, R.armF, [R.hip, R.sh]]) strokePts(c, L, D.limb + 14, 'rgb(214,212,206)'); disc(c, R.head, D.headR + 9, 'rgb(214,212,206)'); c.restore(); }
    if (ra > 0.3) { c.save(); c.globalAlpha = 0.45 * ra; c.filter = 'blur(10px)'; for (const L of (core ? [[R.hip, R.sh]] : legsRed ? [R.legB, R.legF] : [R.armB, R.armF])) strokePts(c, L, D.limb + 20, rgb(ACC)); c.restore(); }
    limb(c, R.legB, D.limb, bL); limb(c, R.armB, D.limb, bA);
    strokePts(c, [R.hip, R.sh], D.torsoW + 2 * D.ol, OUT); strokePts(c, R.legF, D.limb + 2 * D.ol, OUT);
    strokePts(c, [R.hip, R.sh], D.torsoW, fC); strokePts(c, R.legF, D.limb, fL);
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


  // ---------- poses: abdominal (de lado, deitado de costas, cabeça para a esquerda, pés para a direita) ----------
  const armRootP = (x, hy, lean) => [x + Math.sin(lean) * (D.torso - 12), hy - Math.cos(lean) * (D.torso - 12)];
  function nvPref(lean) { const q = Math.round(lean * 20), key = 'nv' + q; if (!PREF[key]) { const L = q / 20, nx = Math.cos(L), ny = Math.sin(L); PREF[key] = (c) => c[0] * nx + c[1] * ny; } return key; }   // cotovelo para a frente do peito
  function situpSt(k, p, o = {}) {   // p = 0 deitado, 1 sentado
    const x = X[k], hip = [x, FLOOR - 22 + (o.dy || 0)], lean = lerp(-1.5, 0.22, p) + (o.L || 0);
    const tv = [Math.sin(lean), -Math.cos(lean)], nv = [Math.cos(lean), Math.sin(lean)], ch = (d, n) => [hip[0] + tv[0] * d + nv[0] * n + (o.jit || 0), hip[1] + tv[1] * d + nv[1] * n];
    const ar = armRootP(hip[0], hip[1], lean), tg = [x + 110 + (o.jit || 0), FLOOR - 92], dl = Math.hypot(tg[0] - ar[0], tg[1] - ar[1]) || 1, reach = Math.min(108, dl);   // braços esticados na direção dos joelhos
    const hF = [ar[0] + (tg[0] - ar[0]) / dl * reach, ar[1] + (tg[1] - ar[1]) / dl * reach], hB = [hF[0] - 8, hF[1] + 6];
    return { x, hipY: hip[1], lean, head: o.head ?? lerp(0.5, 0.15, p), legs: legsTo(hip, [x + 125, FLOOR - 16], [x + 112, FLOOR - 15]), hands: [hF, hB], prefF: nvPref(lean), prefB: nvPref(lean) };
  }
  const flatBack = (k, o = {}) => { const x = X[k], hip = [x, FLOOR - 22]; return { x, hipY: hip[1], lean: -1.53, head: 0.1, legs: o.knees ? legsTo(hip, [x + 125, FLOOR - 16], [x + 112, FLOOR - 15]) : legsTo(hip, [x + 158, FLOOR - 16], [x + 150, FLOOR - 15]),
    hands: o.face ? [[x - 128, FLOOR - 52], [x - 30, FLOOR - 12]] : [[x - 40, FLOOR - 10], [x - 70, FLOOR - 9]], prefF: 'down', prefB: 'down' }; };
  const hugKnees = (k) => { const x = X[k], hip = [x, FLOOR - 22]; return { x, hipY: hip[1], lean: 0.45, head: 0.6, legs: legsTo(hip, [x + 100, FLOOR - 16], [x + 90, FLOOR - 15]), hands: [[x + 84, FLOOR - 80], [x + 74, FLOOR - 76]], prefF: 'down', prefB: 'down' }; };

  // ---------- tempos ----------
  const CYC = { motiv: [TEASE, 0.8, 4, 1.0], disc: [TEASE, 0.85, 8, 1.0], obs: [TEASE, 0.9, 12, 1.05], ego: [TEASE, 0.8, 20] };
  const FAIL0 = {}, DROP = {}, LAND = {};
  for (const k of ['motiv', 'disc', 'obs']) { const [t0, P, n, fd] = CYC[k]; FAIL0[k] = +(t0 + P * n).toFixed(3); DROP[k] = +(FAIL0[k] + fd).toFixed(3); LAND[k] = +(DROP[k] + 0.25).toFixed(3); }
  const STRUG0 = +(TEASE + 0.8 * 20).toFixed(3), COLL = 18.2, REGRAB = 18.85, PUSH0 = 19.3, PUSH1 = END0 + 0.15, PP = 0.6, PAIN0 = 12.6;
  const pain = (t) => (t < TEASE || t > END0 ? 1 : smooth(seg(t, PAIN0, PAIN0 + 1.5)));
  const shakeAmt = (t) => (t < TEASE || t > END0 ? 1 : 0.25 + 0.75 * smooth(seg(t, PAIN0 + 1.5, STRUG0 + 0.6)));
  const upP = (ph) => 0.5 - 0.5 * Math.cos(TAU * ph);
  const painHold = (t) => { const a = shakeAmt(t); return situpSt(HERO, 0.42 + 0.04 * Math.sin(t * 2.6) + 0.015 * a * Math.sin(t * 53), { dy: 1.6 * a * Math.sin(t * 61), jit: 2 * a * Math.sin(t * 43) }); };
  const rep = (k, t, o) => situpSt(k, upP(phOf(t, CYC[k][0], CYC[k][1])), o);
  const failSt = (k) => (t) => { const u = seg(t, FAIL0[k], DROP[k]); return situpSt(k, lerp(upP(phOf(t, CYC[k][0], CYC[k][1] * (1 + 0.8 * u))), 0.33, easeOut(u)), { dy: t > FAIL0[k] + 0.25 ? 2 * Math.sin(t * 57) : 0, jit: 2 * u * Math.sin(t * 49) }); };
  const fallKeys = (k, end) => [[DROP[k], () => flatBack(k, { knees: true }), 0.25, easeIn], [LAND[k] + 0.5, end, 0.8]];
  const stateOf = {
    motiv: (t) => seqSt([[0, (tt) => rep('motiv', tt)], [FAIL0.motiv, failSt('motiv'), 0.06], ...fallKeys('motiv', () => flatBack('motiv'))], t),
    disc: (t) => seqSt([[0, (tt) => rep('disc', tt)], [FAIL0.disc, failSt('disc'), 0.06], ...fallKeys('disc', () => flatBack('disc', { knees: true, face: true }))], t),
    obs: (t) => seqSt([[0, (tt) => rep('obs', tt)], [FAIL0.obs, failSt('obs'), 0.06], ...fallKeys('obs', () => hugKnees('obs'))], t),
    [HERO]: (t) => seqSt([
      [0, painHold],
      [TEASE, (tt) => rep(HERO, tt), 0.3],
      [STRUG0, (tt) => { const u = seg(tt, STRUG0, COLL), a = shakeAmt(tt); return situpSt(HERO, lerp(upP(phOf(tt, TEASE, CYC.ego[1] * (1 + 0.9 * u))), 0.34, easeIn(u)), { dy: 2.2 * a * Math.sin(tt * 57), jit: 2.4 * a * Math.sin(tt * 49) }); }, 0.06],
      [COLL, (tt) => flatBack(HERO, { knees: true }), 0.25, easeIn],
      [REGRAB, () => situpSt(HERO, 1, { head: 0.0 }), 0.3, easeOut],
      [PUSH0, (tt) => situpSt(HERO, upP(phOf(tt, PUSH0 - PP / 2, PP))), 0.1],
      [PUSH1, (tt) => painHold(tt - DUR), 0.55],
    ], t),
  };
  const REPS = {}; for (const k of KS) { const [t0, P, n] = CYC[k]; REPS[k] = []; for (let i = 0; i < n; i++) REPS[k].push(+(t0 + P * (i + 0.5)).toFixed(3)); }
  const PUSHES = []; for (let n = 0; ; n++) { const ts = PUSH0 + PP * n; if (ts >= PUSH1) break; PUSHES.push(+ts.toFixed(3)); }

  // ---------- câmera: transições suaves, sem trocar de lado ----------
  const F0 = { cx: X[HERO] - 10, cy: FLOOR - 110, s: 2.5, r: -0.05, fx: 1 };
  const SH = [
    [0.0, F0, 0],
    [TEASE, { cx: 600, cy: FLOOR - 200, s: 0.78, r: 0, fx: 1 }, 0.7],
    [2.6, { cx: X.motiv - 10, cy: FLOOR - 130, s: 1.9, r: 0.04, fx: 1 }, 0.6],
    [3.5, { cx: X.motiv + 20, cy: FLOOR - 50, s: 2.5, r: -0.07, fx: 1 }, 0.5],
    [FAIL0.motiv + 0.05, { cx: X.motiv - 20, cy: FLOOR - 90, s: 2.8, r: 0.05, fx: 1 }, 0.4],
    [LAND.motiv + 0.05, { cx: X.motiv, cy: FLOOR - 100, s: 2.1, r: 0.0, fx: 1 }, 0.3],
    [6.5, { cx: X.disc - 10, cy: FLOOR - 130, s: 1.9, r: -0.05, fx: 1 }, 0.65],
    [7.3, { cx: X.disc + 20, cy: FLOOR - 50, s: 2.6, r: 0.06, fx: 1 }, 0.5],
    [FAIL0.disc + 0.05, { cx: X.disc - 20, cy: FLOOR - 90, s: 2.8, r: -0.04, fx: 1 }, 0.4],
    [LAND.disc + 0.05, { cx: X.disc, cy: FLOOR - 110, s: 2.1, r: 0.02, fx: 1 }, 0.3],
    [10.5, { cx: X.obs - 10, cy: FLOOR - 130, s: 1.9, r: 0.04, fx: 1 }, 0.65],
    [11.3, { cx: X.obs + 20, cy: FLOOR - 50, s: 2.5, r: -0.06, fx: 1 }, 0.5],
    [FAIL0.obs + 0.05, { cx: X.obs - 20, cy: FLOOR - 90, s: 2.8, r: 0.06, fx: 1 }, 0.4],
    [LAND.obs + 0.25, { cx: 600, cy: FLOOR - 210, s: 0.8, r: 0, fx: 1 }, 0.75],
    [15.3, { cx: X[HERO] - 10, cy: FLOOR - 130, s: 1.9, r: -0.05, fx: 1 }, 0.7],
    [16.3, { cx: X[HERO] + 20, cy: FLOOR - 50, s: 2.6, r: 0.07, fx: 1 }, 0.5],
    [STRUG0, { cx: X[HERO] - 30, cy: FLOOR - 90, s: 3.0, r: -0.06, fx: 1 }, 0.5],
    [COLL, { cx: X[HERO] - 20, cy: FLOOR - 50, s: 3.1, r: 0.08, fx: 1 }, 0.22],
    [REGRAB, { cx: X[HERO], cy: FLOOR - 210, s: 1.45, r: -0.03, fx: 1 }, 0.38],
    [20.0, { cx: 600, cy: FLOOR - 230, s: 0.8, r: 0, fx: 1 }, 0.75],
    [21.0, { cx: X[HERO] + 10, cy: FLOOR - 100, s: 2.3, r: 0.06, fx: 1 }, 0.55],
    [22.2, { cx: X[HERO] - 10, cy: FLOOR - 230, s: 1.4, r: -0.03, fx: 1 }, 0.55],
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
  const IMPACTS = [[LAND.motiv, 1], [LAND.disc, 1], [LAND.obs, 0.8], [COLL + 0.25, 0.8], [REGRAB + 0.05, 1.4]];
  function camAt(t) {
    const C = camBase(t); let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const k = a * Math.exp(-dd * 9); ox += 15 * k * Math.sin(dd * 70); oy += 12 * k * Math.cos(dd * 83); } }
    for (const ts of PUSHES) { const dd = t - ts; if (dd >= 0 && dd < 0.3) C.s *= 1 + 0.012 * Math.exp(-dd * 14); }
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];




  // ---------- cenário: gramado de um estádio vazio à noite, arquibancada e torres de refletor ----------
  const visOf = (k, t) => (k === HERO ? 1 : t < TEASE ? 0 : t < END0 + 0.4 ? smooth(seg(t, TEASE, TEASE + 0.6)) : 1 - smooth(seg(t, END0 + 0.4, DUR - 0.15)));   // no close do começo/fim só o ego aparece (loop sem diferença)
  const SPR = [X.ego - 330, X.ego + 260, X.disc + 150, X.motiv - 150];   // irrigadores
  const SPRAY = (t) => (t < REGRAB ? 0 : smooth(seg(t, REGRAB, REGRAB + 0.15)) * (1 - smooth(seg(t, 21.6, 22.6))));
  function drawBG(c, C, t) {
    c.setTransform(1, 0, 0, 1, 0, 0); const g0 = c.createLinearGradient(0, 0, 0, H); g0.addColorStop(0, '#07070a'); g0.addColorStop(0.55, '#141419'); g0.addColorStop(1, '#0b0b0d'); c.fillStyle = g0; c.fillRect(0, 0, W, H);
    const M = matOf(Object.assign({}, C, { cx: C.cx * 0.6 + 260, cy: C.cy * 0.6 + 430, ox: C.ox * 0.4, oy: C.oy * 0.4 }), 0.65);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    const base = FLOOR * 0.6 + 430 + 30;
    c.fillStyle = '#17171c'; c.beginPath(); c.moveTo(-1800, base); c.lineTo(-1800, base - 520); c.lineTo(3200, base - 520); c.lineTo(3200, base); c.closePath(); c.fill();   // arquibancada
    for (let i = 0; i < 14; i++) { const y = base - 30 - i * 36; c.fillStyle = `rgba(255,255,255,${(0.035 + 0.002 * i).toFixed(3)})`; c.fillRect(-1800, y, 5000, 4); c.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = -1790 + (i % 2) * 14; x < 3200; x += 28) c.fillRect(x, y - 16, 14, 14); }
    for (let x = -1800; x < 3200; x += 520) { c.fillStyle = '#101014'; c.fillRect(x, base - 520, 40, 520); }   // escadas
    c.fillStyle = '#0e0e12'; c.fillRect(-1800, base - 600, 5000, 80);   // cobertura
    for (const tx of [-300, 1500]) {   // torres de refletor
      c.fillStyle = '#18181d'; c.fillRect(tx - 14, base - 1500, 28, 1000);
      c.fillStyle = '#202026'; c.fillRect(tx - 120, base - 1560, 240, 90);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { c.fillStyle = 'rgba(252,250,240,0.95)'; c.fillRect(tx - 108 + i * 56, base - 1550 + j * 42, 44, 30); }
      c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(30px)'; c.fillStyle = 'rgba(250,248,236,0.18)'; c.beginPath(); c.ellipse(tx, base - 1510, 260, 120, 0, 0, TAU); c.fill(); c.restore();
    }
  }
  function drawGround(c, t) {
    for (const k of KS) {   // facho do refletor sobre cada um
      const vk = visOf(k, t); if (vk < 0.01) continue; const lx = X[k] - 10;
      c.save(); c.globalAlpha = vk; c.globalCompositeOperation = 'lighter'; c.filter = 'blur(18px)'; const al = (k === HERO ? 0.12 : 0.08) * (lightOf(k, t) > 0.9 ? 1 : 0.5);
      const gl = c.createLinearGradient(0, FLOOR - 1100, 0, FLOOR); gl.addColorStop(0, 'rgba(255,248,232,0)'); gl.addColorStop(1, `rgba(255,248,232,${(al * 1.4).toFixed(3)})`); c.fillStyle = gl;
      c.beginPath(); c.moveTo(lx + 120, FLOOR - 1100); c.lineTo(lx + 220, FLOOR - 1100); c.lineTo(lx + 230, FLOOR); c.lineTo(lx - 260, FLOOR); c.closePath(); c.fill(); c.restore();
    }
    for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#1b1d1b' : '#202320'; c.fillRect(-1500, FLOOR + i * 50, 4200, 50); }   // gramado listrado
    c.fillStyle = 'rgba(236,234,226,0.3)'; c.fillRect(-1500, FLOOR + 62, 4200, 6);   // linha do campo
    c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(-1500, FLOOR - 2, 4200, 3);
    const gr = (() => { const r = mulberry32(919), o = []; for (let i = 0; i < 160; i++) o.push([-1400 + r() * 3900, r() * 10, r()]); return o; })();
    c.strokeStyle = 'rgba(150,160,150,0.25)'; c.lineWidth = 2; c.beginPath(); for (const [x, h, p] of gr) { const sw = 3 * Math.sin(TAU * t / 2.5 + p * 9); c.moveTo(x, FLOOR); c.lineTo(x + sw, FLOOR - 6 - h); } c.stroke();   // capim (fecha o loop)
    for (const sx of SPR) { c.fillStyle = '#2a2a30'; c.fillRect(sx - 8, FLOOR - 8 - 10 * SPRAY(t), 16, 10 + 10 * SPRAY(t)); }
  }
  function spray(c, t) {   // irrigadores ligando: dois jatos em arco girando de um lado para o outro
    const on = SPRAY(t); if (on < 0.01) return; const a0 = t - REGRAB;
    c.save(); c.globalAlpha = on;
    for (const [si, sx] of SPR.entries()) for (const j of [0, 1]) {
      const ang = -Math.PI / 2 + (j ? 1 : -1) * (0.55 + 0.3 * Math.sin(a0 * 2.4 + si * 1.3)), v = 980;
      for (let n = 0; n < 34; n++) { const s0 = (((n / 34) + a0 * 1.6) % 1) * 0.95, x = sx + Math.cos(ang) * v * s0 * 0.6, y = FLOOR - 18 + Math.sin(ang) * v * s0 + 1150 * s0 * s0;
        if (y > FLOOR - 4) continue; const r = 6 - 3 * s0; c.fillStyle = `rgba(222,228,238,${(0.85 - 0.5 * s0).toFixed(3)})`; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    }
    c.filter = 'blur(14px)'; c.fillStyle = 'rgba(220,226,236,0.12)'; for (const sx of SPR) { c.beginPath(); c.ellipse(sx, FLOOR - 120, 190, 110, 0, 0, TAU); c.fill(); }
    c.restore();
    if (a0 < 0.6) { c.save(); c.globalAlpha = 0.35 * (1 - a0 / 0.6); c.fillStyle = 'rgba(220,226,236,1)'; for (const sx of SPR) { c.beginPath(); c.ellipse(sx, FLOOR - 40 - 200 * a0, 18 + 60 * a0, 40 + 120 * a0, 0, 0, TAU); c.fill(); } c.restore(); }
  }
  function splash(c, k, t) {   // grama/poeira quando cai de costas
    const t0 = k === HERO ? COLL + 0.25 : LAND[k] - 0.05; const a = t - t0; if (a < 0 || a > 0.7) return;
    const x = X[k] - 80; c.save(); c.globalAlpha = 0.28 * (1 - a / 0.7); const g = c.createRadialGradient(x, FLOOR - 10, 0, x, FLOOR - 10, 60 + 150 * a); g.addColorStop(0, 'rgba(190,196,188,0.8)'); g.addColorStop(1, 'rgba(190,196,188,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, FLOOR - 10, 60 + 150 * a, 20 + 36 * a, 0, 0, TAU); c.fill(); c.restore();
  }
  function drawFX() {}
  const lightOf = (k, t) => (k === HERO ? 1 : t > DROP[k] + 0.7 ? 0.55 : 1);
  const textOn = () => 0;   // sem frases na tela (pedido do usuário)
  function label(c, k, t, M, C) {
    const out = k !== HERO && t > DROP[k] + 0.1, red = k === HERO && (t < TEASE || t > REGRAB) ? 1 : 0, p = proj(M, [X[k] - 10, FLOOR - 300]);
    const hide = Math.max(C.s > 1.5 ? textOn(t) : 0, 1 - smooth(seg(p[1], 330, 420)));
    if (hide > 0.99) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (out ? 0.35 : 1) * (1 - hide); c.font = `700 ${Math.round(clamp(14 * C.s, 20, 34))}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], p[0], p[1]); c.fillStyle = red ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], p[0], p[1]); c.restore();
  }

  function drawWorld(c, t, C, M) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawGround(c, t);
    if (t > REGRAB || t < TEASE) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(X[HERO], FLOOR - 80, 0, X[HERO], FLOOR - 80, 360); g.addColorStop(0, 'rgba(214,80,66,0.2)'); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(X[HERO] - 380, FLOOR - 440, 760, 760); c.restore(); }
    for (const k of KS) {
      const vk = visOf(k, t); if (vk < 0.01) continue; c.save(); c.globalAlpha = vk;
      const st = stateOf[k](t), R = rigP(st), light = lightOf(k, t);
      c.save(); c.translate(X[k], FLOOR + 3); c.scale(1, 0.12); const sg = c.createRadialGradient(0, 0, 0, 0, 0, 230); sg.addColorStop(0, 'rgba(0,0,0,0.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.beginPath(); c.arc(0, 0, 230, 0, TAU); c.fill(); c.restore();
      const o = { part: 'core' }; if (k === HERO) o.red = pain(t);
      drawSide(c, R, light, o);
      if (k === HERO && o.red > 0.4) {   // tracinhos de dor na barriga a cada esforço
        const evs = [0.3, ...REPS[HERO].filter((x) => x > PAIN0 + 0.4), STRUG0 + 0.6, COLL, REGRAB + 0.2, ...PUSHES, DUR - 0.6]; let sd = 9; for (const e of evs) if (t >= e) sd = t - e;
        if (sd < 0.34) { const u = sd / 0.34, E = P2(R.hip, R.sh, 0.45), a0 = st.lean - Math.PI / 2 + Math.PI; c.save(); c.strokeStyle = rgb(ACC, 1, 1 - u); c.lineWidth = 6; c.lineCap = 'round';
          for (const side of [0, Math.PI]) for (let i = -1; i <= 1; i++) { const an = st.lean + side + i * 0.42, r0 = 34 + 16 * easeOut(u), r1 = r0 + 18; c.beginPath(); c.moveTo(E[0] + Math.cos(an) * r0, E[1] + Math.sin(an) * r0); c.lineTo(E[0] + Math.cos(an) * r1, E[1] + Math.sin(an) * r1); c.stroke(); }
          c.restore(); }
      }
      splash(c, k, t);
      c.restore();
    }
    spray(c, t);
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
    const fl = t >= REGRAB ? Math.exp(-(t - REGRAB) * 7) : 0;   // os irrigadores ligam
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${(0.4 * fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    renderText(t);
  }

  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), flips: SH.slice(1).filter((s, i) => (s[1].fx || 1) !== (SH[i][1].fx || 1)).map((s) => s[0]),
    drops: DROP, lands: LAND, fails: FAIL0, reps: REPS, coll: COLL + 0.25, regrab: REGRAB, slam: REGRAB, pushes: PUSHES, push1: PUSH1, hookPop: 23.3, c0: 14.0, c1: 18.9, c2: 21.0, tease: TEASE, end0: END0, pain0: PAIN0, strug: STRUG0,
    moans: [14.9, STRUG0 + 0.3, COLL + 0.2, 20.4, 22.3] };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
