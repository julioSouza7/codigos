// Formato curto (quarto): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · CINCO DA MANHÃ — CONFLITO INTERNO NUM QUARTO (35 s, papéis invertidos) =================
  // Formato novo (18/12): não é corrida nem disputa de força; é a briga dentro da cabeça dela num quarto escuro, com chuva na janela.
  // O despertador está longe da cama, num banquinho (de propósito). O EGO quer que ela fique deitada; a MOTIVAÇÃO e a DISCIPLINA
  // entram pela porta para tirá-la da cama, e cada uma perde para o Ego. Sem frase no começo; o único texto é o teclado no fim.
  //  - 0 s (capa): ela sentada na beira da cama esticando o braço para o despertador; o Ego ajoelhado atrás, puxando pela cintura.
  //    0,3 s: o despertador toca (flash); 1,0 s: o Ego a puxa de volta e joga o cobertor; 1,9 s: a porta abre com tudo (2º golpe);
  //  - Motivação (1,9–7,5 s): pula na cama, puxa a Obsessão pela mão até quase de pé, solta para comemorar antes da hora, o Ego
  //    puxa de volta e a empurra para fora da cama; ela cai sentada e dorme no chão;
  //  - Disciplina (8,4–14,5 s): entra calma com o tênis, deixa no chão, puxa pelos tornozelos sem pressa até pô-la de pé; o Ego
  //    trapaceia puxando a cordinha da luz; no escuro a Disciplina pisa no tênis, escorrega e cai (o tênis voa para baixo da cama);
  //  - Obsessão × Ego (14,9–21 s): ela rola para o chão e engatinha até a luz da porta arrastando o Ego, que a puxa de volta, a carrega
  //    e a joga na cama; ele senta em cima do cobertor. Silêncio; o braço dela escorrega para fora da cama;
  //  - A SALVAÇÃO: um relâmpago mostra o TÊNIS embaixo da cama; câmera lenta + close no cadarço e no rosto; ela agarra o cadarço,
  //    explode para cima, o Ego voa embrulhado no cobertor, ela acende a luz, calça e sai pela porta (as outras vão atrás).
  //    No fim, o Ego sozinho no chão; tudo apaga e é madrugada de novo: o fim emenda no começo.
  const DUR = 35.0, TAU = 2 * Math.PI;
  const ACCB = [168, 62, 52];
  const KS = ['mot', 'dis', 'obs', 'ego'];
  const NAMES = { ego: 'EGO', obs: 'OBSESSÃO', mot: 'MOTIVAÇÃO', dis: 'DISCIPLINA' };
  const HERO = 'obs';   // papéis invertidos (16/12): a Obsessão sempre sai por cima; o vermelho de dor é só dela
  const BEDY = FLOOR - 95, BED0 = 380, BED1 = 1000;   // topo do colchão, cabeceira, pé da cama
  const STOOL = 1110, CLOCKY = FLOOR - 120;            // banquinho com o despertador
  const DOOR0 = 1460, DOOR1 = 1680, DOORC = 1570, DOORH = 420;   // porta na parede do fundo
  const CORDX = 905, CORDY = FLOOR - 390;              // cordinha da lâmpada do teto
  // ---------- boneco de lado ----------
  function drawSide(c, R, light, o = {}) {
    const f = rgb(mixC(DARK, WHITE, light)), b = rgb(mixC(DARKB, BACK, light)), ra = o.red || 0;
    const fR = ra > 0.001 ? rgb(mixC(mixC(DARK, WHITE, light), mixC(DARK, ACC, light), ra)) : f;
    const bR = ra > 0.001 ? rgb(mixC(mixC(DARKB, BACK, light), mixC(DARKB, ACCB, light), ra)) : b;
    if (light > 0.5) { c.save(); c.globalAlpha *= 0.5 * (light - 0.5) * 2; c.filter = 'blur(8px)'; for (const L of [R.legB, R.armB, R.legF, R.armF, [R.hip, R.sh]]) strokePts(c, L, D.limb + 14, 'rgb(214,212,206)'); disc(c, R.head, D.headR + 9, 'rgb(214,212,206)'); c.restore(); }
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
  const mixL = (a, b, u) => ({ fT: lerp(a.fT, b.fT, u), fS: lerp(a.fS, b.fS, u), bT: lerp(a.bT, b.bT, u), bS: lerp(a.bS, b.bS, u) });
  const mixP = (A, B, u) => ({ x: lerp(A.x, B.x, u), hipY: lerp(A.hipY, B.hipY, u), lean: lerp(A.lean, B.lean, u), head: lerp(A.head || 0, B.head || 0, u),
    legs: mixL(A.legs, B.legs, u), hands: [P2(A.hands[0], B.hands[0], u), P2(A.hands[1], B.hands[1], u)], prefF: u < 0.5 ? A.prefF : B.prefF, prefB: u < 0.5 ? A.prefB : B.prefB,
    face: u < 0.5 ? (A.face || 1) : (B.face || 1), dep: lerp(A.dep || 0, B.dep || 0, u) });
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

  // ---------- linha do tempo (tempo do mundo; a câmera lenta da salvação mexe só no relógio do mundo) ----------
  const W1 = TAU * 300 / DUR, W3 = TAU * 410 / DUR;
  const GO = 0.3, YANK = 1.0, DOOR = 1.9, MJUMP = 2.45, MLAND = 2.8, PILLOW = 2.9, PHIT = 3.15, MPULL = 3.3, MUP = 4.55, MCHEER = 4.75, EYANK = 5.1, MLUNGE = 5.25, EPUSH = 5.5, MFALL = 5.85;
  const MSLEEP = 7.2, DIN = 8.4, DSET = 9.7, DGRAB = 10.4, OSIT = 11.5, OSTAND = 12.15, CORD = 12.9, DSLIP = 13.25, DFALL = 13.6, OBACK = 13.5;
  const OROLL = 14.9, OFLOOR = 15.3, EJUMP = 15.55, EGRAB = 16.0, OREACH = 16.75, EPULL = 17.1, LIFT = 17.85, THROW = 18.5, OLAND = 18.65, COVER2 = 18.85, ESIT = 19.2, QUIET = 19.6;
  const ARMDROP = 21.2, LIT3 = 22.3, SAVE = 23.1, BOOM = 23.6, ELAND = 24.2, LAMPON = 24.5, OSHOE = 25.0, WAKE = 25.3, ORUN = 25.9, ODOOR = 26.9, OOUT = 27.6;
  const MOUT = 28.0, DOUT = 28.6, UP0 = 31.4, DK0 = 33.15, RESET = 33.45, END0 = 33.5;
  // câmera lenta + arrancada (tempo real -> tempo do mundo): 0,6 s a 0,3x e depois 0,6 s a 1,7x (soma zero, o resto do vídeo não muda)
  const SM0 = 22.95, SM1 = 23.55, SM2 = 24.15;
  const wt = (r) => (r < SM0 || r >= SM2 ? r : r < SM1 ? SM0 + 0.3 * (r - SM0) : SM0 + 0.3 * (SM1 - SM0) + 1.7 * (r - SM1));
  const rt = (w) => { const w1 = SM0 + 0.3 * (SM1 - SM0); return w < SM0 || w >= SM2 ? w : w < w1 ? SM0 + (w - SM0) / 0.3 : SM1 + (w - w1) / 1.7; };
  const IMPACTS = [[GO, 1.4], [YANK, 1.2], [DOOR, 1.5], [MLAND, 0.8], [PHIT, 0.7], [EYANK, 1.0], [EPUSH, 0.9], [MFALL, 1.0], [7.6, 0.4], [CORD, 1.0], [DSLIP, 0.6], [DFALL, 1.2], [OBACK + 0.3, 0.8],
    [OFLOOR, 0.9], [EGRAB, 1.0], [OREACH, 0.7], [EPULL, 1.0], [OLAND, 1.3], [16.3, 0.4], [LIT3, 1.0], [rt(SAVE), 0.9], [rt(BOOM), 1.7], [ELAND, 1.0], [LAMPON, 0.6], [ODOOR + 0.1, 0.6]];
  const LIGHTNING = [[7.6, 0.35], [16.3, 0.45], [LIT3, 1.0]];
  const jitOf = (t, ph) => Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph);
  const pain = (t) => { if (t < YANK) return 0;   // branca na capa; o vermelho cresce a cada vez que o Ego ganha e chega no máximo na salvação
    const up = 0.15 * smooth(seg(t, YANK, 2.5)) + 0.12 * smooth(seg(t, EYANK, 6.0)) + 0.15 * smooth(seg(t, OBACK, 14.5)) + 0.15 * smooth(seg(t, EPULL, OLAND)) + 0.43 * smooth(seg(t, ESIT, SAVE));
    return clamp(up * (1 - smooth(seg(t, 25.5, 30.5)))); };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));
  const lit = (t) => { let s = 0; for (const [ti, a] of LIGHTNING) { const d = t - ti; if (d >= 0 && d < 1.2) s += a * (Math.exp(-d * 9) + (d > 0.13 ? 0.7 * Math.exp(-(d - 0.13) * 11) : 0)); } return s; };
  const lampL = (t) => {   // lâmpada do teto: o Ego apaga puxando a cordinha; ela acende de novo depois da salvação
    if (t < CORD || t >= RESET) return 1;
    if (t < CORD + 0.3) return [0.4, 0.9, 0.3, 0.7][Math.floor((t - CORD) / 0.075)] ?? 0.32;
    if (t < LAMPON) return 0.32;
    return 1 + 0.8 * Math.exp(-(t - LAMPON) * 6);
  };
  const doorOpen = (t) => (t < DOOR - 0.05 || t >= RESET ? 0 : t < DOOR + 0.12 ? easeOut(seg(t, DOOR - 0.05, DOOR + 0.12)) * 1.05 : 1 + 0.05 * Math.exp(-(t - DOOR - 0.12) * 6) * Math.cos((t - DOOR) * 30));
  const blackout = (t) => 0.95 * smooth(seg(t, DK0, DK0 + 0.28)) * (1 - smooth(seg(t, END0 + 0.1, 34.35)));

  // ---------- poses (coordenadas locais; face -1 espelha em torno de x) ----------
  const L0 = (x, o) => Object.assign({ prefF: 'down', prefB: 'down', face: 1 }, o);
  const lift = (st, dy) => { st.hipY += dy; st.hands = st.hands.map((h) => [h[0], h[1] + dy]); return st; };
  const loc = (x, face, p) => (face === -1 ? [2 * x - p[0], p[1]] : p);   // alvo do mundo -> coordenada local
  function runSt(x, ph, o = {}) {
    const amp = o.amp ?? 1, s = Math.sin(ph), c = Math.cos(ph);
    const hipY = FLOOR - 150 - 9 * Math.abs(c) * amp;
    const fF = [x + 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, c) * amp], fB = [x - 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, -c) * amp];
    let hands = [[x + 22 - 50 * s * amp, hipY - 46 - 34 * Math.max(0, -s) * amp], [x + 22 + 50 * s * amp, hipY - 46 - 34 * Math.max(0, s) * amp]];
    if (o.hands) hands = o.hands(hipY, hands);
    return L0(x, { x, hipY, lean: o.lean ?? 0.32, head: o.head ?? -0.15, legs: legsTo([x, hipY], fF, fB), hands, face: o.face || 1, dep: o.dep || 0 });
  }
  const walkSt = (x, ph, o = {}) => runSt(x, ph, Object.assign({ amp: 0.45, lean: 0.08, head: -0.05 }, o));
  const standSt = (x, o = {}) => { const hip = [x, FLOOR - 160 + (o.dy || 0)]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.08, head: o.head ?? -0.05,
    legs: legsTo(hip, o.fF || [x + 22, FLOOR - 12], o.fB || [x - 30, FLOOR - 12]), hands: o.hands ? o.hands(hip[1]) : [[x + 22, hip[1] + 62], [x + 2, hip[1] + 64]], face: o.face || 1, dep: o.dep || 0 }); };
  const stumbleFwd = (x, o = {}) => { const hip = [x, FLOOR - 118]; return L0(x, { x, hipY: hip[1], lean: 1.05, head: 0.3, legs: legsTo(hip, [x + 50, FLOOR - 12], [x - 70, FLOOR - 60]),
    hands: [[x + 150, FLOOR - 120], [x + 130, FLOOR - 140]], face: o.face || 1 }); };
  const proneSt = (x, o = {}) => { const hip = [x, FLOOR - 40]; return L0(x, { x, hipY: hip[1], lean: 1.5, head: o.head ?? -0.7, legs: legsTo(hip, [x - 150, FLOOR - 16], [x - 158, FLOOR - 26]),
    hands: [[x + 150 + (o.reach || 0), FLOOR - 14 - (o.lift || 0)], [x + 105, FLOOR - 14]], prefF: 'back', prefB: 'back', face: o.face || 1 }); };
  const kneelSt = (x, o = {}) => { const hip = [x, FLOOR - 92]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.35, head: o.head ?? -0.25, legs: legsTo(hip, [x + 72, FLOOR - 12], [x - 92, FLOOR - 16]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 66, FLOOR - 104], [x + 34, FLOOR - 82]], face: o.face || 1 }); };
  const stumbleBack = (x, o = {}) => { const hip = [x, FLOOR - 112]; return L0(x, { x, hipY: hip[1], lean: -0.42, head: -0.3, legs: legsTo(hip, [x + 55, FLOOR - 12 - (o.kick || 0)], [x - 62, FLOOR - 12]),
    hands: [[x + 40, hip[1] - 120], [x - 90, hip[1] - 60]], face: o.face || 1 }); };
  const floorSit = (x, o = {}) => { const hip = [x, FLOOR - 26]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? -0.28, head: o.head ?? 0.15, legs: legsTo(hip, [x + 128, FLOOR - 14], [x + 78, FLOOR - 14]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 52, FLOOR - 80], [x - 55, FLOOR - 14]], prefB: 'back', face: o.face || 1 }); };
  const crawlSt = (x, ph, o = {}) => { const s = Math.sin(ph), c = Math.cos(ph), hip = [x, FLOOR - 98 + 4 * Math.abs(c)]; return L0(x, { x, hipY: hip[1], lean: 1.08, head: o.head ?? -0.75,
    legs: legsTo(hip, [x - 20 + 32 * s, FLOOR - 12 - 18 * Math.max(0, c)], [x - 52 - 32 * s, FLOOR - 12 - 18 * Math.max(0, -c)]),
    hands: [[x + 132 - 30 * s, FLOOR - 14 - 22 * Math.max(0, -c)], [x + 118 + 30 * s, FLOOR - 14 - 22 * Math.max(0, c)]], prefF: 'back', prefB: 'back' }); };
  const armsUp = (x, face, o = {}) => standSt(x, { face, lean: o.lean ?? -0.04, head: -0.3, dy: o.dy || 0, hands: (y) => [[x + 34, y - 205 + (o.pump || 0)], [x - 6, y - 198 - (o.pump || 0)]], dep: o.dep });
  const clapSt = (x, face, t) => { const k = Math.abs(Math.sin(TAU * t / 0.8)); return standSt(x, { face, lean: 0.05, head: -0.05, hands: (y) => [[x + 44, y - 62], [x + 44 - 26 * k, y - 60 + 18 * k]] }); };
  const bounceSt = (x, face, t) => { const b = hop(t); return standSt(x, { face, lean: 0.14, head: -0.08, dy: -10 * b, hands: (y) => [[x + 30, y - 200 + 8 * breathe(t)], [x + 6, y - 190]] }); };
  // deitada de costas no colchão (cabeça para a esquerda, pés para a direita)
  function lieBack(x, y, o = {}) {
    const hip = [x, y - 26], j = o.jit || 0;
    let hands = [[x - 46, y - 62 + j], [x - 66, y - 54]];
    if (o.hands) hands = o.hands(hip, hands);
    return L0(x, { x, hipY: hip[1], lean: -1.5 + (o.sit || 0), head: o.head ?? 0.05, legs: legsTo(hip, [x + 150 - (o.knee || 0), y - 14 - (o.knee || 0) * 0.6], [x + 154 - (o.knee || 0) * 0.5, y - 24]),
      hands, prefF: 'down', prefB: 'down' });
  }
  // sentada na beira da cama, pés no chão
  function sitEdge(x, y, o = {}) {
    const hip = [x, y - 24];
    return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.15, head: o.head ?? -0.1, legs: legsTo(hip, [x + 86, FLOOR - 12], [x + 64, FLOOR - 12]),
      hands: o.hands ? o.hands(hip) : [[x + 70, y - 40], [x + 50, y - 36]], face: o.face || 1 });
  }
  const phD = (d, stride = 240) => TAU * d / stride;

  // ---------- rig auxiliar ----------
  const toWorld = (st, p) => (st.face === -1 ? [2 * st.x - p[0], p[1]] : p);
  const rigW = (st) => { const R = rigP(st), f = (p) => toWorld(st, p);
    return { hip: f(R.hip), sh: f(R.sh), head: f(R.head), hF: f(R.armF[2]), hB: f(R.armB[2]), knee: f(R.legF[1]), ank: f(R.legF[2]), ankB: f(R.legB[2]) }; };

  // ---------- Obsessão ----------
  const OX = [[0, 700, 's'], [MPULL, 700, 's'], [MUP, 900, 's'], [EYANK, 900, 's'], [EYANK + 0.3, 720, 'o'], [DGRAB, 720, 's'], [OSIT, 880, 's'], [DUR, 880, 's']];
  const CRAWL = [[0, 1080, 's'], [OFLOOR + 0.05, 1080, 's'], [EGRAB, 1250, 'l'], [OREACH, 1400, 'l'], [EPULL, 1400, 's'], [LIFT - 0.05, 1150, 'o'], [DUR, 1150, 's']];
  const ORUNX = [[0, 980, 's'], [ORUN, 980, 's'], [ODOOR, DOORC - 20, 'o'], [DUR, DOORC - 20, 's']];
  const SHOE_UB = [620, FLOOR - 8];   // tênis embaixo da cama
  const LACE = [SHOE_UB[0] + 8, FLOOR - 52];
  const capaO = (t) => { const j = 2.2 * jitOf(t, 1.3), hip0 = [930, BEDY - 24];   // capa: na beira da cama, esticando o braço para o despertador
    return sitEdge(930, BEDY, { lean: 0.62 + 0.01 * j, head: -0.45, hands: () => [[hip0[0] + 150 + j, hip0[1] - 118 + j], [hip0[0] + 128, hip0[1] - 90 - j]] }); };
  const carryX = (t) => curve([[0, 1100, 's'], [LIFT, 1100, 's'], [THROW, 900, 's'], [DUR, 900, 's']], t);
  const stateOf = {
    obs: (t) => {
      if (t >= RESET) return capaO(t);
      return seqSt([
        [0, capaO],
        [YANK, (tt) => lieBack(720, BEDY, { jit: 10 * Math.sin(tt * 23), hands: (h, d) => [[h[0] + 20 + 30 * Math.sin(tt * 17), h[1] - 130], d[1]] }), 0.26, easeIn],
        [1.6, (tt) => lieBack(720, BEDY, { knee: 30 + 20 * Math.sin(tt * 9), jit: 8 * Math.sin(tt * 19) }), 0.3],
        [MPULL, (tt) => { const u = smooth(seg(tt, MPULL, MUP)), x = curve(OX, tt), ln = lieBack(x, BEDY, { hands: (h, d) => [[h[0] + 120, h[1] - 120], d[1]] }), se = sitEdge(x + 30, BEDY, { lean: 0.5, head: -0.2, hands: (h) => [[h[0] + 160, h[1] - 50], [h[0] - 130, h[1] - 10]] });
          return mixP(ln, se, u); }, 0.3],
        [MCHEER, (tt) => sitEdge(930, BEDY, { lean: 0.3, head: -0.4, hands: (h) => [[h[0] + 120, h[1] - 150 - 10 * Math.sin(tt * 20)], [h[0] - 130, h[1] - 10]] }), 0.2],
        [EYANK, (tt) => lieBack(curve(OX, tt), BEDY, { jit: 6 * Math.sin(tt * 21), hands: (h, d) => [[h[0] - 10, h[1] - 120], [h[0] - 150, h[1] - 30]] }), 0.28, easeIn],
        [6.0, (tt) => lieBack(720, BEDY, { knee: 40 + 25 * Math.sin(tt * 8), jit: 8 * Math.sin(tt * 17), head: 0.05 + 0.1 * Math.sin(tt * 6) }), 0.4],
        [DGRAB, (tt) => { const x = curve(OX, tt); return lieBack(x, BEDY, { head: -0.1, hands: (h, d) => [[h[0] - 40, h[1] - 90], [h[0] - 140, h[1] - 30]] }); }, 0.3],
        [OSIT, (tt) => sitEdge(940, BEDY, { lean: 0.45, head: -0.25, hands: (h) => [[h[0] + 170, h[1] - 30], [h[0] + 160, h[1] - 10]] }), 0.45],
        [OSTAND, (tt) => standSt(1040, { lean: 0.32, head: -0.3, fF: [1080, FLOOR - 12], fB: [1000, FLOOR - 12], hands: (y) => [[1150, y - 30], [1140, y - 10]] }), 0.5],
        [OBACK, (tt) => lieBack(720, BEDY, { jit: 8 * Math.sin(tt * 21), hands: (h, d) => [[h[0] - 10, h[1] - 110], [h[0] - 120, h[1] - 50]] }), 0.35, easeIn],
        [14.2, (tt) => lieBack(740, BEDY, { knee: 35 + 25 * Math.sin(tt * 10), jit: 10 * Math.sin(tt * 19) }), 0.3],
        [OROLL, (tt) => proneSt(1080, { head: -0.3 }), 0.4, easeIn],
        [OFLOOR + 0.05, (tt) => { const x = curve(CRAWL, tt); return crawlSt(x, phD(x, 130), { head: -0.85 }); }, 0.3],
        [OREACH - 0.1, (tt) => proneSt(curve(CRAWL, tt), { head: -0.9, reach: 25, lift: 10 + 6 * Math.sin(tt * 25) }), 0.2],
        [EPULL, (tt) => proneSt(curve(CRAWL, tt), { head: -0.6, reach: 30, lift: 30 }), 0.15],
        [LIFT, (tt) => lieBack(carryX(tt) + 120, FLOOR - 125, { jit: 10 * Math.sin(tt * 24), knee: 20 + 20 * Math.sin(tt * 14), hands: (h, d) => [[h[0] + 20, h[1] - 120 + 20 * Math.sin(tt * 18)], d[1]] }), 0.3],
        [THROW, (tt) => lieBack(720, BEDY, { jit: 6 * Math.sin(tt * 21) }), 0.15, easeIn],
        [19.3, (tt) => lieBack(720, BEDY, { knee: 30 + 15 * Math.sin(tt * 7), jit: 3 * Math.sin(tt * 13), head: 0.15 }), 0.5],
        [ARMDROP, (tt) => lieBack(720, BEDY, { head: 0.35, hands: (h, d) => [[612, FLOOR - 70], d[1]] }), 0.9],   // o braço escorrega para fora da cama
        [LIT3, (tt) => lieBack(720, BEDY, { head: 0.15, hands: (h, d) => [[612, FLOOR - 62], d[1]] }), 0.3],
        [SAVE - 0.15, (tt) => lieBack(720, BEDY, { head: 0.3, hands: (h, d) => [[LACE[0], LACE[1] + 4], d[1]] }), 0.15],   // agarra o cadarço
        [BOOM, (tt) => { const st = lieBack(740, BEDY, { sit: 1.35, head: -0.3, knee: 60, hands: (h) => [[h[0] + 30, h[1] - 230], [h[0] - 40, h[1] - 120]] }); return st; }, 0.16],
        [ELAND - 0.05, (tt) => standSt(980, { lean: 0.0, head: -0.35, hands: (y) => [[1010, y - 210], [CORDX, CORDY + 30 * span(tt, LAMPON - 0.1, LAMPON, LAMPON + 0.05, LAMPON + 0.3)]] }), 0.3],
        [LAMPON + 0.25, (tt) => armsUp(980, 1, { pump: 18 * Math.sin(TAU * tt / 0.45) }), 0.25],
        [OSHOE, (tt) => standSt(980, { lean: 0.55, head: 0.3, fB: [920, FLOOR - 70 - 20 * Math.abs(Math.sin(tt * 9))], hands: (y) => [[960, FLOOR - 70], [930, FLOOR - 60]] }), 0.25],
        [ORUN, (tt) => { const x = curve(ORUNX, tt); return runSt(x, phD(x, 280), { lean: 0.4 }); }, 0.2],
        [ODOOR, (tt) => armsUp(DOORC - 20, 1, { dy: -10 * hop(tt), pump: 22 * Math.sin(TAU * tt / 0.45) }), 0.2],
        [OOUT, (tt) => walkSt(DOORC, phD(tt * 300, 240), { amp: 0.6, lean: 0.2, dep: smooth(seg(tt, OOUT + 0.05, OOUT + 0.55)) }), 0.3],
      ], t);
    },
    ego: (t) => {
      const O = rigW(stateOf.obs(t));
      if (t >= RESET) return egoCapa(t, O);
      return seqSt([
        [0, (tt) => egoCapa(tt, O)],
        [YANK, (tt) => lift(floorSit(480, { lean: -0.2, head: -0.05, hands: () => [O.sh, [O.sh[0] - 20, O.sh[1] + 10]] }), BEDY - FLOOR), 0.26, easeIn],
        [PILLOW - 0.25, (tt) => lift(floorSit(480, { lean: 0.05, head: -0.1, hands: () => [[560 + 420 * smooth(seg(tt, PILLOW - 0.2, PILLOW)), BEDY - 150], O.sh] }), BEDY - FLOOR), 0.2],
        [MPULL, (tt) => lift(kneelSt(curve([[0, 560, 's'], [MPULL, 560, 's'], [MUP, 720, 's'], [DUR, 720, 's']], tt), { lean: -0.25, head: -0.2, hands: () => [O.hB, [O.hB[0] + 10, O.hB[1] + 8]] }), BEDY - FLOOR), 0.3],
        [EYANK - 0.1, (tt) => lift(kneelSt(620, { lean: -0.5, head: -0.3, hands: () => [O.hB, [O.hB[0] + 10, O.hB[1] + 8]] }), BEDY - FLOOR), 0.15],
        [MLUNGE, (tt) => lift(kneelSt(840, { lean: 0.6, head: -0.2, hands: (y) => [[1010, y - 110], [990, y - 90]] }), BEDY - FLOOR), 0.2],   // empurra a Motivação
        [6.1, (tt) => lift(floorSit(470, { lean: -0.2, head: -0.1, hands: () => [O.sh, [O.knee[0], O.knee[1] - 20]] }), BEDY - FLOOR), 0.4],
        [6.9, (tt) => lift(floorSit(470, { lean: -0.35, head: -0.2 + 0.05 * breathe(tt), hands: (y) => [[480 + 60, y - 70], [480 + 40, y - 76]] }), BEDY - FLOOR), 0.4],   // braços cruzados
        [DGRAB - 0.1, (tt) => { const x = Math.min(900, O.hip[0] - 150); return lift(kneelSt(x, { lean: -0.35, head: -0.15, hands: () => [O.sh, [O.sh[0] + 6, O.sh[1] + 14]] }), BEDY - FLOOR); }, 0.3],
        [CORD - 0.3, (tt) => lift(kneelSt(900, { lean: -0.1, head: -0.5, hands: () => [[CORDX, CORDY + 40 * span(tt, CORD - 0.08, CORD, CORD + 0.05, CORD + 0.3)], O.sh] }), BEDY - FLOOR), 0.2],   // a trapaça: apaga a luz
        [OBACK - 0.05, (tt) => lift(kneelSt(620, { lean: 0.4, head: 0.1, hands: () => [O.sh, [O.sh[0] + 30, O.sh[1] + 6]] }), BEDY - FLOOR), 0.3],
        [EJUMP, (tt) => standSt(1010, { lean: 0.3, head: -0.1 }), 0.25],
        [EGRAB - 0.1, (tt) => { const x = Math.max(1000, O.ankB[0] - 175); return proneSt(x, { head: -0.4, reach: 0 }); }, 0.15],
        [EGRAB + 0.05, (tt) => { const x = O.ankB[0] - 160; const st = proneSt(x, { head: -0.4 }); st.hands = [[O.ankB[0] - 4, O.ankB[1] + 4], [O.ankB[0] - 16, O.ankB[1] + 6]]; return st; }, 0.1],
        [EPULL - 0.05, (tt) => { const x = O.ankB[0] - 110; return standSt(x, { lean: -0.38, head: -0.1, fF: [x + 40, FLOOR - 12], fB: [x - 50, FLOOR - 12], hands: () => [[O.ankB[0] - 2, O.ankB[1] - 4], [O.ankB[0] - 12, O.ankB[1]]] }); }, 0.25],
        [LIFT - 0.05, (tt) => { const x = carryX(tt); return walkSt(x, phD(x, 220), { amp: 0.4, lean: -0.1, hands: () => [[x + 90, FLOOR - 150], [x + 170, FLOOR - 140]] }); }, 0.3],
        [THROW, (tt) => standSt(900, { lean: 0.35, head: 0.0, hands: (y) => [[1000, y - 120], [980, y - 100]] }), 0.12],
        [COVER2, (tt) => standSt(880, { lean: 0.55, head: 0.2, hands: (y) => [[680 + 160 * smooth(seg(tt, COVER2, COVER2 + 0.3)), BEDY - 50], [650 + 160 * smooth(seg(tt, COVER2, COVER2 + 0.3)), BEDY - 46]] }), 0.2],
        [ESIT, (tt) => sitEdge(890, BEDY, { lean: -0.15, head: -0.15 + 0.06 * breathe(tt), hands: (h) => [[h[0] + 60, h[1] - 70], [h[0] + 42, h[1] - 76]] }), 0.35],   // senta em cima, braços cruzados
        [20.4, (tt) => sitEdge(890, BEDY, { lean: -0.3, head: 0.25 + 0.04 * breathe(tt), hands: (h) => [[h[0] + 60, h[1] - 64], [h[0] + 42, h[1] - 70]] }), 0.6],
        [BOOM, (tt) => { const u = seg(tt, BOOM, ELAND), x = lerp(890, 1150, u), y = FLOOR - 26 - 260 * Math.sin(Math.PI * u) * (1 - 0.4 * u);
          const st = floorSit(x, { lean: -1.0 + 0.7 * u, head: 0.4, hands: (yy) => [[x + 60, yy - 170], [x - 40, yy - 160]] }); return lift(st, y - (FLOOR - 26)); }, 0.08],
        [ELAND, (tt) => floorSit(1150, { lean: -0.55, head: 0.35, hands: () => [[1190, FLOOR - 120], [1080, FLOOR - 14]] }), 0.12, easeIn],
        [24.9, (tt) => floorSit(1150, { lean: 0.35, head: 0.75, hands: () => [[1182, FLOOR - 170], [1158, FLOOR - 162]] }), 0.5],   // mãos na cabeça
        [29.6, (tt) => floorSit(1150, { lean: 0.05, head: -0.35, hands: () => [[1210, FLOOR - 96], [1100, FLOOR - 16]] }), 0.6],   // olha para a porta
      ], t);
    },
    mot: (t) => seqSt([
      [0, (tt) => runSt(DOORC, 0, { face: -1, dep: 1 })],
      [DOOR, (tt) => { const x = curve([[0, DOORC, 's'], [DOOR + 0.05, DOORC, 's'], [MJUMP, 1150, 'l'], [DUR, 1150, 's']], tt); return runSt(x, phD(-x, 260), { face: -1, lean: 0.45, dep: 1 - smooth(seg(tt, DOOR + 0.02, DOOR + 0.25)) }); }, 0.05],
      [MJUMP, (tt) => { const u = seg(tt, MJUMP, MLAND), x = lerp(1150, 930, u), y = -230 * Math.sin(Math.PI * u) - 95 * u; return lift(armsUp(x, -1, { lean: 0.2 }), y); }, 0.1],
      [MLAND, (tt) => lift(bounceSt(930, -1, tt), BEDY - FLOOR), 0.15],
      [MPULL - 0.15, (tt) => { const O = rigW(stateOf.obs(tt)), x = 1110 + 30 * smooth(seg(tt, MPULL, MUP)); return standSt(x, { face: -1, lean: -0.38, head: -0.15, fF: loc(x, -1, [x - 40, FLOOR - 12]), fB: loc(x, -1, [x + 55, FLOOR - 12]), hands: () => [loc(x, -1, O.hF), loc(x, -1, [O.hF[0] + 12, O.hF[1] + 6])] }); }, 0.15],
      [MCHEER, (tt) => armsUp(1140, -1, { dy: -18 * hop(tt), pump: 24 * Math.sin(TAU * tt / 0.4) }), 0.15],   // comemora antes da hora
      [MLUNGE, (tt) => stumbleFwd(1080, { face: -1 }), 0.15],
      [EPUSH, (tt) => stumbleBack(1200, { face: -1, kick: 40 }), 0.12],
      [MFALL, (tt) => floorSit(1340, { face: -1, lean: -0.55, head: 0.4 }), 0.25, easeIn],
      [6.3, (tt) => { const x = curve([[0, 1340, 's'], [6.35, 1340, 's'], [7.0, 1745, 'l'], [DUR, 1745, 's']], tt); return walkSt(x, phD(x, 200), { amp: 0.5, lean: 0.25, head: 0.4 }); }, 0.3],   // cambaleia até a parede
      [7.0, (tt) => floorSit(1745, { face: -1, lean: -0.2, head: 0.3, hands: (y) => [[1745 + 40, y - 150], [1745 - 50, FLOOR - 14]] }), 0.3],
      [MSLEEP + 0.2, (tt) => floorSit(1745, { face: -1, lean: -0.5 + 0.03 * breathe(tt), head: 0.9, hands: (y) => [[1745 + 60, y - 30], [1745 + 40, y - 24]] }), 0.7],   // apaga: dorme sentada
      [WAKE, (tt) => bounceSt(1745, -1, tt), 0.25],
      [MOUT, (tt) => { const x = curve([[0, 1745, 's'], [MOUT, 1745, 's'], [MOUT + 0.45, DOORC + 30, 'l'], [DUR, DOORC + 30, 's']], tt); return runSt(x, phD(-x, 260), { face: -1, lean: 0.35, dep: smooth(seg(tt, MOUT + 0.4, MOUT + 0.8)) }); }, 0.15],
    ], t),
    dis: (t) => seqSt([
      [0, (tt) => walkSt(DOORC, 0, { face: -1, dep: 1 })],
      [DIN, (tt) => { const x = curve([[0, DOORC, 's'], [DIN, DOORC, 's'], [DSET, 1290, 'l'], [DUR, 1290, 's']], tt); return walkSt(x, phD(-x, 230), { face: -1, dep: 1 - smooth(seg(tt, DIN, DIN + 0.3)),
        hands: (y, h) => [loc(x, -1, [x - 40, y + 10]), h[1]] }); }, 0.05],
      [DSET, (tt) => { const st = standSt(1290, { face: -1, lean: 1.0, head: 0.3, dy: 38, fF: loc(1290, -1, [1250, FLOOR - 12]), fB: loc(1290, -1, [1330, FLOOR - 12]), hands: () => [loc(1290, -1, [1215, FLOOR - 20]), loc(1290, -1, [1235, FLOOR - 24])] }); return st; }, 0.3],
      [DSET + 0.45, (tt) => { const x = curve([[0, 1290, 's'], [DSET + 0.45, 1290, 's'], [DGRAB, 1160, 's'], [DUR, 1160, 's']], tt); return walkSt(x, phD(-x, 230), { face: -1 }); }, 0.25],
      [DGRAB - 0.05, (tt) => { const O = rigW(stateOf.obs(tt)), x = curve([[0, 1160, 's'], [DGRAB, 1160, 's'], [OSIT, 1150, 's'], [OSTAND, 1190, 's'], [DUR, 1190, 's']], tt), k = 4 * Math.sin(TAU * tt / 0.9);
        const tgt = tt < OSIT ? [O.ank, [O.ank[0] - 6, O.ank[1] + 8]] : [O.hF, O.hB];
        return standSt(x, { face: -1, lean: -0.3 + 0.03 * k, head: -0.1, fF: loc(x, -1, [x - 40, FLOOR - 12]), fB: loc(x, -1, [x + 50, FLOOR - 12]), hands: () => tgt.map((p) => loc(x, -1, p)) }); }, 0.2],
      [DSLIP - 0.2, (tt) => { const x = 1220; const st = stumbleBack(x, { face: -1, kick: 120 * smooth(seg(tt, DSLIP, DSLIP + 0.2)) }); return st; }, 0.2],   // pisa no tênis no escuro
      [DFALL, (tt) => floorSit(1290, { face: -1, lean: -1.2, head: 0.3 }), 0.15, easeIn],
      [14.3, (tt) => floorSit(1340, { face: -1, lean: 0.25, head: 0.7, hands: () => [loc(1340, -1, [1305, FLOOR - 170]), loc(1340, -1, [1325, FLOOR - 160])] }), 0.6],   // sentada, mão na cabeça
      [WAKE + 0.4, (tt) => clapSt(1340, -1, tt), 0.5],
      [DOUT, (tt) => { const x = curve([[0, 1340, 's'], [DOUT, 1340, 's'], [DOUT + 0.9, DOORC - 30, 'l'], [DUR, DOORC - 30, 's']], tt); return walkSt(x, phD(x, 230), { dep: smooth(seg(tt, DOUT + 0.85, DOUT + 1.3)) }); }, 0.3],
    ], t),
  };
  function egoCapa(t, O) {   // ajoelhado atrás dela no colchão, puxando pela cintura
    const j = 1.6 * jitOf(t, 2.1), x = 800;
    return lift(kneelSt(x, { lean: -0.32 + 0.004 * j, head: -0.2, hands: () => [[O.hip[0] + 6 + j, O.hip[1] - 40], [O.hip[0] - 4, O.hip[1] - 22 + j]] }), BEDY - FLOOR);
  }
  const statesAt = (w) => { const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](w); R[k] = rigP(S[k]); } return { S, R }; };
  const hipW = (k, w) => { const st = stateOf[k](w); return toWorld(st, [st.x, st.hipY]); };
  const visOf = (k, t) => { const st = stateOf[k](t); return 1 - clamp(st.dep || 0); };

  // ---------- objetos: cobertor, travesseiro, despertador, tênis ----------
  const covO = (t) => (t >= RESET ? 0 : t < YANK + 0.05 ? 0 : t < MPULL ? smooth(seg(t, YANK + 0.05, YANK + 0.45)) : t < EYANK ? 1 - 0.7 * smooth(seg(t, MPULL, MUP)) : t < DGRAB ? 0.3 + 0.7 * smooth(seg(t, 6.15, 6.7))
    : t < COVER2 ? Math.max(0, 1 - smooth(seg(t, DGRAB, OSIT))) : t < BOOM ? smooth(seg(t, COVER2, COVER2 + 0.35)) : 0);
  const onEgo = (t) => t >= BOOM && t < RESET;
  const bundleAt = (t) => (t < YANK + 0.3 || t >= RESET ? [640, BEDY - 8, 1 - covO(t)] : t >= OSIT && t < COVER2 + 0.3 ? [770, BEDY - 8, 1 - covO(t)] : null);
  const pillowAt = (t) => { if (t < PILLOW || t >= RESET) return [470, BEDY - 14, 0];   // o Ego joga o travesseiro no despertador
    const u = seg(t, PILLOW, PHIT); if (u < 1) return [lerp(560, STOOL - 10, u), lerp(BEDY - 150, CLOCKY - 40, u) - 120 * Math.sin(Math.PI * u), 6 * u];
    const v = seg(t, PHIT, PHIT + 0.35); return [lerp(STOOL - 10, STOOL + 40, v), lerp(CLOCKY - 40, FLOOR - 16, easeIn(v)), 6 + 0.5 * v]; };
  const clockAt = (t) => { if (t < PHIT || t >= RESET) { const ring = t >= GO && t < PHIT ? 1 : 0; return [STOOL + ring * 3 * Math.sin(t * 90), CLOCKY - 34 - ring * Math.abs(4 * Math.sin(t * 70)), ring * 0.06 * Math.sin(t * 80), ring]; }
    const v = seg(t, PHIT, PHIT + 0.4); return [lerp(STOOL, STOOL + 110, v), lerp(CLOCKY - 34, FLOOR - 30, easeIn(v)), 1.6 * v, 0]; };
  function shoesAt(t) {   // [x, y, ângulo] dos dois tênis (amarrados pelo cadarço)
    if (t < DIN || t >= OSHOE + 0.3) return null;
    if (t < DSET + 0.2) { const D_ = rigW(stateOf.dis(t)); return [[D_.hF[0] - 6, D_.hF[1] + 34, 0.4], [D_.hF[0] + 12, D_.hF[1] + 40, -0.3]]; }
    if (t < DSLIP) return [[1215, FLOOR - 8, 0], [1240, FLOOR - 8, 0]];
    if (t < SAVE) { const u = easeOut(seg(t, DSLIP, DSLIP + 0.45)); return [[lerp(1215, SHOE_UB[0] - 35, u), FLOOR - 8, -TAU * u], [lerp(1240, SHOE_UB[0], u), FLOOR - 8, TAU * 1.3 * u]]; }
    const O = rigW(stateOf.obs(t)), h = O.hF; return [[h[0] - 14, h[1] + 36, 0.3], [h[0] + 10, h[1] + 44, -0.2]];
  }

  // ---------- câmera: planos de 1–2 s, transições suaves; alguns seguem alguém (fol) ----------
  const F0 = { cx: 965, cy: FLOOR - 200, s: 1.85, r: -0.04, fx: 1 };   // capa: ela esticando o braço para o despertador, o Ego segurando
  const fol = (k, o) => Object.assign({ s: 1.6, r: 0, fx: 1, fol: k, dx: 40, dy: -60 }, o);
  const SH = [
    [0.0, F0, 0],
    [GO, { cx: 1010, cy: FLOOR - 190, s: 2.3, r: 0.05, fx: 1 }, 0.18],               // o despertador toca
    [0.85, { cx: 780, cy: FLOOR - 170, s: 1.75, r: -0.04, fx: 1 }, 0.2],             // o Ego a puxa de volta
    [1.55, { cx: 1180, cy: FLOOR - 260, s: 1.15, r: 0.02, fx: 1 }, 0.3],             // a porta abre com tudo
    [2.3, fol('mot', { s: 1.55, r: -0.03, dx: -60, dy: -110 }), 0.25],               // a Motivação pula na cama
    [2.85, { cx: 830, cy: FLOOR - 210, s: 1.45, r: 0.03, fx: 1 }, 0.25],             // o travesseiro no despertador
    [3.45, fol('obs', { s: 1.85, r: -0.04, dx: 90, dy: -90 }), 0.3],                 // puxa pela mão
    [4.3, { cx: 1010, cy: FLOOR - 210, s: 1.4, r: 0.03, fx: 1 }, 0.3],               // quase de pé; a Motivação comemora
    [5.0, { cx: 860, cy: FLOOR - 190, s: 2.05, r: -0.05, fx: 1 }, 0.18],             // o Ego puxa de volta
    [5.4, { cx: 1170, cy: FLOOR - 180, s: 1.5, r: 0.03, fx: 1 }, 0.2],               // empurra a Motivação
    [6.15, { cx: 660, cy: FLOOR - 210, s: 1.6, r: -0.02, fx: 1 }, 0.35],             // cobre de novo e cruza os braços
    [7.2, { cx: 1640, cy: FLOOR - 170, s: 1.75, r: 0.03, fx: 1 }, 0.4],              // a Motivação apagou
    [8.15, { cx: 1560, cy: FLOOR - 250, s: 1.35, r: -0.02, fx: 1 }, 0.4],             // a Disciplina entra com o tênis
    [9.3, fol('dis', { s: 1.75, r: 0.03, dx: -70, dy: -100 }), 0.35],                // deixa o tênis no chão
    [10.25, { cx: 990, cy: FLOOR - 190, s: 1.45, r: -0.03, fx: 1 }, 0.35],           // puxa pelos tornozelos
    [11.3, fol('obs', { s: 1.9, r: 0.04, dx: 60, dy: -90 }), 0.3],                   // senta
    [12.1, { cx: 1060, cy: FLOOR - 230, s: 1.55, r: -0.03, fx: 1 }, 0.3],            // de pé
    [12.7, { cx: 930, cy: FLOOR - 300, s: 2.1, r: 0.05, fx: 1 }, 0.2],              // a mão do Ego na cordinha
    [13.12, { cx: 1170, cy: FLOOR - 170, s: 1.6, r: -0.04, fx: 1 }, 0.2],            // no escuro: escorrega no tênis
    [13.95, { cx: 760, cy: FLOOR - 180, s: 1.9, r: 0.03, fx: 1 }, 0.3],              // o Ego a prende na cama
    [14.75, { cx: 1020, cy: FLOOR - 170, s: 1.5, r: -0.03, fx: 1 }, 0.3],            // ela rola para o chão
    [15.6, fol('obs', { s: 1.5, r: 0.03, dx: 20, dy: -90 }), 0.35],                  // engatinha; ele agarra o tornozelo
    [16.55, { cx: 1500, cy: FLOOR - 120, s: 2.4, r: -0.05, fx: 1 }, 0.3],            // a mão na luz da porta
    [17.12, fol('ego', { s: 1.5, r: 0.04, dx: 80, dy: -70 }), 0.28],                 // puxada de volta
    [17.95, { cx: 960, cy: FLOOR - 220, s: 1.35, r: -0.02, fx: 1 }, 0.3],            // carregada e jogada na cama
    [19.05, { cx: 790, cy: FLOOR - 200, s: 1.9, r: 0.03, fx: 1 }, 0.35],             // o Ego senta em cima
    [20.0, { cx: 1500, cy: FLOOR - 170, s: 1.1, r: -0.02, fx: 1 }, 0.5],             // silêncio: as duas no chão
    [21.0, { cx: 660, cy: FLOOR - 120, s: 2.15, r: 0.03, fx: 1 }, 0.5],              // o braço escorrega
    [LIT3 - 0.02, { cx: 720, cy: FLOOR - 120, s: 1.45, r: 0, fx: 1 }, 0.14],         // o relâmpago mostra o tênis
    [22.62, { cx: 625, cy: FLOOR - 40, s: 3.3, r: 0.05, fx: 1 }, 0.33],              // câmera lenta: o cadarço
    [23.42, { cx: 570, cy: FLOOR - 150, s: 3.4, r: -0.03, fx: 1 }, 0.2],             // o rosto
    [rt(BOOM) - 0.02, { cx: 900, cy: FLOOR - 240, s: 1.45, r: -0.05, fx: 1 }, 0.18], // ela explode; o Ego voa
    [24.55, { cx: 1000, cy: FLOOR - 270, s: 1.7, r: 0.03, fx: 1 }, 0.3],             // a luz acende, o tênis no alto
    [25.3, { cx: 1350, cy: FLOOR - 200, s: 1.05, r: -0.02, fx: 1 }, 0.4],            // a Motivação acorda, a Disciplina aplaude
    [26.1, fol('obs', { s: 1.6, r: 0.02, dx: 30, dy: -100 }), 0.35],                 // corre para a porta
    [26.95, { cx: 1530, cy: FLOOR - 240, s: 1.9, r: 0.04, fx: 1 }, 0.3],             // na porta
    [27.85, { cx: 1180, cy: FLOOR - 150, s: 1.75, r: -0.03, fx: 1 }, 0.4],           // o Ego embrulhado no chão
    [28.85, { cx: 1360, cy: FLOOR - 220, s: 1.1, r: 0, fx: 1 }, 0.5],                // as duas vão atrás dela
    [30.2, { cx: 1150, cy: FLOOR - 160, s: 2.0, r: 0.03, fx: 1 }, 0.45],             // o Ego sozinho
    [UP0, { cx: 1100, cy: FLOOR + 20, s: 0.95, r: 0, fx: 1 }, 0.45],                 // durante o teclado: o quarto inteiro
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

  // ---------- cenário: um quarto pequeno de madrugada, chuva na janela, lâmpada pendurada, porta para o corredor ----------
  const roomL = (t) => clamp(0.32 + 0.68 * Math.min(1, lampL(t)) + 0.6 * lit(t), 0, 1.5);
  const wallC = (l) => rgb(mixC([12, 12, 15], [44, 44, 50], clamp(l)));
  const RAIN = (() => { const r = mulberry32(81), o = []; for (let i = 0; i < 70; i++) o.push([r(), r(), 0.5 + r()]); return o; })();
  function drawRoom(c, t) {
    const l = roomL(t);
    c.fillStyle = wallC(l * 0.9); c.fillRect(-800, FLOOR - 1100, 3400, 1100);   // parede do fundo
    c.fillStyle = wallC(l * 0.6); c.fillRect(-800, FLOOR - 1400, 3400, 320);     // teto
    c.fillStyle = wallC(l * 0.5); c.fillRect(1800, FLOOR - 1100, 900, 1100); c.fillRect(-800, FLOOR - 1100, 820, 1100);   // cantos
    // janela com chuva (em cima da cama)
    const wx0 = 520, wx1 = 860, wy0 = FLOOR - 650, wy1 = FLOOR - 340, L = lit(t);
    c.fillStyle = OUT; c.fillRect(wx0 - 14, wy0 - 14, wx1 - wx0 + 28, wy1 - wy0 + 28);
    const sky = c.createLinearGradient(0, wy0, 0, wy1); sky.addColorStop(0, rgb(mixC([16, 18, 24], [235, 236, 240], clamp(L)))); sky.addColorStop(1, rgb(mixC([26, 28, 34], [200, 202, 210], clamp(L))));
    c.fillStyle = sky; c.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
    c.save(); c.beginPath(); c.rect(wx0, wy0, wx1 - wx0, wy1 - wy0); c.clip();
    c.fillStyle = 'rgba(8,9,12,0.9)'; for (const [x, w, h] of [[540, 60, 120], [610, 90, 200], [710, 50, 90], [770, 80, 160]]) c.fillRect(x, wy1 - h, w, h);   // prédios lá fora
    c.strokeStyle = 'rgba(220,222,230,0.28)'; c.lineWidth = 2;
    for (const [a, b, sp] of RAIN) { const y = wy0 + ((b + (t / DUR) * Math.round(30 * sp)) % 1) * (wy1 - wy0 + 60) - 30, x = wx0 + a * (wx1 - wx0); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 4, y + 22); c.stroke(); }
    c.restore();
    c.fillStyle = OUT; c.fillRect((wx0 + wx1) / 2 - 5, wy0, 10, wy1 - wy0); c.fillRect(wx0, (wy0 + wy1) / 2 - 5, wx1 - wx0, 10);
    // quadro na parede
    c.strokeStyle = wallC(l * 1.6); c.lineWidth = 8; c.strokeRect(1080, FLOOR - 620, 170, 220);
    // porta e corredor
    const o = clamp(doorOpen(t)), dl = 1 + 0 * o;
    if (o > 0.01) { const g = c.createLinearGradient(DOOR0, 0, DOOR1, 0); g.addColorStop(0, 'rgb(150,150,148)'); g.addColorStop(1, 'rgb(226,224,216)'); c.fillStyle = g; c.fillRect(DOOR0, FLOOR - DOORH, DOOR1 - DOOR0, DOORH);
      c.fillStyle = 'rgba(120,120,118,0.9)'; c.fillRect(DOOR0, FLOOR - 30, DOOR1 - DOOR0, 30); }
    c.fillStyle = OUT; c.fillRect(DOOR0 - 16, FLOOR - DOORH - 16, 16, DOORH + 16); c.fillRect(DOOR1, FLOOR - DOORH - 16, 16, DOORH + 16); c.fillRect(DOOR0 - 16, FLOOR - DOORH - 16, DOOR1 - DOOR0 + 32, 16);
    // a folha da porta gira para dentro do quarto (dobradiça à direita)
    const wv = (DOOR1 - DOOR0) * (1 - 0.86 * Math.min(1, Math.abs(Math.sin(o * Math.PI / 2))) * dl), sk = 40 * Math.min(1, o);
    c.fillStyle = wallC(l * 0.75 + 0.15 * o); c.beginPath(); c.moveTo(DOOR1, FLOOR - DOORH); c.lineTo(DOOR1 - wv, FLOOR - DOORH - sk); c.lineTo(DOOR1 - wv, FLOOR + sk * 0.6); c.lineTo(DOOR1, FLOOR); c.closePath(); c.fill();
    c.fillStyle = 'rgba(200,200,204,0.5)'; c.beginPath(); c.arc(DOOR1 - wv + 26 * (1 - o) + 10, FLOOR - 200, 7, 0, TAU); c.fill();
    // rodapé e chão
    c.fillStyle = wallC(l * 0.45); c.fillRect(-800, FLOOR - 22, 3400, 22);
    const fl = c.createLinearGradient(0, FLOOR, 0, FLOOR + 600); fl.addColorStop(0, wallC(l * 0.7)); fl.addColorStop(1, '#060608'); c.fillStyle = fl; c.fillRect(-800, FLOOR, 3400, 1400);
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; for (const y of [FLOOR + 40, FLOOR + 110, FLOOR + 210, FLOOR + 360]) { c.beginPath(); c.moveTo(-800, y); c.lineTo(2600, y); c.stroke(); }
    if (o > 0.01) { c.save(); c.globalAlpha = 0.5 * Math.min(1, o); const g = c.createLinearGradient(0, FLOOR, 0, FLOOR + 380); g.addColorStop(0, 'rgba(230,228,220,0.55)'); g.addColorStop(1, 'rgba(230,228,220,0)'); c.fillStyle = g;
      c.beginPath(); c.moveTo(DOOR0, FLOOR); c.lineTo(DOOR1, FLOOR); c.lineTo(DOOR1 + 160, FLOOR + 380); c.lineTo(DOOR0 - 260, FLOOR + 380); c.closePath(); c.fill(); c.restore(); }
    c.fillStyle = wallC(l * 1.1); c.fillRect(1150, FLOOR - 6, 380, 8);   // tapete
  }
  function drawBulb(c, t) {   // lâmpada do teto, a cordinha e o brilho
    const sw = 0.05 * Math.sin(TAU * 4 * t / DUR) + 0.12 * Math.exp(-Math.max(0, t - CORD) * 2.5) * Math.sin((t - CORD) * 7) * (t > CORD) + 0.1 * Math.exp(-Math.max(0, t - LAMPON) * 2.5) * Math.sin((t - LAMPON) * 7) * (t > LAMPON);
    const top = [CORDX - 5, FLOOR - 1080], bl = [top[0] + Math.sin(sw) * 520, top[1] + Math.cos(sw) * 520];
    strokePts(c, [top, bl], 4, '#2a2a30');
    const pull = (t > CORD - 0.08 && t < CORD + 0.3 ? 40 * span(t, CORD - 0.08, CORD, CORD + 0.05, CORD + 0.3) : 0) + (t > LAMPON - 0.1 && t < LAMPON + 0.3 ? 30 * span(t, LAMPON - 0.1, LAMPON, LAMPON + 0.05, LAMPON + 0.3) : 0);
    strokePts(c, [[bl[0] + 6, bl[1] + 30], [CORDX + Math.sin(sw) * 40, CORDY + pull]], 3, '#5a5a62');
    disc(c, [CORDX + Math.sin(sw) * 40, CORDY + pull + 6], 7, '#6a6a72');
    const L = Math.min(1.8, lampL(t)), on = L > 0.5;
    c.fillStyle = '#26262c'; c.fillRect(bl[0] - 16, bl[1] - 8, 32, 22);
    disc(c, [bl[0], bl[1] + 34], 24, on ? `rgba(255,252,240,${Math.min(1, 0.5 + 0.5 * L).toFixed(3)})` : '#4a4a50');
    if (L > 0.4) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(bl[0], bl[1] + 34, 0, bl[0], bl[1] + 34, 1100);
      g.addColorStop(0, `rgba(246,242,230,${(0.2 * L).toFixed(3)})`); g.addColorStop(0.3, `rgba(246,242,230,${(0.07 * L).toFixed(3)})`); g.addColorStop(1, 'rgba(246,242,230,0)'); c.fillStyle = g; c.fillRect(bl[0] - 1100, bl[1] - 1100, 2200, 2200); c.restore(); }
  }
  function drawBed(c, t) {   // cabeceira, colchão, estrado e o vão embaixo
    const l = roomL(t);
    c.fillStyle = OUT; c.fillRect(BED0 - 26, FLOOR - 330, 34, 330); c.fillStyle = wallC(l * 1.25); c.fillRect(BED0 - 21, FLOOR - 325, 24, 320);
    c.fillStyle = OUT; c.fillRect(BED0 - 4, BEDY - 4, BED1 - BED0 + 8, FLOOR - 48 - BEDY + 8);
    c.fillStyle = rgb(mixC([40, 40, 46], [150, 150, 156], clamp(l))); c.fillRect(BED0, BEDY, BED1 - BED0, 36);   // colchão
    c.fillStyle = rgb(mixC([22, 22, 26], [70, 70, 76], clamp(l))); c.fillRect(BED0, BEDY + 36, BED1 - BED0, FLOOR - 48 - BEDY - 36);   // estrado
    c.fillStyle = '#050506'; c.fillRect(BED0 + 10, FLOOR - 48, BED1 - BED0 - 20, 48);   // vão embaixo da cama
    c.fillStyle = OUT; c.fillRect(BED0, FLOOR - 48, 22, 48); c.fillRect(BED1 - 22, FLOOR - 48, 22, 48);
  }
  function drawPillow(c, t) { const [x, y, a] = pillowAt(t), l = roomL(t); c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = OUT; c.beginPath(); c.ellipse(0, 0, 74, 26, 0, 0, TAU); c.fill(); c.fillStyle = rgb(mixC([50, 50, 56], [196, 196, 200], clamp(l))); c.beginPath(); c.ellipse(0, 0, 68, 20, 0, 0, TAU); c.fill(); c.restore(); }
  function drawStool(c, t) { const l = roomL(t);
    c.fillStyle = OUT; c.fillRect(STOOL - 48, CLOCKY - 6, 96, 18); c.fillRect(STOOL - 40, CLOCKY, 12, FLOOR - CLOCKY); c.fillRect(STOOL + 28, CLOCKY, 12, FLOOR - CLOCKY);
    c.fillStyle = wallC(l * 1.4); c.fillRect(STOOL - 44, CLOCKY - 3, 88, 10); }
  function drawClock(c, t) {   // despertador de sininho (sem números)
    const [x, y, a, ring] = clockAt(t), l = roomL(t); c.save(); c.translate(x, y); c.rotate(a);
    const face = rgb(mixC([70, 70, 76], [236, 234, 228], clamp(l)));
    for (const s of [-1, 1]) { disc(c, [s * 20, -30], 15, OUT); disc(c, [s * 20, -30], 11, face); }
    if (ring) { const k = Math.sin(t * 120); strokePts(c, [[0, -30], [8 * k, -44]], 5, OUT); }
    strokePts(c, [[-20, 26], [-26, 36]], 6, OUT); strokePts(c, [[20, 26], [26, 36]], 6, OUT);
    disc(c, [0, 0], 32, OUT); disc(c, [0, 0], 27, face); strokePts(c, [[0, 0], [0, -17]], 4, OUT); strokePts(c, [[0, 0], [12, 4]], 4, OUT);
    c.restore();
    if (ring) { c.save(); c.globalAlpha = 0.5; c.strokeStyle = 'rgba(240,238,230,0.8)'; c.lineWidth = 4; const p = (t * 3) % 1;
      for (const s of [-1, 1]) { c.beginPath(); c.arc(x, y - 10, 50 + 40 * p, s > 0 ? -0.9 : Math.PI - 0.6, s > 0 ? -0.3 + 0.6 : Math.PI + 0.9 - 0.6 + 0.6); c.stroke(); } c.restore(); }
  }
  function drawShoe(c, x, y, a, l, glow) {
    c.save(); c.translate(x, y); c.rotate(a);
    if (glow > 0.01) { c.save(); c.globalAlpha = 0.7 * glow; c.filter = 'blur(12px)'; c.fillStyle = '#f6f4ec'; c.beginPath(); c.ellipse(0, -14, 54, 34, 0, 0, TAU); c.fill(); c.restore(); }
    const col = rgb(mixC([60, 60, 66], [236, 234, 228], clamp(l + glow)));
    c.fillStyle = OUT; c.beginPath(); c.moveTo(-36, 6); c.lineTo(36, 6); c.quadraticCurveTo(40, -14, 18, -16); c.lineTo(-6, -30); c.lineTo(-34, -30); c.closePath(); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(-31, 1); c.lineTo(32, 1); c.quadraticCurveTo(34, -10, 16, -11); c.lineTo(-7, -25); c.lineTo(-30, -25); c.closePath(); c.fill();
    c.fillStyle = OUT; c.fillRect(-36, 0, 74, 7);
    c.restore();
  }
  function drawBlanket(c, pts, cov, l, w = 64) {   // cobertor que segue o corpo (do tornozelo para cima)
    if (cov < 0.02) return; let tot = 0; const segs = []; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(d); tot += d; }
    let left = tot * cov; const P = [pts[0]]; for (let i = 1; i < pts.length && left > 0; i++) { const u = Math.min(1, left / segs[i - 1]); P.push(P2(pts[i - 1], pts[i], u)); left -= segs[i - 1]; }
    strokePts(c, P, w + 10, OUT); strokePts(c, P, w, rgb(mixC([44, 44, 50], [150, 150, 158], clamp(l))));
    strokePts(c, P.map((p) => [p[0], p[1] - w * 0.22]), 6, rgb(mixC([56, 56, 62], [182, 182, 190], clamp(l))));
  }
  function drawBundle(c, b, l) { if (!b || b[2] < 0.05) return; const [x, y, k] = b; c.save(); c.translate(x, y); c.scale(k, k);
    c.fillStyle = OUT; c.beginPath(); c.ellipse(0, -10, 96, 34, 0, 0, TAU); c.fill(); c.fillStyle = rgb(mixC([44, 44, 50], [150, 150, 158], clamp(l))); c.beginPath(); c.ellipse(0, -10, 90, 28, 0, 0, TAU); c.fill();
    c.strokeStyle = rgb(mixC([56, 56, 62], [182, 182, 190], clamp(l))); c.lineWidth = 5; c.beginPath(); c.moveTo(-50, -18); c.quadraticCurveTo(0, -30, 40, -12); c.stroke(); c.restore(); }
  function burst(c, t, ti, px, py, n, spd, seed, a = 1) {   // poeira
    const d = t - ti; if (d < 0 || d > 0.9) return;
    c.save(); c.globalAlpha = 0.4 * a * (1 - d / 0.9); const g = c.createRadialGradient(px, py, 0, px, py, 30 + 150 * d); g.addColorStop(0, 'rgba(200,200,204,0.9)'); g.addColorStop(1, 'rgba(200,200,204,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(px, py, 30 + 160 * d, 14 + 60 * d, 0, 0, TAU); c.fill(); c.restore();
    const r = mulberry32(seed); c.fillStyle = '#d8d8dc';
    for (let i = 0; i < n; i++) { const vx = (r() - 0.5) * spd * 2, vy = -spd * (0.6 + r()), x = px + vx * d, y = py + vy * d + 900 * d * d; c.globalAlpha = 0.9 * (1 - d / 0.9); c.beginPath(); c.arc(x, y, 2 + 2.5 * r(), 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  }
  const lightOf = (k, t, st) => { const nearDoor = st ? span(st.x, DOOR0 - 300, DOOR0 - 40, 9e9, 9e9) * clamp(doorOpen(t)) : 0; return clamp(0.42 + 0.58 * Math.min(1, lampL(t)) + 0.55 * lit(t) + 0.3 * nearDoor); };
  function drawChar(c, k, t, st, R) {
    const vis = 1 - clamp(st.dep || 0); if (vis < 0.01) return;
    c.save(); c.globalAlpha = vis;
    if (st.dep) { const s = 1 - 0.18 * st.dep; c.translate(st.x, FLOOR); c.scale(s, s); c.translate(-st.x, -FLOOR); }
    if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, lightOf(k, t, st), o);
    c.restore();
  }
  function drawWorld(c, t, C, M, S, R) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawRoom(c, t); drawBulb(c, t);
    drawBed(c, t); drawStool(c, t); drawPillow(c, t); drawClock(c, t);
    const l = roomL(t), sh = shoesAt(t), glow = span(t, LIT3, LIT3 + 0.1, BOOM, BOOM + 0.5);
    if (sh && t >= DSLIP && t < SAVE) for (const [x, y, a] of sh) drawShoe(c, x, y, a, l * 0.9, glow);
    drawBundle(c, bundleAt(t), l);
    for (const k of KS) { drawChar(c, k, t, S[k], R[k]);
      if (k === 'obs') { const O = rigW(S.obs); drawBlanket(c, [O.ank, O.knee, O.hip, O.sh], covO(t), l); }
      if (k === 'ego' && onEgo(t)) { const E = rigW(S.ego); drawBlanket(c, [E.ank, E.knee, E.hip, E.sh, E.head], 0.9, l, 70); } }
    if (sh && (t < DSLIP || t >= SAVE)) for (const [x, y, a] of sh) drawShoe(c, x, y, a, l, 0);
    if (pain(t) > 0.05) { const hp = rigW(S.obs).sh; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
    burst(c, t, MFALL, 1340, FLOOR - 10, 10, 240, 11, 0.7);
    burst(c, t, DFALL, 1290, FLOOR - 10, 12, 260, 12, 0.8);
    burst(c, t, OFLOOR, 1080, FLOOR - 10, 12, 260, 13, 0.8);
    burst(c, t, ELAND, 1150, FLOOR - 10, 14, 300, 14, 1.0);
    burst(c, t, PHIT, STOOL, CLOCKY - 40, 8, 200, 15, 0.6);
    if (t > SAVE - 0.05 && t < SAVE + 1) burst(c, t, SAVE, LACE[0], FLOOR - 20, 8, 160, 16, 0.6);
  }

  // ---------- nomes ----------
  function label(c, k, t, x, y, font, vis) {
    const hide = Math.max(kbDark(t), 1 - smooth(seg(y, 330, 420)), 1 - vis); if (hide > 0.99 || x < -150 || x > W + 150) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (1 - hide) * (0.35 + 0.65 * lightOf(k, t)); c.font = `700 ${font}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], x, y); c.fillStyle = k === HERO ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], x, y); c.restore();
  }
  function labels(c, t, M, C, S, R) {   // nomes em cima de cada um; se dois se encostam, o de cima sobe uma linha
    const font = Math.round(clamp(14 * C.s, 20, 36)); c.save(); c.font = `700 ${font}px "Space Mono", monospace`;
    const L = KS.filter((k) => 1 - clamp(S[k].dep || 0) > 0.3).map((k) => { const pts = [R[k].head, R[k].armF[2], R[k].armB[2]].map((p) => toWorld(S[k], p)), hd = pts[0];
      const top = Math.min(hd[1] - 50, ...pts.slice(1).map((p) => p[1] - 18)), p = proj(M, [hd[0], top - 12]); return { k, x: p[0], y: p[1], w: c.measureText(NAMES[k]).width + 16, vis: 1 - clamp(S[k].dep || 0) }; });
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
    const dark = 1 - Math.min(1, lampL(w)); if (dark > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.3 * dark * (1 - clamp(lit(w)))).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    let fl = 0; for (const [ti, a] of IMPACTS) if (a >= 1 && t >= ti) fl = Math.max(fl, (Math.abs(ti - rt(BOOM)) < 0.01 ? 0.5 : 0.16 * a) * Math.exp(-(t - ti) * 7));
    fl = Math.max(fl, 0.35 * lit(w)); if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${Math.min(0.6, fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const slow = span(t, SM0, SM0 + 0.08, SM1 - 0.05, SM1 + 0.05); if (slow > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.18 * slow).toFixed(3)})`; c.fillRect(0, 0, W, 150); c.fillRect(0, H - 150, W, 150); }   // faixas da câmera lenta
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const bo = blackout(t); if (bo > 0.005) { c.fillStyle = `rgba(0,0,0,${bo.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }

  // agenda de sons (tempo real)
  const R_ = (x) => +rt(x).toFixed(3);
  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), impacts: IMPACTS, ring: [GO, PHIT], yank: YANK, cover: [YANK + 0.05, 6.15, COVER2], door: DOOR, mjump: MJUMP, mland: MLAND,
    pillow: PILLOW, phit: PHIT, mcheer: MCHEER, eyank: EYANK, epush: EPUSH, mfall: MFALL, din: DIN, dset: DSET, cord: CORD, dslip: DSLIP, dfall: DFALL, oback: OBACK + 0.3, ofloor: OFLOOR,
    egrab: EGRAB, epull: EPULL, oland: OLAND, quiet: [QUIET, R_(BOOM)], lightning: LIGHTNING, save: R_(SAVE), boom: R_(BOOM), eland: ELAND, lampOn: LAMPON, slow: [SM0, SM1, SM2], up0: UP0, dark: [DK0, END0],
    walks: { mot: [[DOOR + 0.05, MJUMP, 0.2], [MOUT, MOUT + 0.6, 0.2]], dis: [[DIN, DSET, 0.32], [DSET + 0.45, DGRAB, 0.32], [DOUT, DOUT + 1.1, 0.32]], obs: [[ORUN, ODOOR, 0.2], [OOUT, OOUT + 0.5, 0.3]], ego: [[LIFT, THROW, 0.3]] },
    crawl: [OFLOOR + 0.05, OREACH], drag: [EPULL, LIFT - 0.05], dpull: [DGRAB, OSTAND + 0.3, 0.9],
    claps: [WAKE + 0.4, DOUT, 0.8], cheerHop: [[MLAND, MPULL - 0.15], [MCHEER, MLUNGE], [WAKE, MOUT]],
    moans: [YANK + 0.05, 3.9, EYANK + 0.05, 7.9, OBACK + 0.1, 14.4, EPULL + 0.05, OLAND + 0.05, 20.6, R_(SAVE) + 0.02, R_(BOOM) + 0.05], egoGrunts: [YANK - 0.05, PILLOW, EPUSH, CORD, EPULL, THROW], ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
