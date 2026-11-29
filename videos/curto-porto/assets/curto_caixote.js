// Formato curto (caixote): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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

  // ================= CURTO · SALTO NO CAIXOTE NUM PORTO DE CONTÊINERES, À NOITE =================
  // Sem frases, sem cortes secos, sem trocar de lado. O EGO é o mais forte (pernas vermelhas de dor, hesita, a canela bate na quina,
  // ele cai por cima do caixote; um contêiner despenca no fundo e ele levanta e volta saltando). Loop: o fim termina exatamente no 1º quadro.
  const DUR = 25.0, TAU = 2 * Math.PI, TEASE = 1.4, END0 = 23.4;
  const ACCB = [168, 62, 52];
  const KS = ['motiv', 'ego', 'disc', 'obs'];
  const NAMES = { motiv: 'MOTIVAÇÃO', ego: 'EGO', disc: 'DISCIPLINA', obs: 'OBSESSÃO' };
  const X = { motiv: 100, disc: 400, obs: 700, ego: 1000 };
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


  // ---------- poses: salto no caixote (de lado). O caixote fica à direita de cada um ----------
  const BH = 120, BXo = 122, BW = 110;   // frente do caixote em X + 67
  const bxOf = (k) => X[k] + BXo;
  const stP = (hip, lean, fF, fB, hF, hB, o = {}) => ({ x: hip[0], hipY: hip[1], lean, head: o.head ?? -0.05, legs: legsTo(hip, fF, fB), hands: [hF, hB], prefF: o.pF || 'down', prefB: o.pB || 'down' });
  function K(k, i, o = {}) {
    const x = X[k], b = bxOf(k), top = FLOOR - BH, j = o.j || 0;
    if (i === 0) return stP([x, FLOOR - 168 + j], 0.05, [x + 6, FLOOR - 16], [x - 8, FLOOR - 15], [x + 12, FLOOR - 136 + j], [x, FLOOR - 134 + j], { pF: 'back', pB: 'back', head: o.head });   // em pé no chão
    if (i === 1) return stP([x - 14, FLOOR - 118 + j], 0.55, [x + 8, FLOOR - 16], [x - 6, FLOOR - 15], [x - 80, FLOOR - 150 + j], [x - 92, FLOOR - 146 + j], { head: o.head ?? -0.25 });   // agachado, braços para trás
    if (i === 2) return stP([x + 70, top - 165], 0.2, [x + 88, top - 62], [x + 74, top - 56], [x + 160, top - 330], [x + 148, top - 322]);   // no ar, joelhos encolhidos
    if (i === 3) return stP([b - 16, top - 110], 0.5, [b + 8, top - 16], [b - 6, top - 15], [b + 110, top - 150], [b + 98, top - 144]);   // pousa agachado em cima
    if (i === 4) return stP([b, top - 168 + j], 0.04, [b + 6, top - 16], [b - 8, top - 15], [b + 12, top - 136 + j], [b, top - 134 + j], { pF: 'back', pB: 'back' });   // em pé em cima
    if (i === 5) return stP([x + 50, FLOOR - 200], 0.1, [x + 58, FLOOR - 60], [x + 40, FLOOR - 52], [x + 76, FLOOR - 170], [x + 64, FLOOR - 168], { pF: 'back', pB: 'back' });   // descendo de costas
    if (i === 6) return stP([x + 36, FLOOR - 196], 0.3, [x + 62, FLOOR - 92], [x + 40, FLOOR - 70], [x + 140, FLOOR - 300], [x + 128, FLOOR - 294]);   // pulo baixo: a canela bate na quina
    if (i === 7) return stP([x + 40, FLOOR - 130], 1.25, [x + 30, FLOOR - 16], [x + 10, FLOOR - 20], [b - 10, top - 8], [b - 24, top - 6], { head: 0.35 });   // caído por cima do caixote
  }
  const SEGS = [[0, 0.16, 0, 1, easeInOut], [0.16, 0.34, 1, 2, easeOut], [0.34, 0.46, 2, 3, easeIn], [0.46, 0.6, 3, 4, easeInOut], [0.6, 0.78, 4, 4, easeInOut], [0.78, 0.89, 4, 5, easeIn], [0.89, 1.0, 5, 0, easeOut]];
  function boxRep(k, ph, o = {}) {
    for (const [a, b, i0, i1, e] of SEGS) if (ph < b || b === 1) { const u = e(seg(ph, a, b)); const s = mixP(K(k, i0, o), K(k, i1, o), u); if (i0 === 4 && i1 === 4) s.hipY += 3 * Math.sin(Math.PI * seg(ph, a, b)); return s; }
  }
  const hes = (k, t, a = 1) => { const s = mixP(K(k, 0), K(k, 1, { j: 2 * a * Math.sin(t * 57) }), 0.7 + 0.25 * Math.sin(t * 3.1)); s.hands = s.hands.map((h) => [h[0] + 1.5 * a * Math.sin(t * 43), h[1]]); return s; };   // hesita: balança, treme e não pula
  const sitFloor = (k) => ({ x: X[k] - 40, hipY: FLOOR - 17, lean: 0.42, head: 0.75, legs: { fT: 2.3, fS: 0.8, bT: 2.15, bS: 0.7 }, hands: [[X[k] + 20, FLOOR - 62], [X[k] + 8, FLOOR - 58]], prefF: 'down', prefB: 'down' });
  const kneelSit = (k) => { const x = X[k], hip = [x - 20, FLOOR - 44]; return { x: hip[0], hipY: hip[1], lean: 0.55, head: 0.6, legs: { fT: 1.2, fS: -1.6, bT: 1.15, bS: -1.62 }, hands: [[x + 60, FLOOR - 16], [x + 48, FLOOR - 15]], prefF: 'down', prefB: 'down' }; };
  const handsKnees = (k) => { const x = X[k] - 10, hip = [x, FLOOR - 150]; return { x, hipY: hip[1], lean: 0.95, head: 0.2, legs: legsTo(hip, [x + 14, FLOOR - 16], [x - 10, FLOOR - 15]), hands: [[x + 62, FLOOR - 92], [x + 50, FLOOR - 88]], prefF: 'back', prefB: 'back' }; };

  // ---------- tempos ----------
  const CYC = { motiv: [1.2, 3], disc: [1.15, 6], obs: [1.1, 10], ego: [1.05, 15] };   // período, saltos até falhar
  const T0 = {}; for (const k of KS) T0[k] = +(TEASE - 0.16 * CYC[k][0]).toFixed(3);   // começa agachado no TEASE
  const HES = 0.62, FAIL0 = {}, FJ = {}, DROP = {}, LAND = {};
  for (const k of ['motiv', 'disc', 'obs']) { FAIL0[k] = +(T0[k] + CYC[k][0] * CYC[k][1]).toFixed(3); FJ[k] = +(FAIL0[k] + HES).toFixed(3); DROP[k] = +(FJ[k] + 0.24).toFixed(3); LAND[k] = +(DROP[k] + 0.2).toFixed(3); }
  const STRUG0 = +(T0.ego + 1.05 * 15).toFixed(3), COLL = 18.2, HIT = COLL - 0.2, REGRAB = 18.85, PUSH0 = 19.3, PUSH1 = END0 + 0.15, PP = (PUSH1 - PUSH0) / 4, PAIN0 = 12.6;
  const pain = (t) => (t < TEASE || t > END0 ? 1 : smooth(seg(t, PAIN0, PAIN0 + 1.5)));
  const shakeAmt = (t) => (t < TEASE || t > END0 ? 1 : 0.25 + 0.75 * smooth(seg(t, PAIN0 + 1.5, STRUG0 + 0.6)));
  const painHold = (t) => { const a = shakeAmt(t); return mixP(K(HERO, 0), K(HERO, 1, { j: 2.2 * a * Math.sin(t * 61), head: -0.15 }), 0.86 + 0.06 * Math.sin(t * 2.6)); };
  const rep = (k, t) => boxRep(k, phOf(t, T0[k], CYC[k][0]));
  const fallKeys = (k, end) => [[FAIL0[k], (tt) => hes(k, tt, seg(tt, FAIL0[k], FJ[k])), 0.25], [FJ[k], () => K(k, 6), 0.24, easeOut], [DROP[k], () => K(k, 7), 0.2, easeIn], [LAND[k] + 0.5, end, 0.7]];
  const stateOf = {
    motiv: (t) => seqSt([[0, (tt) => rep('motiv', tt)], ...fallKeys('motiv', () => sitFloor('motiv'))], t),
    disc: (t) => seqSt([[0, (tt) => rep('disc', tt)], ...fallKeys('disc', () => kneelSit('disc'))], t),
    obs: (t) => seqSt([[0, (tt) => rep('obs', tt)], ...fallKeys('obs', () => handsKnees('obs'))], t),
    [HERO]: (t) => seqSt([
      [0, painHold],
      [TEASE, (tt) => rep(HERO, tt), 0.3],
      [STRUG0, (tt) => hes(HERO, tt, shakeAmt(tt)), 0.25],
      [HIT - 0.24, () => K(HERO, 6), 0.24, easeOut],
      [HIT, () => K(HERO, 7, { head: 0.5 }), 0.2, easeIn],
      [COLL + 0.12, () => kneelSit(HERO), 0.4],
      [REGRAB, () => K(HERO, 0, { head: -0.2 }), 0.32, easeOut],
      [PUSH0, (tt) => boxRep(HERO, phOf(tt, PUSH0, PP)), 0.1],
      [PUSH1, (tt) => painHold(tt - DUR), 0.55],
    ], t),
  };
  const REPS = {}; for (const k of KS) { const [P, n] = CYC[k]; REPS[k] = []; for (let i = 0; i < n; i++) REPS[k].push(+(T0[k] + P * (i + 0.46)).toFixed(3)); }
  const PUSHES = []; for (let n = 0; n < 4; n++) PUSHES.push(+(PUSH0 + PP * (n + 0.46)).toFixed(3));

  // ---------- câmera: transições suaves, sem trocar de lado ----------
  const F0 = { cx: X[HERO] + 55, cy: FLOOR - 150, s: 2.4, r: -0.05, fx: 1 };
  const SH = [
    [0.0, F0, 0],
    [TEASE, { cx: 640, cy: FLOOR - 290, s: 0.76, r: 0, fx: 1 }, 0.7],
    [2.6, { cx: X.motiv + 60, cy: FLOOR - 220, s: 1.6, r: 0.04, fx: 1 }, 0.6],
    [3.5, { cx: X.motiv + 80, cy: FLOOR - 120, s: 2.0, r: -0.07, fx: 1 }, 0.5],
    [FAIL0.motiv + 0.05, { cx: X.motiv + 50, cy: FLOOR - 150, s: 2.5, r: 0.05, fx: 1 }, 0.4],
    [LAND.motiv + 0.05, { cx: X.motiv + 50, cy: FLOOR - 130, s: 2.0, r: 0.0, fx: 1 }, 0.3],
    [6.7, { cx: X.disc + 60, cy: FLOOR - 220, s: 1.6, r: -0.05, fx: 1 }, 0.65],
    [7.6, { cx: X.disc + 80, cy: FLOOR - 120, s: 2.1, r: 0.06, fx: 1 }, 0.5],
    [FAIL0.disc + 0.05, { cx: X.disc + 50, cy: FLOOR - 150, s: 2.5, r: -0.04, fx: 1 }, 0.4],
    [LAND.disc + 0.05, { cx: X.disc + 50, cy: FLOOR - 140, s: 2.0, r: 0.02, fx: 1 }, 0.3],
    [10.6, { cx: X.obs + 60, cy: FLOOR - 220, s: 1.6, r: 0.04, fx: 1 }, 0.65],
    [11.5, { cx: X.obs + 80, cy: FLOOR - 120, s: 2.1, r: -0.06, fx: 1 }, 0.5],
    [FAIL0.obs + 0.05, { cx: X.obs + 50, cy: FLOOR - 150, s: 2.5, r: 0.06, fx: 1 }, 0.4],
    [LAND.obs + 0.25, { cx: 640, cy: FLOOR - 300, s: 0.8, r: 0, fx: 1 }, 0.75],
    [15.3, { cx: X[HERO] + 60, cy: FLOOR - 220, s: 1.6, r: -0.05, fx: 1 }, 0.7],
    [16.2, { cx: X[HERO] + 80, cy: FLOOR - 120, s: 2.1, r: 0.07, fx: 1 }, 0.5],
    [STRUG0 + 0.05, { cx: X[HERO] + 40, cy: FLOOR - 140, s: 2.7, r: -0.06, fx: 1 }, 0.5],
    [HIT - 0.24, { cx: X[HERO] + 70, cy: FLOOR - 110, s: 2.9, r: 0.08, fx: 1 }, 0.3],
    [REGRAB, { cx: X[HERO] + 50, cy: FLOOR - 260, s: 1.45, r: -0.03, fx: 1 }, 0.38],
    [20.0, { cx: 640, cy: FLOOR - 320, s: 0.8, r: 0, fx: 1 }, 0.75],
    [21.0, { cx: X[HERO] + 70, cy: FLOOR - 200, s: 1.9, r: 0.06, fx: 1 }, 0.55],
    [22.2, { cx: X[HERO] + 50, cy: FLOOR - 280, s: 1.4, r: -0.03, fx: 1 }, 0.55],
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
  const IMPACTS = [[DROP.motiv, 0.6], [LAND.motiv, 1], [DROP.disc, 0.6], [LAND.disc, 1], [DROP.obs, 0.6], [LAND.obs, 0.8], [HIT, 0.8], [HIT + 0.2, 1.0], [REGRAB + 0.02, 1.8]];
  function camAt(t) {
    const C = camBase(t); let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const k = a * Math.exp(-dd * 9); ox += 15 * k * Math.sin(dd * 70); oy += 12 * k * Math.cos(dd * 83); } }
    for (const ts of PUSHES) { const dd = t - ts; if (dd >= 0 && dd < 0.3) C.s *= 1 + 0.014 * Math.exp(-dd * 14); }
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];




  // ---------- cenário: porto de contêineres à noite, guindaste ao fundo, holofotes ----------
  const visOf = (k, t) => (k === HERO ? 1 : t < TEASE ? 0 : t < END0 + 0.4 ? smooth(seg(t, TEASE, TEASE + 0.6)) : 1 - smooth(seg(t, END0 + 0.4, DUR - 0.15)));   // no close do começo/fim só o ego aparece (loop sem diferença)
  const STACKS = (() => { const r = mulberry32(6031), out = []; for (let i = 0; i < 16; i++) { const n = 1 + Math.floor(r() * 4); out.push({ x: -900 + i * 190 + r() * 30, n, tone: 20 + Math.floor(r() * 14) }); } return out; })();
  const CR = 25 / 2;   // o carrinho do guindaste vai e volta (fecha o loop)
  const BOOM = REGRAB;   // um contêiner cai lá no fundo quando o ego levanta
  function drawBG(c, C, t) {
    c.setTransform(1, 0, 0, 1, 0, 0); const g0 = c.createLinearGradient(0, 0, 0, H); g0.addColorStop(0, '#07070a'); g0.addColorStop(0.6, '#15151a'); g0.addColorStop(1, '#0b0b0d'); c.fillStyle = g0; c.fillRect(0, 0, W, H);
    const M = matOf(Object.assign({}, C, { cx: C.cx * 0.6 + 260, cy: C.cy * 0.6 + 430, ox: C.ox * 0.4, oy: C.oy * 0.4 }), 0.65);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    const base = FLOOR * 0.6 + 430 + 60, gx = 1250;
    c.fillStyle = '#18181d'; c.fillRect(-1800, base - 40, 5000, 600);   // mar parado
    // guindaste (pórtico) com luzes brancas
    c.strokeStyle = '#1d1d22'; c.lineWidth = 26; c.beginPath(); c.moveTo(gx - 220, base); c.lineTo(gx - 220, base - 980); c.moveTo(gx + 220, base); c.lineTo(gx + 220, base - 980); c.stroke();
    c.lineWidth = 34; c.beginPath(); c.moveTo(gx - 900, base - 900); c.lineTo(gx + 520, base - 900); c.stroke();
    c.lineWidth = 6; c.beginPath(); for (let x = gx - 880; x < gx + 500; x += 70) { c.moveTo(x, base - 880); c.lineTo(x + 35, base - 920); c.lineTo(x + 70, base - 880); } c.stroke();
    const tx = gx - 400 + 320 * Math.sin(TAU * t / CR), hook = base - 600 + 80 * Math.cos(TAU * t / CR);
    c.fillStyle = '#222228'; c.fillRect(tx - 40, base - 918, 80, 40); c.strokeStyle = '#2c2c32'; c.lineWidth = 3; c.beginPath(); c.moveTo(tx - 20, base - 880); c.lineTo(tx - 20, hook); c.moveTo(tx + 20, base - 880); c.lineTo(tx + 20, hook); c.stroke();
    c.fillStyle = '#18181d'; c.fillRect(tx - 120, hook, 240, 90); c.fillStyle = 'rgba(0,0,0,0.35)'; for (let x = tx - 112; x < tx + 116; x += 14) c.fillRect(x, hook + 6, 4, 78);
    for (const lx of [gx - 220, gx + 220, gx - 880, gx + 500]) { c.fillStyle = 'rgba(250,248,236,0.9)'; c.beginPath(); c.arc(lx, base - 940, 7, 0, TAU); c.fill(); }
    for (const s of STACKS) for (let j = 0; j < s.n; j++) {   // pilhas de contêineres
      const y = base - (j + 1) * 92; c.fillStyle = `rgb(${s.tone},${s.tone},${s.tone + 4})`; c.fillRect(s.x, y, 180, 90);
      c.fillStyle = 'rgba(0,0,0,0.3)'; for (let x = s.x + 8; x < s.x + 176; x += 14) c.fillRect(x, y + 6, 4, 78);
    }
    const bo = t - BOOM; if (bo > -0.6 && bo < 0) { const u = (bo + 0.6) / 0.6; c.fillStyle = '#26262c'; c.fillRect(gx - 520, base - 600 + 520 * u * u, 180, 90); }   // contêiner caindo
    if (bo >= 0 && bo < 1.4) { c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(18px)'; c.fillStyle = `rgba(210,208,200,${(0.25 * Math.exp(-bo * 2)).toFixed(3)})`; c.beginPath(); c.ellipse(gx - 430, base - 40, 260 + 260 * bo, 80 + 60 * bo, 0, 0, TAU); c.fill(); c.restore(); }
  }
  function crate(c, k, lit) {   // caixote de madeira
    const b = bxOf(k), x0 = b - BW / 2, top = FLOOR - BH;
    c.fillStyle = rgb([86, 80, 72], lit); c.strokeStyle = OUT; c.lineWidth = 6; c.beginPath(); c.roundRect(x0, top, BW, BH, 4); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; for (let y = top + 30; y < FLOOR - 4; y += 30) { c.beginPath(); c.moveTo(x0 + 4, y); c.lineTo(x0 + BW - 4, y); c.stroke(); }
    c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 6; c.beginPath(); c.moveTo(x0 + 8, top + 8); c.lineTo(x0 + BW - 8, FLOOR - 8); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x0 + 3, top + 3, BW - 6, 4);
  }
  function drawGround(c, t) {
    for (const k of KS) {   // holofote alto sobre cada um
      const vk = visOf(k, t); if (vk < 0.01) continue; const lx = X[k] + 60, on = k === HERO && t > BOOM && t < BOOM + 0.5 ? (Math.sin(t * 70) > 0 ? 1 : 0.35) : 1;
      c.save(); c.globalAlpha = vk;
      c.fillStyle = '#1c1c21'; c.fillRect(lx + 150, FLOOR - 1100, 16, 1100); c.fillRect(lx - 30, FLOOR - 1100, 196, 12);
      c.fillStyle = '#2a2a30'; c.fillRect(lx - 40, FLOOR - 1090, 80, 18); c.fillStyle = `rgba(250,248,236,${(0.4 + 0.6 * on).toFixed(3)})`; c.fillRect(lx - 34, FLOOR - 1072, 68, 5);
      c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(16px)'; const al = (k === HERO ? 0.14 : 0.1) * on * (lightOf(k, t) > 0.9 ? 1 : 0.5);
      const gl = c.createLinearGradient(0, FLOOR - 1070, 0, FLOOR); gl.addColorStop(0, `rgba(255,248,232,${(al * 1.6).toFixed(3)})`); gl.addColorStop(1, `rgba(255,248,232,${(al * 0.6).toFixed(3)})`); c.fillStyle = gl;
      c.beginPath(); c.moveTo(lx - 34, FLOOR - 1070); c.lineTo(lx + 34, FLOOR - 1070); c.lineTo(lx + 260, FLOOR); c.lineTo(lx - 260, FLOOR); c.closePath(); c.fill(); c.restore();
      c.restore();
    }
    const g = c.createLinearGradient(0, FLOOR, 0, FLOOR + 520); g.addColorStop(0, '#1e1e23'); g.addColorStop(1, '#0a0a0c'); c.fillStyle = g; c.fillRect(-1500, FLOOR, 4200, 1400);   // cais de concreto
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(-1500, FLOOR - 2, 4200, 3);
    c.fillStyle = 'rgba(236,234,226,0.18)'; for (let x = -1500; x < 2700; x += 120) c.fillRect(x, FLOOR + 70, 60, 6);   // faixa pintada tracejada
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; for (let x = -1400; x < 2700; x += 300) { c.beginPath(); c.moveTo(x, FLOOR); c.lineTo(x - 140, FLOOR + 420); c.stroke(); }
  }
  function splash(c, k, t) {   // poeira quando cai / quando pousa forte
    const t0 = k === HERO ? HIT + 0.2 : LAND[k]; const a = t - t0; if (a < 0 || a > 0.7) return;
    const x = X[k] + 40; c.save(); c.globalAlpha = 0.32 * (1 - a / 0.7); const g = c.createRadialGradient(x, FLOOR - 10, 0, x, FLOOR - 10, 60 + 170 * a); g.addColorStop(0, 'rgba(190,188,182,0.8)'); g.addColorStop(1, 'rgba(190,188,182,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, FLOOR - 10, 60 + 170 * a, 24 + 44 * a, 0, 0, TAU); c.fill(); c.restore();
  }
  function hitMark(c, k, t) {   // estalo na canela batendo na quina
    const t0 = k === HERO ? HIT : DROP[k]; const a = t - t0; if (a < 0 || a > 0.3) return; const u = a / 0.3, P = [X[k] + 66, FLOOR - 96];
    c.save(); c.strokeStyle = `rgba(255,255,255,${(1 - u).toFixed(3)})`; c.lineWidth = 5; c.lineCap = 'round'; for (let i = 0; i < 7; i++) { const an = Math.PI * 0.6 + i * 0.3, r0 = 18 + 30 * easeOut(u), r1 = r0 + 16; c.beginPath(); c.moveTo(P[0] + Math.cos(an) * r0, P[1] + Math.sin(an) * r0); c.lineTo(P[0] + Math.cos(an) * r1, P[1] + Math.sin(an) * r1); c.stroke(); } c.restore();
  }
  function drawFX() {}
  const lightOf = (k, t) => (k === HERO ? 1 : t > DROP[k] + 0.7 ? 0.55 : 1);
  const textOn = () => 0;   // sem frases na tela (pedido do usuário)
  function label(c, k, t, M, C) {
    const out = k !== HERO && t > DROP[k] + 0.1, red = k === HERO && (t < TEASE || t > REGRAB) ? 1 : 0, p = proj(M, [X[k] + 60, FLOOR - 520]);
    const hide = Math.max(C.s > 1.5 ? textOn(t) : 0, 1 - smooth(seg(p[1], 330, 420)));
    if (hide > 0.99) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (out ? 0.35 : 1) * (1 - hide); c.font = `700 ${Math.round(clamp(14 * C.s, 20, 34))}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], p[0], p[1]); c.fillStyle = red ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], p[0], p[1]); c.restore();
  }

  function drawWorld(c, t, C, M) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawGround(c, t);
    if (t > REGRAB || t < TEASE) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(X[HERO] + 40, FLOOR - 200, 0, X[HERO] + 40, FLOOR - 200, 420); g.addColorStop(0, 'rgba(214,80,66,0.2)'); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(X[HERO] - 400, FLOOR - 640, 880, 880); c.restore(); }
    for (const k of KS) {
      const vk = visOf(k, t); if (vk < 0.01) continue; c.save(); c.globalAlpha = vk;
      const st = stateOf[k](t), R = rigP(st), light = lightOf(k, t), lit = clamp(0.35 + 0.65 * light);
      const onBox = st.x > X[k] + 70 ? 1 : 0, gy = onBox ? FLOOR - BH : FLOOR, air = clamp((gy - 168 - st.hipY) / 120, 0, 1);
      c.save(); c.translate(X[k] + 50, FLOOR + 3); c.scale(1, 0.14); const sg = c.createRadialGradient(0, 0, 0, 0, 0, 220); sg.addColorStop(0, 'rgba(0,0,0,0.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.beginPath(); c.arc(0, 0, 220, 0, TAU); c.fill(); c.restore();
      crate(c, k, lit);
      const o = { part: 'legs' }; if (k === HERO) o.red = pain(t);
      drawSide(c, R, light, o);
      if (k === HERO && o.red > 0.4) {   // tracinhos de dor nos joelhos a cada esforço
        const evs = [0.3, ...REPS[HERO].filter((x) => x > PAIN0 + 0.4), STRUG0 + 0.6, HIT, REGRAB + 0.2, ...PUSHES, DUR - 0.6]; let sd = 9; for (const e of evs) if (t >= e) sd = t - e;
        if (sd < 0.34) { const u = sd / 0.34; c.save(); c.strokeStyle = rgb(ACC, 1, 1 - u); c.lineWidth = 6; c.lineCap = 'round';
          for (const [E, a0] of [[R.legF[1], -0.4], [R.legB[1], -2.6]]) for (let i = -1; i <= 1; i++) { const an = a0 + i * 0.42, r0 = 34 + 16 * easeOut(u), r1 = r0 + 18; c.beginPath(); c.moveTo(E[0] + Math.cos(an) * r0, E[1] + Math.sin(an) * r0); c.lineTo(E[0] + Math.cos(an) * r1, E[1] + Math.sin(an) * r1); c.stroke(); }
          c.restore(); }
      }
      hitMark(c, k, t); splash(c, k, t);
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
    const fl = t >= REGRAB ? Math.exp(-(t - REGRAB) * 7) : 0;   // o contêiner despenca no fundo
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${(0.4 * fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    renderText(t);
  }

  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), flips: SH.slice(1).filter((s, i) => (s[1].fx || 1) !== (SH[i][1].fx || 1)).map((s) => s[0]),
    drops: DROP, lands: LAND, fails: FAIL0, reps: REPS, coll: HIT + 0.2, regrab: REGRAB, slam: REGRAB, pushes: PUSHES, pp: PP, cyc: CYC, hit: HIT, fj: FJ, heroJump: HIT - 0.24, push1: PUSH1, hookPop: 23.3, c0: 14.0, c1: 18.9, c2: 21.0, tease: TEASE, end0: END0, pain0: PAIN0, strug: STRUG0,
    moans: [14.9, STRUG0 + 0.4, HIT + 0.05, 20.6, 22.4] };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
