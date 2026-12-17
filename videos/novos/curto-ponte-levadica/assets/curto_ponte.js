// Formato curto (ponte): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · A PONTE LEVADIÇA SUBINDO DE MADRUGADA — DESAFIO CONTRA O TEMPO (35 s, papéis invertidos) =================
  // Formato novo (17/12): não é um contra o outro; os 4 correm contra a ponte, que começa a subir quando a sirene toca. Cada um perde
  // para a ponte de um jeito e só a Obsessão atravessa. Sem frase no começo; o único texto é o pedido de comentário com teclado no fim.
  //  - 0 s (capa): os 4 agachados na largada, a Obsessão e o Ego na frente, tremendo. 0,3 s: a sirene, a ponte dá um tranco e todos saem;
  //    1,9 s: a Obsessão começa a passar o Ego e ele dá uma ombrada nela; ela cai rolando no asfalto (o 2º golpe do gancho);
  //  - Motivação (0,3–8 s): explode na frente, olha para trás comemorando antes da hora, e a cancela desce na cara dela: bate e cai sentada;
  //  - Ego (3–10 s): passa a cancela no último instante, sobe a ponte, chega na ponta quando o vão ainda é pequeno e para para se exibir
  //    (de costas para o vão, braços para cima). A ponte dá um tranco, ele cai sentado e não tem coragem de pular;
  //  - Disciplina (0,4–13 s): mesmo ritmo o tempo todo, passa por baixo da cancela agachada, sobe firme, mas no 2º tranco escorrega até embaixo;
  //  - Obsessão: manca, desliza por baixo da cancela, sobe engatinhando com a ponte cada vez mais em pé, passa o braço do Ego, pula o vão,
  //    não alcança e fica pendurada na ponta da outra metade por uma mão. A SALVAÇÃO: o pé dela acha o DEGRAU de manutenção embaixo da ponte
  //    (câmera lenta + close no degrau e no rosto), ela sobe, desce a outra metade correndo e comemora. A ponte baixa e ela volta correndo
  //    para a largada: o fim emenda no começo (os 4 agachados de novo).
  const DUR = 35.0, TAU = 2 * Math.PI;
  const ACCB = [168, 62, 52];
  const KS = ['dis', 'mot', 'obs', 'ego'];
  const NAMES = { ego: 'EGO', obs: 'OBSESSÃO', mot: 'MOTIVAÇÃO', dis: 'DISCIPLINA' };
  const HERO = 'obs';   // papéis invertidos (16/12): a Obsessão sempre sai por cima; o vermelho de dor é só dela
  const XL = 2300, LF = 900, XR = XL + 2 * LF;   // dobradiça da metade de cá, comprimento de cada metade, dobradiça da metade de lá
  const BARX = 1900, BARL = 300, BARY = FLOOR - 190;   // cancela: poste, braço, altura do braço deitado
  const START = { dis: -2850, mot: -2680, obs: -2260, ego: -2110 };   // largada (d = x - XL)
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
  const mixRot = (A, B, u) => { const a = A.rot || [XL, FLOOR, 0], b = B.rot || [XL, FLOOR, 0]; if (!A.rot && !B.rot) return null; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; };
  const mixP = (A, B, u) => ({ x: lerp(A.x, B.x, u), hipY: lerp(A.hipY, B.hipY, u), lean: lerp(A.lean, B.lean, u), head: lerp(A.head || 0, B.head || 0, u),
    legs: mixL(A.legs, B.legs, u), hands: [P2(A.hands[0], B.hands[0], u), P2(A.hands[1], B.hands[1], u)], prefF: u < 0.5 ? A.prefF : B.prefF, prefB: u < 0.5 ? A.prefB : B.prefB,
    face: u < 0.5 ? (A.face || 1) : (B.face || 1), rot: mixRot(A, B, u) });
  function seqSt(keys, t) {
    let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const cur = keys[i][1](t); if (i === 0) return cur;
    const t1 = keys[i][0], dur = keys[i][2] || 0.3, ease = keys[i][3] || easeInOut, u = ease(seg(t, t1, t1 + dur));
    return u >= 1 ? cur : mixP(keys[i - 1][1](t1), cur, u);
  }
  const span = (t, a0, a1, b0, b1) => smooth(seg(t, a0, a1)) * (1 - smooth(seg(t, b0, b1)));
  const rotP = (p, R) => { if (!R) return p; const dx = p[0] - R[0], dy = p[1] - R[1], c = Math.cos(R[2]), s = Math.sin(R[2]); return [R[0] + dx * c - dy * s, R[1] + dx * s + dy * c]; };

  // ---------- linha do tempo (tempo do mundo; a câmera lenta da salvação mexe só no relógio do mundo) ----------
  const W1 = TAU * 300 / DUR, W3 = TAU * 410 / DUR;   // tremores com ciclos inteiros (loop)
  const GO = 0.3, SHOVE = 1.9, GROUND = 2.25, MCHEER = 3.2, BARDN = 4.15, MHIT = 4.55, LURCH1 = 9.75, LURCH2 = 11.9, DLAND = 12.9;
  const BLOCK = 18.35, JUMP = 19.6, CATCH = 20.1, ONEH = 21.3, LAMP = 22.3, SAVE = 23.9, BOOM = 24.3, ONTOP = 24.85, DOWN0 = 25.0, CHEER = 27.0;
  const LOWER0 = 28.8, LOWER1 = 31.0, UP0 = 31.6, END0 = 33.9;
  // câmera lenta + arrancada (tempo real -> tempo do mundo): 0,6 s a 0,3x e depois 0,6 s a 1,7x (soma zero, o resto do vídeo não muda)
  const SM0 = 23.75, SM1 = 24.35, SM2 = 24.95;
  const wt = (r) => (r < SM0 || r >= SM2 ? r : r < SM1 ? SM0 + 0.3 * (r - SM0) : SM0 + 0.3 * (SM1 - SM0) + 1.7 * (r - SM1));
  const rt = (w) => { const w1 = SM0 + 0.3 * (SM1 - SM0); return w < SM0 || w >= SM2 ? w : w < w1 ? SM0 + (w - SM0) / 0.3 : SM1 + (w - w1) / 1.7; };
  // ângulo da ponte (graus): tranco na largada, sobe devagar, dois trancos fortes, fica em pé, baixa no fim
  const THK = [[0, 0, 's'], [GO, 0, 's'], [0.5, 2.5, 'o'], [LURCH1 - 0.02, 12, 'l'], [LURCH1 + 0.18, 20, 'o'], [LURCH2 - 0.02, 22.5, 'l'], [LURCH2 + 0.18, 27, 'o'],
    [19.0, 31, 'l'], [LOWER0, 32.5, 'l'], [LOWER1, 0, 's'], [DUR, 0, 's']];
  const curve = (K, t) => { let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
    const [a, va] = K[i], [b, vb, e] = K[i + 1], u = clamp((t - a) / (b - a)), q = e === 'o' ? 1 - Math.pow(1 - u, 3) : e === 'i' ? u * u : e === 'l' ? u : smooth(u);
    return lerp(va, vb, q); };
  const thAt = (t) => curve(THK, t) * Math.PI / 180;
  // posição de cada um no caminho (d < 0: asfalto antes da ponte; 0..LF: subindo a metade de cá)
  const DK = {
    ego: [[0, START.ego, 's'], [GO, START.ego, 's'], [0.8, -1930, 'i'], [3.2, -850, 'l'], [4.99, -45, 'l'], [8.1, 860, 'l'], [8.3, 875, 'o'], [LURCH1, 875, 's'], [10.2, 800, 'o'],
      [LOWER0, 800, 's'], [30.6, 720, 's'], [31.64, 700, 's'], [31.65, -1500, 'l'], [33.45, START.ego, 's'], [DUR, START.ego, 's']],
    mot: [[0, START.mot, 's'], [GO, START.mot, 's'], [0.75, -2500, 'i'], [MCHEER, -902, 'l'], [4.2, -830, 'o'], [MHIT, -742, 'i'], [4.9, -800, 'o'], [31.64, -800, 's'], [31.65, -1700, 'l'],
      [33.35, START.mot, 's'], [DUR, START.mot, 's']],
    dis: [[0, START.dis, 's'], [0.4, START.dis, 's'], [0.9, -2600, 'i'], [5.6, -820, 'l'], [6.95, -360, 'l'], [8.0, 0, 'l'], [LURCH2 - 0.05, 585, 'l'], [LURCH2 + 0.05, 590, 's'], [DLAND, 10, 'i'],
      [31.64, 10, 's'], [31.65, -1850, 'l'], [33.25, START.dis, 's'], [DUR, START.dis, 's']],
    obs: [[0, START.obs, 's'], [GO, START.obs, 's'], [0.7, -2120, 'i'], [SHOVE, -1496, 'l'], [2.9, -1300, 'o'], [3.3, -1300, 's'], [3.9, -1270, 's'], [6.9, -700, 'l'], [7.5, -400, 'o'],
      [8.8, 0, 'l'], [LURCH2 - 0.05, 330, 'l'], [12.5, 250, 'o'], [13.5, 250, 's'], [18.2, 690, 'l'], [18.85, 700, 's'], [19.35, 870, 's'], [JUMP, 895, 'l'], [DUR, 895, 's']],
  };
  const dOf = (k, t) => curve(DK[k], t);
  const OBSBACK = [[0, -9999, 's'], [32.14, -9999, 's'], [32.15, -1150, 'l'], [33.85, START.obs, 'o'], [DUR, START.obs, 's']];   // ela volta correndo para a largada
  // do lado de lá: u = distância da dobradiça de lá (LF = na ponta; < 0 = asfalto do outro lado)
  const UK = [[0, 840, 's'], [DOWN0, 840, 's'], [26.4, 0, 'i'], [CHEER, -260, 'o'], [30.6, -260, 's'], [31.6, 250, 'i'], [DUR, 250, 's']];
  const uOf = (t) => curve(UK, t);
  const IMPACTS = [[GO, 1.5], [SHOVE, 1.2], [GROUND, 0.9], [BARDN + 0.33, 0.5], [MHIT, 1.2], [6.9, 0.5], [LURCH1, 1.3], [LURCH2, 1.2], [DLAND, 0.9], [BLOCK + 0.5, 0.7], [CATCH, 1.3],
    [ONEH, 0.8], [rt(SAVE), 0.9], [rt(BOOM), 1.7], [rt(ONTOP), 0.6], [CHEER, 0.8], [LOWER1, 0.6]];
  const jitOf = (t, ph) => Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph);
  let PM = 1;
  const pain = (t) => { if (t < SHOVE + 0.1) return 0;   // branca na capa; o vermelho cresce com a queda, a subida e a ponta da ponte
    const up = 0.22 * smooth(seg(t, SHOVE + 0.1, 3.6)) + 0.18 * smooth(seg(t, 9.0, LURCH2)) + 0.15 * smooth(seg(t, LURCH2, 13.0)) + 0.45 * smooth(seg(t, CATCH, SAVE));
    return clamp(up * (1 - smooth(seg(t, 26.5, 31.0)))) * PM; };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));
  const barAng = (t) => (t < BARDN ? Math.PI / 2 : t < 30.9 ? (Math.PI / 2) * (1 - easeIn(seg(t, BARDN, BARDN + 0.33))) + 0.06 * Math.exp(-(t - BARDN - 0.33) * 8) * Math.sin((t - BARDN - 0.33) * 40) * (t > BARDN + 0.33)
    : (Math.PI / 2) * smooth(seg(t, 30.9, 31.5)));
  const rotNear = (d, t) => [XL, FLOOR, -thAt(t) * smooth(seg(d, -40, 80))];
  const rotFar = (u, t) => [XR, FLOOR, thAt(t) * smooth(seg(u, -40, 80))];

  // ---------- poses (coordenadas locais: o chão é sempre FLOOR; na ponte o boneco gira junto com a pista) ----------
  const L0 = (x, o) => Object.assign({ prefF: 'down', prefB: 'down', face: 1 }, o);
  function runSt(x, ph, o = {}) {   // correndo (amp 1) / trotando / mancando (limp)
    const amp = o.amp ?? 1, s = Math.sin(ph), c = Math.cos(ph), lim = o.limp || 0;
    const hipY = FLOOR - 150 + (o.drop || 0) - 9 * Math.abs(c) * amp + 14 * lim * Math.max(0, -s);
    const fF = [x + 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, c) * amp * (1 - 0.6 * lim)], fB = [x - 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, -c) * amp];
    let hands = [[x + 22 - 50 * s * amp, hipY - 46 - 34 * Math.max(0, -s) * amp], [x + 22 + 50 * s * amp, hipY - 46 - 34 * Math.max(0, s) * amp]];
    if (o.up) hands = hands.map((h, i) => P2(h, [x + (i ? 20 : 52) , hipY - 205 + (i ? 6 : 0) + 10 * Math.sin(ph * 2)], o.up));
    if (o.hands) hands = o.hands(hipY, hands);
    return L0(x, { x, hipY, lean: (o.lean ?? 0.32) - 0.5 * (o.up || 0), head: o.head ?? -0.15, legs: legsTo([x, hipY], fF, fB), hands, face: o.face || 1, prefF: 'down', prefB: 'down' });
  }
  const startSt = (x, t, k) => { const j = 1.3 * jitOf(t, x * 0.01), hip = [x, FLOOR - 108 + j]; return L0(x, { x, hipY: hip[1], lean: 1.22, head: -0.95,
    legs: legsTo(hip, [x + 34, FLOOR - 12], [x - 88, FLOOR - 12]), hands: [[x + 104 + j, FLOOR - 14], [x + 92, FLOOR - 14]] }); };
  const standSt = (x, o = {}) => { const hip = [x, FLOOR - 160 + (o.dy || 0)]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.08, head: o.head ?? -0.05,
    legs: legsTo(hip, [x + 22, FLOOR - 12], [x - 30, FLOOR - 12]), hands: o.hands ? o.hands(hip[1]) : [[x + 22, hip[1] + 62], [x + 2, hip[1] + 64]], face: o.face || 1 }); };
  const stumbleFwd = (x) => { const hip = [x, FLOOR - 118]; return L0(x, { x, hipY: hip[1], lean: 1.05, head: 0.3, legs: legsTo(hip, [x + 50, FLOOR - 12], [x - 70, FLOOR - 60]),
    hands: [[x + 150, FLOOR - 40], [x + 120, FLOOR - 70]] }); };
  const proneSt = (x, o = {}) => { const hip = [x, FLOOR - 40]; return L0(x, { x, hipY: hip[1], lean: 1.5, head: o.head ?? -0.7, legs: legsTo(hip, [x - 150, FLOOR - 16], [x - 158, FLOOR - 26]),
    hands: [[x + 150 + (o.reach || 0), FLOOR - 14], [x + 105, FLOOR - 14]], prefF: 'back', prefB: 'back' }); };
  const kneelSt = (x, o = {}) => { const hip = [x, FLOOR - 92]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.35, head: o.head ?? -0.25, legs: legsTo(hip, [x + 72, FLOOR - 12], [x - 92, FLOOR - 16]),
    hands: [[x + 66, FLOOR - 104], [x + 34, FLOOR - 82]] }); };
  const slideSt = (x) => { const hip = [x, FLOOR - 36]; return L0(x, { x, hipY: hip[1], lean: -0.78, head: 0.55, legs: legsTo(hip, [x + 152, FLOOR - 14], [x + 92, FLOOR - 34]),
    hands: [[x + 48, FLOOR - 118], [x - 72, FLOOR - 14]] }); };
  const stumbleBack = (x) => { const hip = [x, FLOOR - 112]; return L0(x, { x, hipY: hip[1], lean: -0.42, head: -0.3, legs: legsTo(hip, [x + 55, FLOOR - 12], [x - 62, FLOOR - 12]),
    hands: [[x + 40, hip[1] - 120], [x - 90, hip[1] - 60]] }); };
  const floorSit = (x, o = {}) => { const hip = [x, FLOOR - 26]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? -0.28, head: o.head ?? 0.15, legs: legsTo(hip, [x + 128, FLOOR - 14], [x + 78, FLOOR - 14]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 52, FLOOR - 80], [x - 55, FLOOR - 14]], prefB: 'back', face: o.face || 1 }); };
  const backSlide = (x) => { const hip = [x, FLOOR - 30]; return L0(x, { x, hipY: hip[1], lean: -1.05, head: 0.25, legs: legsTo(hip, [x + 140, FLOOR - 56], [x + 122, FLOOR - 24]),
    hands: [[x + 70, FLOOR - 190], [x + 20, FLOOR - 200]], prefB: 'back' }); };
  const crawlSt = (x, ph, o = {}) => { const s = Math.sin(ph), c = Math.cos(ph), hip = [x, FLOOR - 98 + 4 * Math.abs(c)]; return L0(x, { x, hipY: hip[1], lean: 1.08, head: o.head ?? -0.75,
    legs: legsTo(hip, [x - 20 + 32 * s, FLOOR - 12 - 18 * Math.max(0, c)], [x - 52 - 32 * s, FLOOR - 12 - 18 * Math.max(0, -c)]),
    hands: [[x + 132 - 30 * s, FLOOR - 14 - 22 * Math.max(0, -c)], [x + 118 + 30 * s, FLOOR - 14 - 22 * Math.max(0, c)]], prefF: 'back', prefB: 'back' }); };
  const armsUp = (x, face, o = {}) => standSt(x, { face, lean: o.lean ?? -0.04, head: -0.3, dy: o.dy || 0, hands: (y) => [[x + 34, y - 205 + (o.pump || 0)], [x - 6, y - 198 - (o.pump || 0)]] });
  const clapSt = (x, face, t) => { const k = Math.abs(Math.sin(TAU * t / 0.8)); return standSt(x, { face, lean: 0.05, head: -0.05, hands: (y) => [[x + 44, y - 62], [x + 44 - 26 * k, y - 60 + 18 * k]] }); };
  const headSt = (x, face, t) => standSt(x, { face, lean: 0.16, head: 0.3, dy: 2 * breathe(t), hands: (y) => [[x + 22, y - 152], [x - 6, y - 146]] });
  const bounceSt = (x, face, t) => { const b = hop(t); return standSt(x, { face, lean: 0.14, head: -0.08, dy: -8 * b, hands: (y) => [[x + 42, y - 66 + 6 * breathe(t)], [x + 28, y - 58]] }); };
  const shakeSt = (x, t) => { const k = 12 * Math.sin(TAU * t / 0.22); return standSt(x, { face: 1, lean: 0.22, head: 0.1, hands: () => [[x + 70 + k, BARY - 4], [x + 52 + k, BARY - 2]] }); };
  const jumpSt = (x, t) => armsUp(x, 1, { dy: -16 * hop(t) });
  const phD = (d, stride = 240) => TAU * d / stride;
  const withRot = (st, R) => Object.assign(st, { rot: R });
  const near = (k, f) => (t) => { const d = dOf(k, t); return withRot(f(XL + d, d, t), rotNear(d, t)); };   // pose local no caminho de cá
  const upright = (t, d) => thAt(t) * smooth(seg(d, -40, 80));   // quanto inclinar para a frente para ficar em pé numa pista inclinada

  // ponta da metade de lá (mundo) e o degrau da salvação embaixo dela
  const farTip = (t) => { const a = thAt(t); return [XR - LF * Math.cos(a), FLOOR - LF * Math.sin(a)]; };
  const farLocal = (lx, ly, t) => rotP([lx, ly], [XR, FLOOR, thAt(t)]);
  const RUNGS = [70, 150, 230, 310, 390, 470];   // degraus embaixo da metade de lá, contados a partir da ponta
  const RUNG = (t) => farLocal(XR - LF + 150, FLOOR + 74, t);   // o degrau que salva (pé em cima dele)
  const nearTip = (t) => { const a = thAt(t); return [XL + LF * Math.cos(a), FLOOR - LF * Math.sin(a)]; };
  function hangSt(t) {   // pendurada na ponta da metade de lá (coordenadas do mundo)
    const T = farTip(t), sw = 14 * Math.sin(TAU * (t - CATCH) / 1.6) * Math.exp(-(t - CATCH) * 0.5), one = span(t, ONEH - 0.1, ONEH + 0.1, BOOM - 0.1, BOOM + 0.05);
    const slip = 22 * smooth(seg(t, ONEH, 23.4)), sv = smooth(seg(t, SAVE - 0.35, SAVE)), up = smooth(seg(t, BOOM, ONTOP));
    const hA = [T[0] - 4 - 6 * slip / 22, T[1] + 6 + slip];
    let hip = [T[0] - 24 + sw * (1 - sv), hA[1] + 205 - 30 * sv];
    hip = P2(hip, [T[0] + 30, T[1] - 70], up);
    const R = RUNG(t);
    let fB = P2([hip[0] - 14, hip[1] + 158], [R[0] - 6, R[1] - 4], sv), fF = [hip[0] + 16, hip[1] + 150];
    fB = P2(fB, [T[0] + 40, T[1] - 6], up); fF = P2(fF, [T[0] - 10, T[1] + 10], up);
    let hB = P2([hA[0] + 4, hA[1] + 2], [hip[0] - 30, hip[1] + 30], one);
    hB = P2(hB, [T[0] + 110, T[1] + 40], up); const hA2 = P2(hA, [T[0] + 120, T[1] + 30], up);
    return L0(hip[0], { x: hip[0], hipY: hip[1], lean: 0.02 + 0.08 * sw / 14 + 1.0 * up, head: one > 0.5 ? 0.25 - 0.45 * sv : -0.35, legs: legsTo(hip, fF, fB), hands: [hA2, hB], prefF: 'back', prefB: 'fwd', rot: null });
  }
  function jumpArc(t) {   // o pulo do vão (mundo)
    const u = seg(t, JUMP, CATCH), A = rotP([XL + 895, FLOOR - 150], [XL, FLOOR, -thAt(JUMP)]), T = farTip(CATCH), B = [T[0] - 24, T[1] + 211];
    const hip = [lerp(A[0], B[0], u), lerp(A[1], B[1], u) - 230 * Math.sin(Math.PI * u) * (1 - 0.3 * u)];
    return L0(hip[0], { x: hip[0], hipY: hip[1], lean: 0.6 - 0.55 * u, head: -0.5, legs: legsTo(hip, [hip[0] + 40, hip[1] + 120], [hip[0] - 80, hip[1] + 110]),
      hands: [[hip[0] + 130 - 100 * u, hip[1] - 150 - 40 * u], [hip[0] + 110 - 90 * u, hip[1] - 160 - 40 * u]], prefF: 'down', prefB: 'down', rot: null });
  }
  const far = (f) => (t) => { const u = uOf(t), x = XR - u; return withRot(f(x, u, t), rotFar(u, t)); };

  const stateOf = {
    obs: (t) => {
      if (t >= 32.15) return seqSt([[32.15, (tt) => { const d = curve(OBSBACK, tt); return runSt(XL + d, phD(-d, 280), { face: -1, lean: 0.36 }); }],
        [33.8, (tt) => startSt(XL + START.obs, tt), 0.4]], t);
      return seqSt([
        [0, (tt) => startSt(XL + START.obs, tt)],
        [GO, near('obs', (x, d) => runSt(x, phD(d), { lean: 0.42 })), 0.25],
        [SHOVE + 0.02, near('obs', (x) => stumbleFwd(x)), 0.15],
        [2.15, near('obs', (x) => proneSt(x, { head: -0.2 })), 0.15, easeIn],
        [2.95, near('obs', (x) => proneSt(x, { head: -0.85, reach: 20 })), 0.3],
        [3.3, near('obs', (x) => kneelSt(x)), 0.45],
        [3.85, near('obs', (x, d) => runSt(x, phD(d, 200), { amp: 0.7, limp: 1, lean: 0.38 })), 0.3],
        [6.85, near('obs', (x) => slideSt(x)), 0.15],
        [7.5, near('obs', (x, d, tt) => runSt(x, phD(d), { lean: 0.42 + upright(tt, d) })), 0.3],
        [8.95, near('obs', (x, d, tt) => runSt(x, phD(d, 180), { amp: 0.7, lean: 0.62 + upright(tt, d) })), 0.4],
        [LURCH2 - 0.02, near('obs', (x) => proneSt(x, { head: 0.1 })), 0.15],
        [12.5, near('obs', (x) => proneSt(x, { head: -0.9, reach: 30 })), 0.25],
        [13.5, near('obs', (x, d) => crawlSt(x, phD(d, 130))), 0.35],
        [BLOCK - 0.1, near('obs', (x) => crawlSt(x, 0, { head: -1.0 })), 0.2],
        [18.85, near('obs', (x, d, tt) => runSt(x, phD(d, 200), { amp: 0.8, lean: 0.85 + 0.5 * upright(tt, d), drop: 20 })), 0.2],
        [19.35, near('obs', (x, d, tt) => runSt(x, phD(d, 200), { lean: 0.45 + upright(tt, d) })), 0.12],
        [JUMP, jumpArc, 0.06],
        [CATCH, hangSt, 0.05],
        [ONTOP, far((x) => kneelSt(x, { lean: 0.7, head: -0.6 })), 0.12],
        [DOWN0 + 0.05, far((x, u, tt) => runSt(x, phD(-u, 280), { lean: 0.15 + 0.3 * thAt(tt) })), 0.2],
        [26.5, far((x, u) => runSt(x, phD(-u, 280), { lean: 0.3 })), 0.2],
        [CHEER - 0.05, far((x, u, tt) => armsUp(x, 1, { dy: -14 * hop(tt), pump: 22 * Math.sin(TAU * tt / 0.45) })), 0.2],
        [28.9, far((x, u, tt) => standSt(x, { face: 1, lean: 0.12, head: -0.4, dy: 3 * breathe(tt), hands: (y) => [[x + 30, y + 60], [x + 10, y + 62]] })), 0.5],
        [30.55, far((x, u) => runSt(x, phD(u, 280), { face: -1, lean: 0.38 })), 0.3],
      ], t);
    },
    ego: (t) => seqSt([
      [0, (tt) => startSt(XL + START.ego, tt)],
      [GO, near('ego', (x, d, tt) => runSt(x, phD(d), { lean: 0.42 + 0.8 * upright(tt, d),
        hands: (y, h) => { const s = span(tt, SHOVE - 0.25, SHOVE, SHOVE + 0.1, SHOVE + 0.45); return [h[0], P2(h[1], [x - 105, y - 70], s)]; } })), 0.25],
      [8.25, near('ego', (x, d, tt) => armsUp(x, -1, { lean: -0.04 - thAt(tt), pump: 26 * Math.sin(TAU * tt / 0.5) })), 0.3],   // de costas para o vão, se exibindo
      [LURCH1 + 0.02, near('ego', (x) => floorSit(x, { lean: -0.5, head: 0.4, hands: () => [[x + 70, FLOOR - 160], [x - 90, FLOOR - 60]] })), 0.15, easeIn],
      [10.25, near('ego', (x, d, tt) => floorSit(x, { lean: 0.15, head: 0.55 + 0.05 * breathe(tt), hands: () => [[x + 60, FLOOR - 12], [x - 50, FLOOR - 12]] })), 0.4],   // agarrado, olhando o vão
      [BLOCK - 0.2, near('ego', (x) => floorSit(x, { face: -1, lean: 0.0, head: -0.2, hands: () => [[x + 140, FLOOR - 110], [x - 50, FLOOR - 12]] })), 0.25],   // estica o braço para barrar
      [19.3, near('ego', (x) => floorSit(x, { face: 1, lean: -0.1, head: -0.2, hands: () => [[x + 70, FLOOR - 120], [x - 50, FLOOR - 12]] })), 0.3],
      [CATCH + 0.4, near('ego', (x, d, tt) => floorSit(x, { lean: 0.15, head: 0.45, hands: () => [[x + 60, FLOOR - 12], [x - 50, FLOOR - 12]] })), 0.4],
      [CHEER + 0.3, near('ego', (x, d, tt) => floorSit(x, { lean: 0.3, head: 0.9, hands: () => [[x + 34, FLOOR - 150], [x + 10, FLOOR - 140]] })), 0.5],   // mãos na cabeça
      [LOWER0 + 0.6, near('ego', (x, d, tt) => standSt(x, { face: -1, lean: 0.2 + upright(tt, d), head: 0.4 })), 0.6],
      [31.65, near('ego', (x, d) => runSt(x, phD(-d, 260), { face: -1, amp: 0.75, lean: 0.25 })), 0.01],
      [33.4, (tt) => startSt(XL + START.ego, tt), 0.45],
    ], t),
    mot: (t) => seqSt([
      [0, (tt) => startSt(XL + START.mot, tt)],
      [GO, near('mot', (x, d) => runSt(x, phD(d, 260), { lean: 0.48 })), 0.2],
      [MCHEER - 0.1, near('mot', (x, d) => runSt(x, phD(d, 260), { amp: 0.6, up: 1, lean: 0.2, head: -0.5 })), 0.3],   // comemora antes da hora
      [4.2, near('mot', (x, d) => runSt(x, phD(d, 260), { lean: 0.5 })), 0.2],
      [MHIT - 0.02, near('mot', (x) => stumbleBack(x)), 0.1],
      [4.75, near('mot', (x) => floorSit(x, { lean: -0.45, head: 0.5 })), 0.2, easeIn],
      [6.4, near('mot', (x) => kneelSt(x, { lean: 0.2, head: -0.3 })), 0.4],
      [7.0, near('mot', (x, d, tt) => shakeSt(x, tt)), 0.4],   // sacode a cancela
      [9.0, near('mot', (x, d, tt) => bounceSt(x, 1, tt)), 0.4],
      [19.4, near('mot', (x, d, tt) => headSt(x, 1, tt)), 0.4],
      [rt(BOOM) + 0.1, near('mot', (x, d, tt) => jumpSt(x, tt)), 0.3],
      [31.65, near('mot', (x, d) => runSt(x, phD(-d, 240), { face: -1, amp: 0.7, lean: 0.22 })), 0.01],
      [33.3, (tt) => startSt(XL + START.mot, tt), 0.45],
    ], t),
    dis: (t) => seqSt([
      [0, (tt) => startSt(XL + START.dis, tt)],
      [0.4, near('dis', (x, d) => runSt(x, phD(d, 230), { amp: 0.85, lean: 0.3 })), 0.3],
      [5.75, near('dis', (x, d) => runSt(x, phD(d, 200), { amp: 0.6, lean: 1.15, head: 0.35, drop: 40 })), 0.2],   // passa agachada por baixo da cancela
      [6.95, near('dis', (x, d, tt) => runSt(x, phD(d, 210), { amp: 0.75, lean: 0.4 + upright(tt, d) })), 0.25],
      [LURCH2, near('dis', (x) => backSlide(x)), 0.15, easeIn],
      [DLAND, near('dis', (x) => floorSit(x, { lean: -0.4, head: 0.45 })), 0.15],
      [14.0, near('dis', (x) => standSt(x, { face: 1, head: -0.35 })), 0.5],
      [16.5, near('dis', (x, d, tt) => headSt(x, 1, tt)), 0.5],
      [rt(BOOM) + 0.4, near('dis', (x, d, tt) => clapSt(x, 1, tt)), 0.3],
      [31.65, near('dis', (x, d) => runSt(x, phD(-d, 240), { face: -1, amp: 0.7, lean: 0.22 })), 0.01],
      [33.2, (tt) => startSt(XL + START.dis, tt), 0.45],
    ], t),
  };
  const statesAt = (w) => { const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](w); R[k] = rigP(S[k]); } return { S, R }; };
  const toWorld = (st, p) => { let q = p; if (st.face === -1) q = [2 * st.x - p[0], p[1]]; return rotP(q, st.rot); };
  const hipW = (k, w) => { const st = stateOf[k](w); return toWorld(st, [st.x, st.hipY]); };

  // ---------- câmera: planos de 1–2 s, transições suaves; alguns seguem alguém (fol) ----------
  const F0 = { cx: 2300 + START.obs + 80, cy: FLOOR - 120, s: 1.95, r: -0.05, fx: 1 };   // capa: Obsessão e Ego agachados na largada
  const fol = (k, o) => Object.assign({ s: 1.6, r: 0, fx: 1, fol: k, dx: 40, dy: -60 }, o);
  const SH = [
    [0.0, F0, 0],
    [GO, { cx: F0.cx + 60, cy: FLOOR - 120, s: 2.35, r: 0.05, fx: 1 }, 0.2],          // a sirene: eles saem
    [0.75, fol('obs', { s: 1.5, r: -0.03, dx: 60, dy: -90 }), 0.3],                    // lado a lado
    [SHOVE - 0.2, fol('obs', { s: 2.3, r: 0.06, dx: 30, dy: -80 }), 0.18],              // a ombrada
    [2.05, fol('obs', { s: 1.7, r: -0.05, dx: 40, dy: -40 }), 0.2],                     // ela rola no asfalto
    [2.9, { cx: 1500, cy: 520, s: 0.5, r: 0, fx: 1 }, 0.55],                            // a ponte subindo lá na frente
    [MCHEER - 0.05, fol('mot', { s: 1.8, r: 0.04, dx: 30, dy: -90 }), 0.4],             // a Motivação comemora antes da hora
    [BARDN - 0.15, { cx: 1650, cy: FLOOR - 170, s: 1.5, r: -0.04, fx: 1 }, 0.25],      // a cancela desce na cara dela
    [5.25, fol('ego', { s: 1.25, r: 0.03, dx: 60, dy: -120 }), 0.45],                  // o Ego sobe a ponte
    [6.0, fol('dis', { s: 1.7, r: -0.03, dx: 30, dy: -60 }), 0.3],                      // a Disciplina passa agachada
    [6.75, fol('obs', { s: 1.8, r: 0.05, dx: 60, dy: -40 }), 0.3],                      // a Obsessão desliza por baixo
    [7.7, fol('ego', { s: 1.5, r: -0.03, dx: 40, dy: -130 }), 0.4],                     // o Ego na ponta
    [8.9, fol('ego', { s: 2.3, r: 0.05, dx: 20, dy: -110 }), 0.35],                     // se exibindo, de costas para o vão
    [LURCH1 - 0.15, { cx: 2900, cy: 600, s: 0.75, r: 0, fx: 1 }, 0.3],                 // o tranco: ele cai sentado
    [10.6, fol('obs', { s: 1.55, r: 0.04, dx: 50, dy: -80 }), 0.45],                    // ela subindo, vermelha
    [11.35, fol('dis', { s: 1.8, r: -0.04, dx: 40, dy: -80 }), 0.35],                   // a Disciplina firme
    [LURCH2 + 0.1, { cx: 2620, cy: 820, s: 0.95, r: 0.03, fx: 1 }, 0.3],               // o 2º tranco: a Disciplina escorrega até embaixo
    [13.15, fol('obs', { s: 2.4, r: -0.05, dx: 70, dy: -40 }), 0.4],                    // ela agarrada na pista
    [14.4, { cx: 2750, cy: 640, s: 0.62, r: -0.05, fx: 1 }, 0.55],                     // a ponte em pé: o Ego lá em cima, ela engatinhando
    [15.6, fol('obs', { s: 1.7, r: 0.04, dx: 60, dy: -70 }), 0.45],
    [16.6, { cx: 1880, cy: FLOOR - 170, s: 1.05, r: 0.02, fx: 1 }, 0.5],               // a Motivação e a Disciplina olhando lá de baixo
    [17.5, fol('obs', { s: 1.55, r: -0.03, dx: 120, dy: -110 }), 0.45],                 // ela chega no Ego
    [BLOCK, fol('obs', { s: 2.35, r: 0.05, dx: 90, dy: -90 }), 0.3],                    // ele estica o braço para barrar
    [19.05, fol('obs', { s: 1.7, r: -0.04, dx: 120, dy: -60 }), 0.25],                  // ela passa
    [JUMP - 0.05, { cx: 3200, cy: 560, s: 1.0, r: 0, fx: 1 }, 0.25],                   // o pulo do vão
    [CATCH + 0.05, { cx: 3360, cy: 780, s: 1.9, r: 0.06, fx: 1 }, 0.15],               // não alcança: pendurada
    [20.9, { cx: 3200, cy: 900, s: 1.0, r: -0.04, fx: 1 }, 0.4],                      // o rio lá embaixo
    [ONEH - 0.1, { cx: 3290, cy: 720, s: 2.5, r: 0.05, fx: 1 }, 0.3],                  // por uma mão
    [LAMP - 0.15, { cx: 3240, cy: 800, s: 1.7, r: -0.03, fx: 1 }, 0.4],                // a luz falha
    [23.05, fol('ego', { s: 2.1, r: 0.04, dx: -40, dy: -60 }), 0.35],                    // o Ego olhando, achando que acabou
    [SM0 - 0.1, { cx: 3370, cy: 760, s: 3.1, r: 0.06, fx: 1 }, 0.3],                   // câmera lenta: o pé no degrau
    [24.1, { cx: 3330, cy: 700, s: 3.3, r: -0.03, fx: 1 }, 0.22],                      // o rosto
    [rt(BOOM) - 0.02, { cx: 3380, cy: 560, s: 1.6, r: -0.06, fx: 1 }, 0.2],            // ela explode para cima
    [25.35, { cx: 3750, cy: 760, s: 1.05, r: 0.02, fx: 1 }, 0.5],                      // desce a outra metade correndo
    [26.6, { cx: 4320, cy: FLOOR - 190, s: 1.55, r: -0.03, fx: 1 }, 0.4],              // comemora do outro lado
    [27.55, fol('ego', { s: 1.9, r: 0.04, dx: 40, dy: -40 }), 0.35],                     // o Ego com as mãos na cabeça
    [28.6, { cx: 1950, cy: FLOOR - 170, s: 0.95, r: 0, fx: 1 }, 0.45],                 // a Motivação pula, a Disciplina aplaude
    [29.5, { cx: 3250, cy: 640, s: 0.5, r: 0, fx: 1 }, 0.5],                           // a ponte baixa
    [30.4, { cx: 4000, cy: FLOOR - 170, s: 1.4, r: 0, fx: 1 }, 0.45],                  // ela vira e volta correndo
    [UP0, { cx: 2300 + START.obs + 40, cy: FLOOR + 26, s: 0.95, r: 0, fx: 1 }, 0.5],   // durante o teclado: a largada, eles voltando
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
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];

  // ---------- cenário: ponte levadiça sobre o rio, de madrugada, com neblina; a cidade do outro lado ----------
  const lampL = (t) => {   // os refletores das torres falham enquanto ela está por uma mão e voltam fortes quando ela explode
    if (t < LAMP) return 1;
    if (t < LAMP + 0.4) return [1, 0.3, 0.9, 0.25, 0.6, 0.25][Math.floor((t - LAMP) / 0.0667)] ?? 0.25;
    if (t < SAVE) return 0.25 + 0.05 * Math.sin(t * 31);
    if (t < BOOM) return 0.25 + 0.5 * smooth(seg(t, SAVE, BOOM));
    return 1 + 0.9 * Math.exp(-(t - BOOM) * 6);
  };
  const strobe = (t) => (t < GO || t > LOWER1 + 0.4 ? 0 : Math.pow(Math.max(0, Math.sin(TAU * 52 * t / DUR)), 10));   // luz de aviso da ponte (branca)
  const CITY = (() => { const r = mulberry32(57), o = []; let x = -1600; while (x < 3200) { const w = 60 + r() * 140, h = 120 + r() * 520; o.push([x, w, h, r()]); x += w + 6 + r() * 40; } return o; })();
  const par = (c, C, p) => { c.setTransform(...matOf(C)); c.translate((1 - p) * (C.cx - 540), (1 - p) * (C.cy - 880)); };
  function drawBG(c, C, t) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#07080b'); sky.addColorStop(0.55, '#14161b'); sky.addColorStop(1, '#262830'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    par(c, C, 0.06);   // clarão da madrugada atrás da cidade
    c.save(); c.filter = 'blur(60px)'; c.fillStyle = 'rgba(210,210,214,0.10)'; c.beginPath(); c.ellipse(700, 960, 1500, 260, 0, 0, TAU); c.fill(); c.restore();
    par(c, C, 0.12);   // a cidade do outro lado, com janelas acesas, e o reflexo no rio lá longe
    for (const [x, w, h, s] of CITY) { c.fillStyle = '#111318'; c.fillRect(x, 1000 - h, w, h); const r = mulberry32(Math.floor(s * 1e6));
      for (let yy = 1000 - h + 14; yy < 990; yy += 22) for (let xx = x + 10; xx < x + w - 10; xx += 18) { const v = r(); if (v < 0.8) continue; const on = v > 0.97 ? 0.5 + 0.5 * Math.sin(TAU * 3 * t / DUR + v * 50) : 1;
        c.fillStyle = `rgba(232,232,226,${(0.3 * on).toFixed(3)})`; c.fillRect(xx, yy, 7, 9); } }
    const wg = c.createLinearGradient(0, 1000, 0, 2400); wg.addColorStop(0, '#191b21'); wg.addColorStop(1, '#0b0c0f'); c.fillStyle = wg; c.fillRect(-2000, 1000, 6000, 2400);
    for (let i = 0; i < 40; i++) { const r = mulberry32(300 + i), x = -1500 + r() * 4600, y = 1010 + r() * 260, w = 30 + r() * 90, a = 0.05 + 0.08 * (0.5 + 0.5 * Math.sin(TAU * 5 * t / DUR + i));
      c.fillStyle = `rgba(230,230,226,${a.toFixed(3)})`; c.fillRect(x, y, w, 3); }
    par(c, C, 1);
  }
  function drawRiver(c, t) {   // o rio lá embaixo, no vão, e os muros das margens
    const y0 = FLOOR + 560;
    const g = c.createLinearGradient(0, y0, 0, y0 + 900); g.addColorStop(0, '#15171c'); g.addColorStop(1, '#08090b'); c.fillStyle = g; c.fillRect(XL - 200, y0, XR - XL + 400, 1400);
    for (let i = 0; i < 26; i++) { const r = mulberry32(700 + i), x = XL + r() * (XR - XL), y = y0 + 20 + r() * 380, w = 40 + r() * 120, ph = TAU * (2 * t / DUR) + i;
      c.fillStyle = `rgba(226,226,222,${(0.06 + 0.06 * Math.sin(ph)).toFixed(3)})`; c.fillRect(x + 30 * Math.sin(ph), y, w, 3); }
    c.fillStyle = '#1d1e23'; c.fillRect(-1600, FLOOR, XL + 1600, 2000); c.fillRect(XR, FLOOR, 2600, 2000);   // margens (asfalto + muro)
    c.fillStyle = '#16171b'; c.fillRect(XL - 30, FLOOR, 30, 2000); c.fillRect(XR, FLOOR, 30, 2000);
    c.fillStyle = '#34353c'; c.fillRect(-1600, FLOOR - 4, XL + 1600, 6); c.fillRect(XR, FLOOR - 4, 2600, 6);
    c.fillStyle = 'rgba(240,240,236,0.55)'; c.fillRect(XL + START.ego + 120, FLOOR - 3, 16, 6);   // a linha da largada
  }
  function drawTower(c, x, dir, t) {   // casa de máquinas da ponte, ao lado da dobradiça, com a luz de aviso
    const x0 = dir > 0 ? x - 250 : x + 40, w = 210;
    c.fillStyle = '#18191e'; c.fillRect(x0, FLOOR - 760, w, 760); c.fillStyle = '#1f2026'; c.fillRect(x0 - 14, FLOOR - 790, w + 28, 36);
    for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(236,234,226,0.25)'; c.fillRect(x0 + 40 + (i % 2) * 90, FLOOR - 690 + Math.floor(i / 2) * 150, 40, 56); }
    const L = Math.min(1.6, lampL(t)), lx = x0 + w / 2, ly = FLOOR - 820, sb = strobe(t);   // refletor e a luz que pisca
    c.fillStyle = '#2a2b31'; c.fillRect(lx - 30, ly + 10, 60, 22); c.fillStyle = L > 0.1 ? `rgba(255,253,244,${Math.min(1, 0.4 + 0.6 * L).toFixed(3)})` : '#3d3e45'; c.fillRect(lx - 26, ly + 28, 52, 6);
    c.save(); c.globalAlpha = 0.2 + 0.8 * sb; c.filter = 'blur(8px)'; c.fillStyle = '#f4f3ec'; c.beginPath(); c.arc(lx, ly - 6, 18, 0, TAU); c.fill(); c.restore(); c.fillStyle = '#f4f3ec'; c.beginPath(); c.arc(lx, ly - 6, 6, 0, TAU); c.fill();
  }
  function drawLeaf(c, t, side) {   // uma metade da ponte: pista com grade (atrás) e, na de lá, os degraus embaixo
    const a = thAt(t); c.save(); c.translate(side < 0 ? XL : XR, FLOOR); c.rotate(side < 0 ? -a : a); const x0 = side < 0 ? 0 : -LF;
    c.strokeStyle = '#2c2d34'; c.lineWidth = 4; c.beginPath(); c.moveTo(x0, -70); c.lineTo(x0 + LF, -70); c.stroke();   // grade
    for (let x = x0 + 30; x < x0 + LF; x += 90) { c.fillStyle = '#2c2d34'; c.fillRect(x, -70, 5, 70); }
    c.fillStyle = OUT; c.fillRect(x0 - 3, -5, LF + 6, 56); c.fillStyle = '#2b2c33'; c.fillRect(x0, -2, LF, 48); c.fillStyle = '#3e3f47'; c.fillRect(x0, -2, LF, 6);
    c.fillStyle = '#23242a'; for (let x = x0 + 40; x < x0 + LF; x += 120) c.fillRect(x, 14, 60, 20);
    if (side > 0) for (const u of RUNGS) { const x = x0 + u, glow = u === 150 ? span(t, SAVE - 0.4, SAVE, SAVE + 0.3, SAVE + 1.0) : 0;
      if (glow > 0) { c.save(); c.globalAlpha = 0.6 * glow; c.filter = 'blur(10px)'; c.fillStyle = '#f4f2ea'; c.beginPath(); c.arc(x, 66, 30, 0, TAU); c.fill(); c.restore(); }
      c.strokeStyle = OUT; c.lineWidth = 10; c.beginPath(); c.moveTo(x - 16, 44); c.lineTo(x - 16, 74); c.lineTo(x + 16, 74); c.lineTo(x + 16, 44); c.stroke();
      c.strokeStyle = '#9d9c96'; c.lineWidth = 5; c.stroke(); }
    // luz na ponta de cada metade
    const sb = strobe(t); c.save(); c.globalAlpha = 0.25 + 0.75 * sb; c.filter = 'blur(6px)'; c.fillStyle = '#f2f1ea'; c.beginPath(); c.arc(side < 0 ? LF - 14 : -LF + 14, -80, 12, 0, TAU); c.fill(); c.restore();
    c.restore();
  }
  function drawBar(c, t) {   // a cancela (listras brancas e cinza)
    c.fillStyle = '#2b2c33'; c.fillRect(BARX - 14, BARY - 20, 28, FLOOR - BARY + 20); c.fillStyle = '#3a3b42'; c.fillRect(BARX - 22, BARY - 34, 44, 30);
    const a = barAng(t); c.save(); c.translate(BARX, BARY); c.rotate(-a);
    c.fillStyle = OUT; c.fillRect(-BARL - 4, -11, BARL + 8, 22);
    for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#5d5e66' : '#e9e8e2'; c.fillRect(-BARL + i * BARL / 6, -7, BARL / 6, 14); }
    c.restore();
    const sb = t > BARDN - 0.4 && t < 31.5 ? Math.pow(Math.max(0, Math.sin(TAU * 70 * t / DUR)), 6) : 0;
    c.save(); c.globalAlpha = 0.25 + 0.75 * sb; c.filter = 'blur(6px)'; c.fillStyle = '#f2f1ea'; c.beginPath(); c.arc(BARX, BARY - 46, 12, 0, TAU); c.fill(); c.restore();
  }
  function drawLamps(c, t) {   // postes de rua
    for (const x of [-400, 450, 1300, 2050, 4400, 5200]) { strokePts(c, [[x, FLOOR], [x, FLOOR - 720], [x + 70, FLOOR - 735]], 10, '#24252b');
      c.save(); c.filter = 'blur(20px)'; c.fillStyle = 'rgba(240,238,228,0.16)'; c.beginPath(); c.arc(x + 70, FLOOR - 720, 90, 0, TAU); c.fill(); c.restore(); c.fillStyle = 'rgba(245,244,236,0.75)'; c.fillRect(x + 52, FLOOR - 730, 36, 8); }
  }
  function burst(c, t, ti, px, py, n, spd, seed, a = 1) {   // poeira
    const d = t - ti; if (d < 0 || d > 0.9) return;
    c.save(); c.globalAlpha = 0.45 * a * (1 - d / 0.9); const g = c.createRadialGradient(px, py, 0, px, py, 30 + 150 * d); g.addColorStop(0, 'rgba(200,200,204,0.9)'); g.addColorStop(1, 'rgba(200,200,204,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(px, py, 30 + 160 * d, 14 + 60 * d, 0, 0, TAU); c.fill(); c.restore();
    const r = mulberry32(seed); c.fillStyle = '#d8d8dc';
    for (let i = 0; i < n; i++) { const vx = (r() - 0.5) * spd * 2, vy = -spd * (0.6 + r()), x = px + vx * d, y = py + vy * d + 900 * d * d; c.globalAlpha = 0.9 * (1 - d / 0.9); c.beginPath(); c.arc(x, y, 2 + 2.5 * r(), 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  }
  function fog(c, C, t) {   // neblina baixa passando (ciclos inteiros)
    c.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < 3; i++) { const y = 1150 + i * 230 + 20 * Math.sin(TAU * (i + 1) * t / DUR), x = ((t / DUR) * 1080 * (i + 1) + i * 300) % 1080;
      const g = c.createLinearGradient(0, y - 140, 0, y + 140); g.addColorStop(0, 'rgba(190,190,196,0)'); g.addColorStop(0.5, 'rgba(190,190,196,0.05)'); g.addColorStop(1, 'rgba(190,190,196,0)'); c.fillStyle = g; c.fillRect(0, y - 140, W, 280); }
  }
  const lightOf = (k, t) => { const L = Math.min(1, lampL(t)); return clamp(0.5 + 0.5 * L); };
  function drawChar(c, k, t, st, R) {
    c.save(); if (st.rot) { c.translate(st.rot[0], st.rot[1]); c.rotate(st.rot[2]); c.translate(-st.rot[0], -st.rot[1]); }
    if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, lightOf(k, t), o);
    c.restore();
  }
  function drawWorld(c, t, C, M, S, R) {
    drawBG(c, C, t);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawTower(c, XL, 1, t); drawTower(c, XR, -1, t); drawLamps(c, t);
    drawRiver(c, t);
    const L = Math.min(1.8, lampL(t));
    if (L > 0.05) { c.save(); c.globalCompositeOperation = 'lighter'; for (const [lx, ly] of [[XL - 145, FLOOR - 790], [XR + 145, FLOOR - 790]]) { const g = c.createRadialGradient(lx, ly, 0, lx, ly, 1300);
      g.addColorStop(0, `rgba(246,242,230,${(0.16 * L).toFixed(3)})`); g.addColorStop(0.35, `rgba(246,242,230,${(0.05 * L).toFixed(3)})`); g.addColorStop(1, 'rgba(246,242,230,0)'); c.fillStyle = g; c.fillRect(lx - 1300, ly - 1300, 2600, 2600); } c.restore(); }
    drawLeaf(c, t, -1); drawLeaf(c, t, 1); drawBar(c, t);
    for (const k of KS) drawChar(c, k, t, S[k], R[k]);
    if (pain(t) > 0.05) { const hp = toWorld(S.obs, R.obs.sh); c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
    const P = (k, ti) => hipW(k, ti);
    burst(c, t, GROUND, P('obs', GROUND)[0] + 60, FLOOR - 10, 14, 300, 11, 1.0);
    burst(c, t, MHIT + 0.3, XL - 800, FLOOR - 10, 10, 260, 12, 0.8);
    burst(c, t, 6.9, XL - 680, FLOOR - 10, 12, 280, 13, 0.8);
    burst(c, t, DLAND, XL + 20, FLOOR - 10, 12, 300, 14, 0.9);
    if (t > SAVE - 0.05 && t < SAVE + 1) { const Rg = RUNG(t); burst(c, t, SAVE, Rg[0], Rg[1], 8, 160, 15, 0.6); }
    if (t > CATCH && t < CATCH + 1) { const T = farTip(CATCH); burst(c, t, CATCH, T[0], T[1], 8, 200, 16, 0.6); }
  }

  // ---------- nomes ----------
  function label(c, k, t, x, y, font) {
    const hide = Math.max(kbDark(t), 1 - smooth(seg(y, 330, 420))); if (hide > 0.99 || x < -150 || x > W + 150) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (1 - hide) * (0.35 + 0.65 * lightOf(k, t)); c.font = `700 ${font}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], x, y); c.fillStyle = k === HERO ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], x, y); c.restore();
  }
  function labels(c, t, M, C, S, R) {   // nomes em cima de cada um; se dois se encostam, o de cima sobe uma linha
    const font = Math.round(clamp(14 * C.s, 20, 36)); c.save(); c.font = `700 ${font}px "Space Mono", monospace`;
    const L = KS.map((k) => { const pts = [R[k].head, R[k].armF[2], R[k].armB[2]].map((p) => toWorld(S[k], p)), hd = pts[0];
      const top = Math.min(hd[1] - 50, ...pts.slice(1).map((p) => p[1] - 18)), p = proj(M, [hd[0], top - 12]); return { k, x: p[0], y: p[1], w: c.measureText(NAMES[k]).width + 16 }; });
    c.restore(); L.sort((a, b) => b.y - a.y);
    for (let i = 1; i < L.length; i++) for (let pass = 0; pass < 4; pass++) { let hit = false;
      for (let j = 0; j < i; j++) { const A = L[i], B = L[j]; if (Math.abs(A.x - B.x) < (A.w + B.w) / 2 && Math.abs(A.y - B.y) < font * 1.25) { A.y = B.y - font * 1.3; hit = true; } }
      if (!hit) break; }
    for (const o of L) if (o.y > -100 && o.y < H + 100) label(c, o.k, t, o.x, o.y, font);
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
    fog(lc, C, w);
    const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
    if (blur > 0.6) { c.save(); c.filter = `blur(${blur.toFixed(1)}px)`; c.drawImage(layer, 0, 0); c.restore(); } else c.drawImage(layer, 0, 0);
    labels(c, w, M, C, S, R);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const dark = 1 - Math.min(1, lampL(w)); if (dark > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.4 * dark).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    let fl = 0; for (const [ti, a] of IMPACTS) if (a >= 1 && t >= ti) fl = Math.max(fl, (Math.abs(ti - rt(BOOM)) < 0.01 ? 0.5 : 0.16 * a) * Math.exp(-(t - ti) * 7));
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${fl.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const slow = span(t, SM0, SM0 + 0.08, SM1 - 0.05, SM1 + 0.05); if (slow > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.18 * slow).toFixed(3)})`; c.fillRect(0, 0, W, 150); c.fillRect(0, H - 150, W, 150); }   // faixas da câmera lenta
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }

  // agenda de sons (tempo real)
  const R_ = (x) => +rt(x).toFixed(3);
  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), impacts: IMPACTS, go: GO, shove: SHOVE, ground: GROUND, cheer: MCHEER, barDown: BARDN, mhit: MHIT, slideBar: 6.9,
    lurches: [LURCH1, LURCH2], dland: DLAND, block: BLOCK, jump: JUMP, catch: CATCH, oneHand: ONEH, lampOff: LAMP, save: R_(SAVE), boom: R_(BOOM), ontop: R_(ONTOP), slow: [SM0, SM1, SM2],
    finish: CHEER, lower: [LOWER0, LOWER1], barUp: 30.9, up0: UP0, bell: [GO, LOWER1 + 0.4],
    runs: { ego: [[GO, 8.1, 240], [31.65, 33.4, 260]], mot: [[GO, MCHEER, 260], [4.2, MHIT, 260], [31.65, 33.3, 240]], dis: [[0.4, LURCH2, 230], [31.65, 33.2, 240]],
      obs: [[GO, SHOVE, 240], [3.85, 6.85, 200], [7.5, 11.8, 220], [R_(DOWN0), CHEER, 280], [30.55, 31.6, 280], [32.15, 33.8, 280]] },
    claps: [R_(BOOM) + 0.4, 31.65, 0.8], cheerHop: [R_(BOOM) + 0.1, 31.65], shakeBar: [7.0, 9.0],
    moans: [SHOVE + 0.05, GROUND + 0.1, 4.0, LURCH2 + 0.1, 13.2, CATCH + 0.05, ONEH + 0.05, 22.9, R_(BOOM) + 0.05], egoGrunts: [GO, SHOVE, LURCH1, BLOCK + 0.3], ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
