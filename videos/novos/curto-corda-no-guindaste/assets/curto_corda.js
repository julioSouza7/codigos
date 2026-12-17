// Formato curto (corda): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · SUBIDA NA CORDA NUM CANTEIRO DE OBRAS À NOITE — O SINO NO BRAÇO DO GUINDASTE (35 s, papéis invertidos) =================
  // Sem frase no começo; o único texto é o pedido de comentário com teclado no fim. Loop: o último quadro é igual ao 1º.
  // Quatro cordas descem do braço do guindaste; quem tocar o sino lá em cima vence. Todos sobem ao mesmo tempo (corrida).
  //  - 0 s (capa): Ego e Obsessão lado a lado, perto do topo, tremendo. 0,3 s: o Ego chuta a Obsessão; 1,0 s: outro chute e ela escorrega lá para baixo;
  //  - Motivação (2–8 s): explode corda acima, alcança o Ego, solta uma mão para comemorar antes da hora, escorrega e cai no chão;
  //  - Disciplina (2–15 s): sobe no mesmo ritmo o tempo todo, alcança e passa o Ego; ele dá um coice nela (trapaça) e ela escorrega até o chão;
  //  - final (14–29,4 s): a Obsessão sobe de novo, alcança e passa o Ego; ele puxa o tornozelo dela e ela escorrega pendurada por uma mão,
  //    a luz do guindaste falha. A SALVAÇÃO: a mão dela para no NÓ da corda; ela finca o pé no nó, explode para cima, passa o Ego e toca o sino.
  //  - Fim: a Motivação pula, a Disciplina aplaude; os dois voltam para perto do topo, lado a lado: o fim emenda no começo.
  const DUR = 35.0, TAU = 2 * Math.PI;
  const ACCB = [168, 62, 52];
  const KS = ['dis', 'mot', 'ego', 'obs'];
  const NAMES = { ego: 'EGO', obs: 'OBSESSÃO', mot: 'MOTIVAÇÃO', dis: 'DISCIPLINA' };
  const HERO = 'obs';   // papéis invertidos (16/12): a Obsessão sempre sai por cima; o vermelho de dor é só dela
  const ROPE = { dis: 270, ego: 450, obs: 630, mot: 810 };   // x de cada corda
  const YTOP = -1950, BELL = [540, -1905], GROUND = FLOOR - 160;   // braço do guindaste, sino, quadril de quem está em pé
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
  // ---------- linha do tempo ----------
  const W1 = TAU * 300 / DUR, W2 = TAU * 175 / DUR, W3 = TAU * 410 / DUR;   // tremores com ciclos inteiros (loop)
  const KICK1 = 0.3, KICK2 = 1.0, CATCH = 2.1, MWAVE = 6.25, MSLIP = 6.7, MLAND = 7.95, DKICK = 13.9, DLAND = 15.2;
  const PASS1 = 18.7, GRAB = 19.35, PULL = 19.65, SAVE = 24.55, BOOM = 25.0, PASS2 = 27.4, SLAM = 29.4, ESLIP = 29.7, UP0 = 31.6, END0 = 33.9;
  const KNOT = -1126;   // o nó na corda da Obsessão (a mão dela para em cima dele)
  // altura do quadril de cada um: [t, y, curva] (o = sai rápido, i = acelera, s = suave, l = linear)
  const YK = {
    obs: [[0, -1380, 's'], [KICK1, -1372, 's'], [0.55, -1378, 's'], [KICK2, -1360, 's'], [CATCH, 650, 'i'], [2.4, 662, 'o'], [4.0, 655, 's'], [14.0, -600, 'l'], [18.2, -1490, 's'], [PASS1, -1600, 'o'],
      [GRAB, -1590, 's'], [PULL, -1600, 's'], [20.2, -1250, 'o'], [22.3, -1130, 'l'], [SAVE, -1000, 's'], [BOOM, -1010, 's'], [28.6, -1700, 'o'], [SLAM, -1745, 's'], [30.6, -1745, 's'], [32.3, -1380, 's'], [DUR, -1380, 's']],
    ego: [[0, -1400, 's'], [KICK2 + 0.2, -1400, 's'], [2.6, -1450, 's'], [8.0, -1500, 's'], [DKICK, -1500, 's'], [PASS1, -1440, 's'], [GRAB, -1405, 's'], [PULL, -1420, 's'], [21.9, -1530, 's'], [24.5, -1650, 's'],
      [BOOM, -1650, 's'], [29.2, -1680, 's'], [ESLIP, -1685, 's'], [30.6, -1300, 'o'], [31.4, -1300, 's'], [33.3, -1400, 's'], [DUR, -1400, 's']],
    mot: [[0, 100, 's'], [2.2, 100, 's'], [5.7, -1430, 'o'], [MWAVE, -1560, 's'], [MSLIP, -1560, 's'], [MLAND, 960, 'i'], [31.8, 960, 's'], [34.6, 100, 's'], [DUR, 100, 's']],
    dis: [[0, 300, 's'], [2.2, 300, 'l'], [13.2, -1520, 'l'], [DKICK, -1585, 's'], [DKICK + 0.15, -1585, 's'], [DLAND, 960, 'i'], [31.8, 960, 's'], [34.6, 300, 's'], [DUR, 300, 's']],
  };
  const yRaw = (k, t) => { const K = YK[k]; let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
    const [a, va] = K[i], [b, vb, e] = K[i + 1], u = clamp((t - a) / (b - a)), q = e === 'o' ? 1 - Math.pow(1 - u, 3) : e === 'i' ? u * u : e === 'l' ? u : smooth(u);
    return lerp(va, vb, q); };
  const onGround = (k, t) => (k === 'mot' ? t > MLAND - 0.05 && t < 31.85 : k === 'dis' ? t > DLAND - 0.05 && t < 31.85 : false);
  const IMPACTS = [[KICK1, 1.2], [KICK2, 1.1], [CATCH, 1.0], [3.2, 0.6], [MWAVE, 0.6], [MSLIP, 0.8], [MLAND, 1.1], [DKICK, 1.0], [DLAND, 0.9], [PASS1, 0.7], [GRAB, 0.8], [PULL, 1.0],
    [21.3, 0.6], [SAVE, 0.9], [BOOM, 1.7], [PASS2, 0.8], [SLAM, 1.8], [ESLIP, 0.9]];
  const jitOf = (t, ph) => Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph);
  const sliding = (k, t) => { const v = (yRaw(k, t + 0.03) - yRaw(k, t - 0.03)) / 0.06; return clamp((v - 150) / 500); };   // descendo rápido (queima na mão)
  const kickF = (t) => span(t, 0.12, KICK1, KICK1 + 0.1, 0.55) + span(t, 0.8, KICK2, KICK2 + 0.1, 1.35);   // o Ego chuta a Obsessão
  const kickB = (t) => span(t, 13.65, DKICK, DKICK + 0.12, 14.4);    // coice na Disciplina
  const grab = (t) => span(t, 19.0, GRAB, PULL + 0.1, 20.3);           // puxa o tornozelo dela
  const wave = (t) => span(t, 5.95, MWAVE, MSLIP - 0.1, MSLIP + 0.1);  // a Motivação comemora antes da hora
  const oneHand = (t) => span(t, 20.1, 20.4, BOOM - 0.1, BOOM + 0.15); // a Obsessão pendurada por uma mão
  const ring = (t) => span(t, 29.0, SLAM, SLAM + 0.25, 30.2);           // a mão no sino
  const cheerTop = (t) => span(t, SLAM + 0.3, 29.9, 30.4, 30.7);        // comemora lá em cima
  let PM = 1;
  const pain = (t) => { if (t < CATCH - 0.15) return 0;   // branca na capa; a corda queima e o vermelho cresce até a salvação
    const up = 0.25 * smooth(seg(t, CATCH - 0.15, 4.0)) + 0.25 * smooth(seg(t, 9.0, 18.0)) + 0.5 * smooth(seg(t, PULL, SAVE));
    return clamp(up * (1 - smooth(seg(t, 30.0, 33.0)))) * PM; };
  const swayOf = (k, t) => 5 * Math.sin(TAU * 4 * t / DUR + ROPE[k] * 0.01) + (k === 'ego' ? 72 * grab(t) : 0) + (k === 'obs' ? 22 * kickF(t) : 0);

  // ---------- poses ----------
  function climbSt(k, t) {   // pendurado à esquerda da própria corda, de frente para ela
    const y = yRaw(k, t) + (k === 'ego' || k === 'obs' ? 1.6 * jitOf(t, k === 'ego' ? 0 : 1.7) : 0), RX = ROPE[k] + swayOf(k, t), x = RX - 68, ph = TAU * y / 220, sl = sliding(k, t);
    let hA = [RX - 2, y - 165 + 32 * Math.sin(ph) * (1 - sl)], hB = [RX - 2, y - 125 - 32 * Math.sin(ph) * (1 - sl)];
    if (sl > 0) { hA = P2(hA, [RX - 2, y - 168], sl); hB = P2(hB, [RX - 2, y - 140], sl); }
    let fA = [RX - 8, y + 88 + 20 * Math.cos(ph) * (1 - sl)], fB = [RX - 22, y + 112], lean = 0.3, head = -0.5;
    if (k === 'ego') { const kf = kickF(t), kb = kickB(t), g = grab(t);
      fA = P2(fA, [x + 150, y + 30], kf); fB = P2(fB, [x - 150, y + 70], kb); lean += 0.25 * kb - 0.05 * kf;
      if (g > 0) { hB = P2(hB, [ROPE.obs - 40 + swayOf('obs', t), yRaw('obs', t) + 118], g); lean += 0.3 * g; head += 0.5 * g; } }
    if (k === 'mot') { const w = wave(t); hB = P2(hB, [x - 70, y - 205 + 22 * Math.sin(TAU * t / 0.3)], w); lean -= 0.12 * w; head -= 0.2 * w; }
    if (k === 'obs') { const oh = oneHand(t), r = ring(t), ch = cheerTop(t);
      if (oh > 0) { hA = P2(hA, [RX - 2, y - 160], oh); hB = P2(hB, [x - 15, y + 50], oh); fA = P2(fA, [x + 10, y + 155], oh); fB = P2(fB, [x - 12, y + 158], oh); lean -= 0.15 * oh; head += 0.35 * oh; }
      if (r > 0) hB = P2(hB, [BELL[0] + 10, BELL[1] + 38], r);
      if (ch > 0) hB = P2(hB, [x - 60, y - 215], ch);
      head += 0.25 * (1 - oh) * span(t, 4.0, 4.6, 13.0, 14.0); }
    return { x, hipY: y, lean, head, legs: legsTo([x, y], fA, fB), hands: [hA, hB], prefF: 'down', prefB: 'down', face: 1, rope: RX };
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
  const jumpSt = (x, t) => armsUp(x, 1, { dy: -16 * hop(t) });
  const stateOf = {
    ego: (t) => climbSt('ego', t),
    obs: (t) => climbSt('obs', t),
    mot: (t) => seqSt([
      [0, (tt) => climbSt('mot', tt)],
      [MLAND - 0.05, () => floorSitAt(ROPE.mot - 80, 1, { lean: 0.05 * Math.sin(TAU * t / 0.6), head: 0.3 }), 0.25, easeIn],
      [10.2, () => crouchAt(ROPE.mot - 60, 1), 0.4],
      [10.7, () => standSt(ROPE.mot - 60, { face: 1, head: -0.35 }), 0.35],
      [11.2, () => bounceSt(ROPE.mot - 60, 1, t), 0.3],
      [21.0, () => headSt(ROPE.mot - 60, 1, t), 0.4],
      [BOOM + 0.1, () => bounceSt(ROPE.mot - 60, 1, t), 0.3],
      [SLAM + 0.1, () => jumpSt(ROPE.mot - 60, t), 0.3],
      [31.85, (tt) => climbSt('mot', tt), 0.3],
    ], t),
    dis: (t) => seqSt([
      [0, (tt) => climbSt('dis', tt)],
      [DLAND - 0.05, () => stumbleAt(ROPE.dis - 40, 1), 0.2, easeIn],
      [DLAND + 0.3, () => palmsSt(ROPE.dis - 50, 1), 0.3],
      [16.2, () => crossSt(ROPE.dis - 50, 1, t), 0.4],
      [21.0, () => standSt(ROPE.dis - 50, { face: 1, lean: -0.1, head: -0.45 }), 0.4],
      [SLAM + 0.4, () => clapSt(ROPE.dis - 50, 1, t), 0.3],
      [31.85, (tt) => climbSt('dis', tt), 0.3],
    ], t),
  };
  const climbing = (k, t) => !onGround(k, t);

  // ---------- câmera: planos de 1–2 s, transições suaves; alguns seguem alguém (fol) ----------
  const F0 = { cx: 520, cy: -1430, s: 1.9, r: 0, fx: 1 };   // capa: Ego e Obsessão lado a lado perto do topo
  const fol = (k, o) => Object.assign({ cx: ROPE[k] - 30, s: 1.6, r: 0, fx: 1, fol: k, dy: -30 }, o);
  const SH = [
    [0.0, F0, 0],
    [KICK1, { cx: 560, cy: -1420, s: 2.5, r: 0.06, fx: 1 }, 0.22],     // o chute
    [0.95, { cx: 590, cy: -1400, s: 2.1, r: -0.04, fx: 1 }, 0.2],
    [1.15, fol('obs', { cx: 600, s: 1.25, dy: 40 }), 0.25],              // ela despenca, passando pela Disciplina e pela Motivação
    [CATCH, { cx: 620, cy: 600, s: 2.3, r: 0.06, fx: 1 }, 0.15],         // a mão queima e ela segura
    [3.0, fol('mot', { s: 1.45, r: -0.04 }), 0.5],                       // a Motivação explode corda acima
    [4.4, { cx: 620, cy: -1180, s: 0.95, r: 0, fx: 1 }, 0.5],            // a corrida: o Ego lá em cima, ela chegando
    [5.5, fol('mot', { cx: 700, s: 2.0, r: 0.04, dy: -60 }), 0.4],
    [MWAVE - 0.15, { cx: 700, cy: -1620, s: 2.4, r: -0.05, fx: 1 }, 0.3], // solta uma mão para comemorar
    [6.85, fol('mot', { cx: 760, s: 1.3, dy: 0 }), 0.3],                 // escorrega
    [MLAND - 0.1, { cx: 760, cy: 880, s: 1.6, r: 0.05, fx: 1 }, 0.25],   // cai no chão
    [8.6, fol('dis', { cx: 300, s: 1.8, r: -0.03 }), 0.5],              // a Disciplina, no mesmo ritmo
    [9.8, fol('obs', { s: 1.6, r: 0.04 }), 0.45],                        // a Obsessão subindo de novo, vermelha
    [11.0, fol('dis', { cx: 300, s: 2.2, r: 0.03 }), 0.45],
    [12.2, { cx: 380, cy: -1420, s: 1.15, r: 0, fx: 1 }, 0.5],           // a Disciplina alcança o Ego
    [13.1, { cx: 370, cy: -1560, s: 2.3, r: -0.05, fx: 1 }, 0.35],       // passa
    [DKICK - 0.1, { cx: 340, cy: -1540, s: 2.0, r: 0.06, fx: 1 }, 0.2],  // o coice
    [14.25, fol('dis', { cx: 320, s: 1.3, dy: 0 }), 0.3],               // ela escorrega
    [DLAND - 0.1, { cx: 300, cy: 880, s: 1.5, r: -0.04, fx: 1 }, 0.25],  // cai no chão
    [15.9, fol('obs', { s: 1.7, r: -0.03 }), 0.5],                       // a Obsessão subindo rápido
    [17.0, fol('obs', { cx: 560, s: 1.2, dy: -120 }), 0.45],             // o Ego aparece em cima
    [18.15, { cx: 545, cy: -1560, s: 2.4, r: 0.05, fx: 1 }, 0.4],        // ela alcança o Ego
    [PASS1 + 0.05, { cx: 560, cy: -1620, s: 2.0, r: -0.04, fx: 1 }, 0.3], // passa
    [GRAB - 0.15, { cx: 600, cy: -1440, s: 2.6, r: 0.06, fx: 1 }, 0.25], // o Ego puxa o tornozelo dela
    [PULL + 0.05, fol('obs', { cx: 600, s: 1.8, dy: -60 }), 0.25],      // ela escorrega
    [20.7, fol('obs', { cx: 610, s: 2.7, r: -0.05, dy: -90 }), 0.4],     // por uma mão, a corda queimando
    [21.8, { cx: 540, cy: -1380, s: 1.2, r: 0, fx: 1 }, 0.5],            // o Ego subindo para o sino; ela lá embaixo
    [22.9, fol('obs', { cx: 610, s: 2.5, r: 0.04, dy: -100 }), 0.6],     // a luz falha
    [23.9, { cx: 590, cy: KNOT - 40, s: 3.0, r: 0.06, fx: 1 }, 0.35],    // a salvação: a mão para no nó
    [BOOM, fol('obs', { cx: 600, s: 1.9, r: -0.06, dy: -60 }), 0.2],     // ela explode
    [26.0, fol('obs', { cx: 590, s: 1.4, dy: -120 }), 0.4],
    [PASS2 - 0.15, { cx: 560, cy: -1660, s: 2.2, r: 0.05, fx: 1 }, 0.35], // passa o Ego
    [28.4, { cx: 570, cy: -1800, s: 2.0, r: -0.04, fx: 1 }, 0.35],       // o sino
    [SLAM, { cx: 560, cy: -1830, s: 2.6, r: 0.07, fx: 1 }, 0.15],        // toca o sino
    [30.0, { cx: 560, cy: 880, s: 1.2, r: 0, fx: 1 }, 0.5],              // a Motivação pula, a Disciplina aplaude
    [UP0, { cx: 530, cy: -1262, s: 1.2, r: 0, fx: 1 }, 0.5],             // durante o teclado: os dois inteiros entre o texto e o teclado
    [END0, F0, DUR - END0],
  ];
  const lerpCam = (A, B, e) => ({ cx: lerp(A.cx, B.cx, e), cy: lerp(A.cy, B.cy, e), s: Math.exp(lerp(Math.log(A.s), Math.log(B.s), e)), r: lerp(A.r, B.r, e), fx: 1 });
  function heldCam(i, t) {
    const [t0, F] = SH[i], t1 = i < SH.length - 1 ? SH[i + 1][0] : DUR, last = i === SH.length - 1, u = last ? 0 : (t - t0) / (t1 - t0);
    const cy = F.fol ? yRaw(F.fol, t) + F.dy : F.cy;
    return { cx: F.cx, cy, s: F.s * (1 + 0.05 * u), r: F.r * (1 - 0.25 * u), fx: 1 };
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

  // ---------- cenário: canteiro de obras à noite; prédio em esqueleto, guindaste, cidade lá longe ----------
  const lampL = (t) => {   // o refletor do guindaste falha enquanto ela está por uma mão e volta forte quando ela explode
    if (t < 22.9) return 1;
    if (t < 23.3) return [1, 0.3, 0.9, 0.25, 0.6, 0.25][Math.floor((t - 22.9) / 0.0667)] ?? 0.25;
    if (t < SAVE) return 0.25 + 0.05 * Math.sin(t * 31);
    if (t < BOOM) return 0.25 + 0.5 * smooth(seg(t, SAVE, BOOM));
    return 1 + 0.9 * Math.exp(-(t - BOOM) * 6);
  };
  const CITY = (() => { const r = mulberry32(91), o = []; let x = -1400; while (x < 2500) { const w = 70 + r() * 150, h = 180 + r() * 620; o.push([x, w, h, r()]); x += w + 8 + r() * 30; } return o; })();
  const par = (c, C, p) => { c.setTransform(...matOf(C)); c.translate((1 - p) * (C.cx - 540), (1 - p) * (C.cy - 880)); };
  function drawBG(c, C, t) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#07080b'); sky.addColorStop(0.6, '#13151a'); sky.addColorStop(1, '#202228'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    par(c, C, 0.05); c.save(); c.filter = 'blur(22px)'; c.fillStyle = 'rgba(236,236,242,0.18)'; c.beginPath(); c.arc(820, 200, 110, 0, TAU); c.fill(); c.restore();
    c.fillStyle = '#e9e8e2'; c.beginPath(); c.arc(820, 200, 46, 0, TAU); c.fill();
    par(c, C, 0.12);   // a cidade lá longe, com janelas acesas (piscam em ciclos inteiros)
    for (const [x, w, h, s] of CITY) { c.fillStyle = '#121419'; c.fillRect(x, 1000 - h, w, h + 400); const r = mulberry32(Math.floor(s * 1e6));
      for (let yy = 1000 - h + 14; yy < 990; yy += 22) for (let xx = x + 10; xx < x + w - 10; xx += 18) { const v = r(); if (v < 0.78) continue; const on = v > 0.97 ? 0.5 + 0.5 * Math.sin(TAU * 3 * t / DUR + v * 50) : 1;
        c.fillStyle = `rgba(232,232,226,${(0.32 * on).toFixed(3)})`; c.fillRect(xx, yy, 7, 9); } }
    par(c, C, 0.45);   // prédio em construção (lajes e pilares), dos dois lados
    for (const [x0, x1] of [[-900, 120], [1020, 1900]]) {
      c.fillStyle = '#17191e'; for (let y = 1000; y > -2700; y -= 270) { c.fillRect(x0, y - 22, x1 - x0, 22); }
      c.fillStyle = '#121418'; for (let x = x0 + 30; x < x1; x += 210) c.fillRect(x, -2700, 26, 3700);
      for (let y = 1000, i = 0; y > -2700; y -= 270, i++) if (i % 3 === 1) { const lx = x0 + 120 + (i * 137) % (x1 - x0 - 200); c.save(); c.filter = 'blur(14px)'; c.fillStyle = 'rgba(240,238,228,0.16)'; c.beginPath(); c.arc(lx, y - 60, 70, 0, TAU); c.fill(); c.restore(); c.fillStyle = 'rgba(245,244,236,0.6)'; c.fillRect(lx - 8, y - 66, 16, 10); }
    }
    par(c, C, 1);   // chão do canteiro
    const g = c.createLinearGradient(0, FLOOR - 10, 0, FLOOR + 500); g.addColorStop(0, '#2c2d32'); g.addColorStop(1, '#1b1c20'); c.fillStyle = g; c.fillRect(-1200, FLOOR, 3400, 1200);
    c.fillStyle = '#2d2e34'; c.fillRect(-1200, FLOOR - 4, 3400, 6);
    c.fillStyle = '#25262b'; c.beginPath(); c.moveTo(-60, FLOOR); c.quadraticCurveTo(60, FLOOR - 130, 180, FLOOR); c.fill();   // monte de areia
    c.fillStyle = '#34353b'; for (const bx of [920, 1010]) { c.fillRect(bx, FLOOR - 70, 80, 70); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(bx, FLOOR - 50, 80, 8); c.fillStyle = '#34353b'; }   // blocos
  }
  function lattice(c, x0, y0, x1, y1, w, col) {   // treliça de aço (mastro/braço do guindaste)
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy * w / 2, ny = ux * w / 2;
    c.strokeStyle = col; c.lineWidth = 6; c.beginPath(); c.moveTo(x0 + nx, y0 + ny); c.lineTo(x1 + nx, y1 + ny); c.moveTo(x0 - nx, y0 - ny); c.lineTo(x1 - nx, y1 - ny); c.stroke();
    c.lineWidth = 3; c.beginPath(); for (let s = 0, i = 0; s < L; s += w, i++) { const a = [x0 + ux * s + (i % 2 ? nx : -nx), y0 + uy * s + (i % 2 ? ny : -ny)], b = [x0 + ux * (s + w) + (i % 2 ? -nx : nx), y0 + uy * (s + w) + (i % 2 ? -ny : ny)]; c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } c.stroke();
  }
  function drawCrane(c, t) {
    lattice(c, 1000, FLOOR, 1000, YTOP - 60, 64, '#2b2c33');                 // mastro
    lattice(c, -900, YTOP - 32, 1400, YTOP - 32, 54, '#33343b');            // braço (as cordas e o sino ficam aqui)
    lattice(c, 1000, YTOP - 60, 1000, YTOP - 260, 64, '#2b2c33'); strokePts(c, [[1000, YTOP - 260], [-400, YTOP - 60]], 3, '#2b2c33'); strokePts(c, [[1000, YTOP - 260], [1400, YTOP - 60]], 3, '#2b2c33');
    c.fillStyle = '#26272d'; c.fillRect(1030, YTOP - 110, 110, 80);          // cabine
    const bl = Math.pow(Math.max(0, Math.sin(TAU * 21 * t / DUR)), 8);      // luz de aviso piscando na ponta
    for (const lx of [-880, 1390]) { c.save(); c.globalAlpha = 0.3 + 0.7 * bl; c.filter = 'blur(6px)'; c.fillStyle = '#f2f1ea'; c.beginPath(); c.arc(lx, YTOP - 66, 12, 0, TAU); c.fill(); c.restore(); c.fillStyle = '#f2f1ea'; c.beginPath(); c.arc(lx, YTOP - 66, 4, 0, TAU); c.fill(); }
    // refletor no mastro, virado para as cordas
    const L = lampL(t); c.fillStyle = '#2a2b31'; c.fillRect(940, -900, 60, 40); c.fillStyle = L > 0.1 ? `rgba(255,253,244,${Math.min(1, 0.4 + 0.6 * L).toFixed(3)})` : '#3d3e45'; c.fillRect(936, -894, 8, 28);
  }
  function drawBell(c, t) {
    const d = t - SLAM, a = d > 0 && d < 5 ? 0.5 * Math.exp(-d * 0.9) * Math.sin(d * 9) : 0.03 * Math.sin(TAU * 4 * t / DUR);
    c.save(); c.translate(BELL[0], YTOP - 10); c.rotate(a); strokePts(c, [[0, 0], [0, 28]], 4, '#3a3b42');
    c.fillStyle = OUT; c.beginPath(); c.moveTo(-30, 76); c.quadraticCurveTo(-26, 28, 0, 26); c.quadraticCurveTo(26, 28, 30, 76); c.closePath(); c.fill();
    c.fillStyle = '#c9c8c2'; c.beginPath(); c.moveTo(-26, 72); c.quadraticCurveTo(-22, 32, 0, 30); c.quadraticCurveTo(22, 32, 26, 72); c.closePath(); c.fill(); c.fillStyle = '#9e9d97'; c.fillRect(-28, 70, 56, 7);
    c.restore();
    if (d > 0 && d < 1.2) { c.save(); c.strokeStyle = `rgba(240,240,236,${(0.6 * (1 - d / 1.2)).toFixed(3)})`; c.lineWidth = 4; for (let i = 0; i < 3; i++) { const r = 60 + 160 * d + 40 * i; c.beginPath(); c.arc(BELL[0], BELL[1] + 20, r, -0.9, 0.9); c.stroke(); c.beginPath(); c.arc(BELL[0], BELL[1] + 20, r, Math.PI - 0.9, Math.PI + 0.9); c.stroke(); } c.restore(); }
  }
  function drawRope(c, k, t, st) {
    const RX = ROPE[k], gx = climbing(k, t) ? st.rope : RX, gy = climbing(k, t) ? st.hipY - 150 : FLOOR - 400;
    strokePts(c, [[RX, YTOP - 10], [gx, gy], [gx - 0.4 * (gx - RX), FLOOR - 8]], 9, OUT); strokePts(c, [[RX, YTOP - 10], [gx, gy], [gx - 0.4 * (gx - RX), FLOOR - 8]], 5, '#8d8c86');
    c.strokeStyle = '#8d8c86'; c.lineWidth = 5; c.beginPath(); c.ellipse(gx - 0.4 * (gx - RX) + 24, FLOOR - 6, 30, 7, 0, 0, TAU); c.stroke();   // sobra enrolada no chão
    if (k === 'obs' && !(t > 21.5 && t < 26)) drawKnot(c, t, st);
  }
  function drawKnot(c, t, st) {   // o nó (a salvação), por cima de tudo
    const k = 'obs', RX = ROPE[k], gx = st.rope, gy = st.hipY - 150;
    {
      const u = (KNOT - (YTOP - 10)) / (gy - (YTOP - 10)), kx = u <= 1 ? lerp(RX, gx, u) : lerp(gx, gx - 0.4 * (gx - RX), (KNOT - gy) / (FLOOR - 8 - gy));
      const glow = span(t, SAVE - 0.05, SAVE, SAVE + 0.3, SAVE + 0.9);
      if (glow > 0) { c.save(); c.globalAlpha = 0.5 * glow; c.filter = 'blur(10px)'; c.fillStyle = '#f4f2ea'; c.beginPath(); c.arc(kx, KNOT, 28, 0, TAU); c.fill(); c.restore(); }
      c.fillStyle = OUT; c.beginPath(); c.ellipse(kx, KNOT, 17, 20, 0, 0, TAU); c.fill(); c.fillStyle = '#b4b3ac'; c.beginPath(); c.ellipse(kx, KNOT, 13, 16, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(kx - 9, KNOT - 6); c.lineTo(kx + 9, KNOT + 6); c.stroke();
    }
  }
  // fumaça da corda queimando nas mãos de quem escorrega; poeira de quem cai no chão
  function burst(c, t, ti, px, py, n, spd, seed, a = 1) {
    const d = t - ti; if (d < 0 || d > 0.9) return;
    c.save(); c.globalAlpha = 0.45 * a * (1 - d / 0.9); const g = c.createRadialGradient(px, py, 0, px, py, 30 + 150 * d); g.addColorStop(0, 'rgba(200,200,204,0.9)'); g.addColorStop(1, 'rgba(200,200,204,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(px, py, 30 + 160 * d, 14 + 60 * d, 0, 0, TAU); c.fill(); c.restore();
    const r = mulberry32(seed); c.fillStyle = '#d8d8dc';
    for (let i = 0; i < n; i++) { const vx = (r() - 0.5) * spd * 2, vy = -spd * (0.6 + r()), x = px + vx * d, y = py + vy * d + 900 * d * d; if (y > FLOOR + 30) continue; c.globalAlpha = 0.9 * (1 - d / 0.9); c.beginPath(); c.arc(x, y, 2 + 2.5 * r(), 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  }
  function ropeSmoke(c, t, k, st) {
    const sl = sliding(k, t); if (sl < 0.05 || !climbing(k, t)) return;
    const h = st.hands[0], r = mulberry32(Math.floor(t * 30) + k.length * 7);
    for (let i = 0; i < 6; i++) { const a = r(), x = h[0] + (r() - 0.5) * 26, y = h[1] - 20 - 70 * a; c.save(); c.globalAlpha = 0.25 * sl * (1 - a); c.filter = 'blur(6px)'; c.fillStyle = '#e6e6ea'; c.beginPath(); c.arc(x, y, 8 + 14 * a, 0, TAU); c.fill(); c.restore(); }
  }
  const lightOf = (k, t) => { const L = Math.min(1, lampL(t)); return clamp(0.5 + 0.5 * L - (onGround(k, t) ? 0.08 : 0)); };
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
    drawCrane(c, t);
    const L = lampL(t);
    if (L > 0.05) { c.save(); c.globalCompositeOperation = 'lighter'; const a = Math.min(1.8, L), g = c.createRadialGradient(940, -880, 0, 940, -880, 1500);   // facho do refletor
      g.addColorStop(0, `rgba(246,242,230,${(0.2 * a).toFixed(3)})`); g.addColorStop(0.3, `rgba(246,242,230,${(0.06 * a).toFixed(3)})`); g.addColorStop(1, 'rgba(246,242,230,0)'); c.fillStyle = g; c.fillRect(-600, -2400, 2200, 3600); c.restore(); }
    drawBell(c, t);
    const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](t); R[k] = rigP(S[k]); }
    for (const k of KS) drawRope(c, k, t, S[k]);
    for (const k of KS) { drawChar(c, k, t, S[k], R[k]); ropeSmoke(c, t, k, S[k]); }
    if (t > 21.5 && t < 26) drawKnot(c, t, S.obs);   // na salvação o nó fica por cima do braço dela
    if (pain(t) > 0.05) { const hp = R.obs.sh; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
    burst(c, t, MLAND, ROPE.mot - 80, FLOOR - 10, 14, 320, 11, 1.0); burst(c, t, DLAND, ROPE.dis - 40, FLOOR - 10, 12, 300, 12, 0.8);
    burst(c, t, SAVE, ROPE.obs - 2, KNOT - 10, 10, 220, 13, 0.7);
    if (t > KICK1 && t < KICK1 + 0.6) burst(c, t, KICK1, ROPE.obs - 50, yRaw('obs', KICK1) + 10, 8, 200, 14, 0.5);
    if (t > KICK2 && t < KICK2 + 0.6) burst(c, t, KICK2, ROPE.obs - 50, yRaw('obs', KICK2) + 10, 8, 220, 15, 0.6);
    if (t > DKICK && t < DKICK + 0.6) burst(c, t, DKICK, ROPE.dis - 40, yRaw('dis', DKICK) + 30, 8, 200, 16, 0.6);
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
    const L = KS.map((k) => { const hd = worldHead(k, S[k], R[k]), top = climbing(k, t) ? Math.min(hd[1], S[k].hands[0][1], S[k].hands[1][1]) : hd[1], p = proj(M, [hd[0], top - 60]); return { k, x: p[0], y: p[1], w: c.measureText(NAMES[k]).width + 16 }; });
    c.restore(); L.sort((a, b) => b.y - a.y);
    for (let i = 1; i < L.length; i++) for (let pass = 0; pass < 4; pass++) { let hit = false;
      for (let j = 0; j < i; j++) { const A = L[i], B = L[j]; if (Math.abs(A.x - B.x) < (A.w + B.w) / 2 && Math.abs(A.y - B.y) < font * 1.25) { A.y = B.y - font * 1.3; hit = true; } }
      if (!hit) break; }
    for (const o of L) if (o.y > -100 && o.y < H + 100) label(c, o.k, t, C, o.x, o.y, font);
  }
  function renderText(t) { kbRender(t); }   // fim com teclado (teclado.js)

  function renderAt(t) {
    t = ((t % DUR) + DUR) % DUR; t = clamp(t, 0, DUR - 1e-4);
    const C = camAt(t), M = matOf(C), P = camAt(Math.max(0, t - 1 / 30)), MP = matOf(P);
    const q = [C.cx, C.cy], d1 = proj(M, q), d0 = proj(MP, q), sp = Math.hypot(d1[0] - d0[0], d1[1] - d0[1]) + 900 * Math.abs(Math.log(C.s / P.s));
    const blur = t < 0.04 ? 0 : clamp((sp - 24) * 0.035, 0, 5);
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H);
    const { S, R } = drawWorld(lc, t, C, M);
    const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
    if (blur > 0.6) { c.save(); c.filter = `blur(${blur.toFixed(1)}px)`; c.drawImage(layer, 0, 0); c.restore(); } else c.drawImage(layer, 0, 0);
    labels(c, t, M, C, S, R);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const dark = 1 - Math.min(1, lampL(t)); if (dark > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.4 * dark).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    let fl = 0; for (const [ti, a] of IMPACTS) if (a >= 1 && t >= ti) fl = Math.max(fl, (ti === BOOM ? 0.5 : 0.16 * a) * Math.exp(-(t - ti) * 7));
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${fl.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }


  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), impacts: IMPACTS, kicks: [KICK1, KICK2, DKICK], catch: CATCH, lands: [MLAND, DLAND], grab: GRAB, pull: PULL,
    slides: [[KICK2, CATCH], [MSLIP, MLAND], [DKICK + 0.15, DLAND], [PULL, 20.2], [20.2, SAVE], [ESLIP, 30.6]], save: SAVE, boom: BOOM, bell: SLAM, lampOff: 22.9, up0: UP0,
    claps: [SLAM + 0.4, 31.85, 0.8], cheerHop: [SLAM + 0.1, 31.85], wave: MWAVE,
    moans: [KICK2 + 0.05, CATCH + 0.05, 12.0, PULL + 0.05, 21.4, 23.6, 26.2], egoGrunts: [KICK1, 3.0, DKICK, GRAB, 27.0, 31.2], ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
