// Formato curto (cabo): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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

  // ================= FIM COM TECLADO (comum aos curtos): sem frase no começo; no fim aparece "COMENTA", o teclado sobe,
  // a palavra é digitada letra por letra, ele toca em enviar e a palavra voa para cima, grande e vermelha. Tudo some antes do
  // último quadro, então o fim emenda no 1º quadro (só a cena). A palavra vem do HTML: <div id="kb" data-word="EGO"></div>.
  const KBW = ((document.getElementById('kb') || {}).dataset || {}).word || 'EGO';
  const KC0 = 21.6, KUP = KC0 + 0.1, KUPD = 0.38, KEY0 = 22.3, KDT = KBW.length <= 3 ? 0.27 : 0.23;
  const KEYS = Array.from(KBW, (_, i) => +(KEY0 + i * KDT).toFixed(3)), KSEND = +(KEYS[KEYS.length - 1] + 0.33).toFixed(3);
  const KFLY = KSEND + 0.05, KFLYD = 0.45, KDN = KSEND + 0.12, KDND = 0.36, KOUT = 24.45, KOUTD = 0.37;
  const KPW = 880, KPH = 534, KPL = (1080 - KPW) / 2, KPT = 1006;   // painel: largura, altura, esquerda, topo quando aberto
  const kbDark = (t) => smooth(seg(t, KC0, KC0 + 0.2)) * (1 - smooth(seg(t, KOUT, KOUT + KOUTD)));
  const kbSched = () => ({ cta: KC0, kbUp: KUP, keys: KEYS, send: KSEND, kbDown: KDN, ctaOut: KOUT, fly: KFLY });
  const KB = (() => {
    const root = document.getElementById('kb'); if (!root) return null;
    const st = document.createElement('style');
    st.textContent = `#kb{position:absolute;left:${KPL}px;top:${KPT}px;width:${KPW}px;height:${KPH}px;border-radius:38px;background:rgba(26,26,30,0.97);
      box-shadow:0 30px 90px rgba(0,0,0,0.75),0 0 0 2px rgba(255,255,255,0.06) inset;opacity:0;transform:translateY(1000px);font-family:"Montserrat",sans-serif;z-index:5}
      #kb .k{position:absolute;height:84px;border-radius:13px;background:#4a4a51;color:#f4f2ee;font-weight:700;font-size:36px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 0 rgba(0,0,0,0.55)}
      #kb .k.s{background:#34343a;font-size:24px;letter-spacing:0.02em}
      #kb .fld{position:absolute;left:22px;top:22px;width:730px;height:92px;border-radius:46px;background:#2e2e34;box-shadow:0 0 0 2px rgba(255,255,255,0.05) inset}
      #kb .ph{position:absolute;left:36px;top:0;line-height:92px;font-weight:700;font-size:32px;color:#7d7c84;white-space:nowrap}
      #kb .tx{position:absolute;left:36px;top:0;line-height:92px;font-weight:800;font-size:42px;color:#f4f2ee;letter-spacing:0.03em;white-space:nowrap}
      #kb .car{position:absolute;top:23px;width:4px;height:46px;border-radius:2px;background:#e0564a}
      #kb .snd{position:absolute;left:766px;top:22px;width:92px;height:92px;border-radius:46px;background:#3c3c43;display:flex;align-items:center;justify-content:center}
      #kb .pop{position:absolute;width:100px;height:120px;border-radius:18px;background:#6e6e77;color:#fff;font-weight:800;font-size:60px;display:flex;align-items:flex-start;justify-content:center;padding-top:10px;opacity:0;box-shadow:0 10px 24px rgba(0,0,0,0.5)}
      #kb .rip{position:absolute;width:20px;height:20px;border-radius:50%;background:#fff;opacity:0;pointer-events:none}`;
    document.head.appendChild(st);
    const el = (cls, css, txt) => { const d = document.createElement('div'); d.className = cls; if (css) d.style.cssText = css; if (txt != null) d.textContent = txt; root.appendChild(d); return d; };
    const keys = {}, W = 76, G = 9, R0 = 134, RH = 98;
    const row = (s, x0, y) => Array.from(s).forEach((ch, i) => { keys[ch] = { x: x0 + i * (W + G), y, w: W, d: el('k', `left:${x0 + i * (W + G)}px;top:${y}px;width:${W}px`, ch) }; });
    row('QWERTYUIOP', (KPW - (10 * W + 9 * G)) / 2, R0); row('ASDFGHJKL', (KPW - (9 * W + 8 * G)) / 2, R0 + RH); row('ZXCVBNM', 147, R0 + 2 * RH);
    const ic = (d) => `<svg width="40" height="40" viewBox="0 0 24 24"><path d="${d}" stroke="#f4f2ee" stroke-width="2.2" fill="none" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
    el('k s', `left:21px;top:${R0 + 2 * RH}px;width:112px`).innerHTML = ic('M12 4 L4 12 L8.5 12 L8.5 19 L15.5 19 L15.5 12 L20 12 Z');
    el('k s', `left:747px;top:${R0 + 2 * RH}px;width:112px`).innerHTML = ic('M9 6 L21 6 L21 18 L9 18 L3 12 Z M12 9.5 L17 14.5 M17 9.5 L12 14.5');
    el('k s', `left:21px;top:${R0 + 3 * RH}px;width:112px`, '123'); el('k s', `left:147px;top:${R0 + 3 * RH}px;width:586px`, 'espaço'); el('k s', `left:747px;top:${R0 + 3 * RH}px;width:112px`, 'ok');
    const fld = el('fld'), ph = document.createElement('div'); ph.className = 'ph'; ph.textContent = 'Adicione um comentário...'; fld.appendChild(ph);
    const tx = document.createElement('div'); tx.className = 'tx'; fld.appendChild(tx); const car = document.createElement('div'); car.className = 'car'; fld.appendChild(car);
    const snd = el('snd'); snd.innerHTML = '<svg width="46" height="46" viewBox="0 0 24 24"><path d="M12 4 L12 20 M5 11 L12 4 L19 11" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const pop = el('pop'), rip = el('rip');
    return { root, keys, tx, ph, car, snd, pop, rip };
  })();
  function kbRender(t) {
    const S = (id, o, tf) => { const e = document.getElementById(id); if (!e) return; e.style.opacity = String(clamp(o)); e.style.transform = tf; };
    const out = 1 - smooth(seg(t, KOUT, KOUT + KOUTD)), osc = 1 - 0.03 * smooth(seg(t, KOUT, KOUT + KOUTD));
    const pp = (t0, a = 0.3) => (t < t0 ? 1 : 1 + a * Math.exp(-(t - t0) * 12) * Math.cos((t - t0) * 26));
    // "COMENTA" e a frase
    S('ctaA', smooth(seg(t, KC0, KC0 + 0.14)) * out, `translateX(-50%) scale(${(pp(KC0 + 0.02) * osc).toFixed(3)})`);
    const arr = KFLY + KFLYD, down = smooth(seg(t, KSEND, KSEND + 0.3));
    S('ctaC', smooth(seg(t, KC0 + 0.15, KC0 + 0.35)) * out, `translateX(-50%) translateY(${(-170 * (1 - down)).toFixed(1)}px) scale(${osc.toFixed(3)})`);
    // a palavra voando do campo de texto até o alto
    const B = document.getElementById('ctaB');
    if (B) {
      B.style.transformOrigin = '50% 50%'; B.style.zIndex = '6';   // a palavra passa por cima da frase
      if (t < KFLY) { B.style.opacity = '0'; }
      else {
        const u = easeInOut(seg(t, KFLY, arr)), tw = KB ? KB.tx.offsetWidth || 110 : 110, sx = KPL + 22 + 36 + tw / 2, sy = KPT + 22 + 46;
        const dx = (sx - 540) * (1 - u), dy = (sy - 414) * (1 - u) - 120 * Math.sin(Math.PI * u), s = lerp(0.25, 1, u) * (t > arr ? pp(arr, 0.22) : 1) * osc;
        B.style.opacity = String(clamp(out)); B.style.transform = `translateX(-50%) translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${s.toFixed(3)})`;
      }
    }
    if (!KB) return;
    // painel: sobe, digita, envia, desce
    const up = easeOut(seg(t, KUP, KUP + KUPD)), dn = easeIn(seg(t, KDN, KDN + KDND)), y = 1000 * (1 - up) + 1000 * dn;
    KB.root.style.opacity = up > 0 && dn < 1 ? '1' : '0'; KB.root.style.transform = `translateY(${y.toFixed(1)}px)`;
    let n = 0; for (const k of KEYS) if (t >= k) n++;
    const typed = t >= KSEND + 0.04 ? '' : KBW.slice(0, n);
    KB.tx.textContent = typed; KB.ph.style.opacity = typed ? '0' : '1';
    KB.car.style.left = `${36 + (typed ? KB.tx.offsetWidth + 4 : 0)}px`; KB.car.style.opacity = ((t * 2) % 1) < 0.55 || (n > 0 && t - KEYS[n - 1] < 0.25) ? '1' : '0';
    const live = n > 0 && t < KSEND + 0.04;
    const sp = t >= KSEND ? 1 - 0.14 * bump(t, KSEND, KSEND + 0.16) : 1;
    KB.snd.style.background = live || (t >= KSEND && t < KSEND + 0.2) ? '#e0564a' : '#3c3c43'; KB.snd.style.transform = `scale(${sp.toFixed(3)})`;
    for (const ch in KB.keys) KB.keys[ch].d.style.background = '#4a4a51';
    KB.pop.style.opacity = '0'; KB.rip.style.opacity = '0';
    const ripAt = (cx, cy, a) => { const r = 14 + 70 * easeOut(a); KB.rip.style.left = `${cx - r}px`; KB.rip.style.top = `${cy - r}px`; KB.rip.style.width = KB.rip.style.height = `${2 * r}px`; KB.rip.style.opacity = String(0.32 * (1 - a)); };
    for (let i = 0; i < KEYS.length; i++) {
      const a = (t - KEYS[i]) / 0.18; if (a < 0 || a >= 1) continue;
      const K = KB.keys[KBW[i].toUpperCase()]; if (!K) continue;
      K.d.style.background = '#8a8a93'; KB.pop.textContent = KBW[i].toUpperCase(); KB.pop.style.left = `${K.x + (K.w - 100) / 2}px`; KB.pop.style.top = `${K.y - 104}px`; KB.pop.style.opacity = '1';
      ripAt(K.x + K.w / 2, K.y + 42, (t - KEYS[i]) / 0.3);
    }
    if (t >= KSEND && t < KSEND + 0.3) ripAt(766 + 46, 22 + 46, (t - KSEND) / 0.3);
  }
  // ================= CURTO · CABO DE GUERRA — "UM CONTRA TRÊS", NUM DESERTO DE SAL À NOITE =================
  // Capa no 1º quadro (título forte), pedido de comentário com uma palavra no fim (COMENTA "EGO"), loop de 25 s sem cortes secos.
  // O Ego segura sozinho contra Motivação, Disciplina e Obsessão. Eles caem um por um; o Ego é arrastado até a linha, cai de joelhos,
  // volta com uma rajada de sal e arrasta a Obsessão de cara no chão. Os três levantam e pegam a corda de novo: o fim emenda no começo.
  const DUR = 25.0, TAU = 2 * Math.PI, TEASE = 1.4, END0 = 23.4;
  const ACCB = [168, 62, 52];
  const KS = ['motiv', 'disc', 'obs', 'ego'];
  const NAMES = { motiv: 'MOTIVAÇÃO', ego: 'EGO', disc: 'DISCIPLINA', obs: 'OBSESSÃO' };
  const AX = { ego: 330, motiv: 780, disc: 940, obs: 1100 };   // âncoras; os três ficam espelhados (de frente para o Ego)
  const CL = 585;   // linha do meio, riscada no sal
  const HERO = 'ego';   // o mais forte: vermelho de dor, desaba, volta e não para
  const MIR = (k) => k !== HERO;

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

  // ---------- tempos: a corda (RX = quanto os três ganharam; EX = quanto o Ego foi arrastado) ----------
  const F_MO = 7.5, F_DI = 14.2, F_OB = 20.3, PAIN0 = 12.6, STRUG0 = 16.9, COLL = 18.2, REGRAB = 18.85, PUSH0 = 19.3, HOH1 = 22.0, PUSH1 = END0 + 0.15, PP = 0.45;
  const RX = track([[0, 30], [TEASE, 30], [2.4, 35], [4.0, 70], [5.6, 100], [6.6, 105], [7.3, 75], [7.7, 15], [8.6, 5], [10.0, 25], [12.0, 70], [13.6, 100], [14.1, 85], [14.5, 50], [15.4, 45], [16.6, 80], [17.6, 120], [18.2, 150], [18.85, 165], [19.4, 130], [20.0, 50], [20.5, -20], [21.3, -70], [22.0, -80], [23.0, 10], [END0, 30], [DUR, 30]]);
  const EX = track([[0, 30], [TEASE, 30], [2.4, 32], [4.0, 65], [5.6, 95], [6.6, 100], [7.3, 85], [7.7, 60], [8.6, 55], [10.0, 60], [12.0, 75], [13.6, 95], [14.5, 90], [16.6, 100], [17.6, 125], [18.2, 150], [18.85, 160], [19.6, 130], [20.5, 110], [22.0, 95], [23.0, 45], [END0, 30], [DUR, 30]]);
  const pain = (t) => (t < TEASE || t > END0 ? 1 : Math.max(1 - smooth(seg(t, TEASE, TEASE + 0.7)), smooth(seg(t, PAIN0, PAIN0 + 1.5))));
  const trem = (t) => (t < TEASE || t > END0 ? 1 : pain(t) * (0.35 + 0.65 * smooth(seg(t, PAIN0 + 1.5, STRUG0 + 0.4))));

  // ---------- poses (de frente para +x; os três são desenhados espelhados) ----------
  const YR = FLOOR - 160;   // altura da corda
  function pullSt(x, o = {}) {   // puxando, inclinado para trás, pé da frente cravado
    const h = o.h ?? 0.4, lean = (o.lean ?? -0.5) - 0.28 * h + (o.jit || 0), hip = [x - 12 * h, FLOOR - 134 + 8 * h + (o.dy || 0)], yr = YR + 6 * h + (o.yr || 0);
    return { x: hip[0], hipY: hip[1], lean, head: o.head ?? 0.34, legs: legsTo(hip, [x + 112 + (o.ff || 0), FLOOR - 16], [x + 40 + (o.fb || 0), FLOOR - 15]),
      hands: [[x + 60 - 10 * h + (o.hf || 0), yr], [x + 30 - 10 * h + (o.hb || 0), yr + 2]], prefF: 'down', prefB: 'down' };
  }
  const stumbleSt = (x) => { const hip = [x + 30, FLOOR - 150]; return { x: hip[0], hipY: hip[1], lean: 0.55, head: -0.3, legs: legsTo(hip, [x + 120, FLOOR - 16], [x - 20, FLOOR - 40]), hands: [[x + 150, FLOOR - 190], [x + 130, FLOOR - 176]], prefF: 'down', prefB: 'down' }; };
  const downAt = (x) => ({ x: x + 14, hipY: FLOOR - 95, lean: 1.05, head: 0.55, legs: { fT: 0, fS: -1.85, bT: 0.04, bS: -1.82 }, hands: [[x + 118, FLOOR - 13], [x + 104, FLOOR - 13]], prefF: 'down', prefB: 'down' });
  const kneelSitAt = (x) => ({ x: x - 30, hipY: FLOOR - 44, lean: 0.55, head: 0.6, legs: { fT: 1.2, fS: -1.6, bT: 1.15, bS: -1.62 }, hands: [[x + 50, FLOOR - 16], [x + 38, FLOOR - 15]], prefF: 'down', prefB: 'down' });
  const slipSt = (x) => { const hip = [x - 10, FLOOR - 62]; return { x: hip[0], hipY: hip[1], lean: -0.75, head: 0.5, legs: legsTo(hip, [x + 150, FLOOR - 40], [x + 120, FLOOR - 70]), hands: [[x + 60, FLOOR - 230], [x + 20, FLOOR - 240]], prefF: 'down', prefB: 'down' }; };
  const sitBackAt = (x) => ({ x: x - 10, hipY: FLOOR - 17, lean: -0.55, head: 0.5, legs: { fT: 1.75, fS: 1.5, bT: 1.6, bS: 1.45 }, hands: [[x - 85, FLOOR - 12], [x - 70, FLOOR - 12]], prefF: 'down', prefB: 'down' });
  const faceDownAt = (x) => ({ x, hipY: FLOOR - 24, lean: 1.5, head: -0.45, legs: { fT: -1.5, fS: -1.56, bT: -1.47, bS: -1.55 }, hands: [[x + 165, FLOOR - 14], [x + 150, FLOOR - 14]], prefF: 'down', prefB: 'down' });
  const kneePull = (x, o = {}) => ({ x: x + 30, hipY: FLOOR - 92 + (o.dy || 0), lean: 0.35, head: -0.2, legs: { fT: 0.15, fS: -1.75, bT: -0.1, bS: -1.8 }, hands: [[x + 150, FLOOR - 112], [x + 122, FLOOR - 108]], prefF: 'down', prefB: 'down' });

  const heaveE = (t) => 0.9 * bump(t, 7.2, 7.9) + 0.6 * bump(t, 14.0, 14.7);   // puxões do Ego que derrubam Motivação e Disciplina
  const painHold = (t) => pullSt(AX.ego + EX(t), { h: 0.55 + 0.04 * Math.sin(t * 2.6), dy: 1.8 * Math.sin(t * 61), jit: 0.03 * Math.sin(t * 47), head: 0.4 });
  const egoPull = (t) => { const a = trem(t), dr = clamp(vel(EX, t) / 90, 0, 1); return pullSt(AX.ego + EX(t), { h: 0.38 + 0.12 * Math.sin(TAU * t / 1.25) + heaveE(t), lean: -0.5 + 0.22 * dr, dy: 1.6 * a * Math.sin(t * 61), jit: 0.025 * a * Math.sin(t * 47) }); };
  const egoStrug = (t) => { const u = seg(t, STRUG0, COLL); return pullSt(AX.ego + EX(t), { h: 0.3 - 0.2 * u, lean: -0.42 + 0.25 * u, dy: 2.4 * Math.sin(t * 57), jit: 0.045 * Math.sin(t * 49), ff: -10 * u }); };
  const egoHOH = (t) => { const ph = phOf(t, PUSH0, PP), cc = Math.cos(TAU * ph); return pullSt(AX.ego + EX(t), { h: 0.75 + 0.25 * Math.sin(TAU * ph), hf: 22 * cc, hb: -22 * cc, dy: 1.5 * Math.sin(t * 57), jit: 0.02 * Math.sin(t * 43) }); };   // mão sobre mão
  const egoBrace = (t) => pullSt(AX.ego + EX(t), { h: 0.5 + 0.1 * Math.sin(TAU * t / 1.25), lean: -0.45, dy: 1.6 * Math.sin(t * 61), jit: 0.025 * Math.sin(t * 47) });

  const IDX = { motiv: 0, disc: 1, obs: 2 };
  const xAt = (k, t) => AX[k] - RX(t);   // posição no quadro espelhado
  const teamSt = (k) => (t) => { const dv = clamp(-vel(RX, t) / 150, 0, 1), pw = clamp(vel(RX, t) / 150, 0, 1), h = 0.22 + 0.32 * (0.5 - 0.5 * Math.cos(TAU * (t - 0.06 * IDX[k]))) + 0.3 * pw;
    return pullSt(xAt(k, t), { h, lean: -0.5 + 0.3 * dv, head: 0.3, jit: 0.012 * Math.sin(t * 37 + IDX[k]) }); };
  const stateOf = {
    motiv: (t) => seqSt([[0, teamSt('motiv')], [F_MO, () => stumbleSt(xAt('motiv', F_MO) + 20), 0.16, easeOut], [F_MO + 0.3, () => downAt(xAt('motiv', F_MO) + 70), 0.26, easeIn],
      [F_MO + 1.3, () => kneelSitAt(xAt('motiv', F_MO) + 70), 0.7], [21.1, teamSt('motiv'), 0.9]], t),
    disc: (t) => seqSt([[0, teamSt('disc')], [F_DI, () => slipSt(xAt('disc', F_DI)), 0.16, easeIn], [F_DI + 0.3, () => sitBackAt(xAt('disc', F_DI) + 10), 0.3, easeOut], [21.1, teamSt('disc'), 0.9]], t),
    obs: (t) => seqSt([[0, teamSt('obs')], [F_OB, (tt) => stumbleSt(xAt('obs', Math.min(tt, 20.9)) + 20), 0.18, easeOut], [F_OB + 0.3, (tt) => downAt(xAt('obs', Math.min(tt, 20.9)) + 60), 0.22, easeIn],
      [F_OB + 0.55, (tt) => faceDownAt(xAt('obs', Math.min(tt, 20.9)) + 40), 0.3], [21.35, teamSt('obs'), 0.85]], t),
    [HERO]: (t) => seqSt([
      [0, painHold],
      [TEASE, egoPull, 0.3],
      [STRUG0, egoStrug, 0.1],
      [COLL, (tt) => kneePull(AX.ego + EX(tt), { dy: 1.5 * Math.sin(tt * 40) }), 0.28, easeIn],
      [REGRAB, (tt) => pullSt(AX.ego + EX(tt), { h: 1.25, lean: -0.45, ff: 20, dy: 2 * Math.sin(tt * 57) }), 0.3, easeOut],
      [PUSH0, egoHOH, 0.25],
      [HOH1, egoBrace, 0.35],
      [PUSH1, (tt) => painHold(tt - DUR), 0.55],
    ], t),
  };
  const HOLD = { motiv: [F_MO + 0.02, F_MO + 0.2, 22.0], disc: [F_DI + 0.02, F_DI + 0.2, 22.0], obs: [F_OB + 0.45, 21.05, 22.15] };   // solta, termina de soltar, pega de novo
  const grip = (k, t) => { const [r0, r1, g] = HOLD[k]; return t < r0 ? 1 : t < r1 ? 1 - smooth(seg(t, r0, r1)) : t >= g ? smooth(seg(t, g, g + 0.3)) : 0; };
  const holds = (k, t) => t < HOLD[k][1] || t >= HOLD[k][2];
  const outAmt = (k, t) => (k === HERO ? 0 : k === 'motiv' ? smooth(seg(t, F_MO + 0.3, F_MO + 1)) * (1 - smooth(seg(t, 21.1, 21.9)))
    : k === 'disc' ? smooth(seg(t, F_DI + 0.3, F_DI + 1)) * (1 - smooth(seg(t, 21.1, 21.9))) : smooth(seg(t, F_OB + 0.5, F_OB + 0.9)) * (1 - smooth(seg(t, 21.35, 22.1))));
  const dep = (k, t) => (k === 'motiv' ? smooth(seg(t, F_MO + 1.2, F_MO + 2.2)) * (1 - smooth(seg(t, 21.1, 21.8))) : k === 'disc' ? smooth(seg(t, F_DI + 0.8, F_DI + 1.8)) * (1 - smooth(seg(t, 21.1, 21.8))) : 0);   // caídos vão para o fundo
  const PUSHES = []; for (let n = 0; ; n++) { const ts = PUSH0 + PP * (n + 0.25); if (ts >= HOH1) break; PUSHES.push(+ts.toFixed(3)); }

  // ---------- câmera: transições suaves, sem trocar de lado ----------
  const ex = (t) => AX.ego + EX(t), mx = (k, t) => AX[k] + RX(t);
  const F0 = { cx: 735, cy: FLOOR - 400, s: 0.85, r: 0, fx: 1 };   // capa: os quatro na corda, o Ego vermelho sozinho contra três
  const SH = [
    [0.0, F0, 0],
    [TEASE, { cx: ex(2) + 80, cy: FLOOR - 190, s: 1.9, r: -0.04, fx: 1 }, 0.8],
    [2.9, { cx: mx('motiv', 3.5) + 40, cy: FLOOR - 110, s: 1.9, r: 0.06, fx: 1 }, 0.6],
    [4.3, { cx: ex(5) + 70, cy: FLOOR - 140, s: 2.2, r: -0.06, fx: 1 }, 0.55],
    [5.8, { cx: CL + 60, cy: FLOOR - 170, s: 2.3, r: 0.05, fx: 1 }, 0.5],
    [6.9, { cx: 600, cy: FLOOR - 230, s: 1.15, r: 0, fx: 1 }, 0.45],
    [F_MO + 0.75, { cx: mx('motiv', F_MO) - 110, cy: FLOOR - 130, s: 2.1, r: 0.05, fx: 1 }, 0.45],
    [9.4, { cx: 720, cy: FLOOR - 320, s: 0.82, r: -0.02, fx: 1 }, 0.7],
    [10.8, { cx: mx('disc', 11.5) + 20, cy: FLOOR - 210, s: 1.7, r: -0.05, fx: 1 }, 0.6],
    [12.3, { cx: ex(13) + 60, cy: FLOOR - 200, s: 2.0, r: 0.05, fx: 1 }, 0.55],
    [13.6, { cx: mx('disc', F_DI) - 30, cy: FLOOR - 210, s: 1.3, r: -0.04, fx: 1 }, 0.45],
    [15.3, { cx: 760, cy: FLOOR - 310, s: 0.84, r: 0.02, fx: 1 }, 0.7],
    [16.4, { cx: ex(17) + 60, cy: FLOOR - 130, s: 2.4, r: -0.07, fx: 1 }, 0.55],
    [17.3, { cx: mx('obs', 17.8) - 40, cy: FLOOR - 190, s: 2.0, r: 0.05, fx: 1 }, 0.45],
    [17.85, { cx: ex(18) + 50, cy: FLOOR - 160, s: 2.5, r: -0.06, fx: 1 }, 0.3],
    [COLL, { cx: ex(18.5) + 70, cy: FLOOR - 100, s: 2.7, r: 0.08, fx: 1 }, 0.22],
    [REGRAB, { cx: ex(19) + 60, cy: FLOOR - 260, s: 1.4, r: -0.03, fx: 1 }, 0.38],
    [19.75, { cx: 770, cy: FLOOR - 300, s: 0.86, r: 0, fx: 1 }, 0.6],
    [21.0, { cx: ex(21.5) + 60, cy: FLOOR - 220, s: 1.9, r: 0.05, fx: 1 }, 0.55],
    [21.55, { cx: 720, cy: FLOOR + 40, s: 0.95, r: 0.02, fx: 1 }, 0.6],   // durante o teclado: os quatro inteiros entre o texto e o teclado
    [END0, F0, DUR - END0],
  ];
  const lerpCam = (A, B, e) => ({ cx: lerp(A.cx, B.cx, e), cy: lerp(A.cy, B.cy, e), s: Math.exp(lerp(Math.log(A.s), Math.log(B.s), e)), r: lerp(A.r, B.r, e), fx: 1 });
  function heldCam(i, t) {   // plano i parado (com leve deriva)
    const [t0, F] = SH[i], t1 = i < SH.length - 1 ? SH[i + 1][0] : DUR, last = i === SH.length - 1, u = last ? 0 : (t - t0) / (t1 - t0);
    return { cx: F.cx, cy: F.cy, s: F.s * (1 + 0.04 * u), r: F.r * (1 - 0.25 * u), fx: 1 };
  }
  function camBase(t) {
    let i = 0; while (i < SH.length - 1 && t >= SH[i + 1][0]) i++;
    const [t0, , d] = SH[i], G = heldCam(i, t);
    if (i > 0 && d > 0) { const u = seg(t, t0, t0 + d); if (u < 1) return lerpCam(heldCam(i - 1, t0), G, easeInOut(u)); }
    return G;
  }
  const IMPACTS = [[F_MO + 0.55, 0.8], [F_DI + 0.35, 0.9], [COLL + 0.28, 0.9], [REGRAB + 0.05, 1.6], [F_OB + 0.55, 0.8]];
  function camAt(t) {
    const C = camBase(t); let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const k = a * Math.exp(-dd * 9); ox += 15 * k * Math.sin(dd * 70); oy += 12 * k * Math.cos(dd * 83); } }
    for (const ts of PUSHES) { const dd = t - ts; if (dd >= 0 && dd < 0.3) C.s *= 1 + 0.01 * Math.exp(-dd * 14); }
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];

  // ---------- cenário: deserto de sal à noite, lua grande atrás do título, crosta em polígonos ----------
  const HZ = 958, MOON = [520, 458, 110];
  const STARS = (() => { const r = mulberry32(4401), o = []; for (let i = 0; i < 150; i++) o.push([-1400 + r() * 3800, -900 + r() * 1800, 0.8 + r() * 1.5, 3 * Math.floor(1 + r() * 4), r()]); return o; })();
  const MNT = (() => { const r = mulberry32(911), o = []; for (let x = -1600; x <= 2600; x += 70) o.push([x, 12 + r() * 40 + 34 * Math.max(0, Math.sin(x * 0.0035 + 1))]); return o; })();
  const DRIFT = (() => { const r = mulberry32(77), o = []; for (let i = 0; i < 80; i++) o.push([r() * 2600, r(), 1 + Math.floor(r() * 3), 0.4 + r() * 0.6]); return o; })();
  const CRUST = (() => {   // crosta de sal em polígonos, desenhada uma vez
    const cv2 = document.createElement('canvas'); cv2.width = 4600; cv2.height = 720; const g = cv2.getContext('2d'), r = mulberry32(3301), NI = 44, NJ = 17;
    const yOf = (j) => 6 * j + 2.2 * j * j, P = [];
    for (let i = 0; i <= NI; i++) { P.push([]); for (let j = 0; j <= NJ; j++) { const hgt = yOf(j + 1) - yOf(j); P[i].push([i * 106 + (j % 2) * 53 + (r() - 0.5) * 60, yOf(j) + (j ? (r() - 0.5) * 0.5 * hgt : 0)]); } }
    for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) if (r() < 0.35) { const q = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]]; g.fillStyle = `rgba(255,255,255,${(0.015 + r() * 0.03).toFixed(3)})`; g.beginPath(); g.moveTo(q[0][0], q[0][1]); for (const p of q) g.lineTo(p[0], p[1]); g.closePath(); g.fill(); }
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (let i = 0; i <= NI; i++) for (let j = 0; j <= NJ; j++) {
      g.lineWidth = 0.8 + 3.2 * (j / NJ); g.strokeStyle = `rgba(236,238,244,${(0.1 + 0.1 * (j / NJ)).toFixed(3)})`; g.beginPath();
      if (i < NI) { g.moveTo(P[i][j][0], P[i][j][1]); g.lineTo(P[i + 1][j][0], P[i + 1][j][1]); }
      if (j < NJ) { g.moveTo(P[i][j][0], P[i][j][1]); g.lineTo(P[i][j + 1][0], P[i][j + 1][1]); }
      g.stroke();
    }
    return cv2;
  })();
  function drawBG(c, C, t) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#050608'; c.fillRect(0, 0, W, H);
    const M = matOf(Object.assign({}, C, { cx: C.cx * 0.6 + 260, cy: C.cy * 0.6 + 430, ox: C.ox * 0.4, oy: C.oy * 0.4 }), 0.65);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    const sky = c.createLinearGradient(0, HZ - 1500, 0, HZ); sky.addColorStop(0, '#040507'); sky.addColorStop(0.72, '#0d0f14'); sky.addColorStop(1, '#23262e'); c.fillStyle = sky; c.fillRect(-2600, HZ - 2800, 6400, 2810);
    c.fillStyle = '#e6e7ee'; for (const [x, y, r, k, ph] of STARS) { if (y > HZ - 60) continue; c.globalAlpha = 0.3 + 0.45 * (0.5 + 0.5 * Math.sin(TAU * (k * t / DUR + ph))); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    const [mx0, my0, mr] = MOON;
    c.save(); c.globalCompositeOperation = 'lighter'; const mg = c.createRadialGradient(mx0, my0, mr * 0.8, mx0, my0, mr * 4.2); mg.addColorStop(0, 'rgba(220,222,232,0.2)'); mg.addColorStop(1, 'rgba(220,222,232,0)'); c.fillStyle = mg; c.fillRect(mx0 - mr * 4.2, my0 - mr * 4.2, mr * 8.4, mr * 8.4); c.restore();
    c.fillStyle = '#eceae2'; c.beginPath(); c.arc(mx0, my0, mr, 0, TAU); c.fill();
    c.fillStyle = 'rgba(40,40,50,0.08)'; for (const [dx, dy, r] of [[-34, -22, 28], [30, 20, 20], [8, -52, 13], [-44, 42, 17], [48, -18, 10]]) { c.beginPath(); c.arc(mx0 + dx, my0 + dy, r, 0, TAU); c.fill(); }
    c.fillStyle = '#111217'; c.beginPath(); c.moveTo(-1600, HZ + 2); for (const [x, h] of MNT) c.lineTo(x, HZ - h); c.lineTo(2600, HZ + 2); c.closePath(); c.fill();
    const pl = c.createLinearGradient(0, HZ, 0, HZ + 420); pl.addColorStop(0, '#6e727d'); pl.addColorStop(0.22, '#4c505a'); pl.addColorStop(1, '#2b2d34'); c.fillStyle = pl; c.fillRect(-2600, HZ, 6400, 1600);
    c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(16px)'; c.fillStyle = 'rgba(230,232,240,0.12)'; c.beginPath(); c.ellipse(mx0, HZ + 50, 110, 30, 0, 0, TAU); c.fill(); c.restore();   // reflexo da lua no sal
  }
  function drawGround(c, t) {
    const g = c.createLinearGradient(0, FLOOR - 70, 0, FLOOR + 650); g.addColorStop(0, 'rgba(78,82,92,0)'); g.addColorStop(0.1, 'rgba(70,74,84,1)'); g.addColorStop(0.45, '#33363e'); g.addColorStop(1, '#141519'); c.fillStyle = g; c.fillRect(-1700, FLOOR - 70, 4800, 1700);
    c.save(); c.globalAlpha = 0.9; c.drawImage(CRUST, -1700, FLOOR - 22); c.restore();
    c.save(); c.fillStyle = 'rgba(244,244,240,0.55)'; c.beginPath(); c.moveTo(CL - 3, FLOOR - 6); c.lineTo(CL + 3, FLOOR - 6); c.lineTo(CL + 26, FLOOR + 420); c.lineTo(CL + 4, FLOOR + 420); c.closePath(); c.fill(); c.restore();   // linha do meio
    for (const sx of [CL - 4, CL + 6]) { strokePts(c, [[sx, FLOOR - 4], [sx, FLOOR - 64]], 9, OUT); strokePts(c, [[sx, FLOOR - 4], [sx, FLOOR - 64]], 5, '#8a8c92'); }   // estacas
    c.save(); c.lineCap = 'round';   // sal levado pelo vento (periódico: fecha o loop)
    for (const [x0, yy, k, a] of DRIFT) { const x = -700 + ((x0 + t * 104 * k) % 2600), y = yy < 0.6 ? FLOOR - 4 - yy * 120 : FLOOR + (yy - 0.6) * 500; c.strokeStyle = `rgba(226,228,234,${(0.1 + 0.22 * a).toFixed(3)})`; c.lineWidth = 2 + (y > FLOOR ? 2 : 0); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 12 * k, y); c.stroke(); }
    c.restore();
  }
  function puff(c, x, y, a, amt) { if (a < 0 || a > 0.8 || amt <= 0) return; c.save(); c.globalAlpha = amt * 0.34 * (1 - a / 0.8); const g = c.createRadialGradient(x, y, 0, x, y, 50 + 170 * a); g.addColorStop(0, 'rgba(214,214,220,0.85)'); g.addColorStop(1, 'rgba(214,214,220,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 50 + 170 * a, 22 + 44 * a, 0, 0, TAU); c.fill(); c.restore(); }
  function dust(c, x, amt, t, seed) {   // pés deslizando no sal
    if (amt < 0.04) return; c.save(); c.filter = 'blur(5px)'; c.fillStyle = 'rgb(214,214,220)';
    for (let i = 0; i < 7; i++) { const ph = (t * 2.4 + i / 7 + seed) % 1, px = x + (i % 2 ? 1 : -0.7) * 60 * ph, py = FLOOR - 6 - (30 + 6 * (i % 3)) * ph, r = 8 + 30 * ph; c.globalAlpha = clamp(amt) * 0.4 * (1 - ph); c.beginPath(); c.arc(px, py, r, 0, TAU); c.fill(); }
    c.restore();
  }
  function gust(c, t) {   // rajada de sal quando o Ego volta
    const a = t - REGRAB; if (a < 0 || a > 1.9) return; const front = ex(REGRAB) - 200 + a * 1500, fade = 1 - smooth(seg(a, 0.9, 1.9));
    c.save(); c.globalAlpha = 0.55 * fade; c.filter = 'blur(16px)'; const g = c.createLinearGradient(front - 800, 0, front, 0); g.addColorStop(0, 'rgba(222,224,230,0)'); g.addColorStop(1, 'rgba(222,224,230,0.4)'); c.fillStyle = g; c.fillRect(front - 800, FLOOR - 300, 800, 380); c.restore();
    c.save(); c.lineCap = 'round'; const r = mulberry32(17); for (let i = 0; i < 60; i++) { const px = front - r() * 800, py = FLOOR - r() * 300, len = 20 + r() * 50; c.strokeStyle = `rgba(236,238,244,${(0.5 * fade * r()).toFixed(3)})`; c.lineWidth = 2 + r() * 2; c.beginPath(); c.moveTo(px, py); c.lineTo(px - len, py + 4); c.stroke(); } c.restore();
  }
  const wpt = (k, p) => (MIR(k) ? [2 * AX[k] - p[0], p[1]] : p);
  function spanPts(A, B, sag, t, vib, n = 22) {
    const out = []; for (let i = 0; i <= n; i++) { const u = i / n, w = 4 * u * (1 - u); out.push([lerp(A[0], B[0], u), Math.min(FLOOR - 6, lerp(A[1], B[1], u) + sag * w + vib * Math.sin(Math.PI * u) * Math.sin(t * 83 + u * 9))]); }
    return out;
  }
  function ropePath(t, R) {
    const eH = [R.ego.armF[2], R.ego.armB[2]].sort((a, b) => a[0] - b[0]), eB = eH[0], eF = eH[1], vib = 0.8 + 1.6 * trem(t);
    const coil = [eB[0] - 80, FLOOR - 7], pts = [[coil[0] - 70, FLOOR - 6], ...spanPts(coil, eB, 60, t, 0).slice(0), eF];
    const hs = ['motiv', 'disc', 'obs'].filter((k) => holds(k, t)); let prev = eF, firstF = null;
    for (const k of hs) {
      const hh = [wpt(k, R[k].armF[2]), wpt(k, R[k].armB[2])].sort((a, b) => a[0] - b[0]); if (!firstF) firstF = hh[0];
      const gk = grip(k, t); pts.push(...spanPts(prev, hh[0], 2 + 300 * (1 - gk), t, vib * gk).slice(1), hh[1]); prev = hh[1];
    }
    pts.push(...spanPts(prev, [AX.obs + RX(t) + 130, FLOOR - 6], hs.length ? 70 : 300, t, 0).slice(1));
    return { pts, eF, firstF };
  }
  function drawRope(c, t, R) {
    const { pts, eF, firstF } = ropePath(t, R);
    strokePts(c, pts, 15, OUT); strokePts(c, pts, 8, 'rgb(196,190,176)');
    // fita branca no meio da corda: ela mostra quem está ganhando
    const lo = eF[0] + 18, hi = firstF ? firstF[0] - 18 : 1e9, mxk = clamp(CL + RX(t) - 30, lo, Math.max(lo, hi));
    let p = null; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (a[0] >= eF[0] - 1 && (a[0] - mxk) * (b[0] - mxk) <= 0 && a[0] !== b[0]) { const u = (mxk - a[0]) / (b[0] - a[0]); p = [mxk, lerp(a[1], b[1], u)]; break; } }
    if (p) { const sw = 0.25 * Math.sin(t * 7) + 0.15; c.save(); c.translate(p[0], p[1]); c.fillStyle = OUT; c.fillRect(-9, -8, 18, 16); c.fillStyle = '#f4f2ee'; c.fillRect(-6, -6, 12, 12);
      for (const [dx, a] of [[-4, sw], [4, -sw * 0.8 + 0.1]]) { c.save(); c.translate(dx, 4); c.rotate(a); c.fillStyle = OUT; c.fillRect(-5, 0, 10, 38); c.fillStyle = '#f4f2ee'; c.fillRect(-3, 0, 6, 35); c.restore(); } c.restore(); }
  }
  const textOn = () => 0;
  function label(c, k, t, M, C, st, R) {   // o nome segue a cabeça (espelhada e com a profundidade dos caídos)
    const out = outAmt(k, t), red = k === HERO && (t < TEASE || t > REGRAB) ? 1 : 0, d = dep(k, t), sc = 1 - 0.12 * d, wx = MIR(k) ? 2 * AX[k] - st.x : st.x;
    const hx = MIR(k) ? 2 * AX[k] - R.head[0] : R.head[0], hy = R.head[1] - 92 - (k === 'disc' ? 40 : 0);
    const p = proj(M, [wx + (hx - wx) * sc, FLOOR - 26 * d + (hy - FLOOR) * sc]);
    const hide = Math.max(textOn(t), 1 - smooth(seg(p[1], 330, 420)));
    if (hide > 0.99) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (1 - 0.65 * out) * (1 - hide); c.font = `700 ${Math.round(clamp(14 * C.s, 20, 34))}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], p[0], p[1]); c.fillStyle = red ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], p[0], p[1]); c.restore();
  }
  function drawChar(c, k, t, st, R) {
    const d = dep(k, t), wx = MIR(k) ? 2 * AX[k] - st.x : st.x, light = 1 - 0.45 * outAmt(k, t);
    c.save();
    if (d > 0.001) { const sc = 1 - 0.12 * d; c.translate(wx, FLOOR - 26 * d); c.scale(sc, sc); c.translate(-wx, -FLOOR); }
    if (MIR(k)) { c.translate(2 * AX[k], 0); c.scale(-1, 1); }
    c.save(); c.translate(st.x + 40, FLOOR + 3); c.scale(1, 0.14); const sg = c.createRadialGradient(0, 0, 0, 0, 0, 200); sg.addColorStop(0, 'rgba(0,0,0,0.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.beginPath(); c.arc(0, 0, 200, 0, TAU); c.fill(); c.restore();
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, light, o);
    if (k === HERO && o.red > 0.4) {   // tracinhos de dor nos cotovelos a cada puxão
      const evs = [0.3, PAIN0 + 0.6, 14.3, STRUG0 + 0.6, COLL, REGRAB + 0.2, ...PUSHES, DUR - 0.6]; let sd = 9; for (const e of evs) if (t >= e) sd = t - e;
      if (sd < 0.34) { const u = sd / 0.34; c.save(); c.strokeStyle = rgb(ACC, 1, 1 - u); c.lineWidth = 6; c.lineCap = 'round';
        for (const [E, a0] of [[R.armF[1], -1.9], [R.armB[1], -2.7]]) for (let i = -1; i <= 1; i++) { const an = a0 + i * 0.42, r0 = 34 + 16 * easeOut(u), r1 = r0 + 18; c.beginPath(); c.moveTo(E[0] + Math.cos(an) * r0, E[1] + Math.sin(an) * r0); c.lineTo(E[0] + Math.cos(an) * r1, E[1] + Math.sin(an) * r1); c.stroke(); }
        c.restore(); }
    }
    c.restore();
  }
  function drawWorld(c, t, C, M) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawGround(c, t);
    if (t > REGRAB || t < TEASE + 0.6) { const gx = ex(t) + 10, al = t < TEASE + 0.6 ? 1 - smooth(seg(t, TEASE, TEASE + 0.6)) : 1; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = al; const g = c.createRadialGradient(gx, FLOOR - 190, 0, gx, FLOOR - 190, 400); g.addColorStop(0, 'rgba(214,80,66,0.2)'); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(gx - 400, FLOOR - 600, 800, 800); c.restore(); }
    const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](t); R[k] = rigP(S[k]); }
    const order = KS.slice().sort((a, b) => dep(b, t) - dep(a, t));
    for (const k of order) if (dep(k, t) > 0.001) drawChar(c, k, t, S[k], R[k]);
    drawRope(c, t, R);
    for (const k of order) if (dep(k, t) <= 0.001) drawChar(c, k, t, S[k], R[k]);
    // poeira: pés deslizando, quedas
    if (t > TEASE && t < COLL) dust(c, ex(t) + 112, vel(EX, t) / 110, t, 0.1);
    for (const k of ['motiv', 'disc', 'obs']) if (grip(k, t) > 0.9) dust(c, mx(k, t) - 112, -vel(RX, t) / 110, t, IDX[k] * 0.3);
    if (t > F_OB + 0.5 && t < 21.0) dust(c, mx('obs', Math.min(t, 20.9)) - 60, -vel(RX, Math.min(t, 20.9)) / 90, t, 0.5);
    puff(c, mx('motiv', F_MO) - 150, FLOOR - 10, t - F_MO - 0.5, 1); puff(c, mx('disc', F_DI) - 30, FLOOR - 10, t - F_DI - 0.3, 1);
    puff(c, ex(COLL) + 60, FLOOR - 10, t - COLL - 0.28, 1); puff(c, mx('obs', 20.9) - 80, FLOOR - 10, t - F_OB - 0.6, 1);
    gust(c, t);
    return { S, R };
  }

  // ---------- textos (HTML): título na capa e pedido de comentário no fim ----------
  const $ = (id) => document.getElementById(id);
  const pop = (t, t0) => (t < t0 ? 0 : 1 + 0.3 * Math.exp(-(t - t0) * 12) * Math.cos((t - t0) * 26));
  function setT(id, vis, sc) { const el = $(id); if (!el) return; el.style.opacity = String(clamp(vis)); el.style.transform = `translateX(-50%) scale(${sc.toFixed(3)})`; }
  function renderText(t) { kbRender(t); }   // fim com teclado (teclado.js)


  const lastM = { M: null };
  function renderAt(t) {
    t = clamp(t, 0, DUR - 1e-4);
    const C = camAt(t), M = matOf(C), P = camAt(Math.max(0, t - 1 / 30)), MP = matOf(P);
    const q = [C.cx, C.cy], d1 = proj(M, q), d0 = proj(MP, q), sp = Math.hypot(d1[0] - d0[0], d1[1] - d0[1]) + 900 * Math.abs(Math.log(C.s / P.s));
    const blur = t < 0.04 ? 0 : clamp((sp - 24) * 0.045, 0, 4.5);
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H);
    drawBG(lc, C, t);
    const { S, R } = drawWorld(lc, t, C, M);
    const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
    if (blur > 0.6) { c.save(); c.filter = `blur(${blur.toFixed(1)}px)`; c.drawImage(layer, 0, 0); c.restore(); } else c.drawImage(layer, 0, 0);
    for (const k of KS) label(c, k, t, M, C, S[k], R[k]);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const fl = t >= REGRAB ? Math.exp(-(t - REGRAB) * 7) : 0;
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${(0.4 * fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }

  const smp = (f) => { const o = []; for (let i = 0; i <= DUR * 20; i++) o.push(+clamp(f(i / 20)).toFixed(3)); return o; };
  const HEAVES = []; for (let n = 0; n < 25; n++) { const ts = n + 0.5; if (!(ts > F_OB + 0.3 && ts < 22.2)) HEAVES.push(ts); }
  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), heaves: HEAVES, egoHeaves: [7.5, 14.3],
    egoDrag: smp((t) => (t > TEASE && t < COLL ? vel(EX, t) / 110 : 0)), teamDrag: smp((t) => (t < F_OB + 0.4 ? -vel(RX, t) / 110 : 0)), obDrag: smp((t) => (t > F_OB + 0.5 && t < 21.0 ? -vel(RX, t) / 90 : 0)),
    fails: { motiv: F_MO, disc: F_DI, obs: F_OB }, falls: { motiv: F_MO + 0.5, disc: F_DI + 0.3, obs: F_OB + 0.55 }, coll: COLL + 0.28, regrab: REGRAB, pushes: PUSHES, pp: PP,
    regrip: 22.0, tease: TEASE, end0: END0, pain0: PAIN0, strug: STRUG0, ...kbSched(),
    moans: [13.0, STRUG0 + 0.35, COLL + 0.15, 19.25, 22.6] };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
