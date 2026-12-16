// Formato curto (beco): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · DUELO NA PAREDE — "QUEM DESISTE PRIMEIRO?", NUM BECO COM NEON =================
  // Capa no 1º quadro (título forte), pedido de comentário no fim (COMENTA "EGO" OU "OBSESSÃO"), loop de 25 s sem cortes secos.
  // Ego e Obsessão de frente um para o outro, encostados nas paredes de um beco, em agachamento isométrico. Motivação e Disciplina
  // já desistiram (sentados no fundo). A Obsessão escorrega até o chão e sobe de novo; o Ego desaba, o neon dele apaga, e ele
  // volta batendo a mão na parede quando o neon acende. A Obsessão cai de novo e sobe para a revanche: o fim emenda no começo.
  const DUR = 25.0, TAU = 2 * Math.PI, TEASE = 1.4, END0 = 23.4;
  const ACCB = [168, 62, 52];
  const KS = ['motiv', 'disc', 'obs', 'ego'];
  const NAMES = { motiv: 'MOTIVAÇÃO', ego: 'EGO', disc: 'DISCIPLINA', obs: 'OBSESSÃO' };
  const WL = 340, WR = 820, MX0 = 580, VP = [580, FLOOR - 230];   // paredes do beco (no plano dos dois) e ponto de fuga
  const HERO = 'ego';   // o mais forte: pernas vermelhas de dor, desaba, volta e não para
  const ptk = (x, y, k) => [VP[0] + (x - VP[0]) * k, VP[1] + (y - VP[1]) * k];   // ponto na profundidade k (1 = plano dos dois)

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

  // ---------- tempos ----------
  const F_OB1 = 9.8, OBUP1 = 11.0, PAIN0 = 12.6, SLIP = 14.6, STRUG0 = 16.8, COLL = 18.2, REGRAB = 18.85, F_OB2 = 20.3, OBUP2 = 21.7, PUSH1 = END0 + 0.15;
  const pain = (t) => (t < TEASE || t > END0 ? 1 : Math.max(1 - smooth(seg(t, TEASE, TEASE + 0.7)), smooth(seg(t, PAIN0, PAIN0 + 1.5))));
  const trem = (t) => (t < TEASE || t > END0 ? 1 : 0.15 + 0.85 * pain(t) * (0.4 + 0.6 * smooth(seg(t, PAIN0 + 1.5, STRUG0 + 0.4))));

  // ---------- poses: agachamento isométrico na parede (de frente para +x; a Obsessão é espelhada no meio do beco) ----------
  function wallSit(x, o = {}) {   // sd: 0 = coxas paralelas ao chão, 1 = escorregou até sentar no chão
    const sd = o.sd ?? 0, hip = [x + 14, FLOOR - 92 + 70 * sd + (o.dy || 0)], kj = o.kj || 0, legs = legsTo(hip, [x + 96 + kj, FLOOR - 12], [x + 88, FLOOR - 12]);
    const knee = [hip[0] + Math.sin(legs.fT) * D.thigh, hip[1] + Math.cos(legs.fT) * D.thigh];
    const hands = o.hands || [[knee[0] - 4, knee[1] - 16], [knee[0] - 14, knee[1] - 12]];
    return { x: hip[0], hipY: hip[1], lean: (o.lean ?? 0.02) + (o.jit || 0), head: o.head ?? 0.06, legs, hands, prefF: o.pref || 'down', prefB: o.pref || 'down' };
  }
  const wallHands = (x, y) => [[x + 4, y], [x + 8, y - 10]];   // palma na parede atrás
  const painHold = (t) => wallSit(WL, { sd: 0.1 + 0.02 * Math.sin(t * 2.6), dy: 2 * Math.sin(t * 61), jit: 0.02 * Math.sin(t * 47), kj: 2.5 * Math.sin(t * 53), head: 0.12 });
  const egoHold = (t) => { const tr = trem(t); return wallSit(WL, { sd: 0.06 + 0.04 * pain(t), dy: (0.6 + 1.6 * tr) * Math.sin(t * 61), jit: 0.025 * tr * Math.sin(t * 47), kj: 2.5 * tr * Math.sin(t * 53), head: 0.08 }); };
  const egoStrug = (t) => { const u = seg(t, STRUG0, COLL); return wallSit(WL, { sd: 0.12 + 0.3 * easeIn(u), dy: 2.6 * Math.sin(t * 57), jit: 0.04 * Math.sin(t * 49), kj: 3.5 * Math.sin(t * 53), head: 0.15 + 0.2 * u }); };
  const egoHold2 = (t) => wallSit(WL, { sd: 0.05, dy: 2.2 * Math.sin(t * 61), jit: 0.03 * Math.sin(t * 47), kj: 3 * Math.sin(t * 53), head: -0.06 });   // depois da volta: queixo para cima
  const obPre = (t) => (t < F_OB1 ? smooth(seg(t, 9.0, F_OB1)) : t > 19.0 && t < F_OB2 ? smooth(seg(t, 19.6, F_OB2)) : 0);
  const obTrem = (t) => Math.max(0.15, t < F_OB1 ? smooth(seg(t, 7.8, 9.4)) : 0, t > OBUP1 && t < F_OB2 ? 0.45 + 0.55 * smooth(seg(t, 18.9, 20.0)) : 0);
  const obHold = (t) => { const tr = obTrem(t); return wallSit(WL, { sd: 0.02 + 0.2 * obPre(t), dy: (0.5 + 2 * tr) * Math.sin(t * 43), jit: 0.02 * tr * Math.sin(t * 39), kj: 2 * tr * Math.sin(t * 51), head: 0.02 }); };
  const sitDown = (head) => (t) => wallSit(WL, { sd: 1, head, dy: 0.8 * Math.sin(t * 9) });
  const climbUp = (t) => wallSit(WL, { sd: 0.5, head: 0.25, dy: 2 * Math.sin(t * 50), kj: 3 * Math.sin(t * 41) });
  const restSt = (t, ph) => wallSit(WL, { sd: 1, head: 0.62 + 0.05 * Math.sin(TAU * t / 2.5 + ph) });   // os que já desistiram, no fundo
  const stateOf = {
    motiv: (t) => restSt(t, 0), disc: (t) => restSt(t, 1.7),
    obs: (t) => seqSt([
      [0, obHold],
      [F_OB1, sitDown(0.5), 0.45, easeIn],
      [OBUP1, climbUp, 0.5],
      [OBUP1 + 0.5, obHold, 0.45],
      [F_OB2, sitDown(0.55), 0.45, easeIn],
      [OBUP2, climbUp, 0.5],
      [OBUP2 + 0.5, (tt) => obHold(tt - DUR), 0.45],
    ], t),
    [HERO]: (t) => seqSt([
      [0, painHold],
      [TEASE, egoHold, 0.4],
      [SLIP, (tt) => wallSit(WL, { sd: 0.38, dy: 2 * Math.sin(tt * 57), jit: 0.03 * Math.sin(tt * 49), head: 0.2, hands: wallHands(WL, FLOOR - 52), pref: 'back' }), 0.14, easeIn],   // escorrega e se segura na parede
      [SLIP + 0.45, egoHold, 0.8],
      [STRUG0, egoStrug, 0.3],
      [COLL, sitDown(0.55), 0.3, easeIn],
      [REGRAB, (tt) => wallSit(WL, { sd: 0.05, dy: 2 * Math.sin(tt * 57), hands: wallHands(WL, FLOOR - 92), pref: 'back', head: -0.1 }), 0.35, easeOut],   // bate a mão na parede e sobe
      [REGRAB + 0.6, egoHold2, 0.45],
      [PUSH1, (tt) => painHold(tt - DUR), 0.55],
    ], t),
  };
  const lightOf = (k, t) => (k === 'motiv' || k === 'disc' ? 0.42 : 1);
  const DEEP = { motiv: 0.42, disc: 0.5 };   // profundidade dos dois que desistiram
  const PUSHES = [REGRAB + 0.9, REGRAB + 2.2, REGRAB + 3.6];
  const IMPACTS = [[F_OB1 + 0.45, 0.9], [SLIP + 0.12, 0.7], [COLL + 0.3, 1.0], [REGRAB + 0.05, 1.6], [F_OB2 + 0.45, 0.9]];

  // ---------- câmera: transições suaves, sem trocar de lado ----------
  const F0 = { cx: 580, cy: FLOOR - 205, s: 1.42, r: 0, fx: 1 };   // capa: os dois de frente, o beco sumindo no fundo
  const SH = [
    [0.0, F0, 0],
    [TEASE, { cx: 420, cy: FLOOR - 120, s: 2.4, r: -0.06, fx: 1 }, 0.7],
    [2.7, { cx: 755, cy: FLOOR - 190, s: 2.3, r: 0.05, fx: 1 }, 0.6],
    [4.1, { cx: 580, cy: FLOOR - 60, s: 1.75, r: 0, fx: 1 }, 0.6],
    [5.6, { cx: 580, cy: FLOOR - 330, s: 0.95, r: 0, fx: 1 }, 0.7],
    [7.0, { cx: 410, cy: FLOOR - 150, s: 2.6, r: 0.05, fx: 1 }, 0.55],
    [8.6, { cx: 745, cy: FLOOR - 150, s: 2.0, r: -0.05, fx: 1 }, 0.5],
    [F_OB1, { cx: 760, cy: FLOOR - 100, s: 2.3, r: 0.07, fx: 1 }, 0.35],
    [OBUP1 - 0.1, { cx: 580, cy: FLOOR - 170, s: 1.5, r: -0.05, fx: 1 }, 0.6],
    [12.4, { cx: 420, cy: FLOOR - 100, s: 2.5, r: 0.06, fx: 1 }, 0.55],
    [SLIP - 0.3, { cx: 400, cy: FLOOR - 170, s: 2.0, r: -0.04, fx: 1 }, 0.4],
    [15.4, { cx: 580, cy: FLOOR - 230, s: 1.25, r: 0.03, fx: 1 }, 0.6],
    [16.6, { cx: 410, cy: FLOOR - 150, s: 2.5, r: -0.07, fx: 1 }, 0.5],
    [17.5, { cx: 760, cy: FLOOR - 180, s: 2.3, r: 0.05, fx: 1 }, 0.4],
    [COLL, { cx: 420, cy: FLOOR - 80, s: 2.6, r: 0.08, fx: 1 }, 0.22],
    [REGRAB, { cx: 430, cy: FLOOR - 200, s: 1.6, r: -0.03, fx: 1 }, 0.38],
    [19.6, { cx: 580, cy: FLOOR - 190, s: 1.45, r: 0, fx: 1 }, 0.55],
    [20.6, { cx: 760, cy: FLOOR - 100, s: 2.2, r: 0.06, fx: 1 }, 0.45],
    [21.25, { cx: 410, cy: FLOOR - 160, s: 2.2, r: -0.05, fx: 1 }, 0.45],
    [21.7, { cx: 590, cy: FLOOR + 15, s: 1.45, r: 0.02, fx: 1 }, 0.5],   // durante o teclado: os dois inteiros entre o texto e o teclado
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
  function camAt(t) {
    const C = camBase(t); let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const k = a * Math.exp(-dd * 9); ox += 15 * k * Math.sin(dd * 70); oy += 12 * k * Math.cos(dd * 83); } }
    for (const ts of PUSHES) { const dd = t - ts; if (dd >= 0 && dd < 0.3) C.s *= 1 + 0.01 * Math.exp(-dd * 14); }
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];

  // ---------- cenário: beco em perspectiva (um ponto de fuga), placas de neon sem texto, vapor no bueiro, poças ----------
  const KFAR = 0.12, KNEAR = 4, TOPY = FLOOR - 1500;
  const egoNeon = (t) => { if (t >= COLL + 0.12 && t < REGRAB) return 0.03; if (t >= REGRAB) return 1 + 0.6 * Math.exp(-(t - REGRAB) * 5);
    for (const [a, b] of [[5.3, 5.42], [5.5, 5.56], [14.62, 14.7], [16.9, 16.98], [17.4, 17.5], [17.9, 18.05]]) if (t >= a && t < b) return 0.15; return 1; };
  const obNeon = (t) => { for (const [a, b] of [[12.1, 12.2], [12.26, 12.3], [21.0, 21.08]]) if (t >= a && t < b) return 0.2; return 1; };
  function poly(c, pts, fill) { c.fillStyle = fill; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts) c.lineTo(p[0], p[1]); c.closePath(); c.fill(); }
  function line(c, a, b, w, col) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
  function neonSign(c, X, inten) {   // placa de neon (moldura + barra), na parede X
    const P = [ptk(X, FLOOR - 560, 1.25), ptk(X, FLOOR - 560, 0.9), ptk(X, FLOOR - 420, 0.9), ptk(X, FLOOR - 420, 1.25)], B = [ptk(X, FLOOR - 490, 1.17), ptk(X, FLOOR - 490, 0.98)];
    const path = () => { c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (const p of P) c.lineTo(p[0], p[1]); c.closePath(); c.moveTo(B[0][0], B[0][1]); c.lineTo(B[1][0], B[1][1]); };
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    c.strokeStyle = '#2a2b31'; c.lineWidth = 13; path(); c.stroke();
    const a = clamp(inten, 0, 1.6);
    if (a > 0.05) { c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(14px)'; c.globalAlpha = 0.55 * Math.min(1, a); c.strokeStyle = 'rgba(236,240,250,1)'; c.lineWidth = 26; path(); c.stroke(); c.restore(); }
    c.strokeStyle = a > 0.05 ? `rgba(248,250,255,${(0.35 + 0.65 * Math.min(1, a)).toFixed(3)})` : '#3a3b42'; c.lineWidth = 6; path(); c.stroke();
    c.restore();
    if (a > 0.05) { const L0 = ptk(X, FLOOR - 300, 1.05); c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(L0[0], L0[1], 0, L0[0], L0[1], 420); g.addColorStop(0, `rgba(232,236,246,${(0.13 * a).toFixed(3)})`); g.addColorStop(1, 'rgba(232,236,246,0)'); c.fillStyle = g; c.fillRect(L0[0] - 420, L0[1] - 420, 840, 840); c.restore(); }
  }
  const PUDDLES = [[470, 0.86], [700, 0.95], [585, 0.46], [520, 1.3], [660, 0.62]];
  function drawAlley(c, t) {
    c.fillStyle = '#0b0c11'; c.fillRect(-2600, TOPY - 3000, 6400, 7000);   // céu
    const e0 = ptk(WL, FLOOR, KFAR), e1 = ptk(WR, TOPY, KFAR);   // fim do beco: rua com neblina e poste
    const eg = c.createLinearGradient(0, e1[1], 0, e0[1]); eg.addColorStop(0, '#1d1f25'); eg.addColorStop(0.6, '#5e6068'); eg.addColorStop(1, '#a6a8ae'); c.fillStyle = eg; c.fillRect(e0[0], e1[1], e1[0] - e0[0], e0[1] - e1[1]);
    c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(30px)'; c.fillStyle = 'rgba(222,224,232,0.3)'; c.beginPath(); c.ellipse(VP[0], e0[1] - 40, 130, 110, 0, 0, TAU); c.fill(); c.restore();
    const gl = c.createLinearGradient(ptk(WL, FLOOR, KNEAR)[0], 0, e0[0], 0); gl.addColorStop(0, '#101115'); gl.addColorStop(0.45, '#1a1b21'); gl.addColorStop(1, '#34363e');
    const gr = c.createLinearGradient(ptk(WR, FLOOR, KNEAR)[0], 0, e1[0], 0); gr.addColorStop(0, '#101115'); gr.addColorStop(0.45, '#1b1c22'); gr.addColorStop(1, '#35373f');
    poly(c, [ptk(WL, FLOOR, KNEAR), ptk(WL, FLOOR, KFAR), ptk(WL, TOPY, KFAR), ptk(WL, TOPY, KNEAR)], gl);
    poly(c, [ptk(WR, FLOOR, KNEAR), ptk(WR, FLOOR, KFAR), ptk(WR, TOPY, KFAR), ptk(WR, TOPY, KNEAR)], gr);
    const fg = c.createLinearGradient(0, VP[1], 0, FLOOR + 600); fg.addColorStop(0, '#4a4c54'); fg.addColorStop(0.25, '#23242a'); fg.addColorStop(1, '#0b0b0e'); poly(c, [ptk(WL, FLOOR, KNEAR), ptk(WR, FLOOR, KNEAR), ptk(WR, FLOOR, KFAR), ptk(WL, FLOOR, KFAR)], fg);
    c.lineCap = 'butt';
    for (const X of [WL, WR]) {
      for (let y = FLOOR - 28; y > TOPY; y -= 34) line(c, ptk(X, y, 2.4), ptk(X, y, KFAR), 2, 'rgba(0,0,0,0.28)');   // fiadas de tijolo
      for (const k of [1.7, 0.86, 0.5, 0.31]) line(c, ptk(X, FLOOR, k), ptk(X, TOPY, k), 5 * k + 1, 'rgba(0,0,0,0.35)');   // emendas dos prédios
    }
    poly(c, [ptk(WL, FLOOR, 0.62), ptk(WL, FLOOR, 0.52), ptk(WL, FLOOR - 260, 0.52), ptk(WL, FLOOR - 260, 0.62)], '#09090c');   // porta
    const lp = ptk(WL, FLOOR - 300, 0.57); c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(10px)'; c.fillStyle = 'rgba(230,226,214,0.35)'; c.beginPath(); c.arc(lp[0] + 6, lp[1], 16, 0, TAU); c.fill(); c.restore(); disc(c, [lp[0] + 4, lp[1]], 4, '#f0ece0');
    poly(c, [ptk(WR, FLOOR - 640, 0.78), ptk(WR, FLOOR - 640, 0.64), ptk(WR, FLOOR - 520, 0.64), ptk(WR, FLOOR - 520, 0.78)], '#22232a');   // ar-condicionado
    for (let i = 1; i < 5; i++) { const y = FLOOR - 640 + i * 24; line(c, ptk(WR, y, 0.77), ptk(WR, y, 0.65), 2, 'rgba(0,0,0,0.5)'); }
    const pp = [ptk(WL + 12, FLOOR, 0.92), ptk(WL + 12, TOPY, 0.92)]; line(c, pp[0], pp[1], 9, '#202127');   // cano
    const D0 = 0.4, D1 = 0.3, dw = 95, dh = 140;   // caçamba no fundo, encostada na parede direita
    poly(c, [ptk(WR - dw, FLOOR, D0), ptk(WR - dw, FLOOR, D1), ptk(WR - dw, FLOOR - dh, D1), ptk(WR - dw, FLOOR - dh, D0)], '#1c1d22');
    poly(c, [ptk(WR - dw, FLOOR - dh, D0), ptk(WR, FLOOR - dh, D0), ptk(WR, FLOOR - dh, D1), ptk(WR - dw, FLOOR - dh, D1)], '#26272d');
    poly(c, [ptk(WR - dw, FLOOR, D0), ptk(WR, FLOOR, D0), ptk(WR, FLOOR - dh, D0), ptk(WR - dw, FLOOR - dh, D0)], '#141519');
    for (const [x, k] of PUDDLES) {   // poças refletindo o neon
      const p = ptk(x, FLOOR, k); c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(p[0], p[1], 70 * k, 9 * k, 0, 0, TAU); c.fill();
      const a = 0.1 + 0.12 * Math.min(1, x < MX0 ? egoNeon(t) : obNeon(t)); c.fillStyle = `rgba(226,230,240,${a.toFixed(3)})`; c.beginPath(); c.ellipse(p[0] + (x < MX0 ? -12 : 12) * k, p[1], 30 * k, 3.5 * k, 0, 0, TAU); c.fill();
    }
    const gp = ptk(MX0, FLOOR, 0.66); c.fillStyle = '#0a0a0c'; c.beginPath(); c.ellipse(gp[0], gp[1], 46, 7, 0, 0, TAU); c.fill();   // bueiro
    c.strokeStyle = 'rgba(120,122,130,0.5)'; c.lineWidth = 2; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(gp[0] + i * 12, gp[1] - 6); c.lineTo(gp[0] + i * 12, gp[1] + 6); c.stroke(); }
  }
  function drawSteam(c, t) {   // vapor do bueiro (período de 2,5 s: fecha o loop)
    const gp = ptk(MX0, FLOOR, 0.66); c.save(); c.filter = 'blur(14px)';
    for (let i = 0; i < 6; i++) { const ph = (t / 2.5 + i / 6) % 1, y = gp[1] - 30 - 330 * ph, x = gp[0] + 30 * Math.sin(ph * 5 + i), r = 26 + 70 * ph; c.globalAlpha = 0.16 * Math.sin(Math.PI * ph); c.fillStyle = '#d2d4da'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    c.restore();
  }
  function drip(c, t) {   // gota caindo do cano numa poça (período de 1,25 s)
    const ph = (t % 1.25) / 1.25, top = ptk(WL + 12, FLOOR - 720, 0.92), bot = ptk(WL + 12, FLOOR, 0.92);
    if (ph < 0.45) { const u = ph / 0.45, y = lerp(top[1], bot[1], u * u); disc(c, [top[0] + 4, y], 4, 'rgba(220,226,236,0.8)'); }
    else if (ph < 0.75) { const u = (ph - 0.45) / 0.3; c.strokeStyle = `rgba(220,226,236,${(0.6 * (1 - u)).toFixed(3)})`; c.lineWidth = 2; c.beginPath(); c.ellipse(bot[0] + 4, bot[1], 6 + 26 * u, 2 + 4 * u, 0, 0, TAU); c.stroke(); }
  }
  const SWEAT = { ego: [3.1, 7.25, 10.5, 13.4, 15.9, 21.3], obs: [5.1, 8.9, 19.9] };
  function sweat(c, k, t, R) {   // gotas de suor pingando do queixo
    for (const t0 of SWEAT[k]) { const a = t - t0; if (a < 0 || a > 0.75) continue; const ch = [R.head[0] + 20, R.head[1] + 26];
      if (a < 0.42) { const u = a / 0.42, y = lerp(ch[1], FLOOR - 4, u * u); c.fillStyle = 'rgba(214,226,240,0.95)'; c.beginPath(); c.moveTo(ch[0], y - 11); c.quadraticCurveTo(ch[0] + 6, y, ch[0], y + 5); c.quadraticCurveTo(ch[0] - 6, y, ch[0], y - 11); c.fill(); }
      else { const u = (a - 0.42) / 0.33; c.strokeStyle = `rgba(214,226,240,${(0.7 * (1 - u)).toFixed(3)})`; c.lineWidth = 2; c.beginPath(); c.ellipse(ch[0], FLOOR - 4, 6 + 22 * u, 2 + 3 * u, 0, 0, TAU); c.stroke(); } }
  }
  const textOn = () => 0;
  function label(c, k, t, M, C, R) {   // o nome segue a cabeça
    const deep = DEEP[k] || 0, red = k === HERO && (t < TEASE || t > REGRAB) ? 1 : 0;
    let hp = [R.head[0], R.head[1] - 92]; if (k === 'obs' || k === 'disc') hp = [2 * MX0 - hp[0], hp[1]]; if (deep) { const h0 = k === 'disc' ? [2 * MX0 - R.head[0], R.head[1]] : R.head; hp = ptk(h0[0], h0[1] - 120, deep); }
    const p = proj(M, hp), hide = Math.max(textOn(t), 1 - smooth(seg(p[1], 330, 420)));
    if (hide > 0.99) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (deep ? 0.4 : 1) * (1 - hide); c.font = `700 ${Math.round(clamp(14 * C.s * (deep ? 0.7 : 1), deep ? 16 : 20, 34))}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], p[0], p[1]); c.fillStyle = red ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], p[0], p[1]); c.restore();
  }
  function drawChar(c, k, t, st, R) {
    const deep = DEEP[k] || 0, mir = k === 'obs' || k === 'disc';
    c.save();
    if (deep) { c.translate(VP[0], VP[1]); c.scale(deep, deep); c.translate(-VP[0], -VP[1]); }
    if (mir) { c.translate(2 * MX0, 0); c.scale(-1, 1); }
    c.save(); c.translate(st.x + 40, FLOOR + 3); c.scale(1, 0.14); const sg = c.createRadialGradient(0, 0, 0, 0, 0, 160); sg.addColorStop(0, 'rgba(0,0,0,0.55)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.beginPath(); c.arc(0, 0, 160, 0, TAU); c.fill(); c.restore();
    let light = lightOf(k, t); if (k === HERO) light = clamp(0.45 + 0.55 * Math.min(1, egoNeon(t))); if (k === 'obs') light = clamp(0.6 + 0.4 * obNeon(t));
    const o = { part: 'legs' }; if (k === HERO) o.red = pain(t);
    drawSide(c, R, light, o);
    if (k === HERO && o.red > 0.4) {   // tracinhos de dor nos joelhos
      const evs = [0.3, PAIN0 + 0.6, SLIP + 0.1, STRUG0 + 0.5, 17.6, COLL, REGRAB + 0.2, ...PUSHES, DUR - 0.6]; let sd = 9; for (const e of evs) if (t >= e) sd = t - e;
      if (sd < 0.34) { const u = sd / 0.34; c.save(); c.strokeStyle = rgb(ACC, 1, 1 - u); c.lineWidth = 6; c.lineCap = 'round';
        for (const [E, a0] of [[R.legF[1], -1.6], [R.legB[1], -2.2]]) for (let i = -1; i <= 1; i++) { const an = a0 + i * 0.45, r0 = 30 + 16 * easeOut(u), r1 = r0 + 18; c.beginPath(); c.moveTo(E[0] + Math.cos(an) * r0, E[1] + Math.sin(an) * r0); c.lineTo(E[0] + Math.cos(an) * r1, E[1] + Math.sin(an) * r1); c.stroke(); }
        c.restore(); }
    }
    if (k === HERO || k === 'obs') sweat(c, k, t, R);
    c.restore();
  }
  function drawWorld(c, t, C, M) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawAlley(c, t);
    const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](t); R[k] = rigP(S[k]); }
    drawChar(c, 'motiv', t, S.motiv, R.motiv); drawChar(c, 'disc', t, S.disc, R.disc);
    drawSteam(c, t); drip(c, t);
    neonSign(c, WL, egoNeon(t)); neonSign(c, WR, obNeon(t));
    if (t > REGRAB || t < TEASE + 0.6) { const al = t < TEASE + 0.6 ? 1 - smooth(seg(t, TEASE, TEASE + 0.6)) : 1; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = al; const g = c.createRadialGradient(WL + 70, FLOOR - 120, 0, WL + 70, FLOOR - 120, 330); g.addColorStop(0, 'rgba(214,80,66,0.22)'); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(WL - 300, FLOOR - 460, 700, 700); c.restore(); }
    if (t >= COLL + 0.12 && t < REGRAB) { c.save(); c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.moveTo(ptk(WL, TOPY, 2)[0], ptk(WL, TOPY, 2)[1]); c.lineTo(MX0 - 20, TOPY); c.lineTo(MX0 - 20, FLOOR + 800); c.lineTo(-1200, FLOOR + 800); c.closePath(); c.fill(); c.restore(); }   // o lado do Ego no escuro
    drawChar(c, 'obs', t, S.obs, R.obs); drawChar(c, HERO, t, S[HERO], R[HERO]);
    return { S, R };
  }

  // ---------- textos (HTML): título na capa e pedido de comentário no fim ----------
  const $ = (id) => document.getElementById(id);
  const pop = (t, t0) => (t < t0 ? 0 : 1 + 0.3 * Math.exp(-(t - t0) * 12) * Math.cos((t - t0) * 26));
  function setT(id, vis, sc) { const el = $(id); if (!el) return; el.style.opacity = String(clamp(vis)); el.style.transform = `translateX(-50%) scale(${sc.toFixed(3)})`; }
  function renderText(t) { kbRender(t); }   // fim com teclado (teclado.js)


  function renderAt(t) {
    t = clamp(t, 0, DUR - 1e-4);
    const C = camAt(t), M = matOf(C), P = camAt(Math.max(0, t - 1 / 30)), MP = matOf(P);
    const q = [C.cx, C.cy], d1 = proj(M, q), d0 = proj(MP, q), sp = Math.hypot(d1[0] - d0[0], d1[1] - d0[1]) + 900 * Math.abs(Math.log(C.s / P.s));
    const blur = t < 0.04 ? 0 : clamp((sp - 24) * 0.045, 0, 4.5);
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.fillStyle = '#060607'; lc.fillRect(0, 0, W, H);
    const { R } = drawWorld(lc, t, C, M);
    const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
    if (blur > 0.6) { c.save(); c.filter = `blur(${blur.toFixed(1)}px)`; c.drawImage(layer, 0, 0); c.restore(); } else c.drawImage(layer, 0, 0);
    for (const k of KS) label(c, k, t, M, C, R[k]);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const fl = t >= REGRAB ? Math.exp(-(t - REGRAB) * 7) : 0;   // o neon acende de uma vez
    if (fl > 0.01) { c.fillStyle = `rgba(246,248,255,${(0.42 * fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 780); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 780); }
    renderText(t);
  }

  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), obFalls: [F_OB1, F_OB2], obUps: [OBUP1, OBUP2], slip: SLIP, coll: COLL, regrab: REGRAB, pushes: PUSHES,
    sweat: SWEAT, flick: [5.3, 5.5, 12.1, 12.26, 14.62, 16.9, 17.4, 17.9, 21.0], neonOff: COLL + 0.12, tease: TEASE, end0: END0, pain0: PAIN0, strug: STRUG0, ...kbSched(),
    moans: [13.0, SLIP + 0.05, STRUG0 + 0.35, COLL + 0.15, REGRAB + 0.1, 22.9] };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
