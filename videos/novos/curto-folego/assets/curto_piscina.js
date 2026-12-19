// Formato curto (piscina): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · FÔLEGO — QUEM RESPIRA POR ÚLTIMO (35 s, papéis invertidos) =================
  // Formato novo (19/12): prova de paciência, lenta e tensa, toda debaixo d'água (não é corrida, nem luta, nem tela dividida, nem flashback).
  // Uma piscina pública à noite, com as luzes de dentro acesas; uma das luzes está queimada, perto de um tijolo de mergulho no fundo.
  //  - 0 s (capa): Ego e Obsessão ajoelhados no fundo, cara a cara, prendendo a respiração, tremendo.
  //    0,3 s: a Motivação cai de bomba entre os dois (flash, tranco); 0,85 s: ela bate no fundo.
  //    1,75 s (2º golpe): o Ego aproveita a bagunça e dá uma ombrada na Obsessão; ela rola para trás soltando ar (o vermelho começa).
  //  - A Motivação gasta o ar dando cambalhotas; o Ego finge que está subindo, ela comemora antes da hora, e ele volta e faz cócegas
  //    na barriga dela: ela ri, solta todo o ar e sobe. Fica sentada na borda.
  //  - A Disciplina medita no fundo, imóvel. O Ego faz careta na frente dela e ela nem pisca; ele a vira de cabeça para baixo (trapaça)
  //    e ela perde o ar e sobe. Fica sentada na outra borda.
  //  - Ego × Obsessão: o Ego vaza ar e começa a subir (ela lidera), volta e aperta a barriga dela (ele lidera), ela o empurra (vira de novo),
  //    e ele a agarra pelos ombros e a joga para cima. Ela boia mole perto da superfície, toda vermelha; silêncio; o Ego comemora.
  //  - A SALVAÇÃO: a luz queimada pisca e acende em cima do tijolo. Ela mergulha; câmera lenta + close na mão no tijolo e no rosto;
  //    ela bate no fundo com o tijolo no colo, ancorada. O Ego tenta puxá-la, gasta o último ar e dispara para cima.
  //    Ela fica mais um pouco e sobe com o tijolo acima da cabeça. Ele pede revanche, os dois mergulham de novo (o loop).
  const DUR = 35.0, TAU = 2 * Math.PI;
  const ACCB = [168, 62, 52];
  const KS = ['dis', 'mot', 'ego', 'obs'];
  const NAMES = { ego: 'EGO', obs: 'OBSESSÃO', mot: 'MOTIVAÇÃO', dis: 'DISCIPLINA' };
  const HERO = 'obs';   // papéis invertidos (16/12): a Obsessão sempre sai por cima; o vermelho de dor é só dela
  const SURF = FLOOR - 560, DECK = SURF - 46;   // superfície da água e o piso da borda (FLOOR = fundo da piscina)
  const PL = 140, PR = 1780;                     // paredes da piscina
  const EGO_X = 860, OBS_X = 1080, DIS_X = 1480, BRX = 1290;   // posições no fundo; BRX = o tijolo de mergulho

  // ---------- boneco de lado ----------
  function drawSide(c, R, light, o = {}) {
    const f = rgb(mixC(DARK, WHITE, light)), b = rgb(mixC(DARKB, BACK, light)), ra = o.red || 0;
    const fR = ra > 0.001 ? rgb(mixC(mixC(DARK, WHITE, light), mixC(DARK, ACC, light), ra)) : f;
    const bR = ra > 0.001 ? rgb(mixC(mixC(DARKB, BACK, light), mixC(DARKB, ACCB, light), ra)) : b;
    if (light > 0.5 && !o.noGlow) { c.save(); c.globalAlpha *= 0.45 * (light - 0.5) * 2; c.filter = 'blur(8px)'; for (const L of [R.legB, R.armB, R.legF, R.armF, [R.hip, R.sh]]) strokePts(c, L, D.limb + 14, 'rgb(214,212,206)'); disc(c, R.head, D.headR + 9, 'rgb(214,212,206)'); c.restore(); }
    if (ra > 0.3) { c.save(); c.globalAlpha *= 0.45 * ra; c.filter = 'blur(10px)'; for (const L of [R.armB, R.armF, R.legB, R.legF]) strokePts(c, L, D.limb + 20, rgb(ACC)); c.restore(); }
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
  const wrapA = (a) => a - TAU * Math.round(a / TAU);   // giro pelo caminho mais curto
  const mixL = (a, b, u) => ({ fT: lerp(a.fT, b.fT, u), fS: lerp(a.fS, b.fS, u), bT: lerp(a.bT, b.bT, u), bS: lerp(a.bS, b.bS, u) });
  const mixP = (A, B, u) => ({ x: lerp(A.x, B.x, u), hipY: lerp(A.hipY, B.hipY, u), lean: lerp(A.lean, B.lean, u), head: lerp(A.head || 0, B.head || 0, u),
    legs: mixL(A.legs, B.legs, u), hands: [P2(A.hands[0], B.hands[0], u), P2(A.hands[1], B.hands[1], u)], prefF: u < 0.5 ? A.prefF : B.prefF, prefB: u < 0.5 ? A.prefB : B.prefB,
    face: u < 0.5 ? (A.face || 1) : (B.face || 1), rot: (A.rot || 0) + wrapA((B.rot || 0) - (A.rot || 0)) * u, dep: lerp(A.dep || 0, B.dep || 0, u) });
  function seqSt(keys, t) {
    let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const cur = keys[i][1](t); if (i === 0) return cur;
    const t1 = keys[i][0], dur = keys[i][2] || 0.3, ease = keys[i][3] || easeInOut, u = ease(seg(t, t1, t1 + dur));
    return u >= 1 ? cur : mixP(keys[i - 1][1](t1), cur, u);
  }
  const span = (t, a0, a1, b0, b1) => smooth(seg(t, a0, a1)) * (1 - smooth(seg(t, b0, b1)));
  const curve = (K, t) => { let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
    const [a, va] = K[i], [b, vb, e] = K[i + 1], u = clamp((t - a) / (b - a)), q = e === 'o' ? 1 - Math.pow(1 - u, 3) : e === 'i' ? u * u : e === 'l' ? u : smooth(u);
    return lerp(va, vb, q); };
  const path2 = (K, t) => [curve(K.map((k) => [k[0], k[1], k[3]]), t), curve(K.map((k) => [k[0], k[2], k[3]]), t)];   // [t, x, y, ease]

  // ---------- linha do tempo (tempo do mundo; a câmera lenta da salvação mexe só no relógio do mundo) ----------
  const W1 = TAU * 300 / DUR, W3 = TAU * 410 / DUR;
  const GO = 0.3, MBOT = 0.85, ELUNGE = 1.35, SHOVE = 1.75, OLAND = 2.2;
  // a Motivação: cambalhotas, o Ego finge, ela comemora, cócegas
  const MFL0 = 2.7, EFAKE = 4.4, MCHEER = 4.9, ESW0 = 5.1, TICK = 5.85, MBURST = 6.45, MUP = 6.55, MSURF = 7.1, MHANG = 7.6, MSIT = 8.1;
  // a Disciplina: medita, careta, o Ego a vira
  const ESW2 = 9.4, EFACE = 10.0, FLIP = 10.9, DBURST = 11.35, DUP = 11.7, DSURF = 12.4, DHANG = 12.9, DSIT = 13.3;
  // Ego × Obsessão
  const ELEAK = 13.7, ERISE = 13.8, EDOWN = 14.6, PRESS = 15.3, OSHOVE = 16.4, EGRAB = 17.1, OLIFT = 17.3, ODRIFT = 17.9, QUIET = 18.4, ECHEER = 18.7;
  const LIT = 19.3, LOOK = 19.55, DIVE = 19.85, SAVE = 20.3, BOOM = 20.5;
  const EAPP = 21.3, EPULL = 21.9, EOUT = 23.1, EUP = 23.25, ESURF = 23.85, OPUSH = 25.2, OSURF = 26.0, TOSS = 28.9, REMATCH = 29.0, DIVE2 = 29.5, SET2 = 30.6;
  const UP0 = 31.4, DK0 = 33.15, RESET = 33.45, END0 = 33.5;
  // câmera lenta + arrancada (tempo real -> tempo do mundo): 0,6 s a 0,3x e depois 0,6 s a 1,7x (soma zero, o resto do vídeo não muda)
  const SM0 = 20.15, SM1 = 20.75, SM2 = 21.35;
  const wt = (r) => (r < SM0 || r >= SM2 ? r : r < SM1 ? SM0 + 0.3 * (r - SM0) : SM0 + 0.3 * (SM1 - SM0) + 1.7 * (r - SM1));
  const rt = (w) => { const w1 = SM0 + 0.3 * (SM1 - SM0); return w < SM0 || w >= SM2 ? w : w < w1 ? SM0 + (w - SM0) / 0.3 : SM1 + (w - w1) / 1.7; };
  const IMPACTS = [[GO, 1.5], [MBOT, 0.8], [SHOVE, 1.2], [OLAND, 0.6], [MBURST, 0.7], [MSURF, 0.5], [FLIP, 0.8], [DBURST, 0.6], [DSURF, 0.5], [ELEAK, 0.6], [PRESS, 1.0], [OSHOVE, 1.0],
    [EGRAB, 0.9], [rt(SAVE), 0.9], [rt(BOOM), 1.7], [EOUT, 1.1], [ESURF, 0.8], [OSURF, 1.5], [DIVE2, 0.6]];
  const jitOf = (t, ph) => Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph);
  const pain = (t) => { if (t < SHOVE || t >= RESET) return 0;   // branca na capa; cresce com o ar acabando e chega ao máximo na salvação
    const up = 0.1 * smooth(seg(t, SHOVE, SHOVE + 0.4)) + 0.22 * smooth(seg(t, 3, 13)) + 0.15 * smooth(seg(t, PRESS, PRESS + 0.4)) + 0.48 * smooth(seg(t, EGRAB, 19.8));
    return clamp(up * (1 - smooth(seg(t, 24.0, 30.5)))); };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));
  const lampB = (t) => { if (t < LIT || t >= 31.4) return 0.12;   // a luz queimada em cima do tijolo: pisca e acende na salvação, apaga no fim
    const fl = t < LIT + 0.4 ? (Math.sin((t - LIT) * 70) > 0.2 ? 1 : 0.15) : 1; return lerp(0.12, fl, 1 - smooth(seg(t, 30.4, 31.4))); };
  const blackout = (t) => 0.95 * smooth(seg(t, DK0, DK0 + 0.28)) * (1 - smooth(seg(t, END0 + 0.1, 34.35)));
  const faint = (t) => span(t, QUIET, LOOK, DIVE - 0.1, rt(BOOM));   // visão escurecendo (falta de ar)

  // ---------- poses (coordenadas locais; face -1 espelha em torno de x; rot gira o corpo todo em volta do quadril) ----------
  const L0 = (o) => Object.assign({ prefF: 'down', prefB: 'down', face: 1, rot: 0, dep: 0, head: 0 }, o);
  const toL = (x, face, p) => (face === -1 ? [2 * x - p[0], p[1]] : p);   // mundo -> local (sem rotação)
  const rotAbout = (p, c0, a) => { if (!a) return p; const s = Math.sin(a), co = Math.cos(a), dx = p[0] - c0[0], dy = p[1] - c0[1]; return [c0[0] + dx * co - dy * s, c0[1] + dx * s + dy * co]; };
  const toW = (st, p) => rotAbout(st.face === -1 ? [2 * st.x - p[0], p[1]] : p, [st.x, st.hipY], st.rot || 0);
  // ajoelhado sentado nos calcanhares (seiza), no fundo
  function seiza(x, o = {}) {
    const hip = [x, FLOOR - 78 + (o.dy || 0)];
    return L0({ x, hipY: hip[1], lean: o.lean ?? 0.06, head: o.head ?? -0.05, legs: legsTo(hip, [x - 16, FLOOR - 12], [x - 28, FLOOR - 12]),
      hands: o.hands ? o.hands(hip[1]) : [[x + 50, hip[1] + 40], [x + 36, hip[1] + 44]], face: o.face || 1, rot: o.rot || 0 });
  }
  // solto na água: quadril em (x, y), pernas penduradas (ou batendo), braços pela função
  function floatSt(x, y, o = {}) {
    const ph = o.ph || 0, k = o.kick || 0, hip = [x, y];
    const aF = [x + 16 + 34 * k * Math.sin(ph), y + 150 - 8 * k * Math.cos(ph)], aB = [x + 4 - 34 * k * Math.sin(ph), y + 148 + 8 * k * Math.cos(ph)];
    const face = o.face || 1, inv = (p) => toL(x, face, rotAbout(p, hip, -(o.rot || 0)));
    return L0({ x, hipY: y, lean: o.lean ?? -0.05, head: o.head ?? 0, legs: legsTo(hip, o.fF || aF, o.fB || aB),
      hands: o.handsW ? o.handsW(y).map(inv) : o.hands ? o.hands(y) : [[x + 74, y - 46], [x - 44, y - 40]], face: o.face || 1, rot: o.rot || 0, prefF: o.prefF || 'down', prefB: o.prefB || 'down' });
  }
  const riseSt = (x, y, t, o = {}) => floatSt(x, y, Object.assign({ ph: TAU * t / 0.42, kick: 1, lean: 0.02, head: -0.25, hands: (yy) => o.up ? [[x + 16, yy - 194], [x - 4, yy - 192]] : [[x + 12, yy - 192], [x - 8, yy - 190]] }, o));
  function swimSt(x, y, t, o = {}) {   // nadando: o corpo deita (rot) e os braços fazem peito
    const ph = TAU * t / (o.per || 0.6), u = 0.5 + 0.5 * Math.sin(ph), face = o.face || 1;
    return floatSt(x, y, { face, ph: ph * 2, kick: 1, lean: 0, head: -0.1, rot: face * (o.ang ?? 1.35), hands: (yy) => [P2([x + 14, yy - 192], [x + 66, yy - 40], u), P2([x + 2, yy - 190], [x + 46, yy - 36], u)] });
  }
  const tuck = (x, y, o = {}) => L0({ x, hipY: y, lean: 0.55, head: 0.45, legs: legsTo([x, y], [x + 40, y + 24], [x + 26, y + 32]), hands: [[x + 66, y - 20], [x + 54, y - 10]], face: o.face || 1, rot: o.rot || 0 });
  // na superfície: cabeça para fora, braços remando (ou erguidos)
  const treadSt = (x, t, o = {}) => floatSt(x, SURF + 92 + (o.dy || 0) + 6 * Math.sin(TAU * t / 1.1), Object.assign({ ph: TAU * t / 0.9, kick: 0.6, lean: o.lean ?? 0.05, head: o.head ?? -0.1,
    hands: o.hands || ((yy) => [[x + 62 + 18 * Math.sin(TAU * t / 0.9), SURF + 30], [x - 40 - 16 * Math.sin(TAU * t / 0.9), SURF + 34]]) }, o));
  // pendurado na borda (side -1 = parede da esquerda, 1 = da direita)
  const hangEdge = (side, t) => { const x = side < 0 ? PL + 46 : PR - 46, face = side < 0 ? -1 : 1, wx = side < 0 ? PL : PR;
    return floatSt(x, SURF + 92, { face, ph: TAU * t / 0.8, kick: 0.5, lean: 0.18, head: -0.1, hands: () => [toL(x, face, [wx + side * 16, DECK - 8]), toL(x, face, [wx + side * 36, DECK - 6])] }); };
  // sentado na borda com as pernas na água; o.hands opcional (local)
  const sitEdge = (side, t, o = {}) => { const x = side < 0 ? PL - 62 : PR + 62, face = side < 0 ? 1 : -1, hip = [x, DECK - 24 + (o.dy || 0)], sw = 10 * Math.sin(TAU * t / 1.6);
    return L0({ x, hipY: hip[1], lean: o.lean ?? -0.12, head: o.head ?? -0.05, legs: legsTo(hip, [x + 92 + sw, DECK + 100], [x + 78 - sw, DECK + 108]),
      hands: o.hands ? o.hands(hip[1], x) : [[x - 46, DECK - 6], [x - 32, DECK - 6]], face, prefF: 'back', prefB: 'back' }); };
  const standDeck = (x, face, o = {}) => { const hip = [x, DECK - 160 + (o.dy || 0)];
    return L0({ x, hipY: hip[1], lean: o.lean ?? 0.06, head: o.head ?? -0.05, legs: legsTo(hip, o.fF || [x + 22, DECK - 12 + Math.min(0, o.dy || 0)], o.fB || [x - 30, DECK - 12 + Math.min(0, o.dy || 0)]),
      hands: o.hands ? o.hands(hip[1]) : [[x + 22, hip[1] + 62], [x + 2, hip[1] + 64]], face }); };
  const phD = (d, stride = 240) => TAU * d / stride;

  // ---------- rig auxiliar ----------
  const rigW = (st) => { const R = rigP(st), f = (p) => toW(st, p); return { hip: f(R.hip), sh: f(R.sh), head: f(R.head), hF: f(R.armF[2]), hB: f(R.armB[2]) }; };

  // ---------- o tijolo: parado no fundo; na mão dela da salvação até ser jogado de volta ----------
  const BREST = [BRX, FLOOR - 17];
  let brickCache = null;
  function brickAt(t, S) {
    if (t < SAVE || t >= RESET) return { p: BREST, a: 0 };
    if (t >= TOSS + 0.1) {   // jogado de volta: afunda balançando até o lugar dele
      const p0 = brickHeld(TOSS + 0.1), u = seg(t, TOSS + 0.1, TOSS + 1.2), e = 1 - Math.pow(1 - u, 2);
      return { p: [lerp(p0[0], BRX, e) + 14 * Math.sin(u * 9) * (1 - u), lerp(p0[1], BREST[1], e)], a: 0.5 * Math.sin(u * 7) * (1 - u) };
    }
    const h = brickHeld(t), k = smooth(seg(t, SAVE, SAVE + 0.12));
    return { p: P2(BREST, h, k), a: 0 };
  }
  function brickHeld(t) { const st = stateOf.obs(t), R = rigW(st); return t >= EPULL && t < EOUT + 0.2 ? R.hB : P2(R.hF, R.hB, 0.5); }

  // ---------- Obsessão ----------
  const tremble = (t, ph, a) => a * jitOf(t, ph);
  const capaO = (t) => seiza(OBS_X, { face: -1, lean: 0.08 + 0.02 * jitOf(t, 0.7), head: -0.08, dy: tremble(t, 1.3, 2.2) });
  const lap = (x, face) => (y) => [toL(x, face, [x + face * 46, y + 34]), toL(x, face, [x + face * 30, y + 38])];   // as mãos seguram o tijolo no colo
  const stateOf = {
    obs: (t) => {
      if (t >= RESET) return capaO(t);
      return seqSt([
        [0, capaO],
        [GO, (tt) => seiza(OBS_X, { face: -1, lean: -0.25, head: -0.25, dy: -4 }), 0.08],   // a bomba da Motivação: tranco
        [0.75, (tt) => seiza(OBS_X, { face: -1, lean: 0.05, head: -0.05, dy: tremble(tt, 1.3, 2) }), 0.3],
        [SHOVE, (tt) => { const u = seg(tt, SHOVE, OLAND); return floatSt(lerp(OBS_X, 1230, easeOut(u)), FLOOR - 120 - 60 * Math.sin(Math.PI * u), { face: -1, rot: 1.6 * easeOut(u), lean: -0.3, head: 0.3,
          hands: (y) => [[OBS_X + 60, y - 120], [OBS_X - 30, y - 100]].map((p) => [p[0] + (lerp(OBS_X, 1230, easeOut(u)) - OBS_X), p[1]]) }); }, 0.06, easeOut],
        [OLAND, (tt) => floatSt(1230, FLOOR - 36, { face: -1, lean: -0.6, head: 0.3, fF: [1230 + 120, FLOOR - 14], fB: [1230 + 80, FLOOR - 14], hands: (y) => [[1270, FLOOR - 70], [1180, FLOOR - 14]] }), 0.12, easeIn],
        [2.7, (tt) => seiza(1200, { face: -1, lean: 0.35, head: 0.2 }), 0.4],
        [3.05, (tt) => seiza(OBS_X, { face: -1, lean: 0.08, head: -0.05, dy: tremble(tt, 2.1, 1.2 + 2.5 * pain(tt)) }), 0.5],   // volta para o lugar
        [8.75, (tt) => seiza(OBS_X, { face: -1, lean: 0.18, head: 0.2, dy: tremble(tt, 2.1, 1.5 + 2.5 * pain(tt)) }), 0.2],      // dói
        [9.3, (tt) => seiza(OBS_X, { face: -1, lean: 0.08, head: -0.05, dy: tremble(tt, 2.1, 1.5 + 2.5 * pain(tt)) }), 0.4],
        [ERISE + 0.1, (tt) => seiza(OBS_X, { face: -1, lean: 0.0, head: -0.3, dy: tremble(tt, 2.1, 2) }), 0.3],   // ela lidera: cabeça erguida
        [PRESS, (tt) => seiza(1110, { face: -1, lean: 0.7, head: 0.5, dy: 8, hands: (y) => [toL(1110, -1, [1080, y - 40]), toL(1110, -1, [1090, y - 30])] }), 0.08, easeOut],   // a barriga
        [15.85, (tt) => seiza(OBS_X + 20, { face: -1, lean: 0.12, head: 0.05, dy: tremble(tt, 2.1, 3) }), 0.35],
        [OSHOVE - 0.15, (tt) => seiza(OBS_X, { face: -1, lean: 0.5, head: -0.1, dy: -10, hands: (y) => [toL(OBS_X, -1, [930, FLOOR - 170]), toL(OBS_X, -1, [935, FLOOR - 150])] }), 0.12, easeOut],   // empurra o Ego
        [16.75, (tt) => seiza(OBS_X, { face: -1, lean: 0.1, head: -0.1, dy: tremble(tt, 2.1, 3) }), 0.3],
        [EGRAB, (tt) => seiza(OBS_X, { face: -1, lean: -0.2, head: -0.3, dy: -6 }), 0.1],
        [OLIFT, (tt) => { const u = seg(tt, OLIFT, ODRIFT); return floatSt(lerp(OBS_X, 1060, u), lerp(FLOOR - 90, FLOOR - 330, easeInOut(u)), { face: -1, lean: -0.15, head: 0.25, ph: tt * 4, kick: 0.3 }); }, 0.15],
        [ODRIFT, (tt) => { const u = seg(tt, ODRIFT, LOOK); return floatSt(lerp(1060, 1040, u), lerp(FLOOR - 330, SURF + 150, easeOut(u)), { face: -1, rot: -0.15 * Math.sin(tt * 1.7), lean: -0.2, head: 0.6,
          hands: (y) => [[1040 - 20 + 78, y - 30 + 6 * Math.sin(tt * 2)], [1040 - 50, y - 20]] }); }, 0.3],   // boiando mole, quase sem ar
        [LOOK, (tt) => floatSt(1040, SURF + 150, { face: -1, rot: -0.35, lean: 0.1, head: 0.9, hands: (y) => [[1040 + 80, y - 30], [1040 - 50, y - 20]] }), 0.25],   // olha para baixo: a luz no tijolo
        [DIVE, (tt) => { const p = path2([[DIVE, 1040, SURF + 150, 'i'], [SAVE, 1210, FLOOR - 140, 'i'], [DUR, 1210, FLOOR - 140, 's']], tt); return swimSt(p[0], p[1], tt, { face: 1, ang: 2.45, per: 0.4 }); }, 0.12],
        [SAVE - 0.04, (tt) => floatSt(1215, FLOOR - 150, { face: 1, rot: 2.3, lean: 0, head: -0.2, hands: () => { const q = [BRX - 1215, BREST[1] - (FLOOR - 150)], s = Math.sin(-2.3), c0 = Math.cos(-2.3);
          const lq = [1215 + q[0] * c0 - q[1] * s, FLOOR - 150 + q[0] * s + q[1] * c0]; return [lq, [lq[0] - 10, lq[1] + 6]]; } }), 0.06],   // a mão no tijolo
        [BOOM, (tt) => seiza(1250, { face: -1, lean: 0.12, head: -0.05, dy: 6, hands: lap(1250, -1) }), 0.16, easeOut],   // bate no fundo, ancorada
        [EPULL, (tt) => { const k = Math.sin(TAU * tt / 0.5); return seiza(1250, { face: -1, lean: 0.3 - 0.06 * k, head: -0.15, dy: 2 * k, hands: (y) => [toL(1250, -1, [1180 - 12 * k, FLOOR - 150]), toL(1250, -1, [1210, y + 38])] }); }, 0.15],   // puxada, não sai
        [EOUT + 0.2, (tt) => seiza(1250, { face: -1, lean: 0.06, head: -0.15, hands: lap(1250, -1) }), 0.3],
        [24.4, (tt) => seiza(1250, { face: -1, lean: 0.02, head: -0.3 + 0.03 * breathe(tt), hands: lap(1250, -1) }), 0.5],   // calma, mais um pouco
        [OPUSH, (tt) => { const y = curve([[0, FLOOR - 120, 's'], [OPUSH, FLOOR - 120, 's'], [OSURF, SURF + 92, 'i'], [DUR, SURF + 92, 's']], tt); return riseSt(curve([[0, 1250, 's'], [OPUSH, 1250, 's'], [OSURF, 1200, 's'], [DUR, 1200, 's']], tt), y, tt, { face: -1, up: 1 }); }, 0.2],
        [OSURF, (tt) => treadSt(1200, tt, { face: -1, dy: -40 * span(tt, OSURF, OSURF + 0.15, OSURF + 0.5, OSURF + 1.2), hands: (y) => [[1200 + 16, y - 194 + 14 * Math.sin(TAU * tt / 0.55)], [1200 - 4, y - 192 + 14 * Math.sin(TAU * tt / 0.55)]] }), 0.15],   // o tijolo lá em cima
        [TOSS - 0.15, (tt) => treadSt(1200, tt, { face: -1, lean: 0.25, hands: (y) => [[1200 + 90, y - 60], [1200 + 76, y - 50]] }), 0.15],   // joga o tijolo de volta
        [29.2, (tt) => treadSt(1200, tt, { face: -1 }), 0.3],
        [DIVE2, (tt) => { const p = path2([[DIVE2, 1200, SURF + 120, 'i'], [SET2 - 0.1, 1110, FLOOR - 120, 'o'], [DUR, 1110, FLOOR - 120, 's']], tt); return swimSt(p[0], p[1], tt, { face: -1, ang: 2.4, per: 0.5 }); }, 0.2],
        [SET2, (tt) => seiza(OBS_X, { face: -1, lean: 0.08, head: -0.08, dy: tremble(tt, 1.3, 2.2) }), 0.45],
        [31.6, capaO, 0.5],
      ], t);
    },
    ego: (t) => {
      const capaE = (tt) => seiza(EGO_X, { lean: 0.1 + 0.02 * jitOf(tt, 2.2), head: -0.06, dy: tremble(tt, 0.4, 2.2) });
      if (t >= RESET) return capaE(t);
      return seqSt([
        [0, capaE],
        [GO, (tt) => seiza(EGO_X, { lean: -0.25, head: -0.25, dy: -4 }), 0.08],
        [0.75, (tt) => seiza(EGO_X, { lean: 0.05, head: -0.15 }), 0.3],
        [ELUNGE, (tt) => { const u = seg(tt, ELUNGE, SHOVE); return floatSt(lerp(EGO_X, 975, easeIn(u)), FLOOR - 110, { lean: 0.9, head: -0.6, ph: tt * 14, kick: 0.6, hands: (y) => [[lerp(EGO_X, 975, easeIn(u)) + 110, y - 60], [lerp(EGO_X, 975, easeIn(u)) + 96, y - 40]] }); }, 0.15],   // a ombrada
        [SHOVE + 0.25, (tt) => seiza(EGO_X + 30, { lean: 0.15, head: -0.1 }), 0.45],
        [2.6, (tt) => seiza(EGO_X, { lean: -0.08 + 0.05 * Math.sin(tt * 24), head: -0.3, dy: 2 * Math.sin(tt * 24) }), 0.35],   // ri por dentro
        [3.4, (tt) => seiza(EGO_X, { lean: 0.08, head: -0.06, dy: tremble(tt, 0.4, 1.2) }), 0.3],
        [EFAKE, (tt) => floatSt(EGO_X, curve([[0, FLOOR - 110, 's'], [EFAKE, FLOOR - 110, 's'], [ESW0, FLOOR - 230, 's'], [DUR, FLOOR - 230, 's']], tt), { lean: -0.25, head: 0.55, hands: (y) => [[EGO_X + 70, y - 20], [EGO_X - 50, y - 10]] }), 0.35],   // finge que está sem ar
        [ESW0, (tt) => { const p = path2([[ESW0, EGO_X, FLOOR - 230, 's'], [TICK - 0.1, 600, FLOOR - 250, 's'], [DUR, 600, FLOOR - 250, 's']], tt); return swimSt(p[0], p[1], tt, { face: -1, per: 0.5 }); }, 0.25],
        [TICK - 0.1, (tt) => { const k = Math.sin(tt * 55); return floatSt(590, FLOOR - 250, { face: -1, lean: 0.35, head: -0.2, ph: tt * 6, kick: 0.4, hands: (y) => [toL(590, -1, [500 + 8 * k, FLOOR - 330 + 10 * k]), toL(590, -1, [505 - 8 * k, FLOOR - 310 - 8 * k])] }); }, 0.15],   // cócegas
        [MBURST + 0.05, (tt) => floatSt(600, FLOOR - 250, { face: -1, lean: -0.2 + 0.06 * Math.sin(tt * 24), head: -0.35, ph: tt * 6, kick: 0.4, hands: (y) => [[650, y - 30], [630, y - 24]] }), 0.2],   // ri
        [6.75, (tt) => { const p = path2([[6.75, 600, FLOOR - 250, 's'], [7.45, EGO_X, FLOOR - 160, 's'], [DUR, EGO_X, FLOOR - 160, 's']], tt); return swimSt(p[0], p[1], tt, { face: 1, per: 0.5 }); }, 0.2],
        [7.45, (tt) => seiza(EGO_X, { lean: 0.08, head: -0.06, dy: tremble(tt, 0.4, 1.4) }), 0.35],
        [ESW2, (tt) => { const p = path2([[ESW2, EGO_X, FLOOR - 160, 's'], [EFACE, 1345, FLOOR - 190, 's'], [DUR, 1345, FLOOR - 190, 's']], tt); return swimSt(p[0], p[1], tt, { face: 1, per: 0.45 }); }, 0.2],
        [EFACE, (tt) => { const k = Math.sin(tt * 18); return floatSt(1350, FLOOR - 180, { lean: 0.3, head: -0.1 + 0.1 * k, ph: tt * 5, kick: 0.4, hands: (y) => [[1440 + 18 * k, FLOOR - 220 + 10 * k], [1430 - 18 * k, FLOOR - 205 - 8 * k]] }); }, 0.15],   // careta
        [FLIP - 0.1, (tt) => { const u = seg(tt, FLIP, DBURST); return floatSt(1360, FLOOR - 180 - 60 * u, { lean: 0.35, head: -0.2, ph: tt * 9, kick: 0.8, hands: (y) => [[1450, FLOOR - 170 - 140 * u], [1440, FLOOR - 150 - 140 * u]] }); }, 0.12],   // levanta e vira
        [11.55, (tt) => floatSt(1340, FLOOR - 250, { lean: -0.2 + 0.06 * Math.sin(tt * 24), head: -0.35, ph: tt * 5, kick: 0.4, hands: (y) => [[1390, y - 30], [1372, y - 24]] }), 0.2],
        [11.85, (tt) => { const p = path2([[11.85, 1340, FLOOR - 250, 's'], [12.65, EGO_X, FLOOR - 160, 's'], [DUR, EGO_X, FLOOR - 160, 's']], tt); return swimSt(p[0], p[1], tt, { face: -1, per: 0.5 }); }, 0.2],
        [12.65, (tt) => seiza(EGO_X, { lean: 0.08, head: -0.06, dy: tremble(tt, 0.4, 1.6) }), 0.35],
        [ELEAK, (tt) => seiza(EGO_X, { lean: -0.2, head: -0.4, dy: tremble(tt, 0.4, 5) }), 0.1],   // vaza ar
        [ERISE, (tt) => floatSt(EGO_X + 10, curve([[0, FLOOR - 95, 's'], [ERISE, FLOOR - 95, 's'], [EDOWN, FLOOR - 240, 'o'], [DUR, FLOOR - 240, 's']], tt), { lean: -0.1, head: -0.2, ph: tt * 9, kick: 0.7,
          hands: (y) => [[EGO_X + 70 + 20 * Math.sin(tt * 11), y - 120], [EGO_X - 40 - 20 * Math.sin(tt * 11), y - 110]] }), 0.2],   // está subindo
        [EDOWN, (tt) => { const p = path2([[EDOWN, EGO_X + 10, FLOOR - 240, 's'], [PRESS - 0.1, 960, FLOOR - 170, 's'], [DUR, 960, FLOOR - 170, 's']], tt); return swimSt(p[0], p[1], tt, { face: 1, ang: 1.9, per: 0.35 }); }, 0.15],
        [PRESS - 0.12, (tt) => floatSt(965, FLOOR - 165, { lean: 0.75, head: -0.4, ph: tt * 8, kick: 0.6, hands: (y) => [[1068, FLOOR - 140], [1060, FLOOR - 120]] }), 0.1, easeOut],   // aperta a barriga dela
        [15.75, (tt) => seiza(EGO_X + 30, { lean: 0.0, head: -0.25, dy: tremble(tt, 0.4, 1.5) }), 0.4],   // ele lidera
        [OSHOVE, (tt) => seiza(EGO_X - 10, { lean: -0.55, head: -0.4, dy: -10 }), 0.08, easeOut],   // levou o empurrão
        [16.8, (tt) => seiza(EGO_X, { lean: 0.1, head: -0.05, dy: tremble(tt, 0.4, 3) }), 0.25],
        [EGRAB - 0.1, (tt) => { const u = seg(tt, OLIFT, ODRIFT), hy = lerp(FLOOR - 190, FLOOR - 420, easeInOut(u)); return floatSt(lerp(985, 975, u), lerp(FLOOR - 120, FLOOR - 260, easeInOut(u)), { lean: 0.35, head: -0.3, ph: tt * 10, kick: 0.9,
          hands: (y) => [[1050, hy], [1040, hy + 14]] }); }, 0.12],   // a agarra e joga para cima
        [ODRIFT + 0.05, (tt) => { const p = path2([[ODRIFT + 0.05, 975, FLOOR - 260, 's'], [18.55, EGO_X, FLOOR - 130, 's'], [DUR, EGO_X, FLOOR - 130, 's']], tt); return swimSt(p[0], p[1], tt, { face: -1, ang: 2.0, per: 0.5 }); }, 0.15],
        [18.55, (tt) => seiza(EGO_X, { lean: 0.05, head: -0.1 }), 0.3],
        [ECHEER, (tt) => seiza(EGO_X, { lean: -0.05, head: -0.35, hands: (y) => [[EGO_X + 34, y - 196 + 16 * Math.sin(TAU * tt / 0.5)], [EGO_X - 4, y - 190 - 16 * Math.sin(TAU * tt / 0.5)]] }), 0.3],   // comemora
        [19.9, (tt) => seiza(EGO_X, { lean: 0.02, head: -0.3, hands: (y) => [[EGO_X + 30, y + 30], [EGO_X + 10, y + 36]] }), 0.3],   // olha ela mergulhar
        [EAPP, (tt) => { const p = path2([[EAPP, EGO_X, FLOOR - 140, 's'], [EPULL, 1060, FLOOR - 230, 's'], [DUR, 1060, FLOOR - 230, 's']], tt); return swimSt(p[0], p[1], tt, { face: 1, per: 0.45 }); }, 0.2],
        [EPULL, (tt) => { const k = Math.sin(TAU * tt / 0.5); return floatSt(1050 - 8 * k, FLOOR - 230, { rot: -0.55, lean: -0.1, head: -0.2, ph: tt * 12, kick: 1, handsW: () => [[1183 - 12 * k, FLOOR - 150], [1175 - 12 * k, FLOOR - 140]] }); }, 0.15],   // puxa
        [EOUT, (tt) => floatSt(1080, FLOOR - 220, { lean: -0.3, head: -0.5, ph: tt * 12, kick: 1, hands: (y) => [[1180, y - 150], [1100, y - 140]] }), 0.1],   // acabou o ar
        [EUP, (tt) => { const y = curve([[0, FLOOR - 220, 's'], [EUP, FLOOR - 220, 's'], [ESURF, SURF + 92, 'i'], [DUR, SURF + 92, 's']], tt); return riseSt(lerp(1080, 1100, seg(tt, EUP, ESURF)), y, tt, {}); }, 0.1],
        [ESURF, (tt) => treadSt(1100, tt, { lean: 0.2, head: -0.4 + 0.1 * Math.sin(tt * 9), dy: -20 * span(tt, ESURF, ESURF + 0.1, ESURF + 0.3, ESURF + 0.8) }), 0.15],   // ofegando
        [25.0, (tt) => { const x = curve([[0, 1100, 's'], [25.0, 1100, 's'], [26.2, 900, 's'], [DUR, 900, 's']], tt); return treadSt(x, tt, { face: 1 }); }, 0.3],
        [26.4, (tt) => treadSt(900, tt, { face: 1, head: 0.45, lean: 0.1 }), 0.4],   // cabeça baixa
        [REMATCH, (tt) => treadSt(900, tt, { face: 1, head: -0.2, hands: (y) => [[900 + 70, y + 60], [900 - 40, SURF + 34]] }), 0.2],   // aponta para o fundo: revanche
        [DIVE2, (tt) => { const p = path2([[DIVE2, 900, SURF + 120, 'i'], [SET2 - 0.1, 840, FLOOR - 120, 'o'], [DUR, 840, FLOOR - 120, 's']], tt); return swimSt(p[0], p[1], tt, { face: -1, ang: 2.4, per: 0.5 }); }, 0.2],
        [SET2, (tt) => seiza(EGO_X, { lean: 0.1, head: -0.06, dy: tremble(tt, 0.4, 2.2) }), 0.45],
        [31.6, capaE, 0.5],
      ], t);
    },
    mot: (t) => {
      if (t < GO || t >= RESET) { const tt = t >= RESET ? t - DUR : t; return tuck(960, SURF - 40 - 1300 * (GO - tt), { rot: 4 * tt }); }   // caindo de bomba (no fim, lá em cima, fora do quadro)
      return seqSt([
        [GO, (tt) => tuck(960, lerp(SURF - 40, FLOOR - 70, easeOut(seg(tt, GO, MBOT))), { rot: 4 * tt })],
        [MBOT, (tt) => floatSt(960, FLOOR - 140 - 120 * smooth(seg(tt, MBOT, 1.3)), { lean: 0.2, head: -0.3, ph: tt * 8, kick: 0.6, hands: (y) => [[1010, y - 170], [920, y - 160]] }), 0.25],
        [1.3, (tt) => { const p = path2([[1.3, 960, FLOOR - 260, 's'], [MFL0, 470, FLOOR - 300, 's'], [DUR, 470, FLOOR - 300, 's']], tt); return swimSt(p[0], p[1], tt, { face: -1, per: 0.4 }); }, 0.2],
        [MFL0, (tt) => tuck(470, FLOOR - 300, { face: 1, rot: TAU * 3 * smooth(seg(tt, MFL0, EFAKE)) }), 0.2],   // cambalhotas
        [EFAKE + 0.05, (tt) => floatSt(470, FLOOR - 300, { lean: 0.05, head: -0.15, ph: tt * 5, kick: 0.5 }), 0.25],
        [MCHEER, (tt) => floatSt(470, FLOOR - 300 - 10 * hop(tt), { rot: 0.15 * Math.sin(tt * 5), lean: -0.05, head: -0.35, ph: tt * 8, kick: 0.6,
          hands: (y) => [[504, y - 196 + 18 * Math.sin(TAU * tt / 0.35)], [466, y - 190 - 18 * Math.sin(TAU * tt / 0.35)]] }), 0.2],   // comemora antes da hora
        [TICK, (tt) => { const k = Math.sin(tt * 30); return floatSt(470, FLOOR - 300, { lean: -0.3 + 0.12 * k, head: -0.4 + 0.12 * k, ph: tt * 9, kick: 0.9, hands: (y) => [[520, y - 60], [500, y - 50]] }); }, 0.1],   // gargalhada
        [MUP, (tt) => { const y = curve([[0, FLOOR - 300, 's'], [MUP, FLOOR - 300, 's'], [MSURF, SURF + 92, 'i'], [DUR, SURF + 92, 's']], tt); return riseSt(lerp(470, 380, seg(tt, MUP, MSURF)), y, tt); }, 0.1],
        [MSURF, (tt) => treadSt(curve([[0, 380, 's'], [MSURF, 380, 's'], [MHANG, PL + 46, 's'], [DUR, PL + 46, 's']], tt), tt, { face: -1, head: -0.45 }), 0.15],
        [MHANG, (tt) => hangEdge(-1, tt), 0.2],
        [MSIT, (tt) => sitEdge(-1, tt), 0.4],
        [11.3, (tt) => sitEdge(-1, tt, { lean: 0.1, head: 0.1, hands: (y, x) => [[x + 34, y - 168], [x + 8, y - 170]] }), 0.25],   // mãos na cabeça (a Disciplina caiu)
        [12.4, (tt) => sitEdge(-1, tt), 0.4],
        [13.9, (tt) => sitEdge(-1, tt, { dy: -8 * hop(tt), head: -0.3, hands: (y, x) => [[x + 34, y - 196 + 16 * Math.sin(TAU * tt / 0.4)], [x + 2, y - 190 - 16 * Math.sin(TAU * tt / 0.4)]] }), 0.25],   // torce
        [EGRAB, (tt) => sitEdge(-1, tt, { lean: 0.15, head: 0.15, hands: (y, x) => [[x + 34, y - 168], [x + 8, y - 170]] }), 0.25],
        [rt(BOOM), (tt) => sitEdge(-1, tt, { lean: 0.0, head: -0.3, hands: (y, x) => [[x + 40, y - 150], [x + 20, y - 140]] }), 0.2],
        [OSURF, (tt) => standDeck(PL - 100, 1, { dy: -16 * hop(tt), head: -0.3, hands: (y) => [[PL - 100 + 34, y - 196 + 16 * Math.sin(TAU * tt / 0.4)], [PL - 100 + 2, y - 190 - 16 * Math.sin(TAU * tt / 0.4)]] }), 0.35],   // pula na borda
        [29.0, (tt) => standDeck(PL - 100, 1, {}), 0.4],
        [30.4, (tt) => standDeck(PL - 70, 1, { dy: 30, lean: 0.45, head: -0.25, hands: (y) => [[PL - 70 - 50, y + 20], [PL - 70 - 64, y + 10]] }), 0.4],   // prepara a bomba
      ], t);
    },
    dis: (t) => {
      const med = (tt) => seiza(DIS_X, { face: -1, lean: 0.0, head: -0.06 + 0.02 * breathe(tt), hands: (y) => [toL(DIS_X, -1, [DIS_X - 34, y + 30]), toL(DIS_X, -1, [DIS_X - 26, y + 32])] });
      if (t >= RESET) return med(t);
      return seqSt([
        [0, med],
        [FLIP, (tt) => { const u = seg(tt, FLIP, DUP); return tuck(lerp(DIS_X, 1530, u), lerp(FLOOR - 90, FLOOR - 330, easeOut(u)), { face: -1, rot: -(TAU + 0.6) * easeOut(u) }); }, 0.12],   // virada de cabeça para baixo
        [DUP, (tt) => { const y = curve([[0, FLOOR - 330, 's'], [DUP, FLOOR - 330, 's'], [DSURF, SURF + 92, 'i'], [DUR, SURF + 92, 's']], tt); return riseSt(lerp(1530, 1600, seg(tt, DUP, DSURF)), y, tt, { face: -1 }); }, 0.15],
        [DSURF, (tt) => treadSt(curve([[0, 1600, 's'], [DSURF, 1600, 's'], [DHANG, PR - 46, 's'], [DUR, PR - 46, 's']], tt), tt, { face: 1, head: -0.4 }), 0.15],
        [DHANG, (tt) => hangEdge(1, tt), 0.2],
        [DSIT, (tt) => sitEdge(1, tt), 0.4],
        [14.0, (tt) => sitEdge(1, tt, { lean: 0.25, head: 0.0, hands: (y, x) => [[x + 46, y + 10], [x + 30, y + 14]] }), 0.4],   // inclinada, assistindo
        [ESURF, (tt) => { const k = Math.abs(Math.sin(TAU * tt / 0.8)); return sitEdge(1, tt, { lean: 0.05, head: -0.1, hands: (y, x) => [[x + 46, y - 62], [x + 46 - 26 * k, y - 60 + 18 * k]] }); }, 0.3],   // palmas
        [29.4, (tt) => sitEdge(1, tt), 0.4],
      ], t);
    },
  };
  const statesAt = (w) => { const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](w); R[k] = rigP(S[k]); } return { S, R }; };
  const hipW = (k, w) => { const st = stateOf[k](w); return [st.x, st.hipY]; };
  const headW = (() => { const cache = new Map(); return (k, w) => { const key = k + Math.round(w * 1000); let v = cache.get(key); if (!v) { const st = stateOf[k](w); v = toW(st, rigP(st).head); cache.set(key, v); } return v; }; })();

  // ---------- câmera: planos de 1–2 s, transições suaves; alguns seguem alguém (fol) ----------
  const F0 = { cx: 970, cy: FLOOR - 190, s: 1.95, r: -0.03, fx: 1 };   // capa: os dois ajoelhados no fundo, cara a cara
  const fol = (k, o) => Object.assign({ s: 1.6, r: 0, fx: 1, fol: k, dx: 0, dy: -60 }, o);
  const SH = [
    [0.0, F0, 0],
    [GO - 0.02, { cx: 965, cy: FLOOR - 250, s: 1.6, r: 0.04, fx: 1 }, 0.12],      // a bomba
    [0.7, { cx: 960, cy: FLOOR - 170, s: 2.1, r: -0.03, fx: 1 }, 0.2],            // bate no fundo, entre os dois
    [1.3, { cx: 1010, cy: FLOOR - 190, s: 1.85, r: 0.03, fx: 1 }, 0.25],          // a ombrada do Ego
    [1.9, { cx: 1130, cy: FLOOR - 170, s: 2.2, r: -0.05, fx: 1 }, 0.15],          // ela rola soltando ar
    [2.55, { cx: 960, cy: FLOOR - 330, s: 0.68, r: 0, fx: 1 }, 0.4],              // a piscina inteira
    [3.4, fol('mot', { s: 1.75, dy: -40, r: 0.03 }), 0.4],                         // cambalhotas
    [4.3, { cx: 680, cy: FLOOR - 250, s: 1.2, r: -0.02, fx: 1 }, 0.35],           // o Ego finge; ela comemora
    [5.15, fol('ego', { s: 1.6, dx: -40, dy: -40, r: 0.02 }), 0.35],               // ele vai até ela
    [5.8, { cx: 520, cy: FLOOR - 310, s: 2.2, r: 0.04, fx: 1 }, 0.25],            // cócegas
    [6.45, { cx: 450, cy: FLOOR - 390, s: 1.3, r: -0.03, fx: 1 }, 0.2],           // gargalhada e sobe
    [7.0, { cx: 330, cy: SURF - 20, s: 1.6, r: 0.02, fx: 1 }, 0.25],              // fura a superfície
    [7.95, { cx: 1120, cy: FLOOR - 200, s: 1.7, r: -0.02, fx: 1 }, 0.45],         // a Obsessão aguentando
    [8.8, { cx: 1460, cy: FLOOR - 200, s: 2.3, r: 0.03, fx: 1 }, 0.35],           // a Disciplina, imóvel
    [9.4, { cx: 1180, cy: FLOOR - 240, s: 1.3, r: 0, fx: 1 }, 0.3],               // o Ego nada até ela
    [10.0, { cx: 1420, cy: FLOOR - 220, s: 2.1, r: -0.03, fx: 1 }, 0.25],         // careta; ela nem pisca
    [10.85, { cx: 1470, cy: FLOOR - 300, s: 1.45, r: 0.04, fx: 1 }, 0.2],         // a virada
    [11.75, { cx: 1630, cy: SURF + 20, s: 1.35, r: -0.02, fx: 1 }, 0.3],          // ela sobe
    [12.7, { cx: 960, cy: FLOOR - 330, s: 0.9, r: 0, fx: 1 }, 0.4],
    [13.35, { cx: 970, cy: FLOOR - 190, s: 2.0, r: 0.03, fx: 1 }, 0.35],          // Ego × Obsessão
    [13.75, { cx: 900, cy: FLOOR - 230, s: 2.2, r: -0.04, fx: 1 }, 0.2],          // ele vaza ar e sobe
    [14.45, { cx: 230, cy: DECK - 80, s: 1.7, r: 0.03, fx: 1 }, 0.3],             // a Motivação torce
    [15.0, { cx: 1000, cy: FLOOR - 180, s: 2.2, r: 0.04, fx: 1 }, 0.25],          // a barriga
    [15.7, { cx: 1060, cy: FLOOR - 170, s: 2.6, r: -0.03, fx: 1 }, 0.25],         // o rosto dela
    [16.2, { cx: 950, cy: FLOOR - 190, s: 2.0, r: 0.04, fx: 1 }, 0.2],            // ela empurra
    [16.8, { cx: 1690, cy: DECK - 70, s: 1.8, r: -0.02, fx: 1 }, 0.3],            // a Disciplina assiste
    [17.15, { cx: 1020, cy: FLOOR - 270, s: 1.5, r: -0.03, fx: 1 }, 0.2],         // ele a joga para cima
    [17.95, fol('obs', { s: 1.9, dy: -70, r: 0.02 }), 0.4],                        // boiando mole
    [18.6, { cx: 950, cy: FLOOR - 310, s: 1.4, r: -0.03, fx: 1 }, 0.35],          // o Ego comemora
    [19.2, { cx: 1060, cy: SURF + 60, s: 2.1, r: 0.03, fx: 1 }, 0.3],             // ela, quase sem ar
    [19.45, { cx: 1180, cy: FLOOR - 280, s: 1.15, r: 0.0, fx: 1 }, 0.25],         // a luz acende no tijolo; ela mergulha
    [20.08, { cx: 1270, cy: FLOOR - 50, s: 3.6, r: 0.04, fx: 1 }, 0.22],          // câmera lenta: a mão no tijolo
    [20.58, { cx: 1180, cy: FLOOR - 170, s: 3.0, r: -0.03, fx: 1 }, 0.18],        // o rosto
    [rt(BOOM) + 0.05, { cx: 1180, cy: FLOOR - 220, s: 1.6, r: -0.05, fx: 1 }, 0.15],   // ancorada
    [21.35, { cx: 1170, cy: FLOOR - 200, s: 1.85, r: 0.03, fx: 1 }, 0.3],         // ele tenta puxar
    [22.3, { cx: 1160, cy: FLOOR - 190, s: 2.1, r: -0.04, fx: 1 }, 0.3],          // ela não sai
    [23.0, { cx: 1130, cy: FLOOR - 300, s: 1.3, r: 0.02, fx: 1 }, 0.2],           // ele dispara para cima
    [23.7, { cx: 1110, cy: SURF - 10, s: 1.7, r: -0.03, fx: 1 }, 0.25],           // ofegando
    [24.4, { cx: 1250, cy: FLOOR - 170, s: 2.2, r: 0.02, fx: 1 }, 0.4],           // ela, sozinha, calma
    [25.15, { cx: 1220, cy: FLOOR - 330, s: 1.2, r: -0.02, fx: 1 }, 0.3],         // sobe
    [25.85, { cx: 1190, cy: SURF - 90, s: 1.5, r: 0.03, fx: 1 }, 0.2],            // o tijolo lá em cima
    [26.8, { cx: 960, cy: SURF + 60, s: 0.66, r: 0, fx: 1 }, 0.4],                // todo mundo
    [27.7, { cx: 210, cy: DECK - 100, s: 1.6, r: 0.03, fx: 1 }, 0.35],            // a Motivação pulando
    [28.3, { cx: 1690, cy: DECK - 80, s: 1.7, r: -0.02, fx: 1 }, 0.35],           // a Disciplina aplaude
    [28.85, { cx: 1060, cy: SURF - 40, s: 1.5, r: 0.02, fx: 1 }, 0.3],            // joga o tijolo; o Ego pede revanche
    [29.6, { cx: 990, cy: FLOOR - 270, s: 1.3, r: -0.02, fx: 1 }, 0.35],          // os dois mergulham
    [30.5, { cx: 970, cy: FLOOR - 200, s: 1.75, r: 0.02, fx: 1 }, 0.35],
    [UP0, { cx: 970, cy: FLOOR + 10, s: 1.6, r: 0, fx: 1 }, 0.45],                // durante o teclado: os dois inteiros entre o texto e o teclado
    [END0, F0, DUR - END0],
  ];
  const lerpCam = (A, B, e) => ({ cx: lerp(A.cx, B.cx, e), cy: lerp(A.cy, B.cy, e), s: Math.exp(lerp(Math.log(A.s), Math.log(B.s), e)), r: lerp(A.r, B.r, e), fx: 1 });
  function heldCam(i, t) {
    const [t0, F] = SH[i], t1 = i < SH.length - 1 ? SH[i + 1][0] : DUR, last = i === SH.length - 1, u = last ? 0 : (t - t0) / (t1 - t0);
    let cx = F.cx, cy = F.cy; if (F.fol) { const h = hipW(F.fol, wt(t)); cx = h[0] + F.dx; cy = h[1] + F.dy; }
    return { cx, cy, s: F.s * (1 + 0.05 * u), r: F.r * (1 - 0.25 * u), fx: 1 };
  }
  function camBase(t) {
    let i = 0; while (i < SH.length - 1 && t >= SH[i + 1][0]) i++;
    const [t0, , d] = SH[i], G = heldCam(i, t);
    if (i > 0 && d > 0) { const u = seg(t, t0, t0 + d); if (u < 1) return lerpCam(heldCam(i - 1, t), G, easeInOut(u)); }
    return G;
  }
  function camAt(t) {
    const C = camBase(t); let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const k = a * Math.exp(-dd * 9); ox += 15 * k * Math.sin(dd * 70); oy += 12 * k * Math.cos(dd * 83); C.s *= 1 + 0.03 * a * Math.exp(-dd * 10); } }
    // balanço leve de câmera dentro d'água
    ox += 4 * Math.sin(TAU * 9 * t / DUR); oy += 3 * Math.sin(TAU * 7 * t / DUR + 1);
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];

  // ---------- água: superfície com ondas, respingos e bolhas ----------
  const SPLASH = [[GO, 960, 1.6], [MSURF, 380, 0.7], [DSURF, 1600, 0.7], [ESURF, 1100, 1.0], [OSURF, 1200, 1.4], [TOSS + 0.1, 1290, 0.4], [DIVE2 + 0.05, 900, 0.8], [DIVE2 + 0.05, 1200, 0.8]];
  const surfY = (x, t) => { let y = SURF + 5 * Math.sin(x * 0.013 + TAU * 11 * t / DUR) + 3 * Math.sin(x * 0.031 - TAU * 17 * t / DUR);
    for (const [ts, xs, a] of SPLASH) { const d = t - ts; if (d < 0 || d > 2.2) continue; const r = Math.abs(x - xs); y += a * 16 * Math.exp(-2.2 * d) * Math.sin(0.045 * r - 11 * d) * Math.exp(-r / 420); }
    return y; };
  const BURSTS = [[GO, 'mot', 40, 0.15], [MBOT, 'mot', 10, 0], [SHOVE + 0.05, 'obs', 24, 0], [EFAKE + 0.1, 'ego', 6, 0], [MCHEER + 0.1, 'mot', 14, 0], [MBURST, 'mot', 46, 0], [DBURST, 'dis', 36, 0], [ELEAK, 'ego', 24, 0],
    [PRESS + 0.05, 'obs', 28, 0], [OSHOVE + 0.05, 'ego', 22, 0], [OLIFT + 0.1, 'obs', 12, 0], [SAVE + 0.02, 'obs', 8, 0], [BOOM + 0.02, 'obs', 10, 0], [EOUT, 'ego', 48, 0], [DIVE2 + 0.1, 'ego', 18, 0], [DIVE2 + 0.1, 'obs', 18, 0]];
  const leak = (k, w) => {   // quanto ar escapa de cada um (bolhinhas contínuas)
    if (k === 'mot') return w >= MBOT && w < MBURST ? 0.85 : 0.2;
    if (k === 'dis') return 0.07;
    if (k === 'ego') return w >= ELEAK && w < EDOWN ? 0.7 : w >= EPULL && w < EOUT ? 0.55 : 0.22;
    return 0.16 + 0.45 * pain(w);
  };
  const hsh = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  function drawBubbles(c, w) {
    c.save(); c.lineWidth = 2.5;
    const one = (x, y, r, a) => { c.globalAlpha = a; c.strokeStyle = 'rgba(236,238,240,0.95)'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.fillStyle = 'rgba(236,238,240,0.18)'; c.fill(); disc(c, [x - r * 0.35, y - r * 0.35], Math.max(1, r * 0.28), 'rgba(255,255,255,0.8)'); };
    // contínuas: grade de 0,1 s; cada emissão decide pelo hash se sai bolha
    for (let ki = 0; ki < KS.length; ki++) { const k = KS[ki];
      for (let n = Math.floor((w - 2.0) / 0.1); n <= Math.floor(w / 0.1); n++) { const te = n * 0.1; if (te < 0) continue; const id = n * 7 + ki * 1000;
        if (hsh(id) > leak(k, te)) continue; const h = headW(k, te); if (h[1] < SURF + 20) continue;
        const d = w - te, x = h[0] + 18 + 10 * Math.sin(d * 7 + id) * Math.min(1, d * 2), y = h[1] - 20 - 260 * d - 40 * d * d; if (y < surfY(x, w) + 6) continue;
        one(x, y, 3 + 5 * hsh(id + 3) + 2 * d, 0.85 * (1 - smooth(seg(d, 1.5, 2.0)))); } }
    // estouros de ar
    for (const [tb, k, n, del] of BURSTS) { const d = w - tb; if (d < 0 || d > 2.4) continue; const h = headW(k, tb + del);
      for (let i = 0; i < n; i++) { const id = tb * 1000 + i * 13, vx = (hsh(id) - 0.5) * 220, sp = 180 + 260 * hsh(id + 1), r = 4 + 12 * hsh(id + 2) * hsh(id + 2);
        const x = h[0] + 10 + vx * Math.min(d, 0.5) + 14 * Math.sin(d * 6 + i), y = h[1] - 10 - sp * d - 70 * d * d; if (y < surfY(x, w) + 6) continue;
        one(x, y, r + 3 * d, 0.9 * (1 - smooth(seg(d, 1.8, 2.4)))); } }
    c.restore();
  }

  // ---------- cenário: piscina pública à noite ----------
  const LAMPS = [[520, FLOOR - 300], [1640, FLOOR - 300]];
  const TREES = (() => { const r = mulberry32(19), o = []; for (let x = -900; x < 2800; x += 140 + 120 * r()) o.push([x, 160 + 260 * r(), r()]); return o; })();
  function drawBG(c, t) {
    // céu da noite e o fundo acima da água
    const g = c.createLinearGradient(0, DECK - 1300, 0, DECK); g.addColorStop(0, '#08080b'); g.addColorStop(1, '#16161b'); c.fillStyle = g; c.fillRect(-1200, DECK - 1800, 4200, 1820);
    disc(c, [1500, DECK - 980], 40, 'rgba(225,225,230,0.45)');   // lua
    for (const [x, h, k] of TREES) { c.fillStyle = rgb([14 + 6 * k, 14 + 6 * k, 17 + 6 * k]); c.beginPath(); c.ellipse(x, DECK - 160 - h * 0.6, 90 + 40 * k, h * 0.6, 0, 0, TAU); c.fill(); }
    c.fillStyle = '#121216'; c.fillRect(-1200, DECK - 150, 4200, 150);   // muro do clube
    for (let x = -1200; x < 3000; x += 220) { c.fillStyle = '#1a1a1f'; c.fillRect(x, DECK - 160, 14, 160); }
    // escada de salto (trampolim) ao fundo
    c.fillStyle = OUT; c.fillRect(1840, DECK - 520, 16, 520); c.fillRect(1920, DECK - 520, 16, 520); for (let y = DECK - 500; y < DECK; y += 60) c.fillRect(1840, y, 96, 8);
    c.fillRect(1700, DECK - 530, 240, 18);
    // a parede de dentro (azulejos) e o fundo
    const wg = c.createLinearGradient(0, SURF, 0, FLOOR); wg.addColorStop(0, '#5a5d63'); wg.addColorStop(1, '#2c2e33'); c.fillStyle = wg; c.fillRect(PL, DECK, PR - PL, FLOOR - DECK);
    c.strokeStyle = 'rgba(0,0,0,0.22)'; c.lineWidth = 2;
    for (let y = SURF + 30; y < FLOOR; y += 46) { c.beginPath(); c.moveTo(PL, y); c.lineTo(PR, y); c.stroke(); }
    for (let x = PL + 46; x < PR; x += 46) { c.beginPath(); c.moveTo(x, SURF - 20); c.lineTo(x, FLOOR); c.stroke(); }
    c.fillStyle = 'rgba(20,20,24,0.55)'; c.fillRect(950, SURF + 60, 20, FLOOR - SURF - 60); c.fillRect(910, SURF + 60, 100, 20);   // a raia (T) na parede
    // chão da piscina
    const fl = c.createLinearGradient(0, FLOOR, 0, FLOOR + 700); fl.addColorStop(0, '#4a4c52'); fl.addColorStop(1, '#0a0a0c'); c.fillStyle = fl; c.fillRect(PL, FLOOR, PR - PL, 900);
    c.strokeStyle = 'rgba(0,0,0,0.2)'; for (let y = FLOOR + 30; y < FLOOR + 600; y += 40 + (y - FLOOR) * 0.12) { c.beginPath(); c.moveTo(PL, y); c.lineTo(PR, y); c.stroke(); }
    // luzes da piscina na parede (uma queimada, em cima do tijolo)
    const lamp = (x, y, b) => { c.save(); c.globalCompositeOperation = 'lighter'; const gl = c.createRadialGradient(x, y, 0, x, y, 300); gl.addColorStop(0, `rgba(240,242,240,${(0.42 * b).toFixed(3)})`); gl.addColorStop(1, 'rgba(240,242,240,0)'); c.fillStyle = gl; c.fillRect(x - 320, y - 320, 640, 640); c.restore();
      disc(c, [x, y], 21, OUT); disc(c, [x, y], 16, rgb(mixC([44, 44, 50], [120, 120, 126], b))); disc(c, [x, y], 11, rgb(mixC([60, 60, 66], [255, 255, 250], b))); };
    for (const [x, y] of LAMPS) lamp(x, y, 0.9);
    const lb = lampB(t); lamp(BRX + 40, FLOOR - 330, lb);
    if (lb > 0.3) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5 * lb; const cg = c.createLinearGradient(0, FLOOR - 330, 0, FLOOR); cg.addColorStop(0, 'rgba(250,248,236,0.5)'); cg.addColorStop(1, 'rgba(250,248,236,0.15)');
      c.fillStyle = cg; c.beginPath(); c.moveTo(BRX + 25, FLOOR - 330); c.lineTo(BRX + 55, FLOOR - 330); c.lineTo(BRX + 110, FLOOR + 10); c.lineTo(BRX - 110, FLOOR + 10); c.closePath(); c.fill(); c.restore(); }
  }
  function drawBrick(c, t, S) {
    const B = brickAt(t, S), lb = lampB(t), glint = t >= LIT ? clamp(lb) : 0;
    c.save(); c.translate(B.p[0], B.p[1]); c.rotate(B.a);
    if (glint > 0.3 && t < rt(BOOM) + 1) { c.save(); c.globalAlpha = 0.6 * glint; c.filter = 'blur(10px)'; c.fillStyle = '#fffaf0'; c.fillRect(-46, -24, 92, 48); c.restore(); }
    c.fillStyle = OUT; c.beginPath(); c.roundRect(-38, -19, 76, 38, 9); c.fill();
    c.fillStyle = rgb(mixC([70, 70, 76], [176, 176, 182], 0.3 + 0.6 * glint)); c.beginPath(); c.roundRect(-33, -14, 66, 28, 6); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(-28, -10, 56, 5);
    c.restore();
  }
  function drawWater(c, t, C) {
    // véu de água por cima de tudo que está abaixo da superfície
    c.save(); c.beginPath(); c.moveTo(PL - 4, FLOOR + 900); for (let x = PL - 4; x <= PR + 4; x += 16) c.lineTo(x, surfY(x, t)); c.lineTo(PR + 4, FLOOR + 900); c.closePath();
    const g = c.createLinearGradient(0, SURF, 0, FLOOR + 200); g.addColorStop(0, 'rgba(150,156,164,0.16)'); g.addColorStop(1, 'rgba(10,12,16,0.28)'); c.fillStyle = g; c.fill();
    c.clip();
    // raios de luz vindos de cima e cáusticas no fundo (periódicos no loop)
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) { const x0 = PL + 90 + i * 190 + 40 * Math.sin(TAU * 3 * t / DUR + i), a = 0.05 + 0.03 * Math.sin(TAU * 5 * t / DUR + i * 1.7);
      const rg = c.createLinearGradient(0, SURF, 0, FLOOR); rg.addColorStop(0, `rgba(230,234,236,${a.toFixed(3)})`); rg.addColorStop(1, 'rgba(230,234,236,0)'); c.fillStyle = rg;
      c.beginPath(); c.moveTo(x0, SURF); c.lineTo(x0 + 50, SURF); c.lineTo(x0 + 190, FLOOR); c.lineTo(x0 + 80, FLOOR); c.closePath(); c.fill(); }
    c.strokeStyle = 'rgba(230,234,236,0.16)'; c.lineWidth = 3;
    for (let j = 0; j < 3; j++) { c.beginPath(); for (let x = PL; x <= PR; x += 20) { const y = FLOOR + 8 + j * 18 + 6 * Math.sin(x * 0.03 + TAU * (6 + j) * t / DUR + j); x === PL ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); }
    c.restore();
    // a linha da superfície (vista por baixo e por cima)
    c.save(); c.beginPath(); for (let x = PL; x <= PR; x += 12) { const y = surfY(x, t); x === PL ? c.moveTo(x, y) : c.lineTo(x, y); }
    c.strokeStyle = 'rgba(236,238,240,0.55)'; c.lineWidth = 4; c.stroke(); c.strokeStyle = 'rgba(236,238,240,0.18)'; c.lineWidth = 14; c.stroke(); c.restore();
    // respingos
    for (const [ts, xs, a] of SPLASH) { const d = t - ts; if (d < 0 || d > 1.1) continue;
      c.save(); c.fillStyle = '#eceef0';
      for (let i = 0; i < Math.round(26 * a); i++) { const id = ts * 100 + i, vx = (hsh(id) - 0.5) * 520 * a, vy = -(300 + 600 * hsh(id + 1)) * Math.sqrt(a), x = xs + vx * d, y = SURF + vy * d + 1500 * d * d;
        if (y > SURF + 4) continue; c.globalAlpha = 0.9 * (1 - d / 1.1); disc(c, [x, y], 3 + 5 * hsh(id + 2), '#eceef0'); }
      c.globalAlpha = 0.5 * (1 - d / 1.1); c.beginPath(); c.ellipse(xs, SURF - 10, 40 + 160 * d * a, 10 + 20 * d, 0, 0, TAU); c.fillStyle = 'rgba(236,238,240,0.35)'; c.fill(); c.restore(); }
  }
  function drawWalls(c, t) {
    for (const [x0, x1] of [[-1400, PL], [PR, 3200]]) {
      c.fillStyle = '#25262b'; c.fillRect(x0, DECK, x1 - x0, 1600);
      c.fillStyle = '#0c0c0e'; c.fillRect(x0 === -1400 ? PL - 10 : PR, DECK, 10, 1600);
      c.fillStyle = '#d4d4d0'; c.fillRect(x0, DECK - 8, x1 - x0, 16);   // a pedra da borda
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x0, DECK + 8, x1 - x0, 6);
    }
  }
  function drawChar(c, k, t, st, R, extra = {}) {
    const vis = (1 - clamp(st.dep || 0)) * (extra.alpha ?? 1); if (vis < 0.01) return;
    c.save(); c.globalAlpha = vis;
    if (st.rot) { c.translate(st.x, st.hipY); c.rotate(st.rot); c.translate(-st.x, -st.hipY); }
    if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, 0.86, o);
    c.restore();
  }
  function drawWorld(c, t, C, M, S, R) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawBG(c, t);
    for (const k of KS) drawChar(c, k, t, S[k], R[k]);
    drawBrick(c, t, S);
    if (pain(t) > 0.05) { const hp = rigW(S.obs).sh; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
    drawBubbles(c, t);
    drawWater(c, t, C);
    drawWalls(c, t);
    if (t >= BOOM && t < BOOM + 1) { const d = t - BOOM; c.save(); c.globalAlpha = 0.45 * (1 - d); const g = c.createRadialGradient(1250, FLOOR - 10, 0, 1250, FLOOR - 10, 60 + 220 * d); g.addColorStop(0, 'rgba(200,200,204,0.9)'); g.addColorStop(1, 'rgba(200,200,204,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(1250, FLOOR - 10, 60 + 240 * d, 20 + 70 * d, 0, 0, TAU); c.fill(); c.restore(); }   // a areia do fundo levanta
  }

  // ---------- nomes ----------
  function label(c, k, t, x, y, font, vis) {
    const hide = Math.max(kbDark(t), 1 - smooth(seg(y, 330, 420)), 1 - vis); if (hide > 0.99 || x < -150 || x > W + 150) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (1 - hide) * 0.95; c.font = `700 ${font}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], x, y); c.fillStyle = k === HERO ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], x, y); c.restore();
  }
  function labels(c, t, M, C, S, R) {   // nomes em cima de cada um; se dois se encostam, o de cima sobe uma linha
    const font = Math.round(clamp(14 * C.s, 20, 36)); c.save(); c.font = `700 ${font}px "Space Mono", monospace`;
    const L = KS.filter((k) => 1 - clamp(S[k].dep || 0) > 0.3).map((k) => { const pts = [R[k].head, R[k].armF[2], R[k].armB[2], R[k].legF[2], R[k].legB[2], R[k].hip].map((p) => toW(S[k], p)), hd = toW(S[k], R[k].head);
      const top = Math.min(hd[1] - 50, ...pts.slice(1).map((p) => p[1] - 24)), p = proj(M, [hd[0], top - 12]); return { k, x: p[0], y: p[1], w: c.measureText(NAMES[k]).width + 16, vis: 1 - clamp(S[k].dep || 0) }; });
    c.restore(); L.sort((a, b) => b.y - a.y);
    for (let i = 1; i < L.length; i++) for (let pass = 0; pass < 4; pass++) { let hit = false;
      for (let j = 0; j < i; j++) { const A = L[i], B = L[j]; if (Math.abs(A.x - B.x) < (A.w + B.w) / 2 && Math.abs(A.y - B.y) < font * 1.25) { A.y = B.y - font * 1.3; hit = true; } }
      if (!hit) break; }
    for (const o of L) if (o.y > -100 && o.y < H + 100) label(c, o.k, t, o.x, o.y, font, o.vis);
  }
  function renderText(t) { kbRender(t); }   // fim com teclado (teclado.js)

  function renderAt(t) {
    t = ((t % DUR) + DUR) % DUR; t = clamp(t, 0, DUR - 1e-4);
    const w = wt(t), C = camAt(t), M = matOf(C), P = camAt(Math.max(0, t - 1 / 30)), MP = matOf(P);
    const q = [C.cx, C.cy], d1 = proj(M, q), d0 = proj(MP, q), sp = Math.hypot(d1[0] - d0[0], d1[1] - d0[1]) + 900 * Math.abs(Math.log(C.s / P.s));
    const blur = t < 0.04 ? 0 : clamp((sp - 24) * 0.035, 0, 5);
    const { S, R } = statesAt(w);
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H);
    drawWorld(lc, w, C, M, S, R);
    const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
    if (blur > 0.6) { c.save(); c.filter = `blur(${blur.toFixed(1)}px)`; c.drawImage(layer, 0, 0); c.restore(); } else c.drawImage(layer, 0, 0);
    labels(c, w, M, C, S, R);
    c.setTransform(1, 0, 0, 1, 0, 0);
    let fl = 0; for (const [ti, a] of IMPACTS) if (a >= 1 && t >= ti) fl = Math.max(fl, (Math.abs(ti - rt(BOOM)) < 0.01 ? 0.5 : 0.16 * a) * Math.exp(-(t - ti) * 7));
    if (fl > 0.01) { c.fillStyle = `rgba(255,253,246,${Math.min(0.97, fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const slow = span(t, SM0, SM0 + 0.08, SM1 - 0.05, SM1 + 0.05); if (slow > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.18 * slow).toFixed(3)})`; c.fillRect(0, 0, W, 150); c.fillRect(0, H - 150, W, 150); }   // faixas da câmera lenta
    const fa = faint(t); const vg = c.createRadialGradient(540, 960, 480 - 260 * fa, 540, 960, 1250 - 420 * fa); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${(0.62 + 0.33 * fa).toFixed(3)})`); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const bo = blackout(t); if (bo > 0.005) { c.fillStyle = `rgba(0,0,0,${bo.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }

  // agenda de sons (tempo real)
  const R_ = (x) => +rt(x).toFixed(3);
  window.__schedule = { dur: DUR, trans: SH.slice(1).filter((s) => s[2] > 0).map((s) => [s[0], s[2]]), impacts: IMPACTS.map(([a, b]) => [+a.toFixed(3), b]),
    air: SH.map((s, i) => [s[0], i < SH.length - 1 ? SH[i + 1][0] : DUR, !s[1].fol && s[1].cy < SURF + 70 ? 1 : 0]).filter((s) => s[2]).map((s) => [s[0], s[1]]),
    splashes: SPLASH.map((s) => [R_(s[0]), s[2]]), bursts: BURSTS.map((b) => [R_(b[0]), b[2]]), shoves: [SHOVE, PRESS, OSHOVE, EGRAB], thuds: [MBOT, OLAND, R_(BOOM)],
    tickle: [TICK, MBURST], laughs: [[MBURST, MUP], [11.55, 11.85]], gasps: [MSURF, DSURF, ESURF + 0.05, OSURF + 0.1], flip: FLIP, lit: LIT,
    quiet: [QUIET, R_(BOOM)], save: R_(SAVE), boom: R_(BOOM), slow: [SM0, SM1, SM2], up0: UP0, dark: [DK0, END0], toss: TOSS,
    swims: [[1.3, MFL0, 0.4], [ESW0, TICK - 0.1, 0.5], [6.75, 7.45, 0.5], [ESW2, EFACE, 0.45], [11.85, 12.65, 0.5], [EDOWN, PRESS - 0.1, 0.35], [ODRIFT + 0.05, 18.55, 0.5], [R_(DIVE), R_(SAVE), 0.4], [EAPP, EPULL, 0.45], [DIVE2, SET2, 0.5]],
    kicks: [[ERISE, EDOWN], [EPULL, EOUT], [EUP, ESURF], [MUP, MSURF], [DUP, DSURF], [OPUSH, OSURF]],
    claps: [ESURF, 29.4, 0.8], hops: [[OSURF, 29.0]],
    moans: [SHOVE + 0.08, 8.8, PRESS + 0.05, 17.4, 19.0, R_(SAVE) + 0.02, R_(BOOM) + 0.05], egoGrunts: [ELUNGE + 0.3, ELEAK, PRESS - 0.05, OSHOVE + 0.03, EGRAB, EPULL + 0.3, EOUT], ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
