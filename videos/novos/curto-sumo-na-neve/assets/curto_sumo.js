// Formato curto (sumo): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  const KDUR = +((document.getElementById('root') || {}).dataset || {}).duration || 25;   // duração do vídeo (data-duration do HTML)
  const KC0 = KDUR - 3.4, KUP = KC0 + 0.1, KUPD = 0.38, KEY0 = KC0 + 0.7, KDT = KBW.length <= 3 ? 0.27 : 0.23;
  const KEYS = Array.from(KBW, (_, i) => +(KEY0 + i * KDT).toFixed(3)), KSEND = +(KEYS[KEYS.length - 1] + 0.33).toFixed(3);
  const KFLY = KSEND + 0.05, KFLYD = 0.45, KDN = KSEND + 0.12, KDND = 0.36, KOUT = KDUR - 0.55, KOUTD = 0.37;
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
  // ================= CURTO · SUMÔ NA NEVE, NUMA CLAREIRA DE PINHEIROS À NOITE — COMEÇA PELO FIM E REBOBINA (35 s, papéis invertidos) =================
  // Sem frase no começo; o único texto é o pedido de comentário com teclado no fim. Loop: o último quadro é igual ao 1º.
  // Estrutura (diferente dos outros): o vídeo começa no meio da FINAL e rebobina.
  //  - 0 s (capa): Ego × Obsessão travados no meio do ringue, ombro com ombro. 0,3 s: o tranco; 1,0 s: o Ego a empurra até perto da beira.
  //  - 1,2–2,0 s: a fita rebobina (tudo corre para trás, a neve sobe) até o começo do torneio;
  //  - semifinal 1 (2–8 s): Motivação × Ego. Ela explode e leva o Ego até a beira, solta para comemorar antes da hora e ele a joga para fora;
  //  - semifinal 2 (9–14,6 s): Disciplina × Obsessão. A Disciplina empurra firme e sem pressa; a Obsessão se abaixa e vira no fim;
  //  - final (16–29,4 s): repete o começo, ela devolve, o Ego trapaceia (joga neve na cara dela) e a leva até a beira; ela cai num joelho,
  //    a luz falha. A SALVAÇÃO: o calcanhar dela encontra o tronco da borda do ringue, ela finca o pé ali e empurra o Ego até fora.
  //  - Fim: a Motivação pula, a Disciplina aplaude, o Ego volta e os dois travam de novo no meio: o fim emenda no começo.
  const DUR = 35.0, TAU = 2 * Math.PI;
  const ACCB = [168, 62, 52];
  const KS = ['dis', 'mot', 'obs', 'ego'];
  const NAMES = { ego: 'EGO', obs: 'OBSESSÃO', mot: 'MOTIVAÇÃO', dis: 'DISCIPLINA' };
  const HERO = 'obs';   // papéis invertidos (16/12): a Obsessão sempre sai por cima; o vermelho de dor é só dela
  const CX = 540, HD = 160, RG = 340, BL0 = CX - RG, BL1 = CX + RG;   // meio do ringue, quadril até o ponto de contato, meia largura do ringue, bordas (troncos)
  const SPOT = { dis: 120, mot: 1000 };   // onde Disciplina e Motivação assistem na final (e na capa)
  // ---------- boneco de lado ----------
  function drawSide(c, R, light, o = {}) {
    const f = rgb(mixC(DARK, WHITE, light)), b = rgb(mixC(DARKB, BACK, light)), ra = o.red || 0;
    const fR = ra > 0.001 ? rgb(mixC(mixC(DARK, WHITE, light), mixC(DARK, ACC, light), ra)) : f;
    const bR = ra > 0.001 ? rgb(mixC(mixC(DARKB, BACK, light), mixC(DARKB, ACCB, light), ra)) : b;
    if (light > 0.5) { c.save(); c.globalAlpha = 0.5 * (light - 0.5) * 2; c.filter = 'blur(8px)'; for (const L of [R.legB, R.armB, R.legF, R.armF, [R.hip, R.sh]]) strokePts(c, L, D.limb + 14, 'rgb(214,212,206)'); disc(c, R.head, D.headR + 9, 'rgb(214,212,206)'); c.restore(); }
    if (ra > 0.3) { c.save(); c.globalAlpha = 0.45 * ra; c.filter = 'blur(10px)'; for (const L of [R.armB, R.armF, R.legB, R.legF]) strokePts(c, L, D.limb + 20, rgb(ACC)); c.restore(); }
    limb(c, R.legB, D.limb, bR); limb(c, R.armB, D.limb, bR);
    strokePts(c, [R.hip, R.sh], D.torsoW + 2 * D.ol, OUT); strokePts(c, R.legF, D.limb + 2 * D.ol, OUT);
    strokePts(c, [R.hip, R.sh], D.torsoW, f); strokePts(c, R.legF, D.limb, fR);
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
    face: u < 0.5 ? (A.face || 1) : (B.face || 1) });
  function seqSt(keys, t) {
    let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const cur = keys[i][1](t); if (i === 0) return cur;
    const t1 = keys[i][0], dur = keys[i][2] || 0.3, ease = keys[i][3] || easeInOut, u = ease(seg(t, t1, t1 + dur));
    return u >= 1 ? cur : mixP(keys[i - 1][1](t1), cur, u);
  }
  const span = (t, a0, a1, b0, b1) => smooth(seg(t, a0, a1)) * (1 - smooth(seg(t, b0, b1)));

  // ---------- a disputa: ponto de contato X (X > meio = quem está à esquerda ganhando) ----------
  const W1 = TAU * 300 / DUR, W2 = TAU * 175 / DUR, W3 = TAU * 410 / DUR;   // tremores com ciclos inteiros (loop)
  const RW0 = 1.2, RW1 = 2.0, FIN = 16.0;   // rebobinar: de FIN + RW0 (na final) volta até RW1 (o começo do torneio)
  const SL1 = 7.9, SL2 = 14.6, FLICK = 20.45, SAVE = 24.55, BOOM = 25.0, SLAM = 29.4, LET = 30.0, UP0 = 31.6, GRIP = 33.85, END0 = 33.9;
  const OPEN = [[0, 0, 's'], [0.22, -6, 's'], [0.42, 30, 'o'], [0.75, 24, 's'], [1.0, 62, 'o'], [1.2, 64, 's']];   // o começo da final (e da capa)
  const XK = [...OPEN,
    [RW1, 0, 's'], [2.15, 4, 's'], [2.45, -45, 'o'], [2.9, -62, 'o'], [3.5, -70, 's'], [4.1, -66, 's'], [4.9, -66, 's'], [5.2, -10, 'o'], [5.6, 15, 'o'], [6.3, 30, 's'], [6.8, 22, 's'], [7.3, 55, 'o'], [7.85, 72, 's'], [SL1, 74, 's'],
    [9.3, 0, 's'], [9.55, 6, 's'], [12.0, 58, 'l'], [12.4, 62, 's'], [12.9, 60, 's'], [13.5, 30, 'l'], [14.1, -35, 'l'], [14.55, -80, 'o'], [SL2, -80, 's'],
    ...OPEN.map(([a, b, c]) => [FIN + a, b, c]),
    [17.8, 60, 's'], [18.3, 30, 'o'], [18.9, 0, 's'], [19.4, -50, 'o'], [19.9, -58, 's'], [20.35, -52, 's'], [20.6, -30, 'o'], [21.0, 25, 'o'], [21.6, 45, 'o'], [22.2, 55, 's'],
    [24.5, 75, 'l'], [SAVE, 77, 's'], [BOOM, 76, 's'], [25.35, 35, 'o'], [25.9, 20, 's'], [26.5, -20, 'o'], [27.1, -14, 's'], [27.7, -50, 'o'], [28.6, -62, 's'], [29.2, -70, 'l'], [SLAM, -74, 's'],
    [GRIP, 0, 's'], [DUR, 0, 's'],
  ];
  const IMPACTS = [[0.30, 1.2], [1.0, 1.1], [2.15, 1.0], [2.9, 0.7], [5.2, 0.9], [7.3, 0.7], [SL1, 1.2], [9.55, 0.6], [13.5, 0.6], [SL2, 1.0],
    [FIN + 0.3, 1.0], [FIN + 1.0, 0.9], [18.3, 0.7], [19.4, 0.8], [FLICK, 0.8], [21.0, 0.8], [SAVE, 0.9], [BOOM, 1.7], [26.5, 0.7], [27.7, 0.8], [SLAM, 1.8]];
  const xRaw = (t) => {
    let i = 0; while (i < XK.length - 2 && t >= XK[i + 1][0]) i++;
    const [a, va] = XK[i], [b, vb, e] = XK[i + 1], u = clamp((t - a) / (b - a)), k = e === 'o' ? 1 - Math.pow(1 - u, 4) : e === 'l' ? u : smooth(u);
    return 0.85 * lerp(va, vb, k);
  };
  const Xof = (t) => CX + xRaw(t) + 2.2 * Math.sin(W1 * t) + 1.4 * Math.sin(W2 * t + 1.3);
  const jitOf = (t, ph) => Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph);
  const cheer = (t) => span(t, 4.15, 4.35, 4.85, 5.05);       // a Motivação solta para comemorar antes da hora
  const sag = (t) => span(t, 22.2, 22.8, 25.0, 25.25);        // a Obsessão cai num joelho na beira
  const flinch = (t) => span(t, FLICK, FLICK + 0.08, 20.95, 21.35);   // a neve na cara
  const scoop = (t) => span(t, 20.0, 20.22, 20.3, 20.4), flick = (t) => span(t, 20.3, FLICK, 20.6, 20.85);   // o Ego pega neve e joga
  let PM = 1;   // multiplicador do vermelho (some no começo do rebobinar)
  const pain = (t) => {   // o vermelho cresce aos poucos: branca na capa, pico quando ela está quase perdendo, some depois da vitória
    if (t < RW0 + 0.01) return 0;
    const up = 0.3 * smooth(seg(t, 9.5, 14.6)) + 0.25 * smooth(seg(t, 16.0, 19.0)) + 0.45 * smooth(seg(t, 20.4, SAVE));
    return clamp(up * (1 - smooth(seg(t, 30.4, 33.6)))) * PM;
  };

  // ---------- poses (de frente para +x; face -1 espelha em volta do quadril) ----------
  function pushSt(X, side, o = {}) {   // travado no outro, ombro com ombro; side 1 = à esquerda (olha para +x), -1 = à direita
    const hx = X - side * HD, lead = clamp(side * (X - CX) / 60, -1, 1), sg = o.sag || 0, fl = o.flinch || 0, j = o.jit || 0;
    const lean = 0.84 + 0.1 * lead + 0.012 * j - 0.32 * fl + 0.1 * sg, hipY = FLOOR - 124 + 38 * sg + 1.5 * j;
    const sh = [hx + 100 * Math.sin(lean), hipY - 100 * Math.cos(lean)];
    let hf = [hx + HD + 30, sh[1] + 4], hb = [hx + HD + 8, sh[1] + 42];
    if (o.scoop) hb = P2(hb, [hx + 60, FLOOR - 16], o.scoop);
    if (o.flick) hb = P2(hb, [hx + HD + 24, sh[1] - 70], o.flick);
    const st = { x: hx, hipY, lean, head: 0.08 - 0.1 * lead + 0.03 * j - 0.5 * fl + 0.5 * sg, legs: legsTo([hx, hipY], [hx + 30 - 34 * sg, FLOOR - 12], [hx - 116 - 8 * sg, FLOOR - 12]),
      hands: [hf, hb], prefF: 'down', prefB: 'down', face: side };
    if (o.cheer) return mixP(st, armsUp(hx + 20, side), o.cheer);
    return st;
  }
  const standSt = (x, o = {}) => { const hip = [x, FLOOR - 160 + (o.dy || 0)]; return { x, hipY: hip[1], lean: o.lean ?? 0.08, head: o.head ?? -0.05,
    legs: legsTo(hip, [x + 22, FLOOR - 12], [x - 30, FLOOR - 12]), hands: o.hands ? o.hands(hip[1]) : [[x + 22, hip[1] + 62], [x + 2, hip[1] + 64]], prefF: 'down', prefB: 'down', face: o.face || 1 }; };
  const stumbleAt = (x, face) => { const hip = [x, FLOOR - 105]; return { x: hip[0], hipY: hip[1], lean: -0.38, head: -0.25, legs: legsTo(hip, [x + 50, FLOOR - 12], [x - 65, FLOOR - 12]),
    hands: [[x + 25, FLOOR - 120], [x - 105, FLOOR - 205]], prefF: 'down', prefB: 'down', face }; };
  const floorSitAt = (x, face, o = {}) => { const hip = [x, FLOOR - 24]; return { x: hip[0], hipY: hip[1], lean: -0.3 + (o.lean || 0), head: o.head ?? 0.15, legs: legsTo(hip, [x + 130, FLOOR - 12], [x + 80, FLOOR - 12]),
    hands: [[x + 50, FLOOR - 80], [x - 55, FLOOR - 12]], prefF: 'down', prefB: 'back', face }; };
  const crouchAt = (x, face) => { const hip = [x, FLOOR - 96]; return { x: hip[0], hipY: hip[1], lean: 0.5, head: 0.1, legs: legsTo(hip, [x + 54, FLOOR - 12], [x - 33, FLOOR - 12]),
    hands: [[x + 52, FLOOR - 82], [x + 22, FLOOR - 70]], prefF: 'down', prefB: 'down', face }; };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);          // ~0,9 s, ciclos inteiros (loop)
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));      // pulinhos da Motivação (~0,45 s)
  const walkSt = (x0, x1, t0, t1, o = {}) => (t) => {
    const e = easeInOut(seg(t, t0, t1)), x = lerp(x0, x1, e), ph = TAU * Math.abs(x - x0) / (o.stride || 170), s = Math.sin(ph);
    const hipY = FLOOR - 160 + 6 * Math.abs(s), hip = [x, hipY];
    return { x, hipY, lean: o.lean ?? 0.12, head: o.head ?? -0.05, legs: legsTo(hip, [x + 38 * s, FLOOR - 12 - 16 * Math.max(0, Math.cos(ph))], [x - 38 * s, FLOOR - 12 - 16 * Math.max(0, -Math.cos(ph))]),
      hands: [[x - 30 * s + 6, hipY + 60], [x + 30 * s + 6, hipY + 60]], prefF: 'down', prefB: 'down', face: x1 >= x0 ? 1 : -1 };
  };
  const armsUp = (x, face, o = {}) => standSt(x, { face, lean: -0.04, head: -0.3, dy: o.dy || 0, hands: (y) => [[x + 34, y - 205 + (o.pump || 0)], [x - 6, y - 198]] });
  const crossSt = (x, face, t) => standSt(x, { face, lean: 0.02, head: -0.02, dy: 1.5 * breathe(t), hands: (y) => [[x + 32, y - 64], [x + 24, y - 58]] });
  const palmsSt = (x, face) => standSt(x, { face, lean: -0.06, head: 0.12, hands: (y) => [[x + 50, y - 34], [x + 34, y - 30]] });
  const clapSt = (x, face, t) => { const k = Math.abs(Math.sin(TAU * t / 0.8)); return standSt(x, { face, lean: 0.05, head: -0.05, hands: (y) => [[x + 44, y - 62], [x + 44 - 26 * k, y - 60 + 18 * k]] }); };
  const bounceSt = (x, face, t) => { const b = hop(t); return standSt(x, { face, lean: 0.14, head: -0.08, dy: -8 * b, hands: (y) => [[x + 42, y - 66 + 6 * breathe(t)], [x + 28, y - 58]] }); };
  const headSt = (x, face, t) => standSt(x, { face, lean: 0.16, head: 0.3, dy: 2 * breathe(t), hands: (y) => [[x + 22, y - 152], [x - 6, y - 146]] });   // mãos na cabeça
  const waitSt = (x, face, t) => standSt(x, { face, lean: 0.17, head: 0.0, dy: 3 * breathe(t), hands: (y) => [[x + 18, y + 56], [x + 6, y + 60]] });
  const breathSt = (x, face, t) => standSt(x, { face, lean: 0.22, head: 0.25, dy: 4 * breathe(t), hands: (y) => [[x + 30, y + 70], [x + 14, y + 72]] });

  // quem está travado em cada momento
  const PH = { ego: 0, obs: 1.7, mot: 2.3, dis: 3.1 };
  const lockOpt = (k, t) => {
    const o = { jit: jitOf(t, PH[k]) };
    if (k === 'dis') o.jit *= 0.25;                         // a Disciplina quase não treme
    if (k === 'mot') { o.jit *= 1.5; o.cheer = cheer(t); }
    if (k === 'obs') { o.sag = sag(t); o.flinch = flinch(t); o.jit *= 1 + 1.6 * o.sag; }
    if (k === 'ego') { o.scoop = scoop(t); o.flick = flick(t); }
    return o;
  };
  const lockL = (k) => (t) => pushSt(Xof(t), 1, lockOpt(k, t));
  const lockR = (k) => (t) => pushSt(Xof(t), -1, lockOpt(k, t));
  const hxAt = (t, side) => Xof(t) - side * HD;

  // estado de cada um no tempo t (mundo). Entre RW0 e RW1 o tempo do mundo corre para trás (ver renderAt).
  const stateOf = {
    ego: (t) => seqSt([
      [0, lockL('ego')],
      [SL1 + 0.1, () => armsUp(443, 1, { pump: 40 * Math.abs(Math.sin(TAU * t / 0.5)) }), 0.3],
      [8.4, walkSt(443, 55, 8.4, 9.5), 0.3],
      [9.55, () => crossSt(55, 1, t), 0.3],
      [14.9, walkSt(55, CX - HD, 14.9, 15.85, { stride: 190 }), 0.3],
      [15.85, lockL('ego'), 0.25],
      [SLAM + 0.03, () => stumbleAt(260, 1), 0.18, easeOut],
      [SLAM + 0.3, () => floorSitAt(205, 1, { lean: 0.04 * Math.sin(TAU * t / 0.7) }), 0.25, easeIn],
      [UP0, () => crouchAt(222, 1), 0.45],
      [32.1, () => standSt(255, { dy: 2 * breathe(t) }), 0.3],
      [32.35, walkSt(255, CX - HD, 32.35, 33.2), 0.2],
      [33.25, lockL('ego'), 0.55],
    ], t),
    obs: (t) => seqSt([
      [0, lockR('obs')],
      [RW1 - 0.02, () => waitSt(150, 1, t), 0.01],
      [8.45, walkSt(150, CX + HD, 8.45, 9.25, { stride: 190 }), 0.25],
      [9.25, lockR('obs'), 0.2],
      [SL2 + 0.05, () => breathSt(hxAt(SL2, -1), -1, t), 0.3],
      [15.4, lockR('obs'), 0.5],
      [LET, () => armsUp(hxAt(SLAM, -1), -1, { pump: 30 * Math.abs(Math.sin(TAU * t / 0.55)) }), 0.35],
      [31.0, () => breathSt(hxAt(SLAM, -1), -1, t), 0.4],
      [32.3, walkSt(hxAt(SLAM, -1), CX + HD, 32.3, 33.0), 0.25],
      [33.05, () => waitSt(CX + HD, -1, t), 0.25],
      [33.3, lockR('obs'), 0.55],
    ], t),
    mot: (t) => seqSt([
      [0, () => bounceSt(SPOT.mot, -1, t)],
      [RW1 - 0.02, lockR('mot'), 0.01],
      [SL1 + 0.02, () => stumbleAt(840, -1), 0.2, easeOut],
      [SL1 + 0.32, () => floorSitAt(1000, -1, { lean: 0.05 * Math.sin(TAU * t / 0.6), head: 0.3 }), 0.3, easeIn],
      [10.6, () => crouchAt(975, -1), 0.4],
      [11.1, () => standSt(SPOT.mot, { face: -1 }), 0.35],
      [11.6, () => bounceSt(SPOT.mot, -1, t), 0.3],
      [22.3, () => headSt(SPOT.mot, -1, t), 0.4],
      [BOOM + 0.1, () => bounceSt(SPOT.mot, -1, t), 0.3],
      [SLAM + 0.15, () => armsUp(SPOT.mot, -1, { dy: -14 * hop(t) }), 0.3],
      [31.2, () => bounceSt(SPOT.mot, -1, t), 0.5],
    ], t),
    dis: (t) => seqSt([
      [0, () => crossSt(SPOT.dis, 1, t)],
      [RW1 - 0.02, () => crossSt(50, 1, t), 0.01],
      [8.5, walkSt(50, CX - HD, 8.5, 9.3, { lean: 0.06, head: -0.02 }), 0.3],
      [9.3, lockL('dis'), 0.2],
      [SL2 + 0.02, () => stumbleAt(255, 1), 0.22, easeOut],
      [14.95, () => palmsSt(240, 1), 0.3],
      [15.35, walkSt(240, SPOT.dis, 15.35, 16.1, { lean: 0.04 }), 0.25],
      [16.15, () => crossSt(SPOT.dis, 1, t), 0.3],
      [24.9, () => standSt(SPOT.dis, { lean: 0.2, head: -0.1 }), 0.3],
      [SLAM + 0.5, () => clapSt(SPOT.dis, 1, t), 0.3],
      [31.5, () => crossSt(SPOT.dis, 1, t), 0.4],
    ], t),
  };
  const fighting = (t) => (t < RW1 ? ['ego', 'obs'] : t < 8.6 ? ['ego', 'mot'] : t < 15.2 ? ['dis', 'obs'] : ['ego', 'obs']);

  // ---------- câmera: planos de 1–2 s, transições suaves, sem trocar de lado ----------
  const F0 = { cx: 540, cy: 915, s: 1.9, r: 0, fx: 1 };   // capa: Ego × Obsessão travados no meio, o lampião em cima
  const S030 = { cx: 560, cy: 890, s: 2.6, r: 0.06, fx: 1 }, S095 = { cx: 610, cy: 925, s: 2.1, r: -0.05, fx: 1 };
  const WIDE = { cx: 540, cy: 880, s: 0.95, r: 0, fx: 1 };
  const SH = [
    [0.0, F0, 0],
    [0.30, S030, 0.25],                                              // tranco
    [0.95, S095, 0.2],                                               // ela desliza para trás
    [RW1, { cx: 540, cy: 895, s: 1.45, r: 0, fx: 1 }, 0],           // (o rebobinar cuida da transição)
    [2.4, { cx: 470, cy: 900, s: 2.6, r: -0.05, fx: 1 }, 0.3],       // a Motivação explode
    [3.3, { cx: 300, cy: 1000, s: 2.8, r: 0.06, fx: 1 }, 0.4],       // o pé do Ego chegando na beira
    [4.15, { cx: 650, cy: 875, s: 1.8, r: 0.03, fx: 1 }, 0.35],      // ela comemora antes da hora
    [5.1, { cx: 520, cy: 905, s: 2.5, r: -0.06, fx: 1 }, 0.3],       // o Ego devolve
    [6.1, { cx: 600, cy: 895, s: 2.2, r: 0.04, fx: 1 }, 0.4],
    [7.0, { cx: 660, cy: 925, s: 2.8, r: -0.05, fx: 1 }, 0.4],       // ela perdendo
    [7.75, { cx: 760, cy: 900, s: 1.2, r: 0, fx: 1 }, 0.3],          // ela voa para fora
    [8.6, WIDE, 0.5],                                                // troca: Disciplina × Obsessão
    [9.5, { cx: 540, cy: 895, s: 2.3, r: 0.04, fx: 1 }, 0.4],
    [10.6, { cx: 470, cy: 880, s: 2.0, r: -0.04, fx: 1 }, 0.4],      // a Disciplina, firme
    [11.6, { cx: 790, cy: 1000, s: 2.8, r: 0.05, fx: 1 }, 0.45],     // os pés da Obsessão escorregando
    [12.6, { cx: 560, cy: 885, s: 2.7, r: -0.05, fx: 1 }, 0.4],
    [13.5, { cx: 590, cy: 895, s: 2.0, r: 0.04, fx: 1 }, 0.4],       // ela se abaixa e vira
    [14.4, { cx: 330, cy: 925, s: 1.6, r: -0.03, fx: 1 }, 0.3],      // a Disciplina sai
    [15.1, WIDE, 0.45],                                              // o Ego entra para a final
    [15.6, F0, 0.4],
    [FIN + 0.30, S030, 0.25],
    [FIN + 0.95, S095, 0.2],
    [17.6, { cx: 620, cy: 895, s: 2.4, r: 0.05, fx: 1 }, 0.4],
    [18.3, { cx: 500, cy: 895, s: 2.0, r: -0.04, fx: 1 }, 0.35],     // ela devolve
    [19.2, { cx: 290, cy: 1000, s: 2.7, r: 0.05, fx: 1 }, 0.4],      // o pé do Ego na beira
    [20.0, { cx: 545, cy: 885, s: 2.9, r: -0.05, fx: 1 }, 0.3],      // a neve na cara
    [20.9, { cx: 640, cy: 895, s: 2.2, r: 0.05, fx: 1 }, 0.35],
    [21.8, { cx: 700, cy: 905, s: 1.8, r: -0.03, fx: 1 }, 0.4],
    [22.7, { cx: 610, cy: 905, s: 2.6, r: 0.04, fx: 1 }, 0.6],       // num joelho; a luz falha
    [23.6, { cx: 760, cy: 925, s: 1.45, r: 0, fx: 1 }, 0.6],         // a Motivação põe as mãos na cabeça
    [24.25, { cx: 850, cy: 1040, s: 3.2, r: 0.06, fx: 1 }, 0.3],     // a salvação: o calcanhar acha o tronco
    [BOOM, { cx: 600, cy: 900, s: 2.0, r: -0.06, fx: 1 }, 0.2],      // ela explode
    [25.9, { cx: 520, cy: 890, s: 2.6, r: 0.05, fx: 1 }, 0.35],
    [26.9, { cx: 450, cy: 905, s: 2.2, r: -0.05, fx: 1 }, 0.35],
    [27.8, { cx: 290, cy: 1000, s: 2.8, r: 0.06, fx: 1 }, 0.35],     // o pé do Ego na beira de novo
    [28.7, { cx: 420, cy: 895, s: 1.9, r: -0.03, fx: 1 }, 0.3],
    [SLAM, { cx: 330, cy: 945, s: 1.6, r: 0.08, fx: 1 }, 0.2],       // ele voa para fora
    [30.1, { cx: 575, cy: 895, s: 0.95, r: 0, fx: 1 }, 0.5],          // a Motivação pula, a Disciplina aplaude
    [UP0, { cx: 540, cy: FLOOR + 4, s: 0.95, r: 0, fx: 1 }, 0.5],    // durante o teclado: os 4 inteiros entre o texto e o teclado
    [END0, F0, DUR - END0],
  ];
  const lerpCam = (A, B, e) => ({ cx: lerp(A.cx, B.cx, e), cy: lerp(A.cy, B.cy, e), s: Math.exp(lerp(Math.log(A.s), Math.log(B.s), e)), r: lerp(A.r, B.r, e), fx: 1 });
  function heldCam(i, t) {
    const [t0, F] = SH[i], t1 = i < SH.length - 1 ? SH[i + 1][0] : DUR, last = i === SH.length - 1, u = last ? 0 : (t - t0) / (t1 - t0);
    return { cx: F.cx, cy: F.cy, s: F.s * (1 + 0.05 * u), r: F.r * (1 - 0.25 * u), fx: 1 };
  }
  function camBase(t) {
    if (t > RW0 && t < RW1) {   // rebobinando: abre para o plano geral e volta
      const A = camBase(RW0 - 1e-4), B = camBase(RW1), k1 = smooth(seg(t, RW0, RW0 + 0.25)), k2 = smooth(seg(t, RW1 - 0.25, RW1));
      return lerpCam(lerpCam(A, WIDE, k1), B, k2);
    }
    let i = 0; while (i < SH.length - 1 && t >= SH[i + 1][0]) i++;
    const [t0, , d] = SH[i], G = heldCam(i, t);
    if (i > 0 && d > 0) { const u = seg(t, t0, t0 + d); if (u < 1) return lerpCam(heldCam(i - 1, t0), G, easeInOut(u)); }
    return G;
  }
  function camAt(t) {
    const C = camBase(t); let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const k = a * Math.exp(-dd * 9); ox += 15 * k * Math.sin(dd * 70); oy += 12 * k * Math.cos(dd * 83); C.s *= 1 + 0.03 * a * Math.exp(-dd * 10); } }
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];

  // ---------- cenário: clareira na neve entre pinheiros, lua, lampião pendurado num galho; ringue com tronco na borda ----------
  const lampL = (t) => {   // a luz falha enquanto ela está num joelho e volta forte quando ela explode
    if (t < 22.9) return 1;
    if (t < 23.3) return [1, 0.3, 0.9, 0.25, 0.6, 0.25][Math.floor((t - 22.9) / 0.0667)] ?? 0.25;
    if (t < SAVE) return 0.25 + 0.05 * Math.sin(t * 31);
    if (t < BOOM) return 0.25 + 0.5 * smooth(seg(t, SAVE, BOOM));
    return 1 + 0.9 * Math.exp(-(t - BOOM) * 6);
  };
  const swing = (t) => {   // o lampião balança com o vento e com cada tranco (com o loop: os do fim também contam no começo)
    let a = 0.06 * Math.sin(TAU * 14 * t / DUR);
    for (const [ti, k] of IMPACTS) for (const w of [0, DUR]) { const d = t + w - ti; if (d >= 0 && d < 8) a += 0.12 * k * Math.exp(-d / 1.6) * Math.sin(TAU * d / 1.4); }
    return a;
  };
  const PINE = (seed, n, x0, x1, h0, h1) => { const r = mulberry32(seed), o = []; for (let i = 0; i < n; i++) o.push([x0 + (x1 - x0) * (i + 0.2 + 0.6 * r()) / n, h0 + (h1 - h0) * r(), 0.32 + 0.1 * r()]); return o; };
  const PFAR = PINE(31, 26, -900, 2000, 170, 300), PMID = PINE(57, 14, -800, 1900, 300, 470), PNEAR = PINE(83, 7, -700, 1800, 560, 760);
  const STR = (() => { const r = mulberry32(12), o = []; for (let i = 0; i < 60; i++) o.push([r(), r(), 0.8 + r() * 1.2, r()]); return o; })();
  function pine(c, x, base, h, w, col, snow) {
    c.fillStyle = col; c.beginPath(); c.moveTo(x, base - h);
    for (let i = 1; i <= 4; i++) { const y = base - h + (h * 0.9) * i / 4, ww = w * h * (0.35 + 0.65 * i / 4); c.lineTo(x + ww, y); c.lineTo(x + ww * 0.45, y - h * 0.05); }
    for (let i = 4; i >= 1; i--) { const y = base - h + (h * 0.9) * i / 4, ww = w * h * (0.35 + 0.65 * i / 4); c.lineTo(x - ww * 0.45, y - h * 0.05); c.lineTo(x - ww, y); }
    c.closePath(); c.fill(); c.fillRect(x - 0.03 * h, base - h * 0.12, 0.06 * h, h * 0.12);
    if (snow) { c.strokeStyle = snow; c.lineWidth = Math.max(2, h * 0.012); c.lineCap = 'round'; c.beginPath();
      for (let i = 1; i <= 4; i++) { const y = base - h + (h * 0.9) * i / 4, ww = w * h * (0.35 + 0.65 * i / 4); c.moveTo(x - ww * 0.9, y - 2); c.lineTo(x - ww * 0.45, y - h * 0.05 - 2); c.moveTo(x + ww * 0.45, y - h * 0.05 - 2); c.lineTo(x + ww * 0.9, y - 2); }
      c.stroke(); }
  }
  function drawBG(c, C, t) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#07080b'); sky.addColorStop(0.55, '#121419'); sky.addColorStop(1, '#1c1e24'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    const par = (p) => { c.setTransform(...matOf(C)); c.translate((1 - p) * (C.cx - 540), (1 - p) * (C.cy - 915)); };
    par(0.04); c.fillStyle = '#e8e9ef'; for (const [u, v, r, ph] of STR) { c.globalAlpha = 0.25 + 0.3 * Math.sin(TAU * (5 * t / DUR + ph)); c.beginPath(); c.arc(-500 + u * 2100, -200 + v * 700, r, 0, TAU); c.fill(); } c.globalAlpha = 1;
    par(0.06); c.save(); c.filter = 'blur(22px)'; c.fillStyle = 'rgba(236,236,242,0.2)'; c.beginPath(); c.arc(230, 330, 110, 0, TAU); c.fill(); c.restore();
    c.fillStyle = '#ecebe5'; c.beginPath(); c.arc(230, 330, 52, 0, TAU); c.fill(); c.fillStyle = 'rgba(0,0,0,0.07)'; c.beginPath(); c.arc(214, 318, 13, 0, TAU); c.arc(246, 344, 9, 0, TAU); c.fill();
    par(0.15); c.fillStyle = '#16181e'; c.beginPath(); c.moveTo(-1000, 1300); for (let i = 0; i <= 24; i++) { const x = -1000 + i * 130; c.lineTo(x, 840 - 120 * Math.abs(Math.sin(i * 1.3 + 0.5)) - 40 * Math.sin(i * 0.7)); } c.lineTo(2200, 1300); c.closePath(); c.fill();
    par(0.3); for (const [x, h, w] of PFAR) pine(c, x, 1000, h, w, '#14161b', null);
    par(0.55); for (const [x, h, w] of PMID) pine(c, x, 1010, h, w, '#0e0f13', null);
    par(1); const g = c.createLinearGradient(0, 990, 0, 1500); g.addColorStop(0, '#2a2c32'); g.addColorStop(0.25, '#3b3d44'); g.addColorStop(1, '#4a4c53'); c.fillStyle = g; c.fillRect(-1200, 990, 3400, 1400);
    c.fillStyle = 'rgba(255,255,255,0.03)'; for (let y = 1000; y < 1600; y += 22 + (y - 1000) * 0.2) c.fillRect(-1200, y, 3400, 2);
  }
  function drawNearPines(c, C) {   // pinheiros de perto, por cima nos cantos (profundidade)
    c.setTransform(...matOf(C)); c.translate(-0.35 * (C.cx - 540), -0.35 * (C.cy - 915));
    for (const [x, h, w] of PNEAR) { if (x > 150 && x < 930) continue; pine(c, x < 540 ? x - 260 : x + 260, 1230, h, w, '#050506', 'rgba(120,122,130,0.25)'); }
  }
  function ringPath(c, a0, a1) { c.beginPath(); c.ellipse(CX, FLOOR - 4, RG, 52, 0, a0, a1); }
  function drawRingBack(c, t) {
    c.fillStyle = 'rgba(0,0,0,0.12)'; c.beginPath(); c.ellipse(CX, FLOOR - 4, RG, 52, 0, 0, TAU); c.fill();   // neve pisada
    const shake = t > SAVE && t < SAVE + 0.4 ? 3 * Math.exp(-(t - SAVE) * 9) * Math.sin((t - SAVE) * 90) : 0;
    c.save(); c.translate(0, shake);
    ringPath(c, Math.PI, TAU); c.lineCap = 'round'; c.strokeStyle = OUT; c.lineWidth = 22; c.stroke(); c.strokeStyle = '#4a4a50'; c.lineWidth = 14; c.stroke(); c.strokeStyle = 'rgba(235,236,240,0.65)'; c.lineWidth = 4; c.save(); c.translate(0, -6); ringPath(c, Math.PI, TAU); c.stroke(); c.restore();
    c.restore();
  }
  function drawRingFront(c, t) {
    const shake = t > SAVE && t < SAVE + 0.4 ? 3 * Math.exp(-(t - SAVE) * 9) * Math.sin((t - SAVE) * 90) : 0;
    c.save(); c.translate(0, shake);
    ringPath(c, 0, Math.PI); c.lineCap = 'round'; c.strokeStyle = OUT; c.lineWidth = 24; c.stroke(); c.strokeStyle = '#55555c'; c.lineWidth = 16; c.stroke(); c.strokeStyle = 'rgba(240,241,245,0.75)'; c.lineWidth = 5; c.save(); c.translate(0, -7); ringPath(c, 0, Math.PI); c.stroke(); c.restore();
    c.restore();
  }
  function drawLamp(c, t) {   // lampião pendurado numa corda que desce de um galho
    const a = swing(t), PV = [CX + 30, 330], P = [PV[0] + 235 * Math.sin(a), PV[1] + 235 * Math.cos(a)], L = lampL(t);
    strokePts(c, [PV, P], 3, '#2e2f35');
    c.save(); c.translate(P[0], P[1]); c.rotate(-a); c.fillStyle = '#26272c'; c.fillRect(-15, -6, 30, 9); c.fillRect(-12, 30, 24, 7);
    c.fillStyle = L > 0.1 ? `rgba(255,253,244,${Math.min(1, 0.35 + 0.65 * L).toFixed(3)})` : '#3d3e45'; c.fillRect(-11, 3, 22, 27); c.strokeStyle = '#26272c'; c.lineWidth = 3; c.strokeRect(-11, 3, 22, 27); c.restore();
    return { P: [P[0], P[1] + 16], L };
  }
  // flocos caindo (ciclos inteiros em DUR para o loop; no rebobinar sobem)
  const FLK = (() => { const r = mulberry32(5150), o = []; for (let i = 0; i < 190; i++) o.push([r(), r(), r(), r(), 2 + Math.floor(r() * 3)]); return o; })();
  function drawSnow(c, C, t, front) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#eef0f4';
    for (const [u, v, z, ph, k] of FLK) {
      const fr = z > 0.9; if (fr !== front) continue;
      const sz = fr ? 6 + 30 * (z - 0.9) : 1.3 + 2.8 * z, FH = 2100, y = ((v * FH + k * FH * t / DUR) % FH) - 90;
      const x = ((u * 1300 + 28 * Math.sin(TAU * 3 * t / DUR + ph * TAU) - (C.cx - 540) * C.s * (0.1 + 0.5 * z)) % 1300 + 1300) % 1300 - 110;
      c.globalAlpha = fr ? 0.22 : 0.25 + 0.55 * z; c.beginPath(); c.arc(x, y, sz, 0, TAU); c.fill();
      if (fr) { c.globalAlpha = 0.08; c.beginPath(); c.arc(x, y, sz * 1.8, 0, TAU); c.fill(); }
    }
    c.globalAlpha = 1;
  }
  // neve espirrando nos pés a cada tranco, quem cai levanta neve, a neve na cara, o tronco
  function burst(c, t, ti, px, py, n, spd, seed, a = 1) {
    const d = t - ti; if (d < 0 || d > 0.9) return;
    c.save(); c.globalAlpha = 0.5 * a * (1 - d / 0.9); const g = c.createRadialGradient(px, py, 0, px, py, 30 + 150 * d); g.addColorStop(0, 'rgba(236,238,242,0.9)'); g.addColorStop(1, 'rgba(236,238,242,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(px, py, 30 + 160 * d, 14 + 60 * d, 0, 0, TAU); c.fill(); c.restore();
    const r = mulberry32(seed); c.fillStyle = '#eef0f4';
    for (let i = 0; i < n; i++) { const vx = (r() - 0.5) * spd * 2, vy = -spd * (0.6 + r()), x = px + vx * d, y = py + vy * d + 900 * d * d; if (y > FLOOR + 30) continue;
      c.globalAlpha = 0.9 * (1 - d / 0.9); c.beginPath(); c.arc(x, y, 2.5 + 3 * r(), 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  }
  const LANDS = [[SL1 + 0.3, 1000, 1.0], [SL2 + 0.22, 255, 0.6], [SLAM + 0.3, 205, 1.2]];
  function snowFX(c, t) {
    for (const [ti, a] of IMPACTS) { if (a < 0.7) continue; const f = fighting(ti), X = Xof(ti);
      burst(c, t, ti, X - HD - 116, FLOOR - 8, 8, 260, Math.floor(ti * 100) + 1, 0.6 * a); burst(c, t, ti, X + HD + 116, FLOOR - 8, 8, 260, Math.floor(ti * 100) + 2, 0.6 * a); }
    for (const [ti, x, a] of LANDS) burst(c, t, ti, x, FLOOR - 10, 16, 360, Math.floor(ti * 10), a);
    burst(c, t, SAVE, BL1 - 4, FLOOR - 14, 14, 300, 777, 1.1);   // o calcanhar bate no tronco
    const d = t - FLICK; if (d > -0.15 && d < 0.7) {   // a mão do Ego joga neve no rosto dela
      const X = Xof(FLICK), from = [X - 40, FLOOR - 40], to = [X + 50, FLOOR - 215], r = mulberry32(4321);
      for (let i = 0; i < 18; i++) { const u = clamp((d + 0.15) / 0.2), sx = (r() - 0.5) * 60, sy = (r() - 0.5) * 50, k = Math.max(0, d) * 2.2;
        const x = lerp(from[0], to[0], u) + sx * (0.3 + k), y = lerp(from[1], to[1], u) + sy * (0.3 + k) + 120 * k * k; c.globalAlpha = 0.9 * (1 - clamp(d / 0.7)); c.fillStyle = '#f2f3f6'; c.beginPath(); c.arc(x, y, 3 + 3 * r(), 0, TAU); c.fill(); }
      if (d > 0) { c.save(); c.globalAlpha = 0.55 * (1 - d / 0.7); c.filter = 'blur(10px)'; c.fillStyle = '#f2f3f6'; c.beginPath(); c.arc(to[0], to[1], 30 + 60 * d, 0, TAU); c.fill(); c.restore(); }
      c.globalAlpha = 1; }
  }
  function vapor(c, t, k, st, R) {   // bafo no frio (ciclos inteiros em DUR)
    const P = DUR / 29, ph = (((t + PH[k] * 0.37) / P) % 1 + 1) % 1; if (ph > 0.6) return;
    const fx = st.face === -1 ? -1 : 1, hd = R.head, mx = fx === 1 ? hd[0] : 2 * st.x - hd[0], d = ph / 0.6;
    c.save(); c.globalAlpha = 0.16 * Math.sin(Math.PI * d); c.filter = 'blur(9px)'; c.fillStyle = '#f2f3f6'; c.beginPath(); c.arc(mx + fx * (40 + 50 * d), hd[1] + 6 - 18 * d, 10 + 22 * d, 0, TAU); c.fill(); c.restore();
  }
  const lightOf = (k, t) => { const L = Math.min(1, lampL(t)); return clamp(0.5 + 0.5 * L - (fighting(t).includes(k) ? 0 : 0.1)); };
  function drawChar(c, k, t, st, R) {
    c.save(); if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, lightOf(k, t), o);
    c.restore();
  }
  function worldHead(k, st, R) { let x = R.head[0]; if (st.face === -1) x = 2 * st.x - x; return [x, R.head[1]]; }
  function drawWorld(c, t, C, M) {
    drawBG(c, C, t);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    const lamp = drawLamp(c, t);
    if (lamp.L > 0.05) {   // poça de luz na neve
      c.save(); c.globalAlpha = 0.16 * Math.min(1.6, lamp.L); const g = c.createRadialGradient(lamp.P[0], FLOOR, 0, lamp.P[0], FLOOR, 520); g.addColorStop(0, '#f4f3ee'); g.addColorStop(1, 'rgba(244,243,238,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(lamp.P[0], FLOOR + 10, 560, 120, 0, 0, TAU); c.fill(); c.restore();
    }
    drawRingBack(c, t);
    const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](t); R[k] = rigP(S[k]); }
    const f = fighting(t), order = KS.filter((k) => !f.includes(k)).concat(f);
    for (const k of order) { vapor(c, t, k, S[k], R[k]); drawChar(c, k, t, S[k], R[k]); }
    drawRingFront(c, t);
    snowFX(c, t);
    if (lamp.L > 0.05) {   // luz do lampião (por cima, somando)
      c.save(); c.globalCompositeOperation = 'lighter'; const a = Math.min(1.8, lamp.L), g = c.createRadialGradient(lamp.P[0], lamp.P[1], 0, lamp.P[0], lamp.P[1], 560);
      g.addColorStop(0, `rgba(246,242,230,${(0.2 * a).toFixed(3)})`); g.addColorStop(0.35, `rgba(246,242,230,${(0.06 * a).toFixed(3)})`); g.addColorStop(1, 'rgba(246,242,230,0)'); c.fillStyle = g; c.fillRect(lamp.P[0] - 600, lamp.P[1] - 560, 1200, 1200);
      c.filter = 'blur(10px)'; c.fillStyle = `rgba(255,253,244,${(0.5 * Math.min(1, a)).toFixed(3)})`; c.beginPath(); c.arc(lamp.P[0], lamp.P[1], 22, 0, TAU); c.fill(); c.restore();
    }
    if (S.obs && pain(t) > 0.05 && f.includes('obs')) {   // brilho vermelho em volta dela quando a dor sobe
      const hp = R.obs.sh, x = S.obs.face === -1 ? 2 * S.obs.x - hp[0] : hp[0]; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, hp[1], 0, x, hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(x - 240, hp[1] - 240, 480, 480); c.restore();
    }
    return { S, R };
  }

  // ---------- nomes ----------
  function label(c, k, t, C, x, y, font) {
    const hide = Math.max(kbDark(t), 1 - smooth(seg(y, 330, 420))); if (hide > 0.99 || x < -150 || x > W + 150) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (1 - hide) * (0.35 + 0.65 * lightOf(k, t)); c.font = `700 ${font}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], x, y); c.fillStyle = k === HERO ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], x, y); c.restore();
  }
  function labels(c, t, M, C, S, R) {   // nomes em cima de cada um; se dois se encostam, o de cima sobe uma linha
    const font = Math.round(clamp(14 * C.s, 20, 36)); c.save(); c.font = `700 ${font}px "Space Mono", monospace`;
    const L = KS.map((k) => { const hd = worldHead(k, S[k], R[k]), p = proj(M, [hd[0], hd[1] - 78]); return { k, x: p[0], y: p[1], w: c.measureText(NAMES[k]).width + 16 }; });
    c.restore(); L.sort((a, b) => b.y - a.y);
    for (let i = 1; i < L.length; i++) for (let pass = 0; pass < 4; pass++) { let hit = false;
      for (let j = 0; j < i; j++) { const A = L[i], B = L[j]; if (Math.abs(A.x - B.x) < (A.w + B.w) / 2 && Math.abs(A.y - B.y) < font * 1.25) { A.y = B.y - font * 1.3; hit = true; } }
      if (!hit) break; }
    for (const o of L) label(c, o.k, t, C, o.x, o.y, font);
  }
  function renderText(t) { kbRender(t); }   // fim com teclado (teclado.js)

  // ---------- rebobinar: a fita volta (faixas deslocadas, linhas, ruído) ----------
  function rewindFX(c, a, t) {
    if (a < 0.01) return;
    const r = mulberry32(Math.floor(t * 30) * 13 + 5);
    for (let i = 0; i < 9; i++) { const y = Math.floor(r() * H), h = 20 + Math.floor(r() * 90), dx = (r() - 0.5) * 70 * a; c.drawImage(cv, 0, y, W, h, dx, y, W, h); }
    c.fillStyle = `rgba(0,0,0,${(0.22 * a).toFixed(3)})`; for (let y = 0; y < H; y += 6) c.fillRect(0, y, W, 2);
    for (let b = 0; b < 2; b++) { const y0 = ((t * 2600 + b * 900) % (H + 200)) - 100, h = 40 + 30 * b;
      c.fillStyle = `rgba(240,240,236,${(0.12 * a).toFixed(3)})`; c.fillRect(0, y0, W, h);
      c.fillStyle = `rgba(250,250,248,${(0.6 * a).toFixed(3)})`; for (let i = 0; i < 40; i++) c.fillRect(r() * W, y0 + r() * h, 8 + r() * 60, 2); }
    c.fillStyle = `rgba(255,255,255,${(0.05 * a).toFixed(3)})`; c.fillRect(0, 0, W, H);
  }

  function renderAt(t) {
    t = ((t % DUR) + DUR) % DUR; t = clamp(t, 0, DUR - 1e-4);
    let tw = t, rw = 0; PM = 1;
    if (t > RW0 && t < RW1) { const u = seg(t, RW0, RW1); tw = lerp(FIN + RW0, RW1, easeInOut(u)); rw = clamp(Math.min(u, 1 - u) * 7); PM = smooth(seg(t, RW0, RW0 + 0.35)); }
    const C = camAt(t), M = matOf(C), P = camAt(Math.max(0, t - 1 / 30)), MP = matOf(P);
    const q = [C.cx, C.cy], d1 = proj(M, q), d0 = proj(MP, q), sp = Math.hypot(d1[0] - d0[0], d1[1] - d0[1]) + 900 * Math.abs(Math.log(C.s / P.s));
    const blur = t < 0.04 ? 0 : clamp((sp - 24) * 0.045, 0, 5);
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H);
    const { S, R } = drawWorld(lc, tw, C, M);
    drawSnow(lc, C, tw, false);
    const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
    if (blur > 0.6) { c.save(); c.filter = `blur(${blur.toFixed(1)}px)`; c.drawImage(layer, 0, 0); c.restore(); } else c.drawImage(layer, 0, 0);
    drawSnow(c, C, tw, true);
    labels(c, tw, M, C, S, R);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const dark = 1 - Math.min(1, lampL(tw)); if (dark > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.4 * dark).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    let fl = 0; for (const [ti, a] of IMPACTS) if (a >= 1 && t >= ti) fl = Math.max(fl, (ti === BOOM ? 0.5 : 0.16 * a) * Math.exp(-(t - ti) * 7));
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${fl.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    rewindFX(c, rw, t);
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }


  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), impacts: IMPACTS, rewind: [RW0, RW1], slams: [SL1, SLAM], lands: LANDS.map((l) => l[0]), stumble: SL2,
    flick: FLICK, scoop: 20.05, save: SAVE, boom: BOOM, lampOff: 22.9, letGo: LET, up0: UP0, grip: GRIP, grips: [RW1, 9.3, 15.95, 33.6],
    steps: [[8.4, 9.5, 0.17], [8.45, 9.25, 0.19], [8.5, 9.3, 0.17], [14.9, 15.85, 0.19], [15.35, 16.1, 0.17], [32.35, 33.2, 0.17], [32.3, 33.0, 0.17]],
    claps: [SLAM + 0.5, 31.5, 0.8], cheerHop: [SLAM + 0.15, 31.2],
    moans: [0.45, 12.3, 17.05, 20.6, 22.9, 24.0, 26.6], egoGrunts: [0.3, 2.5, 5.2, 7.3, 18.9, 21.0, 27.8], ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
