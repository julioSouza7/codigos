// Formato curto (loop de 12 s): 4 na mesma barra — quem solta por último? Sem números; gancho no 1º segundo.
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

  // ================= FORMATO CURTO (12 s, em loop) — "QUEM SOLTA POR ÚLTIMO?" na barra =================
  // Gancho grande no 1º segundo; flash-forward da obsessão com dor no início = mesmo quadro do fim (loop invisível).
  // Cortes rápidos em close (como a referência), chão racha quando cada um cai, sem números embaixo.
  const DUR = 25.0, TAU = 2 * Math.PI, TEASE = 1.2, END0 = 23.6;   // teaser (0..TEASE) = fim (END0..DUR): loop
  const FW = { shW: 23, hipW: 11 };
  const PREF_OUT = [(c) => -c[0] + 0.25 * c[1], (c) => c[0] + 0.25 * c[1]];
  const PREF_UP = [(c) => -0.4 * c[0] - c[1], (c) => 0.4 * c[0] - c[1]];
  function rigF(st) {
    const tl = st.tilt || 0, up = [Math.sin(tl), -Math.cos(tl)], sd = [Math.cos(tl), Math.sin(tl)];
    const hip = [st.x, st.hipY], tk = st.torsoK ?? 1;
    const neck = add(hip, [up[0] * D.torso * tk, up[1] * D.torso * tk]);
    const shC = add(hip, [up[0] * (D.torso - 10) * tk, up[1] * (D.torso - 10) * tk]);
    const sh = [add(shC, [-sd[0] * FW.shW, -sd[1] * FW.shW]), add(shC, [sd[0] * FW.shW, sd[1] * FW.shW])];
    const hp = [add(hip, [-sd[0] * FW.hipW, -sd[1] * FW.hipW]), add(hip, [sd[0] * FW.hipW, sd[1] * FW.hipW])];
    const head = add(neck, [up[0] * (D.headR + 8) + (st.look || 0), up[1] * (D.headR + 8) + (st.nod || 0)]);
    const arms = [0, 1].map((i) => { const r = ikP(sh[i], st.hands[i], D.uArm, D.fArm, PREF_OUT[i]); return [sh[i], r.E, r.H]; });
    const kp = st.kneeUp ? PREF_UP : PREF_OUT;
    const legs = [0, 1].map((i) => { const r = ikP(hp[i], st.ankles[i], D.thigh * (st.thighK ?? 1), D.shin * (st.shinK ?? 1), kp[i]); const s = i ? 1 : -1;
      return [hp[i], r.E, r.H, add(r.H, st.feetDown ? [s * 5, 13] : [s * 15, 4])]; });
    return { hip, neck, shC, sh, head, arms, legs, kneeUp: !!st.kneeUp };
  }
  function zig(c, pts, col, w, amp, n) {   // risco de dor em zigue-zague ao longo do braço
    c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'miter'; c.lineCap = 'round'; c.beginPath();
    for (let s = 0; s < pts.length - 1; s++) { const A = pts[s], B = pts[s + 1], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      for (let i = 0; i <= n; i++) { const u = 0.12 + 0.76 * i / n, o = (i % 2 ? 1 : -1) * amp; const p = [A[0] + dx * u + nx * o, A[1] + dy * u + ny * o]; if (s === 0 && i === 0) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); } }
    c.stroke();
  }
  function drawFig(c, R, light, o = {}) {
    const f = rgb(mixC(DARK, WHITE, light)), redA = o.red || 0;
    const fA = redA > 0.001 ? rgb(mixC(mixC(DARK, WHITE, light), mixC(DARK, ACC, light), redA)) : f;
    const armsCol = [o.oneArm === 0 ? fA : (o.oneArm === 1 ? f : fA), o.oneArm === 1 ? fA : (o.oneArm === 0 ? f : fA)];
    if (light > 0.5) {
      c.save(); c.globalAlpha = 0.5 * (light - 0.5) * 2; c.filter = 'blur(8px)';
      for (const L of [...R.legs, ...R.arms, [R.hip, R.neck], R.sh]) strokePts(c, L, D.limb + 14, rgb(o.glow || [214, 212, 206]));
      disc(c, R.head, D.headR + 9, rgb(o.glow || [214, 212, 206])); c.restore();
    }
    if (redA > 0.3) { c.save(); c.globalAlpha = 0.45 * redA; c.filter = 'blur(10px)'; for (const L of R.arms) strokePts(c, L, D.limb + 20, rgb(ACC)); c.restore(); }
    const legs = () => { for (const L of R.legs) strokePts(c, L, D.limb + 2 * D.ol, OUT); for (const L of R.legs) strokePts(c, L, D.limb, f); };
    if (!R.kneeUp) legs();
    strokePts(c, [R.hip, R.neck], D.torsoW + 2 * D.ol, OUT); strokePts(c, R.sh, D.limb + 2 * D.ol, OUT);
    strokePts(c, [R.hip, R.neck], D.torsoW, f); strokePts(c, R.sh, D.limb, f);
    if (R.kneeUp) legs();
    disc(c, R.head, D.headR + D.ol, OUT); disc(c, R.head, D.headR, f);
    R.arms.forEach((L, i) => limb(c, L, D.limb, armsCol[i]));
    if (o.zig > 0.02) R.arms.forEach((L) => zig(c, L, `rgba(110,22,16,${(0.9 * o.zig).toFixed(3)})`, 3.4, 5.5, 7));
  }

  // ---------- cena ----------
  const BAR_Y = FLOOR - 470, GRIP = 46, BAR_X0 = 96, BAR_X1 = 1104;
  const X = { motiv: 240, ego: 480, disc: 720, obs: 960 };
  const NAMES = { motiv: 'MOTIVAÇÃO', ego: 'EGO', disc: 'DISCIPLINA', obs: 'OBSESSÃO' };
  const KS = ['motiv', 'ego', 'disc', 'obs'];
  function hangF(k, p, o = {}) {   // p: 0 pendurado (braços estendidos), 1 queixo acima da barra
    const bx = X[k], shY = BAR_Y + lerp(106, 10, p) + (o.dy || 0), sw = o.sw || 0, hy = shY + D.torso - 10;
    const hands = o.hands || [[bx - GRIP, BAR_Y], [bx + GRIP, BAR_Y]];
    const kick = o.kick || [0, 0];
    return { x: bx + sw, hipY: hy, tilt: o.tilt || 0, nod: o.nod || 0, look: o.look || 0, hands,
      ankles: [[bx - 16 + 1.6 * sw, hy + 130 - kick[0]], [bx + 16 + 1.6 * sw, hy + 130 - kick[1]]], shinK: 0.66, feetDown: true };
  }
  const STAND_HY = FLOOR - 174;
  const standF = (x, o = {}) => { const hy = STAND_HY + (o.dy || 0); return { x, hipY: hy, nod: o.nod || 0, hands: o.hands || [[x - 38, hy + 22], [x + 38, hy + 22]], ankles: [[x - 20, FLOOR - 17], [x + 20, FLOOR - 17]] }; };
  const landF = (x) => { const hy = FLOOR - 17 - 112; return { x, hipY: hy, nod: 10, torsoK: 0.95, hands: [[x - 54, hy + 40], [x + 54, hy + 40]], ankles: [[x - 36, FLOOR - 17], [x + 36, FLOOR - 17]] }; };
  const sitF = (x) => ({ x, hipY: FLOOR - 24, torsoK: 0.86, nod: 16, kneeUp: true, hands: [[x - 32, FLOOR - 98], [x + 32, FLOOR - 98]], ankles: [[x - 42, FLOOR - 15], [x + 42, FLOOR - 15]] });
  const hipsF = (x) => { const s = standF(x, { nod: -3 }); s.hands = [[x - 27, s.hipY - 4], [x + 27, s.hipY - 4]]; return s; };
  const mixF = (A, B, u) => ({ x: lerp(A.x, B.x, u), hipY: lerp(A.hipY, B.hipY, u), tilt: lerp(A.tilt || 0, B.tilt || 0, u), nod: lerp(A.nod || 0, B.nod || 0, u), look: lerp(A.look || 0, B.look || 0, u),
    torsoK: lerp(A.torsoK ?? 1, B.torsoK ?? 1, u), thighK: lerp(A.thighK ?? 1, B.thighK ?? 1, u), shinK: lerp(A.shinK ?? 1, B.shinK ?? 1, u),
    hands: [P2(A.hands[0], B.hands[0], u), P2(A.hands[1], B.hands[1], u)], ankles: [P2(A.ankles[0], B.ankles[0], u), P2(A.ankles[1], B.ankles[1], u)],
    kneeUp: u < 0.5 ? A.kneeUp : B.kneeUp, feetDown: u < 0.5 ? A.feetDown : B.feetDown });
  function seqSt(keys, t) {
    let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const cur = keys[i][1](t);
    if (i === 0) return cur;
    const t1 = keys[i][0], dur = keys[i][2] || 0.3, ease = keys[i][3] || easeInOut, u = ease(seg(t, t1, t1 + dur));
    return u >= 1 ? cur : mixF(keys[i - 1][1](t1), cur, u);
  }
  const breath = (t, ph) => 2.2 * Math.sin(t * 2.4 + ph);
  // quedas: solta a barra, cai, aterrissa (o chão racha), senta
  // todos fazem barra; cada um FALHA uma repetição (sobe até a metade, treme, desce) e só então solta
  const phOf = (t, t0, P) => (((t - t0) / P) % 1 + 1) % 1;
  const pullP = (ph) => (ph < 0.4 ? easeInOut(ph / 0.4) : ph < 0.5 ? 1 : 1 - easeInOut((ph - 0.5) / 0.5));
  const CYC = { motiv: [TEASE, 0.34, 10, 0.45, 0.5], ego: [TEASE, 0.5, 15, 0.45, 0.42], disc: [TEASE, 0.65, 18, 0.55, 0.72], obs: [TEASE, 0.58, 27] };   // [início, período, reps até falhar, duração da falha, altura máx. da falha]
  const FAIL0 = {}, DROP = {}, LAND = {};
  for (const k of ['motiv', 'ego', 'disc']) { const [t0, P, n, fd] = CYC[k]; FAIL0[k] = +(t0 + P * n).toFixed(3); DROP[k] = +(FAIL0[k] + fd).toFixed(3); LAND[k] = +(DROP[k] + 0.32).toFixed(3); }
  const failP = (k, t) => { const u = seg(t, FAIL0[k], DROP[k]), pm = CYC[k][4]; return pm * (u < 0.45 ? easeOut(u / 0.45) : u < 0.72 ? 1 - 0.08 * Math.sin((u - 0.45) * 40) : 1 - easeIn((u - 0.72) / 0.28)); };
  const failTrem = (k, t) => (t > FAIL0[k] + 0.08 ? 3.2 * Math.sin(t * 57) : 0);
  function fallKeys(k, t0, end) {
    const x = X[k];
    return [
      [t0, () => { const h = hangF(k, 0); h.hipY += 46; h.ankles = h.ankles.map((a) => [a[0], a[1] + 46]); h.hands = [[x - 70, h.hipY - 250], [x + 70, h.hipY - 250]]; h.nod = 6; return h; }, 0.17, easeIn],
      [t0 + 0.19, () => landF(x), 0.13, easeIn],
      [t0 + 0.42, end, 0.5],
    ];
  }
  const repOf = (k, t) => pullP(phOf(t, CYC[k][0], CYC[k][1]));
  const motivRep = (t) => { const p = repOf('motiv', t), s = Math.sin(t * 9); return hangF('motiv', p, { sw: 6 * Math.sin(t * 4.6), kick: [s > 0 ? 60 * s : 0, s < 0 ? -60 * s : 0], nod: -5 * p }); };
  const egoRep = (t) => { const p = repOf('ego', t); return hangF('ego', p, { sw: 3 * Math.sin(t * 2.1 + 1), look: 14 * Math.sin(t * 1.6), nod: -4 * p }); };
  const discRep = (t) => { const p = repOf('disc', t); return hangF('disc', p, { sw: 1.2 * Math.sin(t * 1.7 + 2), nod: -3 * p }); };
  const failSt = (k, base) => (t) => { const s = base(t), p = failP(k, t), h = hangF(k, p, { sw: failTrem(k, t), dy: 0.6 * failTrem(k, t), nod: 12 }); h.ankles = s.ankles.map((a, i) => [a[0], hangF(k, p).ankles[i][1]]); return h; };
  const STRUG0 = +(TEASE + 0.58 * 27).toFixed(3), SLIP_T = 18.2, REGRAB = 18.8, PULL0 = 18.85, PULL1 = END0 - 0.05, PP = 0.4, PAIN0 = 13.5;
  const pain = (t) => (t < TEASE || t > END0 ? 1 : smooth(seg(t, PAIN0, PAIN0 + 1.5)));
  const shakeAmt = (t) => (t < TEASE || t > END0 ? 1 : 0.25 + 0.75 * smooth(seg(t, PAIN0 + 1.5, STRUG0 + 0.6)));
  const painHang = (t) => { const a = shakeAmt(t); return hangF('obs', 0, { sw: 3.2 * a * Math.sin(t * 47), dy: 2.4 * a * Math.sin(t * 61) + 1.5 * Math.sin(t * 3), tilt: 0.02 * a * Math.sin(t * 33), nod: 6 * a }); };
  const stateOf = {
    motiv: (t) => seqSt([[0, motivRep], [FAIL0.motiv, failSt('motiv', motivRep), 0.06], ...fallKeys('motiv', DROP.motiv, () => sitF(X.motiv))], t),
    ego: (t) => seqSt([[0, egoRep], [FAIL0.ego, failSt('ego', egoRep), 0.06], ...fallKeys('ego', DROP.ego, () => sitF(X.ego))], t),
    disc: (t) => seqSt([[0, discRep], [FAIL0.disc, failSt('disc', discRep), 0.06], ...fallKeys('disc', DROP.disc, () => hipsF(X.disc))], t),
    obs: (t) => seqSt([
      [0, (tt) => painHang(tt)],
      [TEASE, (tt) => hangF('obs', repOf('obs', tt), { sw: 1.5 * Math.sin(tt * 1.9), nod: -4 * repOf('obs', tt) }), 0.01],
      [STRUG0, (tt) => { const u = seg(tt, STRUG0, SLIP_T), a = shakeAmt(tt); const p = 0.78 * (u < 0.6 ? easeOut(u / 0.6) : 1 - easeIn((u - 0.6) / 0.4)); return hangF('obs', p, { sw: 3 * a * Math.sin(tt * 47), dy: 2.4 * a * Math.sin(tt * 61), nod: 10 }); }, 0.05],
      [SLIP_T, (tt) => { const u = seg(tt, SLIP_T, REGRAB); const h = hangF('obs', 0, { tilt: 0.26 * easeOut(u) + 0.05 * Math.sin(tt * 30), sw: 18 * easeOut(u), nod: 10 }); h.hands[0] = [X.obs - 40, BAR_Y + 150 + 10 * Math.sin(tt * 20)]; return h; }, 0.1, easeOut],
      [REGRAB, (tt) => hangF('obs', 0.25, { nod: -4 }), 0.06],
      [PULL0, (tt) => hangF('obs', pullP(phOf(tt, PULL0, PP)), { sw: 2 * Math.sin(tt * 9), nod: -6 * pullP(phOf(tt, PULL0, PP)) }), 0.08],
      [PULL1, (tt) => painHang(tt - DUR), 0.25],
    ], t),
  };
  const REPS = {}; for (const k of KS) { const [t0, P, n] = CYC[k]; REPS[k] = []; for (let i = 0; i < n; i++) REPS[k].push(+(t0 + P * (i + 0.4)).toFixed(3)); }
  const PULLS = []; for (let n = 0; ; n++) { const ts = PULL0 + PP * (n + 0.4); if (ts >= PULL1) break; PULLS.push(+ts.toFixed(3)); }

  // chão rachado onde cada um caiu
  function crack(c, k, t) {
    const t0 = LAND[k]; if (t < t0) return; const a = t - t0, x = X[k], r = mulberry32(31 + x), grow = easeOut(Math.min(1, a / 0.18));
    c.save(); c.translate(x, FLOOR + 2); c.scale(1, 0.32);
    c.strokeStyle = '#050506'; c.lineCap = 'round';
    for (let i = 0; i < 9; i++) { let ang = (i / 9) * TAU + r() * 0.5, len = (90 + r() * 120) * grow, px = 0, py = 0; c.lineWidth = 5 - i * 0.3; c.beginPath(); c.moveTo(0, 0);
      for (let s = 0; s < 5; s++) { ang += (r() - 0.5) * 0.8; px += Math.cos(ang) * len / 5; py += Math.sin(ang) * len / 5; c.lineTo(px, py); } c.stroke(); }
    c.restore();
    for (let i = 0; i < 9; i++) { const ang = r() * TAU, d = (40 + r() * 110) * easeOut(Math.min(1, a / 0.3)), sz = 5 + r() * 9; const px = x + Math.cos(ang) * d, py = FLOOR - 4 + Math.sin(ang) * d * 0.3 - 30 * Math.max(0, 0.25 - a) * 4 * Math.abs(Math.sin(ang));
      c.fillStyle = '#5c5c62'; c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.moveTo(px - sz, py); c.lineTo(px - sz * 0.3, py - sz * 0.8); c.lineTo(px + sz, py - sz * 0.4); c.lineTo(px + sz * 0.6, py + sz * 0.3); c.closePath(); c.fill(); c.stroke(); }
    if (a < 0.6) { c.save(); c.globalAlpha = 0.4 * (1 - a / 0.6); const g = c.createRadialGradient(x, FLOOR - 8, 0, x, FLOOR - 8, 60 + 160 * a); g.addColorStop(0, 'rgba(200,198,192,0.8)'); g.addColorStop(1, 'rgba(200,198,192,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, FLOOR - 8, 60 + 160 * a, 26 + 50 * a, 0, 0, TAU); c.fill(); c.restore(); }
  }
  function drawRig(c) {
    for (const xx of [BAR_X0, BAR_X1]) { c.fillStyle = '#2b2b30'; c.strokeStyle = OUT; c.lineWidth = 5; c.fillRect(xx - 11, BAR_Y - 10, 22, FLOOR - BAR_Y + 10); c.strokeRect(xx - 11, BAR_Y - 10, 22, FLOOR - BAR_Y + 10); c.fillRect(xx - 34, FLOOR - 12, 68, 12); c.strokeRect(xx - 34, FLOOR - 12, 68, 12); }
  }
  function drawBar(c, t) {
    const sag = 3 * Math.sin(t * 7);
    c.lineCap = 'round'; c.beginPath(); c.moveTo(BAR_X0, BAR_Y); c.quadraticCurveTo(600, BAR_Y + sag, BAR_X1, BAR_Y); c.lineWidth = 13 + 9; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 13; c.strokeStyle = '#cfcfd3'; c.stroke();
  }
  const textOn = (t) => Math.max(t < 2.05 ? 1 : 0, t >= 23.35 ? 1 : 0, t >= 13.95 && t < 15.7 ? 1 : 0, t >= 18.85 && t < 23.35 ? 1 : 0);
  function label(c, k, t, light, C) {
    const out = k !== 'obs' && t > DROP[k] + 0.1, red = k === 'obs' && (t < TEASE || t > REGRAB) ? 1 : 0;
    const a = C.s * Math.cos(C.r), b = C.s * Math.sin(C.r), sy = C.sy + C.oy + b * (X[k] - C.cx) + a * (BAR_Y - 74 - C.cy);
    const hide = Math.max(C.s > 1.5 ? textOn(t) : 0, 1 - smooth(seg(sy, 250, 330)));
    if (hide > 0.99) return;
    c.save(); c.globalAlpha = (out ? 0.35 : 1) * clamp(light + 0.2) * (1 - hide); c.font = '700 30px "Space Mono", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], X[k], BAR_Y - 74);
    c.fillStyle = red ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], X[k], BAR_Y - 74);
    c.restore();
  }
  // ---------- câmera: cortes secos em close, com leve zoom contínuo e inclinação ----------
  const SHOTS = [
    [0.0, { cx: X.obs, cy: BAR_Y + 120, s: 2.9, r: -0.05 }],
    [TEASE, { cx: 600, cy: BAR_Y + 250, s: 1.0, r: 0 }],
    [2.6, { cx: X.motiv + 10, cy: BAR_Y + 170, s: 2.25, r: 0.05 }],
    [3.8, { cx: X.motiv, cy: BAR_Y + 230, s: 1.8, r: -0.04 }],
    [DROP.motiv + 0.05, { cx: X.motiv, cy: FLOOR - 150, s: 1.9, r: -0.03 }],
    [5.8, { cx: X.ego, cy: BAR_Y + 150, s: 2.4, r: -0.05 }],
    [7.1, { cx: X.ego + 60, cy: BAR_Y + 220, s: 1.45, r: 0.02 }],
    [7.9, { cx: X.ego, cy: BAR_Y + 130, s: 2.6, r: 0.04 }],
    [DROP.ego + 0.05, { cx: X.ego, cy: FLOOR - 150, s: 1.9, r: 0.04 }],
    [9.95, { cx: X.disc, cy: BAR_Y + 150, s: 2.4, r: 0.04 }],
    [11.4, { cx: X.disc - 40, cy: BAR_Y + 230, s: 1.55, r: -0.02 }],
    [12.4, { cx: X.disc, cy: BAR_Y + 130, s: 2.6, r: -0.03 }],
    [DROP.disc + 0.05, { cx: 640, cy: BAR_Y + 260, s: 1.0, r: 0 }],
    [14.6, { cx: X.obs, cy: BAR_Y + 140, s: 2.4, r: -0.05 }],
    [15.8, { cx: 700, cy: BAR_Y + 250, s: 1.05, r: 0 }],
    [STRUG0, { cx: X.obs, cy: BAR_Y + 140, s: 2.6, r: 0.06 }],
    [SLIP_T, { cx: X.obs - 10, cy: BAR_Y + 40, s: 3.6, r: 0.07 }],
    [REGRAB, { cx: X.obs - 30, cy: BAR_Y + 110, s: 2.1, r: -0.03 }],
    [20.0, { cx: 640, cy: BAR_Y + 260, s: 1.0, r: 0 }],
    [21.0, { cx: X.obs, cy: BAR_Y + 110, s: 2.7, r: 0.05 }],
    [22.4, { cx: 700, cy: BAR_Y + 250, s: 1.05, r: 0 }],
    [END0, { cx: X.obs, cy: BAR_Y + 120, s: 2.9, r: -0.05 }],
  ];
  const IMPACTS = [[LAND.motiv, 1], [LAND.ego, 1], [LAND.disc, 0.8], [SLIP_T, 0.7], [REGRAB, 1.6]];
  function camAt(t) {
    let i = 0; while (i < SHOTS.length - 1 && t >= SHOTS[i + 1][0]) i++;
    const [t0, F] = SHOTS[i], t1 = i < SHOTS.length - 1 ? SHOTS[i + 1][0] : DUR, u = (t - t0) / (t1 - t0);
    let s = F.s * (1 + 0.05 * u), r = F.r * (1 - 0.3 * u), cx = F.cx, cy = F.cy;
    if (i === 0 || i === SHOTS.length - 1) { const tt = i === 0 ? t : t - DUR; s = SHOTS[0][1].s * (1 + 0.03 * (tt + (DUR - END0))); r = SHOTS[0][1].r; }
    let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const d = t - ti; if (d >= 0 && d < 0.5) { const k = a * Math.exp(-d * 9); ox += 16 * k * Math.sin(d * 70); oy += 13 * k * Math.cos(d * 83); } }
    for (const ts of PULLS) { const d = t - ts; if (d >= 0 && d < 0.3 && t < PULL1) s *= 1 + 0.012 * Math.exp(-d * 14); }
    return { s, r, cx, cy, ox, oy, sy: 980 };
  }
  function applyCam(c, C) {
    const a = C.s * Math.cos(C.r), b = C.s * Math.sin(C.r);
    c.setTransform(a, b, -b, a, 540 + C.ox - (a * C.cx - b * C.cy), C.sy + C.oy - (b * C.cx + a * C.cy));
  }
  function beam(c, x, a) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(14px)';
    const g = c.createLinearGradient(0, -400, 0, FLOOR); g.addColorStop(0, `rgba(255,250,240,${(a * 1.2).toFixed(3)})`); g.addColorStop(1, `rgba(255,250,240,${(a * 0.35).toFixed(3)})`);
    c.fillStyle = g; c.beginPath(); c.moveTo(x - 30, -400); c.lineTo(x + 30, -400); c.lineTo(x + 190, FLOOR); c.lineTo(x - 190, FLOOR); c.closePath(); c.fill(); c.restore();
  }
  const lightOf = (k, t) => { if (k === 'obs') return 1; return t > DROP[k] + 0.6 ? 0.55 : 1; };

  function renderAt(t) {
    t = clamp(t, 0, DUR - 1e-4);
    const c = ctx, C = camAt(t);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#060607'); bg.addColorStop(0.5, '#1f1e20'); bg.addColorStop(1, '#0b0b0c');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    applyCam(c, C);
    for (const k of KS) beam(c, X[k], k === 'obs' ? (t > REGRAB || t < TEASE ? 0.16 : 0.1) : (lightOf(k, t) > 0.9 ? 0.09 : 0.04));
    if (t > REGRAB || t < TEASE) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(X.obs, BAR_Y + 160, 0, X.obs, BAR_Y + 160, 360); g.addColorStop(0, 'rgba(214,80,66,0.22)'); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(X.obs - 400, BAR_Y - 260, 800, 840); c.restore(); }
    c.fillStyle = '#18181b'; c.fillRect(-900, FLOOR, 3000, 1200); c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(-900, FLOOR - 2, 3000, 4);
    drawRig(c);
    for (const k of KS) crack(c, k, t);
    for (const k of KS) label(c, k, t, lightOf(k, t), C);
    for (const k of KS) {
      const st = stateOf[k](t), R = rigF(st), light = lightOf(k, t);
      const o = {};
      if (k === 'obs') { o.red = pain(t); o.zig = 0; if (t >= SLIP_T && t < REGRAB) o.oneArm = undefined; }
      if (k === 'ego') { o.red = smooth(seg(t, FAIL0.ego - 1.1, FAIL0.ego - 0.7)); }
      drawFig(c, R, light, o);
      if (k === 'obs' && o.red > 0.4) {   // tracinhos de dor nos ombros a cada esforço
        const evs = [0.3, ...REPS.obs.filter((x) => x > PAIN0 + 0.4), STRUG0 + 0.45, SLIP_T, ...PULLS, DUR - 0.6]; let sd = 9; for (const e of evs) if (t >= e) sd = t - e;
        if (sd < 0.34) { const u = sd / 0.34; c.save(); c.strokeStyle = rgb(ACC, 1, (1 - u)); c.lineWidth = 6; c.lineCap = 'round';
          for (const [E, a0] of [[R.sh[0], -2.45], [R.sh[1], -0.69]]) for (let i = -1; i <= 1; i++) { const an = a0 + i * 0.42, r0 = 40 + 16 * easeOut(u), r1 = r0 + 18; c.beginPath(); c.moveTo(E[0] + Math.cos(an) * r0, E[1] + Math.sin(an) * r0); c.lineTo(E[0] + Math.cos(an) * r1, E[1] + Math.sin(an) * r1); c.stroke(); }
          c.restore(); }
      }
    }
    drawBar(c, t);
    // flash na volta (re-agarra a barra)
    c.setTransform(1, 0, 0, 1, 0, 0);
    const fl = t >= REGRAB ? Math.exp(-(t - REGRAB) * 7) : 0;
    if (fl > 0.01) { c.fillStyle = `rgba(255,255,255,${(0.55 * fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 500, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    renderText(t);
  }

  // ---------- textos (HTML) ----------
  const $ = (id) => document.getElementById(id);
  const pop = (t, t0) => (t < t0 ? 0 : 1 + 0.35 * Math.exp(-(t - t0) * 14) * Math.cos((t - t0) * 30));
  function show(el, vis, sc) { if (!el) return; el.style.opacity = String(clamp(vis)); el.style.transform = `translateX(-50%) scale(${sc.toFixed(3)})`; }
  function renderText(t) {
    const win = (a, b) => (t >= a && t < b ? smooth(seg(t, a, a + 0.06)) * (1 - smooth(seg(t, b - 0.1, b))) : 0);
    const hookOn = t < 2.05 ? 1 - smooth(seg(t, 1.9, 2.05)) : smooth(seg(t, 23.4, 23.47));
    const hookSc = t < 2.05 ? 1 : pop(t, 23.4);
    show($('hook'), hookOn, hookSc || 1); show($('sub'), hookOn, 1);
    const c0 = win(14.0, 15.65), c1 = win(18.9, 20.85), c2 = win(20.9, 23.3);
    show($('c0'), c0, pop(t, 14.0) || 1); show($('c1'), c1, pop(t, 18.9) || 1); show($('c2'), c2, pop(t, 20.9) || 1); show($('c2s'), c2, 1);
  }

  const CUTS = SHOTS.map((s) => s[0]).filter((x) => x > 0);
  window.__schedule = { dur: DUR, cuts: CUTS, drops: DROP, lands: LAND, fails: FAIL0, reps: REPS, slip: SLIP_T, regrab: REGRAB, pulls: PULLS, pull1: PULL1, hookPop: 23.4, c0: 14.0, c1: 18.9, c2: 20.9, tease: TEASE, end0: END0, pain0: PAIN0, strug: STRUG0,
    moans: [15.3, STRUG0 + 0.4, SLIP_T + 0.02, 20.3, 22.1] };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
