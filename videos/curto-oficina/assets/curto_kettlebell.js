// Formato curto (kettlebell): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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

  // ================= CURTO · KETTLEBELL SWING NUMA OFICINA MECÂNICA, À NOITE =================
  // Sem frases, sem cortes secos, sem trocar de lado. O EGO é o mais forte (braços vermelhos de dor, o kettlebell escapa e ele cai de joelhos;
  // a porta de enrolar sobe de uma vez e ele volta balançando acima da cabeça). Loop: o fim termina exatamente no 1º quadro.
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


  // ---------- poses: kettlebell swing (de lado). prop = [x, y] do kettlebell ----------
  const KBR = 30;
  function swingSt(k, ph, o = {}) {   // ph 0 = em cima (braços para a frente), 0,5 = embaixo entre as pernas
    const x = X[k], s = 0.5 + 0.5 * Math.cos(TAU * ph), amp = o.amp ?? 1, hinge = 1 - s;
    const th = lerp(-0.45, lerp(-0.45, o.top ?? 1.55, amp), s) + (o.jit || 0);
    const hip = [x - 34 * hinge, FLOOR - 170 + 32 * hinge + (o.dy || 0)], lean = lerp(-0.06, 1.0, hinge) + (o.L || 0);
    const ar = [hip[0] + Math.sin(lean) * (D.torso - 12), hip[1] - Math.cos(lean) * (D.torso - 12)], hd = [Math.sin(th), Math.cos(th)];
    const hF = [ar[0] + hd[0] * 110, ar[1] + hd[1] * 110], kb = [hF[0] + hd[0] * 26, hF[1] + hd[1] * 26];
    return { x: hip[0], hipY: hip[1], lean, head: o.head ?? lerp(-0.05, -0.55, hinge), legs: legsTo(hip, [x + 14, FLOOR - 16], [x - 16, FLOOR - 15]), hands: [hF, [hF[0] - 4, hF[1] + 3]], prefF: 'down', prefB: 'down', prop: kb };
  }
  const KBF = (k) => [X[k] + 96, FLOOR - KBR];   // kettlebell largado no chão
  const downSt = (k, o = {}) => { const x = X[k] - 30, hip = [x + 14, FLOOR - 95]; return { x: hip[0], hipY: hip[1], lean: o.lean ?? 1.05, head: o.head ?? 0.55, legs: { fT: 0, fS: -1.85, bT: 0.04, bS: -1.82 }, hands: [[x + 118, FLOOR - 13], [x + 104, FLOOR - 13]], prefF: 'down', prefB: 'down', prop: KBF(k) }; };
  const kneelSit = (k) => { const x = X[k] - 10, hip = [x - 20, FLOOR - 44]; return { x: hip[0], hipY: hip[1], lean: 0.55, head: 0.6, legs: { fT: 1.2, fS: -1.6, bT: 1.15, bS: -1.62 }, hands: [[x + 60, FLOOR - 16], [x + 48, FLOOR - 15]], prefF: 'down', prefB: 'down', prop: KBF(k) }; };
  const handsKnees = (k) => { const x = X[k] - 20, hip = [x, FLOOR - 150]; return { x, hipY: hip[1], lean: 0.95, head: 0.2, legs: legsTo(hip, [x + 14, FLOOR - 16], [x - 10, FLOOR - 15]), hands: [[x + 62, FLOOR - 92], [x + 50, FLOOR - 88]], prefF: 'back', prefB: 'back', prop: KBF(k) }; };
  const sitFloor = (k) => ({ x: X[k] - 50, hipY: FLOOR - 17, lean: 0.42, head: 0.75, legs: { fT: 2.3, fS: 0.8, bT: 2.15, bS: 0.7 }, hands: [[X[k] + 10, FLOOR - 62], [X[k] - 2, FLOOR - 58]], prefF: 'down', prefB: 'down', prop: KBF(k) });
  const grabSt = (k) => { const s = swingSt(k, 0.5, { head: -0.4 }); s.hands = [[X[k] + 70, FLOOR - KBR * 2 - 8], [X[k] + 66, FLOOR - KBR * 2 - 5]]; s.prop = KBF(k); s.lean = 1.1; s.hipY = FLOOR - 128; return s; };   // pega o kettlebell do chão

  // ---------- tempos ----------
  const H0 = 0.42;   // fase do quadro de suspense (descendo)
  const CYC = { motiv: [1.05, 3, 1.0], disc: [0.98, 7, 1.0], obs: [0.95, 11, 1.0], ego: [0.94, 17] };   // período, balanços até falhar, duração da falha
  const T0 = {}; for (const k of KS) T0[k] = +(TEASE - H0 * CYC[k][0]).toFixed(3);
  const FAIL0 = {}, DROP = {}, LAND = {};
  for (const k of ['motiv', 'disc', 'obs']) { const [P, n, fd] = CYC[k]; FAIL0[k] = +(T0[k] + P * n).toFixed(3); DROP[k] = +(FAIL0[k] + fd).toFixed(3); LAND[k] = +(DROP[k] + 0.3).toFixed(3); }
  const STRUG0 = +(T0.ego + 0.94 * 17).toFixed(3), COLL = 18.2, REGRAB = 18.85, PUSH0 = 19.3, PUSH1 = END0 + 0.15, PP = (PUSH1 - PUSH0) / (5 - 0.5 + H0), PAIN0 = 12.6;
  const pain = (t) => (t < TEASE || t > END0 ? 1 : smooth(seg(t, PAIN0, PAIN0 + 1.5)));
  const shakeAmt = (t) => (t < TEASE || t > END0 ? 1 : 0.25 + 0.75 * smooth(seg(t, PAIN0 + 1.5, STRUG0 + 0.6)));
  const painHold = (t) => { const a = shakeAmt(t); return swingSt(HERO, H0 + 0.025 * Math.sin(t * 2.6), { amp: 0.8, dy: 1.8 * a * Math.sin(t * 61), jit: 0.03 * a * Math.sin(t * 47), head: -0.1 }); };
  const rep = (k, t, o) => swingSt(k, phOf(t, T0[k], CYC[k][0]), Object.assign({ amp: k === HERO ? 0.8 : 0.8 }, o));
  const failSt = (k) => (t) => { const u = seg(t, FAIL0[k], DROP[k]); return swingSt(k, phOf(t, T0[k], CYC[k][0] * (1 + 0.5 * u)), { amp: 0.8 - 0.6 * easeOut(u), dy: t > FAIL0[k] + 0.25 ? 2 * Math.sin(t * 57) : 0, jit: 0.05 * u * Math.sin(t * 49), L: 0.15 * u }); };
  const fallKeys = (k, end) => [[DROP[k], () => downSt(k), 0.3, easeIn], [LAND[k] + 0.5, end, 0.7]];
  const stateOf = {
    motiv: (t) => seqSt([[0, (tt) => rep('motiv', tt)], [FAIL0.motiv, failSt('motiv'), 0.06], ...fallKeys('motiv', () => sitFloor('motiv'))], t),
    disc: (t) => seqSt([[0, (tt) => rep('disc', tt)], [FAIL0.disc, failSt('disc'), 0.06], ...fallKeys('disc', () => handsKnees('disc'))], t),
    obs: (t) => seqSt([[0, (tt) => rep('obs', tt)], [FAIL0.obs, failSt('obs'), 0.06], ...fallKeys('obs', () => kneelSit('obs'))], t),
    [HERO]: (t) => seqSt([
      [0, painHold],
      [TEASE, (tt) => rep(HERO, tt), 0.3],
      [STRUG0, (tt) => { const u = seg(tt, STRUG0, COLL), a = shakeAmt(tt); return swingSt(HERO, phOf(tt, T0.ego, CYC.ego[0] * (1 + 0.6 * u)), { amp: 0.8 - 0.55 * easeIn(u), dy: 2.4 * a * Math.sin(tt * 57), jit: 0.05 * a * Math.sin(tt * 49), L: 0.12 * u }); }, 0.06],
      [COLL, (tt) => downSt(HERO, { head: 0.6 + 0.04 * Math.sin(tt * 5) }), 0.28, easeIn],
      [REGRAB, () => grabSt(HERO), 0.3, easeOut],
      [PUSH0, (tt) => swingSt(HERO, phOf(tt, PUSH0 - 0.5 * PP, PP), { amp: 1, top: 2.75, head: -0.1 }), 0.2],
      [PUSH1, (tt) => painHold(tt - DUR), 0.55],
    ], t),
  };
  const REPS = {}; for (const k of KS) { const [P, n] = CYC[k]; REPS[k] = []; for (let i = 0; i < n; i++) REPS[k].push(+(T0[k] + P * (i + 1)).toFixed(3)); }   // topo de cada balanço
  const PUSHES = []; for (let n = 0; ; n++) { const ts = PUSH0 + PP * (n + 0.5); if (ts >= PUSH1) break; PUSHES.push(+ts.toFixed(3)); }

  // ---------- câmera: transições suaves, sem trocar de lado ----------
  const F0 = { cx: X[HERO] + 30, cy: FLOOR - 160, s: 2.3, r: -0.05, fx: 1 };
  const SH = [
    [0.0, F0, 0],
    [TEASE, { cx: 620, cy: FLOOR - 260, s: 0.76, r: 0, fx: 1 }, 0.7],
    [2.6, { cx: X.motiv + 40, cy: FLOOR - 200, s: 1.7, r: 0.04, fx: 1 }, 0.6],
    [3.5, { cx: X.motiv + 60, cy: FLOOR - 90, s: 2.3, r: -0.07, fx: 1 }, 0.5],
    [FAIL0.motiv + 0.05, { cx: X.motiv + 40, cy: FLOOR - 160, s: 2.5, r: 0.05, fx: 1 }, 0.4],
    [LAND.motiv + 0.05, { cx: X.motiv + 30, cy: FLOOR - 120, s: 2.0, r: 0.0, fx: 1 }, 0.3],
    [6.5, { cx: X.disc + 40, cy: FLOOR - 200, s: 1.7, r: -0.05, fx: 1 }, 0.65],
    [7.4, { cx: X.disc + 60, cy: FLOOR - 90, s: 2.4, r: 0.06, fx: 1 }, 0.5],
    [FAIL0.disc + 0.05, { cx: X.disc + 40, cy: FLOOR - 160, s: 2.5, r: -0.04, fx: 1 }, 0.4],
    [LAND.disc + 0.05, { cx: X.disc + 30, cy: FLOOR - 130, s: 2.0, r: 0.02, fx: 1 }, 0.3],
    [10.2, { cx: X.obs + 40, cy: FLOOR - 200, s: 1.7, r: 0.04, fx: 1 }, 0.65],
    [11.0, { cx: X.obs + 60, cy: FLOOR - 90, s: 2.3, r: -0.06, fx: 1 }, 0.5],
    [FAIL0.obs + 0.05, { cx: X.obs + 40, cy: FLOOR - 160, s: 2.5, r: 0.06, fx: 1 }, 0.4],
    [LAND.obs + 0.25, { cx: 620, cy: FLOOR - 270, s: 0.8, r: 0, fx: 1 }, 0.75],
    [15.3, { cx: X[HERO] + 40, cy: FLOOR - 200, s: 1.7, r: -0.05, fx: 1 }, 0.7],
    [16.3, { cx: X[HERO] + 60, cy: FLOOR - 90, s: 2.4, r: 0.07, fx: 1 }, 0.5],
    [STRUG0, { cx: X[HERO] + 30, cy: FLOOR - 160, s: 2.7, r: -0.06, fx: 1 }, 0.5],
    [COLL, { cx: X[HERO] + 40, cy: FLOOR - 80, s: 2.9, r: 0.08, fx: 1 }, 0.22],
    [REGRAB, { cx: X[HERO] + 30, cy: FLOOR - 280, s: 1.35, r: -0.03, fx: 1 }, 0.38],
    [20.0, { cx: 620, cy: FLOOR - 300, s: 0.8, r: 0, fx: 1 }, 0.75],
    [21.0, { cx: X[HERO] + 40, cy: FLOOR - 220, s: 1.9, r: 0.06, fx: 1 }, 0.55],
    [22.2, { cx: X[HERO] + 20, cy: FLOOR - 300, s: 1.35, r: -0.03, fx: 1 }, 0.55],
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
  const IMPACTS = [[DROP.motiv + 0.3, 1], [DROP.disc + 0.3, 1], [DROP.obs + 0.3, 0.8], [COLL + 0.28, 0.9], [REGRAB + 0.05, 1.6]];
  function camAt(t) {
    const C = camBase(t); let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const k = a * Math.exp(-dd * 9); ox += 15 * k * Math.sin(dd * 70); oy += 12 * k * Math.cos(dd * 83); } }
    for (const ts of PUSHES) { const dd = t - ts; if (dd >= 0 && dd < 0.3) C.s *= 1 + 0.012 * Math.exp(-dd * 14); }
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];




  // ---------- cenário: oficina mecânica à noite, porta de enrolar ao fundo, tubos fluorescentes ----------
  const visOf = (k, t) => (k === HERO ? 1 : t < TEASE ? 0 : t < END0 + 0.4 ? smooth(seg(t, TEASE, TEASE + 0.6)) : 1 - smooth(seg(t, END0 + 0.4, DUR - 0.15)));   // no close do começo/fim só o ego aparece (loop sem diferença)
  const DOOR = (t) => (t < REGRAB ? 0 : t < REGRAB + 0.28 ? easeOut((t - REGRAB) / 0.28) : 1 - smooth(seg(t, 21.3, 23.1)));   // a porta sobe de uma vez e desce devagar (fechada no loop)
  const RAIN = (() => { const r = mulberry32(5521), o = []; for (let i = 0; i < 60; i++) o.push([r() * 600, r(), 0.6 + r() * 0.4]); return o; })();
  function drawBG(c, C, t) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0a0a0c'; c.fillRect(0, 0, W, H);
    const M = matOf(Object.assign({}, C, { cx: C.cx * 0.6 + 260, cy: C.cy * 0.6 + 430, ox: C.ox * 0.4, oy: C.oy * 0.4 }), 0.65);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    const base = FLOOR * 0.6 + 430 + 60, gx = 1000, dw = 620, dh = 640, op = DOOR(t);
    c.fillStyle = '#17171b'; c.fillRect(-1800, base - 1600, 5000, 1700);   // parede
    c.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = base - 1600; y < base; y += 64) c.fillRect(-1800, y, 5000, 3);   // blocos
    c.fillStyle = '#1d1d22'; c.fillRect(-200, base - 820, 620, 380);   // painel de ferramentas
    c.fillStyle = 'rgba(0,0,0,0.5)'; for (let x = -180; x < 410; x += 30) for (let y = base - 800; y < base - 450; y += 30) c.fillRect(x, y, 4, 4);
    c.strokeStyle = '#2c2c33'; c.lineWidth = 10; c.lineCap = 'round'; for (const [x0, len, a] of [[-120, 170, 0.1], [-40, 140, -0.1], [40, 190, 0.05], [130, 120, 0], [220, 160, -0.08], [310, 130, 0.12]]) { c.beginPath(); c.moveTo(x0, base - 780); c.lineTo(x0 + Math.sin(a) * len, base - 780 + len); c.stroke(); }
    for (let i = 0; i < 5; i++) { c.fillStyle = '#121215'; c.beginPath(); c.ellipse(1600, base - 40 - i * 62, 150, 34, 0, 0, TAU); c.fill(); c.strokeStyle = '#1e1e23'; c.lineWidth = 6; c.stroke(); }   // pilha de pneus
    // porta de enrolar: lá fora, rua à noite com chuva
    c.fillStyle = '#2a2a31'; c.fillRect(gx - dw / 2, base - dh, dw, dh);
    c.save(); c.beginPath(); c.rect(gx - dw / 2, base - dh, dw, dh); c.clip();
    const sky = c.createLinearGradient(0, base - dh, 0, base); sky.addColorStop(0, '#3a3a42'); sky.addColorStop(1, '#6a6a70'); c.fillStyle = sky; c.fillRect(gx - dw / 2, base - dh, dw, dh);
    c.fillStyle = 'rgba(255,252,240,0.9)'; c.beginPath(); c.arc(gx + 160, base - dh + 120, 16, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(230,232,240,0.45)'; c.lineWidth = 2; for (const [rx, ph, v] of RAIN) { const y = base - dh + ((t * v * 1.2 + ph) % 1) * dh; c.beginPath(); c.moveTo(gx - dw / 2 + rx, y); c.lineTo(gx - dw / 2 + rx - 6, y + 34); c.stroke(); }
    const dy = (1 - op) * dh; c.fillStyle = '#26262c'; c.fillRect(gx - dw / 2, base - dh, dw, dy);
    c.fillStyle = 'rgba(0,0,0,0.4)'; for (let y = base - dh + 10; y < base - dh + dy; y += 22) c.fillRect(gx - dw / 2, y, dw, 5);
    c.restore();
    c.fillStyle = '#101013'; c.fillRect(gx - dw / 2 - 30, base - dh - 60, dw + 60, 60); c.fillRect(gx - dw / 2 - 30, base - dh, 30, dh); c.fillRect(gx + dw / 2, base - dh, 30, dh);
    if (op > 0.02) { c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(26px)'; c.globalAlpha = op; const g = c.createLinearGradient(0, base - dh, 0, base + 500); g.addColorStop(0, 'rgba(230,230,236,0.2)'); g.addColorStop(1, 'rgba(230,230,236,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(gx - dw / 2, base - dh); c.lineTo(gx + dw / 2, base - dh); c.lineTo(gx + dw, base + 500); c.lineTo(gx - dw, base + 500); c.closePath(); c.fill(); c.restore(); }
  }
  function drawGround(c, t) {
    for (const k of KS) {   // tubo fluorescente pendurado sobre cada um
      const vk = visOf(k, t); if (vk < 0.01) continue; const lx = X[k] + 30;
      c.save(); c.globalAlpha = vk;
      c.strokeStyle = '#26262c'; c.lineWidth = 3; c.beginPath(); c.moveTo(lx - 70, FLOOR - 1400); c.lineTo(lx - 70, FLOOR - 860); c.moveTo(lx + 70, FLOOR - 1400); c.lineTo(lx + 70, FLOOR - 860); c.stroke();
      c.fillStyle = '#2a2a30'; c.fillRect(lx - 100, FLOOR - 862, 200, 12); c.fillStyle = 'rgba(250,250,244,0.95)'; c.fillRect(lx - 92, FLOOR - 850, 184, 6);
      c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(16px)'; const al = (k === HERO ? 0.14 : 0.1) * (lightOf(k, t) > 0.9 ? 1 : 0.5);
      const gl = c.createLinearGradient(0, FLOOR - 850, 0, FLOOR); gl.addColorStop(0, `rgba(250,250,246,${(al * 1.7).toFixed(3)})`); gl.addColorStop(1, `rgba(250,250,246,${(al * 0.5).toFixed(3)})`); c.fillStyle = gl;
      c.beginPath(); c.moveTo(lx - 92, FLOOR - 846); c.lineTo(lx + 92, FLOOR - 846); c.lineTo(lx + 250, FLOOR); c.lineTo(lx - 250, FLOOR); c.closePath(); c.fill(); c.restore();
      c.restore();
    }
    const g = c.createLinearGradient(0, FLOOR, 0, FLOOR + 520); g.addColorStop(0, '#1f1f24'); g.addColorStop(1, '#0a0a0c'); c.fillStyle = g; c.fillRect(-1500, FLOOR, 4200, 1400);   // piso de cimento com mancha de óleo
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(-1500, FLOOR - 2, 4200, 3);
    c.fillStyle = 'rgba(0,0,0,0.3)'; for (const [x, w] of [[-300, 220], [520, 160], [1180, 260]]) { c.beginPath(); c.ellipse(x, FLOOR + 60, w, 18, 0, 0, TAU); c.fill(); }
    const op = DOOR(t); if (op > 0.02) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = op; c.filter = 'blur(20px)'; c.fillStyle = 'rgba(226,228,236,0.16)'; c.beginPath(); c.moveTo(X.ego - 260, FLOOR); c.lineTo(X.ego + 420, FLOOR); c.lineTo(X.ego + 620, FLOOR + 300); c.lineTo(X.ego - 420, FLOOR + 300); c.closePath(); c.fill(); c.restore(); }
  }
  function bell(c, st, R, lit) {   // kettlebell: alça na mão, bola de ferro
    const kb = st.prop, H = R.armF[2], held = Math.hypot(kb[0] - H[0], kb[1] - H[1]) < 45;
    const top = held ? H : [kb[0], kb[1] - KBR - 8];
    strokePts(c, [top, [kb[0], kb[1]]], 12 + 8, OUT); strokePts(c, [top, [kb[0], kb[1]]], 12, rgb([92, 92, 98], lit));
    disc(c, kb, KBR + 5, OUT); disc(c, kb, KBR, rgb([70, 70, 76], lit)); disc(c, [kb[0] - 9, kb[1] - 9], 8, 'rgba(255,255,255,0.18)');
  }
  function splash(c, k, t) {   // poeira quando o kettlebell cai / quando cai de joelhos
    const t0 = k === HERO ? COLL + 0.28 : DROP[k] + 0.3; const a = t - t0; if (a < 0 || a > 0.7) return;
    const x = X[k] + 70; c.save(); c.globalAlpha = 0.32 * (1 - a / 0.7); const g = c.createRadialGradient(x, FLOOR - 10, 0, x, FLOOR - 10, 60 + 170 * a); g.addColorStop(0, 'rgba(190,188,182,0.8)'); g.addColorStop(1, 'rgba(190,188,182,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, FLOOR - 10, 60 + 170 * a, 24 + 44 * a, 0, 0, TAU); c.fill(); c.restore();
  }
  function drawFX() {}
  const lightOf = (k, t) => (k === HERO ? 1 : t > DROP[k] + 0.7 ? 0.55 : 1);
  const textOn = () => 0;   // sem frases na tela (pedido do usuário)
  function label(c, k, t, M, C) {
    const out = k !== HERO && t > DROP[k] + 0.1, red = k === HERO && (t < TEASE || t > REGRAB) ? 1 : 0, p = proj(M, [X[k] + 20, FLOOR - 470]);
    const hide = Math.max(C.s > 1.5 ? textOn(t) : 0, 1 - smooth(seg(p[1], 330, 420)));
    if (hide > 0.99) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (out ? 0.35 : 1) * (1 - hide); c.font = `700 ${Math.round(clamp(14 * C.s, 20, 34))}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], p[0], p[1]); c.fillStyle = red ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], p[0], p[1]); c.restore();
  }

  function drawWorld(c, t, C, M) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawGround(c, t);
    if (t > REGRAB || t < TEASE) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(X[HERO] + 20, FLOOR - 200, 0, X[HERO] + 20, FLOOR - 200, 400); g.addColorStop(0, 'rgba(214,80,66,0.2)'); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(X[HERO] - 400, FLOOR - 620, 840, 840); c.restore(); }
    for (const k of KS) {
      const vk = visOf(k, t); if (vk < 0.01) continue; c.save(); c.globalAlpha = vk;
      const st = stateOf[k](t), R = rigP(st), light = lightOf(k, t), lit = clamp(0.35 + 0.65 * light);
      c.save(); c.translate(X[k] + 20, FLOOR + 3); c.scale(1, 0.14); const sg = c.createRadialGradient(0, 0, 0, 0, 0, 200); sg.addColorStop(0, 'rgba(0,0,0,0.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.beginPath(); c.arc(0, 0, 200, 0, TAU); c.fill(); c.restore();
      const o = { mid: () => bell(c, st, R, lit) }; if (k === HERO) o.red = pain(t);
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
    const fl = t >= REGRAB ? Math.exp(-(t - REGRAB) * 7) : 0;   // a porta sobe de uma vez
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${(0.4 * fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    renderText(t);
  }

  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), flips: SH.slice(1).filter((s, i) => (s[1].fx || 1) !== (SH[i][1].fx || 1)).map((s) => s[0]),
    drops: DROP, lands: LAND, fails: FAIL0, reps: REPS, coll: COLL + 0.28, regrab: REGRAB, slam: REGRAB, pushes: PUSHES, pp: PP, push1: PUSH1, hookPop: 23.3, c0: 14.0, c1: 18.9, c2: 21.0, tease: TEASE, end0: END0, pain0: PAIN0, strug: STRUG0,
    moans: [14.9, STRUG0 + 0.3, COLL + 0.2, 20.4, 22.3] };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
