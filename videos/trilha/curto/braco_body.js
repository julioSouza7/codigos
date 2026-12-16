  // ================= CURTO · QUEDA DE BRAÇO NUM VAGÃO DE CARGA À NOITE — EGO × OBSESSÃO (35 s, papéis invertidos) =================
  // Sem frase no começo; o único texto é o pedido de comentário com teclado no fim. Loop: o último quadro é igual ao 1º.
  // O 1º quadro é o auge: os dois cara a cara, travados no meio, tremendo; aos 0,3 s o Ego dá um tranco e quase encosta a mão dela.
  // O Ego domina, a liderança vira de lado várias vezes, ela desaba sobre o caixote (o trem entra no túnel, tudo escuro), e quando
  // o trem sai do túnel ela volta e esmaga a mão dele no caixote. Ele cai, levanta e eles pegam de novo: o fim emenda no começo.
  const DUR = 35.0, TAU = 2 * Math.PI;
  const ACCB = [168, 62, 52];
  const KS = ['ego', 'obs'];
  const NAMES = { ego: 'EGO', obs: 'OBSESSÃO' };
  const HERO = 'obs';   // papéis invertidos (16/12): a Obsessão sempre sai por cima; o vermelho de dor é só dela
  const CX = 540, TY = 885, EP = [CX, TY - 11], CRW = 75;   // meio dos caixotes, topo, apoio dos cotovelos, meia largura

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
  const vel = (f, t) => (f(t + 0.04) - f(t - 0.04)) / 0.08;
  const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)));

  // ---------- a disputa: ângulo das mãos (θ > 0 = o Ego ganhando, mão dela indo para o lado dela) ----------
  const D2R = Math.PI / 180, W1 = TAU * 300 / DUR, W2 = TAU * 175 / DUR, W3 = TAU * 410 / DUR;   // tremores com ciclos inteiros (loop)
  const TH = [   // [t, graus, curva]  o = tranco (sai rápido), s = suave
    [0.00, 0, 's'], [0.22, -4, 's'], [0.42, 64, 'o'], [1.60, 57, 's'], [2.40, 38, 's'], [2.85, 72, 'o'], [4.70, 56, 's'], [5.15, 81, 'o'],
    [6.40, 75, 's'], [7.40, 46, 's'], [7.85, 77, 'o'], [9.50, 62, 's'], [10.30, -32, 'o'], [11.50, -38, 's'], [12.05, 42, 'o'], [13.30, 36, 's'],
    [13.85, -52, 'o'], [15.10, -57, 's'], [15.75, 8, 'o'], [16.80, -6, 's'], [17.25, 56, 'o'], [18.30, 52, 's'], [18.85, 84, 'o'], [24.55, 86, 's'],
    [25.05, 0, 'o'], [25.55, -36, 'o'], [26.60, -24, 's'], [27.10, -12, 's'], [27.55, -55, 'o'], [29.60, -64, 's'], [29.98, -90, 'o'], [30.55, -90, 's'],
    [33.85, 0, 's'], [DUR, 0, 's'],
  ];
  const IMPACTS = [[0.30, 1.2], [2.62, 0.7], [4.95, 0.9], [7.62, 0.7], [10.0, 1.0], [11.82, 0.7], [13.62, 0.8], [15.5, 0.7], [17.05, 0.7], [18.62, 1.1], [24.62, 1.6], [25.0, 0.9], [27.35, 0.8], [29.95, 1.8]];
  const TUN0 = 19.4, TUN1 = 24.6, LOFF = 20.3, SLAM = 29.95, LET = 30.55, UP0 = 31.6, GRIP = 33.85, END0 = 33.9;
  const thRaw = (t) => {
    let i = 0; while (i < TH.length - 2 && t >= TH[i + 1][0]) i++;
    const [a, va] = TH[i], [b, vb, e] = TH[i + 1], u = clamp((t - a) / (b - a)), k = e === 'o' ? 1 - Math.pow(1 - u, 4) : smooth(u);
    return lerp(va, vb, k) * D2R;
  };
  const effort = (t) => (t < LET ? 1 : t < 33.3 ? 0.15 : smooth(seg(t, 33.3, GRIP)));
  const theta = (t) => thRaw(t) + effort(t) * (0.022 * Math.sin(W1 * t) + 0.014 * Math.sin(W2 * t + 1.3));
  const jitOf = (t, ph) => effort(t) * (Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph));
  const sag = (t) => smooth(seg(t, 18.65, 19.3)) * (1 - smooth(seg(t, 24.5, 24.72)));   // ela desaba sobre o caixote
  const relax = (t) => smooth(seg(t, 20.6, 21.6)) * (1 - smooth(seg(t, 24.5, 24.65)));   // ele acha que ganhou
  const pain = (t) => { const th = thRaw(t) / D2R; const base = th >= 0 ? 0.6 + 0.4 * clamp(th / 60) : 0.6 - 0.15 * clamp(-th / 40);
    return t < LET ? base : lerp(0.45, 0.6, smooth(seg(t, 33.3, GRIP))); };

  // ---------- poses (de frente para +x, do lado esquerdo; a Obsessão usa o mesmo e é espelhada no meio do caixote) ----------
  const Hc = (th) => [CX + 52 * Math.sin(th), TY - 11 - 48 * Math.cos(th)];   // mãos travadas (V invertido com os dois antebraços)
  const elbowAt = (th) => [CX - 26 + 22 * Math.max(0, clamp(th / 1.4, -1.15, 1.15)), TY - 11];   // cotovelo de quem está à esquerda (local); quem ganha arrasta para o meio
  const FTF = [CX - 88, FLOOR - 12], FTB = [CX - 200, FLOOR - 12];   // pés fincados (frente encostada no caixote, trás apoiando)
  function wrestleSt(th, o = {}) {
    const u = clamp(th / 1.4, -1.15, 1.15), win = Math.max(0, u), lose = Math.max(0, -u), sg = o.sag || 0, rl = o.relax || 0, j = o.jit || 0;
    const al = 0.5 + 0.25 * win - 0.2 * lose - 0.38 * sg + 0.12 * rl + 0.012 * j, lean = 0.3 + 0.12 * win + 0.18 * lose + 0.5 * sg - 0.12 * rl + 0.01 * j;
    const E = elbowAt(th), A = [E[0] - 58 * Math.cos(al), E[1] - 58 * Math.sin(al)], hip = [A[0] - 88 * Math.sin(lean), A[1] + 88 * Math.cos(lean)];
    const grip = [CX - 66, TY - 9], hang = [hip[0] + 34, hip[1] + 44];
    return { x: hip[0], hipY: hip[1], lean, head: -0.1 - 0.05 * win - 0.35 * lose + 1.3 * sg - 0.1 * rl + 0.03 * j, legs: legsTo(hip, FTF, FTB),
      hands: [Hc(th), P2(grip, hang, sg)], prefF: 'fwd', prefB: 'down' };
  }
  const standSt = (x, o = {}) => { const hip = [x, FLOOR - 160 + (o.dy || 0)]; return { x, hipY: hip[1], lean: o.lean ?? 0.08, head: o.head ?? -0.05,
    legs: legsTo(hip, [x + 22, FLOOR - 12], [x - 30, FLOOR - 12]), hands: o.hands || [[x + 22, hip[1] + 62], [x + 2, hip[1] + 64]], prefF: 'down', prefB: 'down' }; };
  const stumbleSt = () => { const hip = [CX - 150, FLOOR - 105]; return { x: hip[0], hipY: hip[1], lean: -0.38, head: -0.25, legs: legsTo(hip, [CX - 100, FLOOR - 12], [CX - 215, FLOOR - 12]),
    hands: [[CX - 125, FLOOR - 120], [CX - 255, FLOOR - 205]], prefF: 'down', prefB: 'down' }; };
  const floorSit = (o = {}) => { const hip = [CX - 200, FLOOR - 24]; return { x: hip[0], hipY: hip[1], lean: -0.3 + (o.lean || 0), head: o.head ?? 0.15, legs: legsTo(hip, [CX - 70, FLOOR - 12], [CX - 120, FLOOR - 12]),
    hands: [[CX - 150, FLOOR - 80], [CX - 255, FLOOR - 12]], prefF: 'down', prefB: 'back' }; };
  const crouchSt = () => { const hip = [CX - 172, FLOOR - 96]; return { x: hip[0], hipY: hip[1], lean: 0.5, head: 0.1, legs: legsTo(hip, [CX - 118, FLOOR - 12], [CX - 205, FLOOR - 12]),
    hands: [[CX - 120, FLOOR - 82], [CX - 150, FLOOR - 70]], prefF: 'down', prefB: 'down' }; };
  const breathe = (t) => Math.sin(TAU * t / 0.9);

  // estado de cada um no tempo t (coordenadas locais) + peso do cotovelo no apoio
  const stateOf = {
    ego: (t) => seqSt([
      [0, (tt) => wrestleSt(theta(tt), { jit: jitOf(tt, 0), relax: relax(tt) })],
      [SLAM + 0.03, stumbleSt, 0.18, easeOut],
      [30.22, () => floorSit({ lean: 0.04 * Math.sin(TAU * t / 0.7) }), 0.25, easeIn],
      [UP0, crouchSt, 0.45],
      [32.1, () => standSt(CX - 150, { dy: 2 * breathe(t) }), 0.35],
      [32.55, () => standSt(CX - 115), 0.35],
      [33.3, (tt) => wrestleSt(theta(tt), { jit: jitOf(tt, 0) }), 0.55],
    ], t),
    obs: (t) => seqSt([
      [0, (tt) => wrestleSt(-theta(tt), { jit: jitOf(tt, 1.7), sag: sag(tt) })],
      [LET, () => standSt(CX - 110, { lean: 0.14 + 0.02 * breathe(t), dy: 3 * breathe(t), head: 0.25 }), 0.5],
      [33.3, (tt) => wrestleSt(-theta(tt), { jit: jitOf(tt, 1.7) }), 0.55],
    ], t),
  };
  const padW = { ego: (t) => (t < SLAM + 0.03 ? 1 : smooth(seg(t, 33.55, GRIP))), obs: (t) => (t < LET ? 1 : t < LET + 0.25 ? 1 - smooth(seg(t, LET, LET + 0.25)) : smooth(seg(t, 33.55, GRIP))) };
  function rigOf(k, t, st) {
    const R = rigP(st), w = padW[k](t);
    if (w > 0.001) { const th = k === 'obs' ? -theta(t) : theta(t); R.armF = [R.arm, P2(R.armF[1], elbowAt(th), w), P2(R.armF[2], st.hands[0], w)]; }
    return R;
  }

  // ---------- câmera: planos de 1–2 s, transições suaves, sem trocar de lado ----------
  const F0 = { cx: 540, cy: FLOOR - 180, s: 1.9, r: 0, fx: 1 };   // capa: os dois cara a cara, mãos travadas no meio
  const SH = [
    [0.0, F0, 0],
    [0.30, { cx: 565, cy: 840, s: 2.6, r: 0.06, fx: 1 }, 0.25],
    [1.5, { cx: 600, cy: 812, s: 2.8, r: -0.05, fx: 1 }, 0.45],
    [2.6, { cx: 540, cy: 860, s: 1.2, r: 0.04, fx: 1 }, 0.4],
    [4.0, { cx: 578, cy: 865, s: 3.2, r: -0.07, fx: 1 }, 0.4],
    [5.9, { cx: 485, cy: 808, s: 2.6, r: 0.05, fx: 1 }, 0.45],
    [7.2, { cx: 540, cy: 810, s: 0.95, r: 0, fx: 1 }, 0.5],
    [8.4, { cx: 562, cy: 855, s: 3.0, r: 0.06, fx: 1 }, 0.4],
    [9.6, { cx: 540, cy: 840, s: 2.0, r: -0.06, fx: 1 }, 0.35],
    [11.0, { cx: 478, cy: 810, s: 2.9, r: 0.05, fx: 1 }, 0.45],
    [12.3, { cx: 540, cy: 920, s: 1.3, r: -0.03, fx: 1 }, 0.4],
    [13.4, { cx: 520, cy: 860, s: 3.1, r: -0.05, fx: 1 }, 0.35],
    [14.6, { cx: 602, cy: 808, s: 2.6, r: 0.04, fx: 1 }, 0.45],
    [15.8, { cx: 540, cy: 835, s: 2.2, r: 0, fx: 1 }, 0.4],
    [17.0, { cx: 540, cy: 830, s: 1.1, r: 0.03, fx: 1 }, 0.45],
    [18.4, { cx: 585, cy: 865, s: 3.0, r: 0.07, fx: 1 }, 0.3],
    [19.3, { cx: 540, cy: 810, s: 1.15, r: 0, fx: 1 }, 0.5],
    [20.6, { cx: 600, cy: 845, s: 2.4, r: -0.04, fx: 1 }, 0.7],
    [22.4, { cx: 572, cy: 860, s: 2.9, r: 0.03, fx: 1 }, 1.0],
    [24.6, { cx: 560, cy: 830, s: 1.5, r: -0.06, fx: 1 }, 0.2],
    [25.6, { cx: 608, cy: 808, s: 2.7, r: 0.05, fx: 1 }, 0.35],
    [26.8, { cx: 505, cy: 860, s: 3.0, r: -0.06, fx: 1 }, 0.35],
    [28.0, { cx: 472, cy: 812, s: 2.7, r: 0.05, fx: 1 }, 0.4],
    [29.3, { cx: 530, cy: 840, s: 1.9, r: -0.03, fx: 1 }, 0.35],
    [SLAM, { cx: 500, cy: 885, s: 2.4, r: 0.08, fx: 1 }, 0.2],
    [30.6, { cx: 515, cy: 900, s: 1.25, r: 0, fx: 1 }, 0.5],
    [UP0, { cx: 525, cy: FLOOR + 4, s: 1.2, r: 0, fx: 1 }, 0.5],   // durante o teclado: os dois inteiros entre o texto e o teclado
    [END0, F0, DUR - END0],
  ];
  const lerpCam = (A, B, e) => ({ cx: lerp(A.cx, B.cx, e), cy: lerp(A.cy, B.cy, e), s: Math.exp(lerp(Math.log(A.s), Math.log(B.s), e)), r: lerp(A.r, B.r, e), fx: 1 });
  function heldCam(i, t) {
    const [t0, F] = SH[i], t1 = i < SH.length - 1 ? SH[i + 1][0] : DUR, last = i === SH.length - 1, u = last ? 0 : (t - t0) / (t1 - t0);
    return { cx: F.cx, cy: F.cy, s: F.s * (1 + 0.05 * u), r: F.r * (1 - 0.25 * u), fx: 1 };
  }
  function camBase(t) {
    let i = 0; while (i < SH.length - 1 && t >= SH[i + 1][0]) i++;
    const [t0, , d] = SH[i], G = heldCam(i, t);
    if (i > 0 && d > 0) { const u = seg(t, t0, t0 + d); if (u < 1) return lerpCam(heldCam(i - 1, t0), G, easeInOut(u)); }
    return G;
  }
  function camAt(t) {
    const C = camBase(t); let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const k = a * Math.exp(-dd * 9); ox += 15 * k * Math.sin(dd * 70); oy += 12 * k * Math.cos(dd * 83); C.s *= 1 + 0.03 * a * Math.exp(-dd * 10); } }
    oy += 1.3 * Math.sin(TAU * 7 * t) + 2.2 * Math.pow(Math.max(0, Math.sin(TAU * t / 0.625)), 12);   // o trem: vibração e as juntas do trilho
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];

  // ---------- cenário: vagão de carga com a porta aberta; lá fora a noite passa (postes, morros, lua); túnel no meio ----------
  const DOOR = [215, 585, 865, FLOOR];   // x0, y0, x1, y1 da porta aberta (parede do fundo)
  const SPD = { mt: 2400 / DUR, hl: 1400 * 4 / DUR, pl: 560 * 28 / DUR, gr: 140 * 225 / DUR };   // velocidades com ciclos inteiros (loop)
  const MTN = (() => { const r = mulberry32(404), o = []; for (let i = 0; i <= 30; i++) o.push(60 + 70 * Math.sin((i / 30) * TAU * 3 + 0.4) + r() * 40); o[30] = o[0]; return o; })();
  const HLL = (() => { const r = mulberry32(77), o = []; for (let i = 0; i <= 20; i++) o.push(30 + 40 * Math.sin((i / 20) * TAU * 2 + 2) + r() * 30); o[20] = o[0]; return o; })();
  const STR = (() => { const r = mulberry32(12), o = []; for (let i = 0; i < 70; i++) o.push([r(), r(), 0.8 + r() * 1.2, r()]); return o; })();
  const moonL = (t) => (t < TUN0 ? 1 : t < TUN0 + 0.4 ? 1 - smooth(seg(t, TUN0, TUN0 + 0.4)) : t < TUN1 ? 0 : smooth(seg(t, TUN1, TUN1 + 0.25)));
  const lampL = (t) => { if (t < LOFF - 0.4) return 1; if (t < LOFF) return [1, 0.2, 0.9, 0.1, 0.6, 0][Math.floor((t - LOFF + 0.4) / 0.0667)] ?? 0; if (t < 24.62) return 0; return 1 + 0.9 * Math.exp(-(t - 24.62) * 6); };
  const strobe = (t) => (t > TUN0 + 0.35 && t < TUN1 ? Math.pow(Math.max(0, Math.cos(TAU * (t - TUN0) / 0.253)), 18) : 0);   // luzes do túnel passando
  const swing = (t) => {   // lampião balançando com o trem e com cada tranco (com o loop: os trancos do fim também contam no começo)
    let a = 0.07 * Math.sin(TAU * t / 2.5);
    for (const [ti, k] of IMPACTS) for (const w of [0, DUR]) { const d = t + w - ti; if (d >= 0 && d < 8) a += 0.2 * k * Math.exp(-d / 1.6) * Math.sin(TAU * d / 1.25); }
    return a;
  };
  function drawOutside(c, C, t) {
    const [x0, y0, x1, y1] = DOOR; c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
    const par = (p) => { c.setTransform(...matOf(C)); c.translate((1 - p) * (C.cx - 540), (1 - p) * (C.cy - 880)); };
    par(0.05); const sky = c.createLinearGradient(0, y0 - 300, 0, y1 + 200); sky.addColorStop(0, '#07080b'); sky.addColorStop(0.6, '#14161c'); sky.addColorStop(1, '#23252c'); c.fillStyle = sky; c.fillRect(x0 - 900, y0 - 900, x1 - x0 + 1800, y1 - y0 + 1800);
    c.fillStyle = '#e8e9ef'; for (const [u, v, r, ph] of STR) { c.globalAlpha = 0.3 + 0.35 * Math.sin(TAU * (5 * t / DUR + ph)); c.beginPath(); c.arc(x0 - 300 + u * (x1 - x0 + 600), y0 - 300 + v * 560, r, 0, TAU); c.fill(); } c.globalAlpha = 1;
    par(0.08); c.save(); c.filter = 'blur(18px)'; c.fillStyle = 'rgba(236,236,242,0.22)'; c.beginPath(); c.arc(720, 700, 90, 0, TAU); c.fill(); c.restore();
    c.fillStyle = '#e9e8e2'; c.beginPath(); c.arc(720, 700, 46, 0, TAU); c.fill(); c.fillStyle = 'rgba(0,0,0,0.08)'; c.beginPath(); c.arc(705, 690, 12, 0, TAU); c.arc(735, 712, 8, 0, TAU); c.fill();
    par(0.2); { const off = (SPD.mt * t) % 2400; c.fillStyle = '#1a1b20'; for (let k = -1; k < 3; k++) { const bx = -700 + k * 2400 - off; c.beginPath(); c.moveTo(bx, 1300); for (let i = 0; i <= 30; i++) c.lineTo(bx + (i / 30) * 2400, 960 - MTN[i]); c.lineTo(bx + 2400, 1300); c.closePath(); c.fill(); } }
    par(0.45); { const off = (SPD.hl * t) % 1400; c.fillStyle = '#121317'; for (let k = -1; k < 3; k++) { const bx = -600 + k * 1400 - off; c.beginPath(); c.moveTo(bx, 1300); for (let i = 0; i <= 20; i++) c.lineTo(bx + (i / 20) * 1400, 1010 - HLL[i]); c.lineTo(bx + 1400, 1300); c.closePath(); c.fill(); } }
    par(0.9); { const off = (SPD.pl * t) % 560; c.save(); c.filter = 'blur(3px)';
      for (let k = -2; k < 5; k++) { const px = 0 + k * 560 - off; c.fillStyle = '#08080a'; c.fillRect(px - 9, 620, 18, 520); c.fillRect(px - 46, 640, 92, 10); }
      c.strokeStyle = 'rgba(10,10,12,0.9)'; c.lineWidth = 3; for (const wy of [652, 668]) { c.beginPath(); for (let k = -2; k < 5; k++) { const a = k * 560 - off, b = a + 560; c.moveTo(a, wy); c.quadraticCurveTo((a + b) / 2, wy + 34, b, wy); } c.stroke(); }
      c.restore(); }
    par(1); { const off = (SPD.gr * t) % 140; c.fillStyle = '#0d0d10'; c.fillRect(x0 - 400, 1040, x1 - x0 + 800, 80); c.fillStyle = 'rgba(160,160,170,0.16)'; for (let k = -4; k < 14; k++) c.fillRect(x0 + k * 140 - off, 1052, 70, 3); }
    // túnel: a boca passa pela porta (entrada e saída); dentro, luzes passando
    c.setTransform(...matOf(C));
    const edgeIn = x1 + 60 - (t - TUN0) * 2400, edgeOut = x1 + 60 - (t - TUN1) * 2400;
    if (t > TUN0 && edgeOut > x0 - 100) {
      const L = Math.max(x0 - 100, Math.min(x1 + 100, edgeIn)), R = t > TUN1 ? Math.min(x1 + 100, edgeOut) : x1 + 100;
      if (R > L) { c.fillStyle = '#060607'; c.fillRect(L, y0 - 10, R - L, y1 - y0 + 20);
        const off = ((t - TUN0) * 1500) % 380; for (let k = -2; k < 6; k++) { const lx = x0 + k * 380 - off; if (lx < L - 30 || lx > R + 30) continue; c.save(); c.filter = 'blur(10px)'; c.fillStyle = 'rgba(240,240,236,0.5)'; c.fillRect(lx - 40, 608, 80, 14); c.restore(); c.fillStyle = '#f2f2ee'; c.fillRect(lx - 22, 612, 44, 6); }
        c.fillStyle = '#0c0c0e'; c.fillRect(L - 6, y0 - 10, 12, y1 - y0 + 20); }
    }
    c.restore();
  }
  function drawCar(c, C, t) {
    c.setTransform(...matOf(C));
    const [x0, y0, x1, y1] = DOOR;
    c.fillStyle = '#1f2025'; c.fillRect(-900, -600, 2900, 2800);   // parede do fundo (tábuas)
    c.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = -900; x < 2000; x += 46) c.fillRect(x, -600, 3, 2800);
    c.fillStyle = 'rgba(255,255,255,0.025)'; for (let x = -880; x < 2000; x += 92) c.fillRect(x, -600, 20, 2800);
    c.fillStyle = '#16171b'; c.fillRect(-900, -600, 2900, 1120); c.fillStyle = '#26272d'; for (let x = -900; x < 2000; x += 260) c.fillRect(x, 470, 40, 60); c.fillRect(-900, 505, 2900, 18);   // teto e vigas
    drawOutside(c, C, t);
    c.setTransform(...matOf(C));
    c.fillStyle = '#2a2b31'; c.fillRect(x0 - 22, y0 - 22, 22, y1 - y0 + 22); c.fillRect(x1, y0 - 22, 22, y1 - y0 + 22); c.fillRect(x0 - 22, y0 - 22, x1 - x0 + 44, 22);   // batente
    c.fillStyle = '#1b1c21'; c.fillRect(x1 + 22, y0 - 40, 560, y1 - y0 + 40); c.fillStyle = 'rgba(0,0,0,0.3)'; for (let x = x1 + 40; x < x1 + 580; x += 46) c.fillRect(x, y0 - 40, 3, y1 - y0 + 40);   // porta de correr aberta
    c.fillStyle = '#18191d'; c.fillRect(-900, FLOOR, 2900, 1400); c.fillStyle = 'rgba(255,255,255,0.035)'; for (let y = FLOOR + 30; y < FLOOR + 900; y += 38 + (y - FLOOR) * 0.25) c.fillRect(-900, y, 2900, 3);   // piso
    c.fillStyle = '#2d2e34'; c.fillRect(-900, FLOOR - 4, 2900, 6);
    const ml = moonL(t);   // luz da lua entrando pela porta, no piso
    if (ml > 0.01) { c.save(); c.globalAlpha = 0.13 * ml; c.fillStyle = '#e8e9f0'; c.beginPath(); c.moveTo(x0, FLOOR); c.lineTo(x1, FLOOR); c.lineTo(x1 + 260, FLOOR + 420); c.lineTo(x0 + 120, FLOOR + 420); c.closePath(); c.fill(); c.restore(); }
  }
  function drawLamp(c, t) {   // lampião pendurado no teto, por cima do caixote
    const a = swing(t), P = [CX + 120 * Math.sin(a), 523 + 120 * Math.cos(a)], L = lampL(t);
    strokePts(c, [[CX, 523], P], 3, '#3a3b42');
    c.save(); c.translate(P[0], P[1]); c.rotate(-a); c.fillStyle = '#2c2d33'; c.fillRect(-14, -4, 28, 8); c.fillStyle = L > 0.1 ? `rgba(255,253,244,${Math.min(1, 0.4 + 0.6 * L).toFixed(3)})` : '#3d3e45'; c.beginPath(); c.ellipse(0, 18, 12, 16, 0, 0, TAU); c.fill(); c.restore();
    return { P, L };
  }
  function drawCrate(c, t) {   // dois caixotes empilhados (a mesa da queda de braço)
    const x0 = CX - CRW, x1 = CX + CRW, mid = TY + 96;
    for (const [y0, y1, w0] of [[mid, FLOOR, 8], [TY, mid, 0]]) {
      const a = x0 - w0, b = x1 + w0; c.fillStyle = '#3a3b42'; c.fillRect(a, y0, b - a, y1 - y0); c.fillStyle = '#4a4b53'; c.fillRect(a, y0, b - a, 9);
      c.fillStyle = 'rgba(0,0,0,0.32)'; c.fillRect(a, y0 + (y1 - y0) / 2, b - a, 3); c.fillRect(a + 10, y0 + 9, 7, y1 - y0 - 9); c.fillRect(b - 17, y0 + 9, 7, y1 - y0 - 9);
      c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = 5; c.beginPath(); c.moveTo(a + 17, y0 + 12); c.lineTo(b - 17, y1 - 4); c.stroke();
      c.strokeStyle = OUT; c.lineWidth = 4; c.strokeRect(a, y0, b - a, y1 - y0);
    }
    c.fillStyle = '#d6d5d0'; c.beginPath(); c.roundRect(CX - 44, TY - 8, 88, 10, 5); c.fill();   // apoio dos cotovelos (pano dobrado)
  }
  // gotas de suor e poeira nos trancos (determinístico)
  function sweat(c, t, head, k) {
    for (const [ti, a] of IMPACTS) { const d = t - ti; if (d < 0 || d > 0.6 || a < 0.75) continue; const r = mulberry32(Math.floor(ti * 100) + (k === 'ego' ? 1 : 7));
      for (let i = 0; i < 5; i++) { const vx = (r() - 0.3) * 260 * (k === 'ego' ? -1 : 1), vy = -160 - r() * 180, x = head[0] + vx * d, y = head[1] + vy * d + 700 * d * d;
        c.fillStyle = `rgba(232,234,240,${(0.85 * (1 - d / 0.6)).toFixed(3)})`; c.beginPath(); c.ellipse(x, y, 3.5, 5, 0, 0, TAU); c.fill(); } }
  }
  function dust(c, t) {
    for (const [ti, a, px] of [[SLAM, 1.4, CX - 50], [18.62, 0.6, CX + 50]]) { const d = t - ti; if (d < 0 || d > 0.9) continue;
      c.save(); c.globalAlpha = 0.4 * a * (1 - d / 0.9); const g = c.createRadialGradient(px, TY - 5, 0, px, TY - 5, 40 + 160 * d); g.addColorStop(0, 'rgba(210,210,214,0.8)'); g.addColorStop(1, 'rgba(210,210,214,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(px, TY - 5, 40 + 170 * d, 16 + 50 * d, 0, 0, TAU); c.fill(); c.restore();
      const r = mulberry32(Math.floor(ti * 10)); c.strokeStyle = `rgba(190,190,196,${(1 - d / 0.9).toFixed(3)})`; c.lineWidth = 3; c.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const vx = (r() - 0.5) * 520, vy = -200 - r() * 260, x = px + vx * d, y = TY - 6 + vy * d + 900 * d * d, an = r() * TAU + d * 12; if (y > FLOOR) continue; c.beginPath(); c.moveTo(x - 7 * Math.cos(an), y - 7 * Math.sin(an)); c.lineTo(x + 7 * Math.cos(an), y + 7 * Math.sin(an)); c.stroke(); } }
  }
  const lightOf = (k, t) => { const dark = 1 - Math.max(moonL(t), Math.min(1, lampL(t))); return clamp(1 - 0.55 * dark + 0.35 * strobe(t) * dark); };
  function drawChar(c, k, t, st, R) {
    c.save(); if (k === 'obs') { c.translate(2 * CX, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, lightOf(k, t), o);
    sweat(c, t, R.head, k);
    c.restore();
  }
  function worldHead(k, R) { return k === 'obs' ? [2 * CX - R.head[0], R.head[1]] : R.head; }
  function drawWorld(c, t, C, M) {
    drawCar(c, C, t);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    const lamp = drawLamp(c, t);
    drawCrate(c, t);
    const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](t); R[k] = rigOf(k, t, S[k]); }
    if (t < LET || t > 33.3) { const hp = Hc(theta(t)); c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220); g.addColorStop(0, `rgba(214,80,66,${(0.16 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
    drawChar(c, 'ego', t, S.ego, R.ego);
    drawChar(c, 'obs', t, S.obs, R.obs);
    dust(c, t);
    if (lamp.L > 0.05) {   // luz do lampião (por cima, somando)
      c.save(); c.globalCompositeOperation = 'lighter'; const a = Math.min(1.8, lamp.L), g = c.createRadialGradient(lamp.P[0], lamp.P[1] + 18, 0, lamp.P[0], lamp.P[1] + 18, 520);
      g.addColorStop(0, `rgba(246,242,230,${(0.2 * a).toFixed(3)})`); g.addColorStop(0.35, `rgba(246,242,230,${(0.06 * a).toFixed(3)})`); g.addColorStop(1, 'rgba(246,242,230,0)'); c.fillStyle = g; c.fillRect(lamp.P[0] - 540, lamp.P[1] - 520, 1080, 1100);
      c.filter = 'blur(10px)'; c.fillStyle = `rgba(255,253,244,${(0.5 * Math.min(1, a)).toFixed(3)})`; c.beginPath(); c.arc(lamp.P[0], lamp.P[1] + 18, 22, 0, TAU); c.fill(); c.restore();
    }
    return { S, R };
  }

  // ---------- nomes ----------
  function label(c, k, t, M, C, R) {
    const hd = worldHead(k, R), p = proj(M, [hd[0], hd[1] - 78]), hide = Math.max(kbDark(t), 1 - smooth(seg(p[1], 330, 420))); if (hide > 0.99) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (1 - hide) * (0.35 + 0.65 * lightOf(k, t)); c.font = `700 ${Math.round(clamp(14 * C.s, 20, 36))}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], p[0], p[1]); c.fillStyle = k === HERO ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], p[0], p[1]); c.restore();
  }
  function renderText(t) { kbRender(t); }   // fim com teclado (teclado.js)

  function renderAt(t) {
    t = ((t % DUR) + DUR) % DUR; t = clamp(t, 0, DUR - 1e-4);
    const C = camAt(t), M = matOf(C), P = camAt(Math.max(0, t - 1 / 30)), MP = matOf(P);
    const q = [C.cx, C.cy], d1 = proj(M, q), d0 = proj(MP, q), sp = Math.hypot(d1[0] - d0[0], d1[1] - d0[1]) + 900 * Math.abs(Math.log(C.s / P.s));
    const blur = t < 0.04 ? 0 : clamp((sp - 24) * 0.045, 0, 5);
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H);
    const { R } = drawWorld(lc, t, C, M);
    const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
    if (blur > 0.6) { c.save(); c.filter = `blur(${blur.toFixed(1)}px)`; c.drawImage(layer, 0, 0); c.restore(); } else c.drawImage(layer, 0, 0);
    for (const k of KS) label(c, k, t, M, C, R[k]);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const dark = 1 - Math.max(moonL(t), Math.min(1, lampL(t))); if (dark > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.42 * dark * (1 - 0.5 * strobe(t))).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    let fl = 0; for (const [ti, a] of IMPACTS) if (a >= 1 && t >= ti) fl = Math.max(fl, (ti === 24.62 ? 0.5 : 0.16 * a) * Math.exp(-(t - ti) * 7));
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${fl.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }

  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), impacts: IMPACTS, tun0: TUN0, tun1: TUN1, lampOff: LOFF, slam: SLAM, letGo: LET, up0: UP0, grip: GRIP,
    sag: 18.65, relax: 20.6, moans: [0.5, 5.3, 18.9, 25.1, 29.98], egoGrunts: [2.62, 10.0, 13.62, 30.25, 31.7], ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
