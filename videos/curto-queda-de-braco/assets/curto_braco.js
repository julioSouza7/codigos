// Formato curto (braco): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · QUEDA DE BRAÇO NUM VAGÃO DE CARGA À NOITE — O EGO É O DONO DA MESA (35 s, papéis invertidos) =================
  // Sem frase no começo; o único texto é o pedido de comentário com teclado no fim. Loop: o último quadro é igual ao 1º.
  // Os 4 estão no vagão. O Ego fica na mesa e cada um tenta derrubá-lo, do seu jeito:
  //  - 0 s (capa): Ego × Obsessão no limite. Aos 0,3 s um tranco e aos 1,15 s ele bate a mão dela: ela perde e vai para o fim da fila;
  //  - Motivação (3–7,6 s): entra correndo, explode, quase vence, comemora antes da hora, apaga e voa longe;
  //  - Disciplina (9,6–14,6 s): calma, firme, empurra sem pressa até quase vencer; o Ego só ganha usando as duas mãos;
  //  - Obsessão de novo (16,4–29,4 s): o Ego domina, viradas, ele usa as duas mãos de novo, ela desaba (o trem entra no túnel),
  //    o trem sai do túnel, ela volta mesmo assim e esmaga a mão dele. A Motivação pula, a Disciplina aplaude.
  //  - Fim: o Ego levanta, os dois pegam de novo e a fila volta ao lugar: o fim emenda no começo.
  const DUR = 35.0, TAU = 2 * Math.PI;
  const ACCB = [168, 62, 52];
  const KS = ['dis', 'mot', 'obs', 'ego'];
  const NAMES = { ego: 'EGO', obs: 'OBSESSÃO', mot: 'MOTIVAÇÃO', dis: 'DISCIPLINA' };
  const RIGHT = { ego: false, obs: true, mot: true, dis: true };   // quem desafia fica à direita (desenhado espelhado no meio do caixote)
  const HERO = 'obs';   // papéis invertidos (16/12): a Obsessão sempre sai por cima; o vermelho de dor é só dela
  const CX = 540, TY = 885, EP = [CX, TY - 11], CRW = 75;   // meio dos caixotes, topo, apoio dos cotovelos, meia largura
  const QM = 185, QD = 70, QO = -90;   // lugares na fila (coordenadas locais do lado direito: x do mundo = 1080 - x)
  // ---------- boneco de lado ----------
  function drawSide(c, R, light, o = {}) {
    const f = rgb(mixC(DARK, WHITE, light)), b = rgb(mixC(DARKB, BACK, light)), ra = o.red || 0;
    const fR = ra > 0.001 ? rgb(mixC(mixC(DARK, WHITE, light), mixC(DARK, ACC, light), ra)) : f;
    const bR = ra > 0.001 ? rgb(mixC(mixC(DARKB, BACK, light), mixC(DARKB, ACCB, light), ra)) : b;
    const legsRed = o.part === 'legs', fA = legsRed ? f : fR, bA = legsRed ? b : bR, fL = legsRed ? fR : f, bL = legsRed ? bR : b;
    if (light > 0.5) { c.save(); c.globalAlpha = 0.5 * (light - 0.5) * 2; c.filter = 'blur(8px)'; for (const L of [R.legB, R.armB, R.legF, R.armF, [R.hip, R.sh]]) strokePts(c, L, D.limb + 14, 'rgb(214,212,206)'); disc(c, R.head, D.headR + 9, 'rgb(214,212,206)'); c.restore(); }
    if (ra > 0.3) { c.save(); c.globalAlpha = 0.45 * ra; c.filter = 'blur(10px)'; for (const L of (legsRed ? [R.legB, R.legF] : [R.armB, R.armF])) strokePts(c, L, D.limb + 20, rgb(ACC)); c.restore(); }
    limb(c, R.legB, D.limb, bL); if (!o.backTop) limb(c, R.armB, D.limb, bA);
    strokePts(c, [R.hip, R.sh], D.torsoW + 2 * D.ol, OUT); strokePts(c, R.legF, D.limb + 2 * D.ol, OUT);
    strokePts(c, [R.hip, R.sh], D.torsoW, f); strokePts(c, R.legF, D.limb, fL);
    disc(c, R.head, D.headR + D.ol, OUT); disc(c, R.head, D.headR, f);
    if (o.mid) o.mid();
    limb(c, R.armF, D.limb, fA);
    if (o.backTop) limb(c, R.armB, D.limb, fA);   // a outra mão por cima (o Ego trapaceando)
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
    prop: A.prop && B.prop ? A.prop.map((v, i) => lerp(v, B.prop[i], u)) : (u < 0.5 ? A.prop : B.prop), face: u < 0.5 ? (A.face || 1) : (B.face || 1) });
  function seqSt(keys, t) {
    let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const cur = keys[i][1](t); if (i === 0) return cur;
    const t1 = keys[i][0], dur = keys[i][2] || 0.3, ease = keys[i][3] || easeInOut, u = ease(seg(t, t1, t1 + dur));
    return u >= 1 ? cur : mixP(keys[i - 1][1](t1), cur, u);
  }
  const phOf = (t, t0, P) => (((t - t0) / P) % 1 + 1) % 1;
  const vel = (f, t) => (f(t + 0.04) - f(t - 0.04)) / 0.08;
  const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)));


  // ---------- a disputa: ângulo das mãos (θ > 0 = o Ego ganhando, mão do desafiante indo para o lado dele) ----------
  const D2R = Math.PI / 180, W1 = TAU * 300 / DUR, W2 = TAU * 175 / DUR, W3 = TAU * 410 / DUR;   // tremores com ciclos inteiros (loop)
  const SL1 = 1.15, M0 = 3.0, SL2 = 7.62, D0 = 9.6, SL3 = 14.62, O0 = 16.4;
  const TUN0 = 21.5, TUN1 = 25.0, LOFF = 22.2, SLAM = 29.42, LET = 30.0, UP0 = 31.6, GRIP = 33.85, END0 = 33.9;
  const TH = [   // [t, graus, curva]  o = tranco (sai rápido), s = suave, l = linear (a Disciplina empurrando sem pressa)
    [0.00, 0, 's'], [0.22, -4, 's'], [0.42, 52, 'o'], [0.85, 46, 's'], [SL1, 90, 'o'], [1.6, 90, 's'], [2.6, 0, 's'],
    [M0, 0, 's'], [3.7, -74, 'o'], [4.3, -77, 's'], [5.1, -70, 's'], [6.3, -18, 's'], [6.95, 20, 's'], [7.3, 42, 's'], [SL2, 90, 'o'], [8.0, 90, 's'], [9.0, 0, 's'],
    [D0, 0, 's'], [10.9, 7, 's'], [12.2, 0, 's'], [13.9, -62, 'l'], [14.1, -64, 's'], [14.35, -30, 'o'], [SL3, 90, 'o'], [15.0, 90, 's'], [16.0, 0, 's'],
    [O0, 0, 's'], [16.55, 6, 's'], [17.2, 58, 'o'], [17.9, 52, 's'], [18.35, 8, 'o'], [18.9, -34, 'o'], [19.6, -38, 's'], [20.1, 40, 'o'], [20.75, 32, 's'], [21.25, 84, 'o'], [24.95, 86, 's'],
    [25.45, 0, 'o'], [25.95, -36, 'o'], [26.9, -24, 's'], [27.4, -12, 's'], [27.85, -55, 'o'], [29.05, -64, 's'], [SLAM, -90, 'o'], [LET, -90, 's'],
    [GRIP, 0, 's'], [DUR, 0, 's'],
  ];
  const IMPACTS = [[0.30, 1.2], [SL1, 1.3], [M0, 0.9], [3.3, 0.8], [SL2, 1.2], [14.3, 0.8], [SL3, 1.1], [O0, 1.0], [17.2, 0.8], [18.35, 0.7], [18.9, 0.7], [20.1, 0.7],
    [21.25, 1.1], [TUN1, 1.6], [25.45, 0.9], [27.85, 0.8], [SLAM, 1.8]];
  const thRaw = (t) => {
    let i = 0; while (i < TH.length - 2 && t >= TH[i + 1][0]) i++;
    const [a, va] = TH[i], [b, vb, e] = TH[i + 1], u = clamp((t - a) / (b - a)), k = e === 'o' ? 1 - Math.pow(1 - u, 4) : e === 'l' ? u : smooth(u);
    return lerp(va, vb, k) * D2R;
  };
  const span = (t, a0, a1, b0, b1) => smooth(seg(t, a0, a1)) * (1 - smooth(seg(t, b0, b1)));
  const DUELS = [[-2, -1, SL1, SL1 + 0.12], [M0 - 0.12, M0, SL2, SL2 + 0.12], [D0 - 0.25, D0, SL3, SL3 + 0.12], [O0 - 0.12, O0, SLAM, SLAM + 0.12], [33.3, GRIP, 40, 41]];
  const effort = (t) => Math.max(0.15, ...DUELS.map((d) => span(t, ...d)));
  const calmClasp = (t) => 1 - 0.55 * span(t, D0 - 0.3, D0, 13.9, 14.1);   // com a Disciplina as mãos quase não tremem
  const theta = (t) => thRaw(t) + effort(t) * calmClasp(t) * (0.022 * Math.sin(W1 * t) + 0.014 * Math.sin(W2 * t + 1.3));
  const jitOf = (t, ph) => effort(t) * (Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph));
  const sag = (t) => span(t, 21.05, 21.7, 24.9, 25.12);     // a Obsessão desaba sobre o caixote
  const relax = (t) => span(t, 22.6, 23.6, 24.9, 25.05);    // o Ego acha que ganhou
  const cheat = (t) => span(t, 13.95, 14.2, 14.8, 15.0) + span(t, 20.55, 20.8, 25.4, 25.6);   // o Ego põe a outra mão
  const cheer = (t) => span(t, 4.3, 4.55, 5.05, 5.35);      // a Motivação comemora antes da hora
  const fade = (t) => smooth(seg(t, 5.2, 7.3));             // e apaga
  const pain = (t) => {
    if (t >= O0 - 0.2 && t < LET) { const th = thRaw(t) / D2R; return th >= 0 ? 0.6 + 0.4 * clamp(th / 60) : 0.6 - 0.15 * clamp(-th / 40); }
    if (t < SL1) return 0.6 + 0.4 * clamp(thRaw(t) / D2R / 60);
    if (t < 3.4) return 1 - 0.4 * smooth(seg(t, 2.0, 3.4));
    if (t >= LET) return lerp(0.45, 0.6, smooth(seg(t, 33.3, GRIP)));
    return 0.6;
  };

  // ---------- poses (de frente para +x, coordenadas locais; quem está à direita é espelhado no meio do caixote) ----------
  const Hc = (th) => [CX + 52 * Math.sin(th), TY - 11 - 48 * Math.cos(th)];   // mãos travadas (V invertido com os dois antebraços)
  const elbowAt = (th) => [CX - 26 + 22 * Math.max(0, clamp(th / 1.4, -1.15, 1.15)), TY - 11];   // cotovelo de quem está à esquerda (local); quem ganha arrasta para o meio
  const FTF = [CX - 88, FLOOR - 12], FTB = [CX - 200, FLOOR - 12];   // pés fincados (frente encostada no caixote, trás apoiando)
  function wrestleSt(th, o = {}) {
    const u = clamp(th / 1.4, -1.15, 1.15), win = Math.max(0, u), lose = Math.max(0, -u), sg = o.sag || 0, rl = o.relax || 0, j = o.jit || 0;
    const al = 0.5 + 0.25 * win - 0.2 * lose - 0.38 * sg + 0.12 * rl + 0.012 * j, lean = 0.3 + 0.12 * win + 0.18 * lose + 0.5 * sg - 0.12 * rl + 0.01 * j + (o.dLean || 0) - 0.12 * (o.cheat || 0);
    const E = elbowAt(th), A = [E[0] - 58 * Math.cos(al), E[1] - 58 * Math.sin(al)], hip = [A[0] - 88 * Math.sin(lean), A[1] + 88 * Math.cos(lean)];
    const grip = [CX - 66, TY - 9], hang = [hip[0] + 34, hip[1] + 44], H = Hc(th);
    let hb = P2(grip, hang, sg);
    if (o.cheat) { const sh = [hip[0] + 88 * Math.sin(lean), hip[1] - 88 * Math.cos(lean)], dx = H[0] - sh[0], dy = H[1] - sh[1], dl = Math.hypot(dx, dy) || 1;
      hb = P2(hb, [H[0] + 34 * dx / dl, H[1] + 34 * dy / dl - 6], clamp(o.cheat)); }   // a outra mão por cima das duas, quase esticada
    if (o.cheer) hb = P2(hb, [hip[0] + 4, hip[1] - 226], o.cheer);
    return { x: hip[0], hipY: hip[1], lean, head: -0.1 - 0.05 * win - 0.35 * lose + 1.3 * sg - 0.1 * rl + 0.03 * j + (o.dHead || 0) - 0.4 * (o.cheat || 0), legs: legsTo(hip, FTF, FTB),
      hands: [H, hb], prefF: 'fwd', prefB: (o.cheat || 0) > 0.5 ? 'up' : 'down' };
  }
  PREF.up = (c) => -c[1] + 1.2 * c[0];
  const standSt = (x, o = {}) => { const hip = [x, FLOOR - 160 + (o.dy || 0)]; return { x, hipY: hip[1], lean: o.lean ?? 0.08, head: o.head ?? -0.05,
    legs: legsTo(hip, [x + 22, FLOOR - 12], [x - 30, FLOOR - 12]), hands: o.hands ? o.hands(hip[1]) : [[x + 22, hip[1] + 62], [x + 2, hip[1] + 64]], prefF: 'down', prefB: 'down', face: o.face || 1 }; };
  const stumbleAt = (x) => { const hip = [x, FLOOR - 105]; return { x: hip[0], hipY: hip[1], lean: -0.38, head: -0.25, legs: legsTo(hip, [x + 50, FLOOR - 12], [x - 65, FLOOR - 12]),
    hands: [[x + 25, FLOOR - 120], [x - 105, FLOOR - 205]], prefF: 'down', prefB: 'down' }; };
  const floorSitAt = (x, o = {}) => { const hip = [x, FLOOR - 24]; return { x: hip[0], hipY: hip[1], lean: -0.3 + (o.lean || 0), head: o.head ?? 0.15, legs: legsTo(hip, [x + 130, FLOOR - 12], [x + 80, FLOOR - 12]),
    hands: [[x + 50, FLOOR - 80], [x - 55, FLOOR - 12]], prefF: 'down', prefB: 'back' }; };
  const crouchSt = () => { const hip = [CX - 172, FLOOR - 96]; return { x: hip[0], hipY: hip[1], lean: 0.5, head: 0.1, legs: legsTo(hip, [CX - 118, FLOOR - 12], [CX - 205, FLOOR - 12]),
    hands: [[CX - 120, FLOOR - 82], [CX - 150, FLOOR - 70]], prefF: 'down', prefB: 'down' }; };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);          // ~0,9 s, ciclos inteiros (loop)
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));      // pulinhos da Motivação (~0,45 s)
  // andar: o quadril vai de x0 a x1; de costas para a mesa quando x1 < x0 (face -1)
  const walkSt = (x0, x1, t0, t1, o = {}) => (t) => {
    const e = easeInOut(seg(t, t0, t1)), x = lerp(x0, x1, e), ph = TAU * Math.abs(x - x0) / (o.stride || 170), s = Math.sin(ph);
    const hipY = FLOOR - 160 + 6 * Math.abs(s), hip = [x, hipY];
    return { x, hipY, lean: o.lean ?? 0.12, head: o.head ?? -0.05, legs: legsTo(hip, [x + 38 * s, FLOOR - 12 - 16 * Math.max(0, Math.cos(ph))], [x - 38 * s, FLOOR - 12 - 16 * Math.max(0, -Math.cos(ph))]),
      hands: [[x - 30 * s + 6, hipY + 60], [x + 30 * s + 6, hipY + 60]], prefF: 'down', prefB: 'down', face: x1 >= x0 ? 1 : -1 };
  };
  const armsUp = (x, o = {}) => standSt(x, { lean: -0.04, head: -0.3, dy: o.dy || 0, hands: (y) => [[x + 34, y - 205 + (o.pump || 0)], [x - 6, y - 198]] });
  const holdArm = (x, head) => standSt(x, { lean: 0.2, head, dy: 6, hands: (y) => [[x + 26, y + 66], [x + 24, y - 78]] });
  const crossSt = (x, t) => standSt(x, { lean: 0.02, head: -0.02, dy: 1.5 * breathe(t), hands: (y) => [[x + 32, y - 64], [x + 24, y - 58]] });
  const palmsSt = (x) => standSt(x, { lean: -0.06, head: 0.12, hands: (y) => [[x + 50, y - 34], [x + 34, y - 30]] });
  const clapSt = (x, t) => { const k = Math.abs(Math.sin(TAU * t / 0.8)); return standSt(x, { lean: 0.05, head: -0.05, hands: (y) => [[x + 44, y - 62], [x + 44 - 26 * k, y - 60 + 18 * k]] }); };
  const bounceSt = (x, t) => { const b = hop(t), y0 = -8 * b; return standSt(x, { lean: 0.14, head: -0.08, dy: y0, hands: (y) => [[x + 42, y - 66 + 6 * Math.sin(TAU * 39 * t / DUR)], [x + 28, y - 58]] }); };
  const waitO = (x, t) => standSt(x, { lean: 0.17, head: 0.0, dy: 3 * breathe(t), hands: (y) => [[x + 18, y + 56], [x + 6, y + 60]] });

  // estado de cada um no tempo t (coordenadas locais)
  const stateOf = {
    ego: (t) => seqSt([
      [0, (tt) => wrestleSt(theta(tt), { jit: jitOf(tt, 0), relax: relax(tt), cheat: cheat(tt) })],
      [1.5, () => armsUp(392), 0.35],
      [2.3, (tt) => wrestleSt(theta(tt), { jit: jitOf(tt, 0) }), 0.4],
      [SL2 + 0.15, () => armsUp(392, { pump: 40 * Math.abs(Math.sin(TAU * t / 0.5)) }), 0.3],
      [8.75, (tt) => wrestleSt(theta(tt), { jit: jitOf(tt, 0), cheat: cheat(tt) }), 0.4],
      [SL3 + 0.15, () => armsUp(392, { dy: -4 }), 0.3],
      [15.55, (tt) => wrestleSt(theta(tt), { jit: jitOf(tt, 0), relax: relax(tt), cheat: cheat(tt) }), 0.4],
      [SLAM + 0.03, () => stumbleAt(CX - 150), 0.18, easeOut],
      [SLAM + 0.3, () => floorSitAt(CX - 200, { lean: 0.04 * Math.sin(TAU * t / 0.7) }), 0.25, easeIn],
      [UP0, crouchSt, 0.45],
      [32.1, () => standSt(CX - 150, { dy: 2 * breathe(t) }), 0.35],
      [32.55, () => standSt(CX - 115), 0.35],
      [33.3, (tt) => wrestleSt(theta(tt), { jit: jitOf(tt, 0) }), 0.55],
    ], t),
    obs: (t) => seqSt([
      [0, (tt) => wrestleSt(-theta(tt), { jit: jitOf(tt, 1.7), sag: sag(tt) })],
      [SL1 + 0.02, () => stumbleAt(330), 0.2, easeOut],
      [1.45, () => holdArm(345, 0.4), 0.3],
      [1.9, () => holdArm(345, -0.05), 0.25],
      [2.3, walkSt(345, QO, 2.3, 3.4), 0.25],
      [3.45, () => waitO(QO, t), 0.25],
      [15.0, walkSt(QO, 420, 15.0, 16.15, { stride: 190, lean: 0.2 }), 0.3],
      [16.15, (tt) => wrestleSt(-theta(tt), { jit: jitOf(tt, 1.7), sag: sag(tt) }), 0.25],
      [LET, () => standSt(CX - 110, { lean: 0.14 + 0.02 * breathe(t), dy: 3 * breathe(t), head: 0.25 }), 0.5],
      [33.3, (tt) => wrestleSt(-theta(tt), { jit: jitOf(tt, 1.7) }), 0.55],
    ], t),
    mot: (t) => seqSt([
      [0, () => bounceSt(QM, t)],
      [2.05, walkSt(QM, 420, 2.05, 2.75, { stride: 200, lean: 0.22 }), 0.2],
      [2.75, (tt) => { const f = fade(tt); return wrestleSt(-theta(tt), { jit: jitOf(tt, 2.3) * (1 + 2.2 * f), cheer: cheer(tt), sag: 0.3 * f, dHead: 0.25 * f - 0.3 * cheer(tt) }); }, 0.25],
      [SL2 + 0.02, () => stumbleAt(300), 0.2, easeOut],
      [SL2 + 0.32, () => floorSitAt(150, { lean: 0.05 * Math.sin(TAU * t / 0.6), head: 0.15 + 0.25 * smooth(seg(t, 21.3, 21.8)) - 0.6 * smooth(seg(t, 25.4, 25.7)) }), 0.3, easeIn],
      [SLAM + 0.15, () => armsUp(190, { dy: -10 * hop(t) }), 0.3],
      [31.2, () => bounceSt(QM, t), 0.5],
    ], t),
    dis: (t) => seqSt([
      [0, () => crossSt(QD, t)],
      [8.0, walkSt(QD, 420, 8.0, 9.2, { lean: 0.06, head: -0.02 }), 0.3],
      [9.2, (tt) => wrestleSt(-theta(tt), { jit: 0.15 * jitOf(tt, 3.1), dLean: -0.08, dHead: 0.05 }), 0.35],
      [SL3 + 0.02, () => standSt(385, { lean: -0.12, head: -0.1, hands: (y) => [[385 + 46, y + 10], [385 + 12, y + 62]] }), 0.22, easeOut],
      [15.0, () => palmsSt(385), 0.3],
      [15.55, walkSt(385, QD, 15.55, 16.6, { lean: 0.04 }), 0.25],
      [16.7, () => crossSt(QD, t), 0.3],
      [25.5, () => standSt(QD, { lean: 0.12, head: -0.08 }), 0.3],
      [SLAM + 0.5, () => clapSt(QD, t), 0.3],
      [31.5, () => crossSt(QD, t), 0.4],
    ], t),
  };
  // peso do cotovelo no apoio (quem está na mesa)
  const PADS = {
    ego: [[-2, -1, 1.5, 1.7], [2.45, 2.7, SL2 + 0.15, SL2 + 0.33], [8.8, 9.05, SL3 + 0.15, SL3 + 0.33], [15.6, 15.85, SLAM + 0.03, SLAM + 0.06], [33.55, GRIP, 40, 41]],
    obs: [[-2, -1, SL1 + 0.02, SL1 + 0.1], [16.15, 16.38, LET, LET + 0.25], [33.55, GRIP, 40, 41]],
    mot: [[2.6, 2.95, SL2 + 0.02, SL2 + 0.08]],
    dis: [[9.15, 9.5, SL3 + 0.02, SL3 + 0.08]],
  };
  const padW = (k, t) => Math.max(0, ...PADS[k].map((d) => span(t, ...d)));
  const atTable = (t) => (t < 2.2 ? 'obs' : t < 8.4 ? 'mot' : t < 15.3 ? 'dis' : 'obs');
  function rigOf(k, t, st) {
    const R = rigP(st), w = padW(k, t);
    if (w > 0.001) { const th = RIGHT[k] ? -theta(t) : theta(t); R.armF = [R.arm, P2(R.armF[1], elbowAt(th), w), P2(R.armF[2], st.hands[0], w)]; }
    return R;
  }

  // ---------- câmera: planos de 1–2 s, transições suaves, sem trocar de lado ----------
  const F0 = { cx: 540, cy: FLOOR - 180, s: 1.9, r: 0, fx: 1 };   // capa: Ego × Obsessão cara a cara, mãos travadas no meio
  const SH = [
    [0.0, F0, 0],
    [0.30, { cx: 565, cy: 840, s: 2.6, r: 0.06, fx: 1 }, 0.25],     // tranco
    [SL1 - 0.05, { cx: 560, cy: 868, s: 2.1, r: -0.06, fx: 1 }, 0.2],   // a mão dela bate no caixote
    [1.75, { cx: 420, cy: 790, s: 2.0, r: 0.03, fx: 1 }, 0.4],      // o Ego comemora
    [2.75, { cx: 700, cy: 815, s: 1.0, r: 0, fx: 1 }, 0.45],        // plano aberto: a Motivação chega, a fila atrás
    [3.75, { cx: 610, cy: 820, s: 2.6, r: -0.05, fx: 1 }, 0.35],    // a Motivação explode
    [4.75, { cx: 650, cy: 790, s: 1.8, r: 0.04, fx: 1 }, 0.4],      // comemora antes da hora
    [5.75, { cx: 540, cy: 860, s: 3.1, r: -0.06, fx: 1 }, 0.4],     // as mãos voltando
    [6.75, { cx: 630, cy: 805, s: 2.6, r: 0.05, fx: 1 }, 0.4],      // ela apaga
    [7.45, { cx: 680, cy: 850, s: 1.25, r: -0.03, fx: 1 }, 0.25],   // a batida, ela voa
    [8.45, { cx: 760, cy: 805, s: 1.55, r: 0.02, fx: 1 }, 0.5],     // a Disciplina vem andando
    [9.5, { cx: 560, cy: 840, s: 2.4, r: -0.04, fx: 1 }, 0.4],
    [10.6, { cx: 540, cy: 855, s: 3.2, r: 0.05, fx: 1 }, 0.4],      // mãos paradas
    [11.7, { cx: 470, cy: 810, s: 2.7, r: -0.05, fx: 1 }, 0.4],     // o Ego força
    [12.8, { cx: 580, cy: 830, s: 2.0, r: 0.03, fx: 1 }, 0.4],      // ela empurra sem pressa
    [13.8, { cx: 520, cy: 850, s: 2.9, r: -0.07, fx: 1 }, 0.3],     // as duas mãos do Ego
    [14.75, { cx: 600, cy: 820, s: 1.8, r: 0.04, fx: 1 }, 0.25],    // ela não acredita
    [15.45, { cx: 720, cy: 810, s: 1.05, r: 0, fx: 1 }, 0.45],      // troca: a Obsessão vem
    [16.35, { cx: 590, cy: 830, s: 2.6, r: 0.06, fx: 1 }, 0.25],    // o cotovelo dela bate
    [17.4, { cx: 500, cy: 815, s: 2.8, r: -0.05, fx: 1 }, 0.4],
    [18.4, { cx: 540, cy: 850, s: 1.9, r: 0.04, fx: 1 }, 0.35],
    [19.4, { cx: 600, cy: 808, s: 2.7, r: -0.05, fx: 1 }, 0.35],
    [20.5, { cx: 520, cy: 850, s: 2.9, r: 0.06, fx: 1 }, 0.35],     // as duas mãos de novo
    [21.55, { cx: 690, cy: 810, s: 1.1, r: 0, fx: 1 }, 0.5],        // túnel: todos no escuro
    [22.8, { cx: 600, cy: 845, s: 2.4, r: -0.04, fx: 1 }, 0.7],
    [23.9, { cx: 572, cy: 860, s: 2.9, r: 0.03, fx: 1 }, 0.8],
    [TUN1, { cx: 560, cy: 830, s: 1.5, r: -0.06, fx: 1 }, 0.2],
    [25.9, { cx: 608, cy: 808, s: 2.7, r: 0.05, fx: 1 }, 0.35],
    [26.9, { cx: 505, cy: 860, s: 3.0, r: -0.06, fx: 1 }, 0.35],
    [27.9, { cx: 472, cy: 812, s: 2.6, r: 0.05, fx: 1 }, 0.35],
    [28.8, { cx: 530, cy: 840, s: 1.9, r: -0.03, fx: 1 }, 0.3],
    [SLAM, { cx: 500, cy: 885, s: 2.4, r: 0.08, fx: 1 }, 0.2],
    [30.1, { cx: 680, cy: 880, s: 1.05, r: 0, fx: 1 }, 0.5],        // a Motivação pula, a Disciplina aplaude
    [UP0, { cx: 650, cy: FLOOR + 4, s: 1.05, r: 0, fx: 1 }, 0.5],   // durante o teclado: os 4 inteiros entre o texto e o teclado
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
  const lampL = (t) => { if (t < LOFF - 0.4) return 1; if (t < LOFF) return [1, 0.2, 0.9, 0.1, 0.6, 0][Math.floor((t - LOFF + 0.4) / 0.0667)] ?? 0; if (t < TUN1) return 0; return 1 + 0.9 * Math.exp(-(t - TUN1) * 6); };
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
    for (const [ti, a] of IMPACTS) { const d = t - ti; if (d < 0 || d > 0.6 || a < 0.75 || padW(k, ti) < 0.5) continue; const r = mulberry32(Math.floor(ti * 100) + k.charCodeAt(0));
      for (let i = 0; i < 5; i++) { const vx = -(r() - 0.3) * 260, vy = -160 - r() * 180, x = head[0] + vx * d, y = head[1] + vy * d + 700 * d * d;
        c.fillStyle = `rgba(232,234,240,${(0.85 * (1 - d / 0.6)).toFixed(3)})`; c.beginPath(); c.ellipse(x, y, 3.5, 5, 0, 0, TAU); c.fill(); } }
  }
  function dust(c, t) {
    for (const [ti, a, px] of [[SL1, 0.7, CX + 50], [SL2, 0.9, CX + 50], [SL3, 0.9, CX + 50], [21.25, 0.6, CX + 50], [SLAM, 1.4, CX - 50]]) { const d = t - ti; if (d < 0 || d > 0.9) continue;
      c.save(); c.globalAlpha = 0.4 * a * (1 - d / 0.9); const g = c.createRadialGradient(px, TY - 5, 0, px, TY - 5, 40 + 160 * d); g.addColorStop(0, 'rgba(210,210,214,0.8)'); g.addColorStop(1, 'rgba(210,210,214,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(px, TY - 5, 40 + 170 * d, 16 + 50 * d, 0, 0, TAU); c.fill(); c.restore();
      if (a < 1) continue;
      const r = mulberry32(Math.floor(ti * 10)); c.strokeStyle = `rgba(190,190,196,${(1 - d / 0.9).toFixed(3)})`; c.lineWidth = 3; c.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const vx = (r() - 0.5) * 520, vy = -200 - r() * 260, x = px + vx * d, y = TY - 6 + vy * d + 900 * d * d, an = r() * TAU + d * 12; if (y > FLOOR) continue; c.beginPath(); c.moveTo(x - 7 * Math.cos(an), y - 7 * Math.sin(an)); c.lineTo(x + 7 * Math.cos(an), y + 7 * Math.sin(an)); c.stroke(); } }
  }
  const lightOf = (k, t) => { const dark = 1 - Math.max(moonL(t), Math.min(1, lampL(t))); return clamp((1 - 0.55 * dark + 0.35 * strobe(t) * dark) * (0.84 + 0.16 * padW(k, t))); };
  function drawChar(c, k, t, st, R) {
    c.save(); if (RIGHT[k]) { c.translate(2 * CX, 0); c.scale(-1, 1); } if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t); if (k === 'ego' && cheat(t) > 0.45 && padW('ego', t) > 0.5) o.backTop = true;
    drawSide(c, R, lightOf(k, t), o);
    sweat(c, t, R.head, k);
    c.restore();
  }
  function worldHead(k, st, R) { let x = R.head[0]; if (st.face === -1) x = 2 * st.x - x; if (RIGHT[k]) x = 2 * CX - x; return [x, R.head[1]]; }
  function drawWorld(c, t, C, M) {
    drawCar(c, C, t);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    const lamp = drawLamp(c, t);
    drawCrate(c, t);
    const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](t); R[k] = rigOf(k, t, S[k]); }
    const obsIn = padW('obs', t);
    if (obsIn > 0.01) { const hp = Hc(theta(t)); c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220); g.addColorStop(0, `rgba(214,80,66,${(0.16 * pain(t) * obsIn).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
    const tab = atTable(t), order = KS.filter((k) => k !== 'ego' && k !== tab).concat(['ego', tab]);
    for (const k of order) drawChar(c, k, t, S[k], R[k]);
    dust(c, t);
    if (lamp.L > 0.05) {   // luz do lampião (por cima, somando)
      c.save(); c.globalCompositeOperation = 'lighter'; const a = Math.min(1.8, lamp.L), g = c.createRadialGradient(lamp.P[0], lamp.P[1] + 18, 0, lamp.P[0], lamp.P[1] + 18, 520);
      g.addColorStop(0, `rgba(246,242,230,${(0.2 * a).toFixed(3)})`); g.addColorStop(0.35, `rgba(246,242,230,${(0.06 * a).toFixed(3)})`); g.addColorStop(1, 'rgba(246,242,230,0)'); c.fillStyle = g; c.fillRect(lamp.P[0] - 540, lamp.P[1] - 520, 1080, 1100);
      c.filter = 'blur(10px)'; c.fillStyle = `rgba(255,253,244,${(0.5 * Math.min(1, a)).toFixed(3)})`; c.beginPath(); c.arc(lamp.P[0], lamp.P[1] + 18, 22, 0, TAU); c.fill(); c.restore();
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

  function renderAt(t) {
    t = ((t % DUR) + DUR) % DUR; t = clamp(t, 0, DUR - 1e-4);
    const C = camAt(t), M = matOf(C), P = camAt(Math.max(0, t - 1 / 30)), MP = matOf(P);
    const q = [C.cx, C.cy], d1 = proj(M, q), d0 = proj(MP, q), sp = Math.hypot(d1[0] - d0[0], d1[1] - d0[1]) + 900 * Math.abs(Math.log(C.s / P.s));
    const blur = t < 0.04 ? 0 : clamp((sp - 24) * 0.045, 0, 5);
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H);
    const { S, R } = drawWorld(lc, t, C, M);
    const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
    if (blur > 0.6) { c.save(); c.filter = `blur(${blur.toFixed(1)}px)`; c.drawImage(layer, 0, 0); c.restore(); } else c.drawImage(layer, 0, 0);
    labels(c, t, M, C, S, R);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const dark = 1 - Math.max(moonL(t), Math.min(1, lampL(t))); if (dark > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.42 * dark * (1 - 0.5 * strobe(t))).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    let fl = 0; for (const [ti, a] of IMPACTS) if (a >= 1 && t >= ti) fl = Math.max(fl, (ti === TUN1 ? 0.5 : 0.16 * a) * Math.exp(-(t - ti) * 7));
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${fl.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }


  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), impacts: IMPACTS, tun0: TUN0, tun1: TUN1, lampOff: LOFF, slam: SLAM, letGo: LET, up0: UP0, grip: GRIP,
    slams: [SL1, SL2, SL3, SLAM], grips: [M0, D0, O0], cheat: [13.95, 20.55], sag: 21.05, relax: 22.6,
    steps: [[2.05, 2.75, 0.2], [2.3, 3.4, 0.17], [8.0, 9.2, 0.17], [15.0, 16.15, 0.19], [15.55, 16.6, 0.17]],
    claps: [SLAM + 0.5, 31.5, 0.8], cheerHop: [SLAM + 0.15, 31.2],
    moans: [0.5, SL1 + 0.05, 17.25, 21.3, 25.5, 29.45], egoGrunts: [0.3, 7.4, 14.3, 20.1, 29.7, 31.7], ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
