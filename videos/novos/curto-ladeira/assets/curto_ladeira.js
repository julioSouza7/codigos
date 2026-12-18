// Formato curto (ladeira): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · A LADEIRA — QUATRO TREINOS EM PARALELO (35 s, papéis invertidos) =================
  // Formato novo (18/12, tarde): histórias em paralelo. A tela começa dividida em 4, cada um treinando sozinho na mesma noite de chuva,
  // cada um no seu lugar e do seu jeito; depois a tela entra no quadro da Obsessão e vira uma corrida só, ladeira acima.
  //  - Grade (0–11,9 s): MOTIVAÇÃO numa esteira de academia (acelera demais, é arremessada, comemora antes da hora e é arremessada de novo);
  //    DISCIPLINA numa pista de atletismo (o mesmo passo o tempo todo, olha o relógio e segue); EGO numa rua (para numa vitrine para se
  //    admirar, faz pose, arruma o cabelo); OBSESSÃO na ladeira, sozinha: cai, se arrasta até o poste, se puxa por ele e continua.
  //    0 s (capa): a grade, ela subindo a ladeira no limite; 0,3 s: ela cai (flash); 1,9 s: ela se levanta pelo poste e 2,0 s: a
  //    esteira arremessa a Motivação (2º golpe).
  //  - 11,35 s: a câmera entra no quadro dela; um raio, e é o dia da prova na mesma ladeira, com os 4 na largada.
  //  - Corrida: a Motivação dispara, comemora antes da hora e o Ego a derruba com o cotovelo; a Disciplina passa o Ego no seu passo e ele
  //    a puxa pela camiseta; a Obsessão passa o Ego, ele a empurra e ela cai ao lado de um poste. Silêncio; o Ego se vira e se exibe.
  //  - A SALVAÇÃO: o poste. Câmera lenta + close na mão e no rosto: ela agarra o poste como no treino, se puxa, explode, passa o Ego e
  //    cruza a chegada no alto. As outras chegam; o vermelho some; apaga e a tela volta a se dividir (o fim emenda no começo).
  const DUR = 35.0, TAU = 2 * Math.PI;
  const ACCB = [168, 62, 52];
  const KS = ['mot', 'dis', 'ego', 'obs'];
  const NAMES = { ego: 'EGO', obs: 'OBSESSÃO', mot: 'MOTIVAÇÃO', dis: 'DISCIPLINA' };
  const HERO = 'obs';   // papéis invertidos (16/12): a Obsessão sempre sai por cima; o vermelho de dor é só dela
  const SLOPE = 0.13;   // inclinação da ladeira (a câmera gira o mundo; postes e casas ficam em pé)
  const W1 = TAU * 300 / DUR, W3 = TAU * 410 / DUR;
  const jitOf = (t, ph) => Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph);
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));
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
  const phD = (d, stride = 240) => TAU * d / stride;

  // ---------- rig auxiliar ----------
  const toWorld = (st, p) => (st.face === -1 ? [2 * st.x - p[0], p[1]] : p);
  const rigW = (st) => { const R = rigP(st), f = (p) => toWorld(st, p);
    return { hip: f(R.hip), sh: f(R.sh), head: f(R.head), hF: f(R.armF[2]), hB: f(R.armB[2]), knee: f(R.legF[1]), ank: f(R.legF[2]), ankB: f(R.legB[2]) }; };

  // ---------- linha do tempo (tempo do mundo; a câmera lenta da salvação mexe só no relógio do mundo) ----------
  // treinos (tela dividida)
  const OFALL1 = 0.3, OPOST1 = 1.25, OUP = 1.9;
  const MFLING = 2.0, MLAND1 = 2.4, MSTAND = 3.0, MPRESS = 3.5, MFAST = 3.75, MCHEER = 4.55, MFLING2 = 5.0, MLAND2 = 5.4;
  const DWATCH = 6.2;
  const ESTOP = 7.7, EFLEX = 8.15, EHAIR = 8.85, EGO2 = 9.4;
  const OFALL2 = 10.2, OPOST2 = 10.85, OUP2 = 11.3;
  const ZOOM0 = 11.35, ZOOM1 = 11.95, BOLT = 11.95, RACE0 = 12.4;
  // corrida (ladeira)
  const MCHEER2 = 14.2, EELB = 14.75, MFALL = 14.85, DPASS = 17.0, ETRIP = 17.9, DFALL = 18.2, OPASS = 19.8, EPUSH = 20.9, OFALL3 = 21.15;
  const OTRY = 21.8, SINK = 22.4, ELOOK = 21.9, ETURN = 24.15, SAVE = 23.15, BOOM = 23.5, OPASS2 = 24.7, FIN = 26.25, EKNEE = 26.9;
  const MIN = 27.2, DIN = 27.6, UP0 = 31.4, DK0 = 33.15, RESET = 33.45, END0 = 33.5;
  // câmera lenta + arrancada (tempo real -> tempo do mundo): 0,6 s a 0,3x e depois 0,6 s a 1,7x (soma zero, o resto do vídeo não muda)
  const SM0 = 22.95, SM1 = 23.55, SM2 = 24.15;
  const wt = (r) => (r < SM0 || r >= SM2 ? r : r < SM1 ? SM0 + 0.3 * (r - SM0) : SM0 + 0.3 * (SM1 - SM0) + 1.7 * (r - SM1));
  const rt = (w) => { const w1 = SM0 + 0.3 * (SM1 - SM0); return w < SM0 || w >= SM2 ? w : w < w1 ? SM0 + (w - SM0) / 0.3 : SM1 + (w - w1) / 1.7; };
  const IMPACTS = [[OFALL1, 1.4], [OUP, 1.1], [MFLING, 1.2], [MLAND1, 0.9], [MLAND2, 1.0], [OFALL2 + 0.25, 1.0], [BOLT, 1.6], [RACE0, 1.3], [EELB, 1.1], [MFALL + 0.2, 0.8],
    [ETRIP, 1.0], [DFALL, 1.1], [OPASS, 0.6], [EPUSH, 1.1], [OFALL3 + 0.1, 1.3], [SINK, 0.5], [rt(SAVE), 0.9], [rt(BOOM), 1.7], [OPASS2, 1.0], [FIN, 1.5], [EKNEE, 0.8]];
  const LIGHTNING = [[BOLT, 1.0], [6.9, 0.3], [29.0, 0.35]];
  const lit = (t) => { let s = 0; for (const [ti, a] of LIGHTNING) { const d = t - ti; if (d >= 0 && d < 1.2) s += a * (Math.exp(-d * 9) + (d > 0.13 ? 0.7 * Math.exp(-(d - 0.13) * 11) : 0)); } return s; };
  const pain = (t) => { if (t < OFALL1 || t >= RESET) return 0;   // branca na capa; o vermelho cresce a cada queda e chega no máximo na salvação
    const up = 0.1 * smooth(seg(t, OFALL1, 1.6)) + 0.1 * smooth(seg(t, OFALL2, 11.2)) + 0.12 * smooth(seg(t, RACE0, 19.5)) + 0.2 * smooth(seg(t, EPUSH, 21.6)) + 0.48 * smooth(seg(t, 21.6, SAVE));
    return clamp(up * (1 - smooth(seg(t, FIN + 0.6, 31.0)))); };
  const blackout = (t) => 0.95 * smooth(seg(t, DK0, DK0 + 0.28)) * (1 - smooth(seg(t, END0 + 0.1, 34.35)));
  const isRace = (t) => t >= BOLT && t < RESET;

  // ---------- poses extras ----------
  const hl = (st, k = 1) => { st.lean += SLOPE * k; return st; };   // na ladeira: o corpo compensa a inclinação
  const cheerRun = (x, ph, o = {}) => runSt(x, ph, Object.assign({ amp: 0.55, lean: 0.02, head: -0.38, hands: (y) => [[x + 30, y - 205], [x + 6, y - 196]] }, o));
  const flyBack = (x, h, o = {}) => lift(stumbleBack(x, o), -h);
  const crouchSt = (x) => kneelSt(x, { lean: 0.95, head: -0.35, hands: () => [[x + 70, FLOOR - 14], [x + 52, FLOOR - 14]] });
  const flexSt = (x, t) => standSt(x, { lean: -0.04, head: -0.28, hands: (y) => [[x + 46, y - 150 + 4 * Math.sin(t * 20)], [x - 26, y - 146]], dy: 0 });

  // ---------- os 4 cenários ----------
  // MOTIVAÇÃO: esteira na academia (coordenadas do ginásio)
  const MX = 600, BELTY = FLOOR - 36, TM0 = 370, TM1 = 800, CONX = 790, CONY = FLOOR - 250;
  const onBelt = (st) => lift(st, -34);
  const integ = (K, t) => { let p = 0; for (let i = 0; i < K.length; i++) { const a = K[i][0], b = i + 1 < K.length ? K[i + 1][0] : 1e9; if (t <= a) break; p += K[i][1] * (Math.min(t, b) - a); } return p; };
  const BELTV = [[0, 600], [MFLING, 950], [MLAND1, 700], [MFAST, 1150], [MLAND2, 700]];
  const beltPos = (t) => (t >= RESET ? 600 * (t - DUR) : integ(BELTV, t));
  const motCapa = (t) => onBelt(runSt(MX, TAU * 70 * t / DUR, { lean: 0.3 }));
  // DISCIPLINA: pista de atletismo (sempre o mesmo passo)
  const DX0 = 300, DV = 330;
  const disX = (t) => DX0 + DV * (t >= RESET ? t - DUR : t);
  // EGO: rua com vitrine
  const EX0 = 400, EV = 420, EWX = 400 + 420 * 7.7 + 86;
  const EGX = [[0, EX0, 'l'], [ESTOP, EX0 + EV * ESTOP, 'l'], [ESTOP + 0.4, EWX, 'o'], [EGO2, EWX, 's'], [EGO2 + 0.7, EWX + 200, 'i'], [13, EWX + 200 + 3.9 * 420, 'l'], [DUR, EWX + 200 + 3.9 * 420, 's']];
  const egoTX = (t) => (t >= RESET ? EX0 + EV * (t - DUR) : curve(EGX, t));
  // OBSESSÃO: a ladeira (coordenadas da ladeira; é também o lugar da prova)
  const POSTS = [640, 1540, 2440, 3400, 4300, 5000, 5740, 6500, 7300, 8100];
  const XS = 2500, POSTR = 5740, FINX = XS + 4300;
  const postPt = (px, h) => [px + h * Math.sin(SLOPE), FLOOR - h * Math.cos(SLOPE)];   // ponto do poste a uma altura h (o poste fica em pé na tela)
  const OTX = [[0, 430, 'l'], [OFALL1, 475, 'l'], [OFALL1 + 0.3, 470, 'o'], [OUP, 470, 's'], [OUP + 0.3, 560, 'i'], [OFALL2, 2230, 'l'], [OFALL2 + 0.3, 2290, 'o'], [DUR, 2290, 's']];
  const obsTX = (t) => (t >= RESET ? 430 + 150 * (t - DUR) : curve(OTX, t));

  // ---------- corrida: posição de cada um (tempo do mundo) ----------
  const RMX = [[0, XS + 160, 's'], [RACE0, XS + 160, 's'], [RACE0 + 0.4, XS + 250, 'i'], [MCHEER2, XS + 900, 'l'], [EELB, XS + 1010, 'o'], [MFALL + 0.75, XS + 820, 'o'], [DUR, XS + 820, 's']];
  const REX = [[0, XS, 's'], [RACE0, XS, 's'], [RACE0 + 0.4, XS + 120, 'i'], [EELB, XS + 1000, 'l'], [DPASS, XS + 1740, 'l'], [ETRIP, XS + 2037, 'l'], [OPASS, XS + 2607, 'l'],
    [EPUSH, XS + 2960, 'l'], [OFALL3, XS + 3080, 'l'], [ELOOK, XS + 3500, 'o'], [ETURN, XS + 3580, 'l'], [OPASS2, XS + 3690, 'i'], [FIN, XS + 4130, 'l'], [EKNEE, XS + 4250, 'o'], [DUR, XS + 4250, 's']];
  const RDX = [[0, XS - 110, 's'], [RACE0, XS - 110, 's'], [RACE0 + 0.5, XS - 20, 'i'], [DPASS, XS + 1740, 'l'], [ETRIP, XS + 2109, 'l'], [DFALL + 0.4, XS + 2230, 'o'], [DUR, XS + 2230, 's']];
  const ROX = [[0, XS - 250, 's'], [RACE0, XS - 250, 's'], [13.0, XS - 170, 'i'], [OPASS, XS + 2620, 'l'], [EPUSH, XS + 3003, 'l'], [OFALL3 + 0.25, XS + 3080, 'o'], [BOOM, XS + 3080, 's'],
    [BOOM + 0.3, XS + 3260, 'o'], [OPASS2, XS + 3700, 'l'], [FIN, FINX, 'l'], [FIN + 0.6, FINX + 130, 'o'], [DUR, FINX + 130, 's']];
  const MINX = [[0, FINX - 900, 's'], [MIN, FINX - 900, 's'], [MIN + 1.0, FINX - 400, 'o'], [DUR, FINX - 400, 's']];
  const DINX = [[0, FINX - 900, 's'], [DIN, FINX - 900, 's'], [DIN + 1.3, FINX - 260, 'o'], [DUR, FINX - 260, 's']];

  // ---------- estados ----------
  const rigOf = (k, t) => rigW(stateOf[k](t));
  const stateOf = {
    mot: (t) => {
      if (isRace(t)) {
        if (t >= MIN) return hl(seqSt([
          [MIN, (tt) => { const x = curve(MINX, tt); return runSt(x, phD(x, 280), { lean: 0.35 }); }],
          [MIN + 1.0, (tt) => bounceSt(curve(MINX, tt), 1, tt), 0.25],
        ], t));
        return hl(seqSt([
          [0, (tt) => crouchSt(XS + 160)],
          [RACE0, (tt) => { const x = curve(RMX, tt); return runSt(x, phD(x, 300), { lean: 0.45, amp: 1.1 }); }, 0.15],
          [MCHEER2, (tt) => { const x = curve(RMX, tt); return cheerRun(x, phD(x, 200)); }, 0.2],
          [EELB + 0.05, (tt) => { const x = curve(RMX, tt); return flyBack(x, 20 * Math.sin(Math.PI * seg(tt, EELB, MFALL + 0.2))); }, 0.1],
          [MFALL + 0.2, (tt) => floorSit(curve(RMX, tt), { lean: -0.9, head: 0.4 }), 0.15, easeIn],
          [MFALL + 0.85, (tt) => floorSit(curve(RMX, tt), { lean: 0.3, head: 0.5 + 0.05 * breathe(tt), hands: (y) => [[XS + 880, FLOOR - 40], [XS + 860, FLOOR - 50]] }), 0.4],
        ], t), t < MFALL ? 1 : 0.5);
      }
      if (t >= RESET) return motCapa(t);
      return seqSt([
        [0, motCapa],
        [MFLING, (tt) => { const u = seg(tt, MFLING, MLAND1); return flyBack(lerp(MX, 390, easeOut(u)), 34 * (1 - u) + 90 * Math.sin(Math.PI * u)); }, 0.1],
        [MLAND1, (tt) => floorSit(370, { lean: -0.5, head: 0.35 }), 0.1, easeIn],
        [MSTAND, (tt) => { const x = lerp(390, MX, smooth(seg(tt, MSTAND, 3.45))); return lift(walkSt(x, phD(x, 150), { lean: 0.15 }), -34 * smooth(seg(tt, 3.2, 3.45))); }, 0.3],
        [MPRESS, (tt) => onBelt(standSt(MX, { lean: 0.32, head: -0.2, hands: (y) => [[CONX - 70, CONY + 70 + 6 * Math.sin(tt * 40)], [MX + 40, y - 70]] })), 0.12],
        [MFAST, (tt) => onBelt(runSt(MX, TAU * 4.3 * tt, { lean: 0.42, amp: 1.15 })), 0.12],
        [MCHEER, (tt) => { const x = MX - 70 * seg(tt, MCHEER, MFLING2); return onBelt(cheerRun(x, TAU * 4.3 * tt, { amp: 0.9 })); }, 0.15],
        [MFLING2, (tt) => { const u = seg(tt, MFLING2, MLAND2); return flyBack(lerp(MX - 70, 360, easeOut(u)), 34 * (1 - u) + 110 * Math.sin(Math.PI * u)); }, 0.08],
        [MLAND2, (tt) => floorSit(340, { lean: -1.1, head: 0.5 }), 0.1, easeIn],
        [6.3, (tt) => floorSit(340, { lean: 0.3, head: 0.55 + 0.05 * breathe(tt), hands: (y) => [[400, FLOOR - 40], [380, FLOOR - 50]] }), 0.6],
      ], t);
    },
    dis: (t) => {
      if (isRace(t)) {
        if (t >= DIN) return hl(seqSt([
          [DIN, (tt) => { const x = curve(DINX, tt); return runSt(x, phD(x, 300), { lean: 0.32 }); }],
          [DIN + 1.3, (tt) => clapSt(curve(DINX, tt), 1, tt), 0.3],
        ], t));
        const E = () => rigOf('ego', t);
        return hl(seqSt([
          [0, (tt) => crouchSt(XS - 110)],
          [RACE0, (tt) => { const x = curve(RDX, tt); return runSt(x, phD(x, 300), { lean: 0.4 }); }, 0.2],
          [ETRIP + 0.05, (tt) => stumbleFwd(curve(RDX, tt)), 0.15],
          [DFALL, (tt) => proneSt(curve(RDX, tt), { head: -0.5 }), 0.2, easeIn],
          [19.6, (tt) => floorSit(curve(RDX, tt), { lean: 0.1, head: 0.2, hands: (y) => [[XS + 2330, FLOOR - 70], [XS + 2300, FLOOR - 60]] }), 0.5],
        ], t), t < DFALL ? 1 : 0.5);
      }
      const x = disX(t);
      if (t >= DWATCH && t < DWATCH + 0.8 && t < RESET) { const k = span(t, DWATCH, DWATCH + 0.15, DWATCH + 0.6, DWATCH + 0.8);
        const st = runSt(x, phD(x, 290), { lean: 0.3 }); st.hands = [P2(st.hands[0], [x + 70, st.hipY - 150], k), st.hands[1]]; st.head = lerp(st.head, 0.25, k); return st; }
      return runSt(x, phD(x, 290), { lean: 0.3 });
    },
    ego: (t) => {
      if (isRace(t)) {
        const O = rigOf('obs', t), M = rigOf('mot', t), Dd = rigOf('dis', t);
        return hl(seqSt([
          [0, (tt) => crouchSt(XS)],
          [RACE0, (tt) => { const x = curve(REX, tt); return runSt(x, phD(x, 310), { lean: 0.42 }); }, 0.15],
          [EELB - 0.15, (tt) => { const x = curve(REX, tt); return runSt(x, phD(x, 310), { lean: 0.3, hands: (y, h) => [[M.sh[0] - 10, M.sh[1] + 10], h[1]] }); }, 0.1],
          [EELB + 0.2, (tt) => { const x = curve(REX, tt); return runSt(x, phD(x, 310), { lean: 0.42 }); }, 0.2],
          [ETRIP - 0.2, (tt) => { const x = curve(REX, tt); return runSt(x, phD(x, 310), { lean: 0.2, hands: (y, h) => [[Dd.sh[0] - 6, Dd.sh[1] + 12], h[1]] }); }, 0.12],
          [ETRIP + 0.25, (tt) => { const x = curve(REX, tt); return runSt(x, phD(x, 310), { lean: 0.42 }); }, 0.2],
          [EPUSH - 0.2, (tt) => { const x = curve(REX, tt); return runSt(x, phD(x, 310), { lean: 0.35, hands: (y, h) => [[O.sh[0] - 14, O.sh[1] + 16], [O.sh[0] - 24, O.sh[1] + 30]] }); }, 0.12],
          [EPUSH + 0.25, (tt) => { const x = curve(REX, tt); return runSt(x, phD(x, 310), { lean: 0.42 }); }, 0.2],
          [ELOOK, (tt) => { const x = curve(REX, tt); return walkSt(x, phD(x, 200), { face: -1, lean: -0.05, head: -0.25, hands: (y) => [[x + 60, y - 120 + 8 * Math.sin(tt * 6)], [x - 50, y - 125]] }); }, 0.35],
          [ETURN, (tt) => { const x = curve(REX, tt); return runSt(x, phD(x, 310), { lean: 0.45 }); }, 0.15],
          [FIN, (tt) => { const x = curve(REX, tt); return walkSt(x, phD(x, 200), { lean: 0.5, head: 0.3 }); }, 0.3],
          [EKNEE, (tt) => kneelSt(curve(REX, tt), { lean: 0.55, head: 0.55 + 0.04 * breathe(tt), hands: () => [[XS + 4320, FLOOR - 70], [XS + 4300, FLOOR - 60]] }), 0.3, easeIn],
        ], t), t < EKNEE ? 1 : 0.4);
      }
      const x = egoTX(t);
      if (t >= RESET) return runSt(x, phD(x, 300), { lean: 0.36 });
      return seqSt([
        [0, (tt) => { const xx = egoTX(tt); return runSt(xx, phD(xx, 300), { lean: 0.36 }); }],
        [ESTOP + 0.3, (tt) => flexSt(EWX, tt), 0.25],
        [EHAIR, (tt) => standSt(EWX, { lean: -0.02, head: -0.2 + 0.08 * Math.sin(tt * 3), hands: (y) => [[EWX + 18, y - 228], [EWX + 30, y + 40]] }), 0.25],
        [EGO2, (tt) => { const xx = egoTX(tt); return runSt(xx, phD(xx, 300), { lean: 0.36 }); }, 0.25],
      ], t);
    },
    obs: (t) => {
      if (isRace(t)) {
        const post = (h) => postPt(POSTR, h);
        return seqSt([
          [0, (tt) => hl(crouchSt(XS - 250))],
          [RACE0, (tt) => { const x = curve(ROX, tt); return hl(runSt(x, phD(x, 300), { lean: 0.4 })); }, 0.2],
          [EPUSH + 0.05, (tt) => hl(stumbleFwd(curve(ROX, tt)), 0.5), 0.12],
          [OFALL3, (tt) => proneSt(curve(ROX, tt), { head: -0.4 }), 0.15, easeIn],
          [OTRY, (tt) => { const k = Math.sin(Math.PI * seg(tt, OTRY, SINK)); const st = proneSt(XS + 3080, { head: -0.4 - 0.3 * k, lift: 0 }); st.hipY -= 40 * k; st.lean -= 0.25 * k; return st; }, 0.2],
          [SINK, (tt) => proneSt(XS + 3080, { head: -0.15 + 0.03 * Math.sin(tt * 9), reach: 10 * smooth(seg(tt, 22.7, SAVE)), lift: 60 * smooth(seg(tt, 22.85, SAVE)) }), 0.2, easeIn],
          [SAVE, (tt) => { const st = proneSt(XS + 3080, { head: -0.6 }); st.hands[0] = post(70); return st; }, 0.1],   // agarra o poste
          [BOOM, (tt) => { const x = curve(ROX, tt); return hl(standSt(x, { lean: 0.35, head: -0.3, hands: () => [post(150 + 40 * seg(tt, BOOM, BOOM + 0.3)), [x + 40, FLOOR - 220]] })); }, 0.14],
          [BOOM + 0.3, (tt) => { const x = curve(ROX, tt); return hl(runSt(x, phD(x, 320), { lean: 0.48, amp: 1.15 })); }, 0.15],
          [FIN, (tt) => { const x = curve(ROX, tt); return hl(armsUp(x, 1, { pump: 22 * Math.sin(TAU * tt / 0.45) })); }, 0.2],
          [FIN + 1.4, (tt) => hl(armsUp(FINX + 130, 1, { dy: -10 * hop(tt), pump: 14 * Math.sin(TAU * tt / 0.6) })), 0.4],
        ], t);
      }
      const post = (px, h) => postPt(px, h), x = obsTX(t);
      const capa = (tt) => { const xx = obsTX(tt), j = jitOf(tt, 1.3); return hl(runSt(xx, phD(xx, 230), { lean: 0.5 + 0.01 * j, head: -0.25, amp: 0.85 })); };
      if (t >= RESET) return capa(t);
      return seqSt([
        [0, capa],
        [OFALL1, (tt) => hl(stumbleFwd(obsTX(tt)), 0.5), 0.1],
        [OFALL1 + 0.2, (tt) => proneSt(470, { head: -0.5, reach: 20 * smooth(seg(tt, 0.8, OPOST1)), lift: 50 * smooth(seg(tt, 0.9, OPOST1)) }), 0.15, easeIn],
        [OPOST1, (tt) => { const st = proneSt(470, { head: -0.7 }); st.hands[0] = post(640, 60); return st; }, 0.15],
        [1.45, (tt) => hl(kneelSt(500, { lean: 0.4, head: -0.4, hands: () => [post(640, 160), post(640, 120)] })), 0.2],
        [1.7, (tt) => hl(standSt(520, { lean: 0.3, head: -0.4, hands: () => [post(640, 240), [560, FLOOR - 200]] })), 0.18],
        [OUP, (tt) => { const xx = obsTX(tt); return hl(runSt(xx, phD(xx, 260), { lean: 0.45, amp: 1.1 })); }, 0.15],
        [OFALL2, (tt) => hl(stumbleFwd(obsTX(tt)), 0.5), 0.1],
        [OFALL2 + 0.2, (tt) => proneSt(2290, { head: -0.5 + 0.05 * Math.sin(tt * 9) }), 0.15, easeIn],
        [OPOST2, (tt) => { const st = proneSt(2290, { head: -0.7 }); st.hands[0] = post(2440, 60); return st; }, 0.15],
        [11.05, (tt) => hl(kneelSt(2330, { lean: 0.4, head: -0.4, hands: () => [post(2440, 160), post(2440, 120)] })), 0.2],
        [OUP2, (tt) => hl(standSt(2370, { lean: 0.15, head: -0.45 + 0.04 * breathe(tt), hands: () => [post(2440, 230), [2400, FLOOR - 200]] })), 0.25],
      ], t);
    },
  };
  const statesAt = (w) => { const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](w); R[k] = rigP(S[k]); } return { S, R }; };
  const hipW = (k, w) => { const st = stateOf[k](w); return toWorld(st, [st.x, st.hipY]); };

  // ---------- câmera ----------
  // grade: cada quadro tem a sua câmera, que segue o seu personagem; o quadro em foco fica aceso e um pouco mais perto
  const PAN = { mot: [0, 0], dis: [540, 0], ego: [0, 960], obs: [540, 960] }, PW = 540, PH = 960;
  const FOC = [[0, 'obs'], [MFLING - 0.2, 'mot'], [5.6, 'dis'], [7.45, 'ego'], [9.85, 'obs']];
  const focusOf = (k, t) => { if (t >= RESET || t >= ZOOM0) return k === 'obs' ? 1 : 0;
    let f = 0; for (let i = 0; i < FOC.length; i++) { const [a, kk] = FOC[i], b = i + 1 < FOC.length ? FOC[i + 1][0] : 1e9; if (kk !== k) continue; f = Math.max(f, smooth(seg(t, a - 0.15, a + 0.15)) * (1 - smooth(seg(t, b - 0.15, b + 0.15)))); }
    if (k === 'obs' && t < 0.15) f = 1; return f; };
  function panelCam(k, t) {
    const f = focusOf(k, t), z = 1 + 0.1 * f;
    if (k === 'mot') return { cx: 530, cy: FLOOR - 190, s: 0.93 * z, r: -0.02, fx: 1 };
    if (k === 'dis') { const x = disX(t); return { cx: x + 70, cy: FLOOR - 185, s: 0.98 * z, r: 0.02, fx: 1 }; }
    if (k === 'ego') { const x = t < RESET ? egoTX(t) : egoTX(t); return { cx: x + 60, cy: FLOOR - 190, s: 0.98 * z, r: -0.015, fx: 1 }; }
    const h = hipW('obs', t); return { cx: h[0] + 50, cy: h[1] - 40, s: 0.98 * z, r: 0.0, fx: 1 };
  }
  // corrida (tela cheia, coordenadas da ladeira)
  const fol = (k, o) => Object.assign({ s: 1.5, r: 0, fx: 1, fol: k, dx: 60, dy: -60 }, o);
  const SH = [
    [ZOOM1, { cx: XS - 40, cy: FLOOR - 200, s: 1.2, r: 0.0, fx: 1 }, 0],                // o raio: dia da prova, os 4 na largada
    [RACE0 - 0.1, { cx: XS - 50, cy: FLOOR - 120, s: 1.75, r: 0.04, fx: 1 }, 0.22],       // largada
    [12.85, fol('mot', { s: 1.35, r: -0.03, dx: -60, dy: -90 }), 0.35],                    // a Motivação dispara
    [13.65, fol('ego', { s: 1.3, r: 0.02, dx: 170, dy: -90 }), 0.35],                      // o Ego vem atrás
    [14.15, fol('mot', { s: 1.9, r: -0.04, dx: 10, dy: -110 }), 0.25],                     // comemora antes da hora
    [EELB - 0.12, { cx: XS + 990, cy: FLOOR - 170, s: 1.6, r: 0.05, fx: 1 }, 0.15],       // a cotovelada
    [15.3, fol('mot', { s: 1.55, r: -0.02, dx: 40, dy: -70 }), 0.3],                       // rola ladeira abaixo
    [15.95, fol('dis', { s: 1.45, r: 0.03, dx: 130, dy: -90 }), 0.4],                      // a Disciplina no mesmo passo
    [16.7, fol('dis', { s: 1.3, r: -0.02, dx: 40, dy: -90 }), 0.35],                       // passa o Ego
    [17.65, fol('ego', { s: 1.95, r: 0.04, dx: 40, dy: -110 }), 0.25],                     // a puxada na camiseta
    [18.25, { cx: XS + 2190, cy: FLOOR - 150, s: 1.5, r: -0.03, fx: 1 }, 0.25],           // a Disciplina cai
    [18.85, fol('obs', { s: 1.4, r: 0.02, dx: 170, dy: -90 }), 0.35],                      // a Obsessão vem
    [19.55, fol('obs', { s: 1.75, r: -0.03, dx: 20, dy: -100 }), 0.3],                     // passa o Ego
    [20.55, fol('ego', { s: 1.5, r: 0.04, dx: 70, dy: -90 }), 0.25],                       // o empurrão
    [21.2, { cx: XS + 3160, cy: FLOOR - 140, s: 1.65, r: -0.03, fx: 1 }, 0.2],            // ela cai do lado do poste
    [21.95, { cx: XS + 3320, cy: FLOOR - 230, s: 1.0, r: 0.0, fx: 1 }, 0.5],              // silêncio: o Ego se vira e se exibe
    [22.55, { cx: XS + 3150, cy: FLOOR - 90, s: 2.3, r: 0.03, fx: 1 }, 0.4],              // o rosto no chão
    [rt(22.9), { cx: POSTR - 10, cy: FLOOR - 70, s: 3.2, r: -0.04, fx: 1 }, 0.3],         // câmera lenta: a mão no poste
    [rt(SAVE) + 0.12, { cx: XS + 3140, cy: FLOOR - 70, s: 3.3, r: 0.04, fx: 1 }, 0.2],   // o rosto
    [rt(BOOM) - 0.02, { cx: XS + 3260, cy: FLOOR - 230, s: 1.4, r: -0.05, fx: 1 }, 0.18], // ela explode pelo poste
    [24.3, fol('obs', { s: 1.35, r: 0.02, dx: 180, dy: -90 }), 0.3],                       // a arrancada
    [OPASS2 - 0.2, fol('obs', { s: 1.85, r: -0.03, dx: 0, dy: -100 }), 0.25],              // passa o Ego
    [25.35, { cx: FINX - 120, cy: FLOOR - 200, s: 1.3, r: 0.02, fx: 1 }, 0.35],           // a chegada
    [26.55, { cx: FINX + 110, cy: FLOOR - 250, s: 1.95, r: -0.03, fx: 1 }, 0.3],          // braços para cima
    [27.45, { cx: FINX - 180, cy: FLOOR - 220, s: 1.05, r: 0.0, fx: 1 }, 0.45],           // as outras chegam
    [28.75, { cx: FINX - 300, cy: FLOOR - 200, s: 1.6, r: 0.03, fx: 1 }, 0.4],            // a Motivação pula, a Disciplina aplaude
    [29.9, { cx: FINX + 110, cy: FLOOR - 240, s: 1.85, r: -0.02, fx: 1 }, 0.4],           // o vermelho some
    [UP0, { cx: FINX - 140, cy: FLOOR + 15, s: 0.92, r: 0, fx: 1 }, 0.45],                // durante o teclado: os 4 inteiros
  ];
  const lerpCam = (A, B, e) => ({ cx: lerp(A.cx, B.cx, e), cy: lerp(A.cy, B.cy, e), s: Math.exp(lerp(Math.log(A.s), Math.log(B.s), e)), r: lerp(A.r, B.r, e), fx: 1 });
  function heldCam(i, t) {
    const [t0, F] = SH[i], t1 = i < SH.length - 1 ? SH[i + 1][0] : DUR, last = i === SH.length - 1, u = last ? 0 : (t - t0) / (t1 - t0);
    let cx = F.cx, cy = F.cy; if (F.fol) { const h = hipW(F.fol, wt(t)); cx = h[0] + F.dx; cy = h[1] + F.dy; }
    return { cx, cy, s: F.s * (1 + 0.05 * u), r: F.r * (1 - 0.25 * u), fx: 1 };
  }
  function camRace(t) {
    let i = 0; while (i < SH.length - 1 && t >= SH[i + 1][0]) i++;
    const [t0, , d] = SH[i], G = heldCam(i, t);
    if (i > 0 && d > 0) { const u = seg(t, t0, t0 + d); if (u < 1) return lerpCam(heldCam(i - 1, t), G, easeInOut(u)); }
    return G;
  }
  function shake(t) {
    let ox = 0, oy = 0, k = 1;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const e = a * Math.exp(-dd * 9); ox += 15 * e * Math.sin(dd * 70); oy += 12 * e * Math.cos(dd * 83); k *= 1 + 0.03 * a * Math.exp(-dd * 10); } }
    return { ox, oy, k };
  }
  // matriz: câmera C (com r da ladeira se hill), centro da tela (X, Y), e o zoom da grade G
  function matOf(C, X, Y, G, hill, Z) {
    const s = C.s * Z.k, r = C.r - (hill ? SLOPE : 0), a = s * Math.cos(r), b = s * Math.sin(r);
    const e = X + Z.ox - (a * C.cx - b * C.cy), f = Y + Z.oy - (b * C.cx + a * C.cy);
    return [a * G.s, b * G.s, -b * G.s, a * G.s, e * G.s + G.tx, f * G.s + G.ty];
  }
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];
  const gridG = (t) => { const e = t < ZOOM0 || t >= RESET ? 0 : easeInOut(seg(t, ZOOM0, ZOOM1)); return { s: 1 + e, tx: -1080 * e, ty: -1920 * e }; };

  // ---------- cenários ----------
  const RAIN = (() => { const r = mulberry32(91), o = []; for (let i = 0; i < 110; i++) o.push([r(), r(), 0.6 + r()]); return o; })();
  function drawRain(c, t, x0, y0, w, h, n, a = 0.3) {   // chuva em coordenadas de tela, periódica em DUR
    c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip(); c.strokeStyle = `rgba(220,222,230,${a})`; c.lineWidth = 2;
    for (let i = 0; i < n; i++) { const [p, q, sp] = RAIN[i % RAIN.length], y = y0 + ((q + (t / DUR) * Math.round(26 * sp)) % 1) * (h + 80) - 40, x = x0 + ((p + i * 0.137) % 1) * w;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 7, y + 30); c.stroke(); }
    c.restore();
  }
  const gray = (v) => `rgb(${v},${v},${Math.round(v * 1.06)})`;
  function glow(c, x, y, r, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(246,242,230,${a})`); g.addColorStop(0.35, `rgba(246,242,230,${a * 0.3})`); g.addColorStop(1, 'rgba(246,242,230,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  // academia
  function drawGym(c, t) {
    c.fillStyle = gray(30); c.fillRect(-600, FLOOR - 1400, 2400, 1400);
    c.fillStyle = gray(14); c.fillRect(-600, FLOOR - 640, 2400, 330);   // janelão com a cidade na chuva
    c.fillStyle = 'rgba(8,9,12,0.95)'; for (const [x, w, h] of [[-100, 120, 180], [60, 90, 260], [190, 140, 150], [380, 100, 230], [520, 160, 120], [730, 90, 280], [860, 130, 170], [1040, 120, 210]]) c.fillRect(x, FLOOR - 310 - h, w, h);
    c.fillStyle = 'rgba(230,226,210,0.35)'; for (let i = 0; i < 26; i++) { const r = mulberry32(300 + i); c.fillRect(-100 + r() * 1300, FLOOR - 560 + r() * 230, 6, 8); }
    drawRainWorld(c, t, -600, FLOOR - 640, 2400, 330);
    c.fillStyle = gray(10); for (let x = -600; x < 1800; x += 300) c.fillRect(x, FLOOR - 650, 18, 350);
    c.fillStyle = gray(22); c.fillRect(-600, FLOOR - 310, 2400, 310);
    glow(c, 560, FLOOR - 900, 700, 0.12);   // luz do teto
    c.fillStyle = gray(42); c.fillRect(-600, FLOOR, 2400, 900);
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; for (const y of [FLOOR + 50, FLOOR + 130, FLOOR + 260]) { c.beginPath(); c.moveTo(-600, y); c.lineTo(1800, y); c.stroke(); }
    // halteres no fundo
    c.fillStyle = OUT; c.fillRect(90, FLOOR - 160, 200, 12); c.fillRect(100, FLOOR - 160, 10, 160); c.fillRect(270, FLOOR - 160, 10, 160);
    for (let i = 0; i < 4; i++) { disc(c, [120 + i * 46, FLOOR - 176], 16, gray(70)); }
    // esteira
    const bp = beltPos(t) % 64;
    c.fillStyle = OUT; c.fillRect(TM0 - 10, BELTY - 8, TM1 - TM0 + 20, 46); c.fillStyle = gray(60); c.fillRect(TM0, BELTY + 6, TM1 - TM0, 26);
    c.fillStyle = gray(24); c.fillRect(TM0, BELTY - 2, TM1 - TM0, 10);
    c.fillStyle = gray(90); for (let x = TM0 - 64 + (64 - bp); x < TM1; x += 64) if (x > TM0) c.fillRect(x, BELTY - 2, 10, 8);
    strokePts(c, [[CONX, BELTY], [CONX - 30, CONY]], 16, OUT); strokePts(c, [[CONX, BELTY], [CONX - 30, CONY]], 9, gray(80));
    c.fillStyle = OUT; c.save(); c.translate(CONX - 40, CONY); c.rotate(-0.35); c.fillRect(-70, -24, 110, 46); c.fillStyle = gray(70); c.fillRect(-64, -18, 98, 34);
    const blink = (t > MPRESS - 0.05 && t < MLAND2) ? 1 : 0.4 + 0.3 * (Math.sin(t * 9) > 0); c.fillStyle = `rgba(240,238,230,${blink})`; c.fillRect(-50, -8, 16, 12); c.fillRect(-26, -8, 16, 12); c.restore();
    strokePts(c, [[CONX - 40, CONY + 40], [TM0 + 210, CONY + 70]], 12, OUT); strokePts(c, [[CONX - 40, CONY + 40], [TM0 + 210, CONY + 70]], 6, gray(80));   // corrimão
  }
  function drawRainWorld(c, t, x0, y0, w, h) {
    c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip(); c.strokeStyle = 'rgba(220,222,230,0.22)'; c.lineWidth = 2;
    for (let i = 0; i < 70; i++) { const [p, q, sp] = RAIN[i], y = y0 + ((q + (t / DUR) * Math.round(30 * sp)) % 1) * (h + 60) - 30, x = x0 + p * w; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 4, y + 22); c.stroke(); }
    c.restore();
  }
  // pista de atletismo
  function drawTrack(c, t, cx) {
    const sky = c.createLinearGradient(0, FLOOR - 1200, 0, FLOOR); sky.addColorStop(0, '#07080b'); sky.addColorStop(1, '#1a1b20'); c.fillStyle = sky; c.fillRect(cx - 1200, FLOOR - 1400, 2400, 1400);
    // arquibancada
    c.fillStyle = gray(16); c.beginPath(); c.moveTo(cx - 1200, FLOOR - 120); c.lineTo(cx + 1200, FLOOR - 120); c.lineTo(cx + 1200, FLOOR - 330); c.lineTo(cx - 1200, FLOOR - 330); c.fill();
    c.strokeStyle = gray(26); c.lineWidth = 4; for (let y = FLOOR - 320; y < FLOOR - 120; y += 34) { c.beginPath(); c.moveTo(cx - 1200, y); c.lineTo(cx + 1200, y); c.stroke(); }
    // torres de luz a cada 1300
    for (let k = Math.floor((cx - 1300) / 1300); k <= Math.floor((cx + 1300) / 1300); k++) { const x = k * 1300 + 200;
      c.fillStyle = OUT; c.fillRect(x - 9, FLOOR - 980, 18, 860); c.fillStyle = gray(200); c.fillRect(x - 70, FLOOR - 1010, 140, 50); c.fillStyle = 'rgb(250,248,240)'; for (let i = 0; i < 4; i++) c.fillRect(x - 62 + i * 33, FLOOR - 1002, 26, 34);
      c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, FLOOR - 985, 520, 0.28); c.restore(); }
    c.fillStyle = gray(70); c.fillRect(cx - 1200, FLOOR - 120, 2400, 120);   // grama/alambrado baixo
    c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 3; for (let x = Math.floor((cx - 1200) / 40) * 40; x < cx + 1200; x += 40) { c.beginPath(); c.moveTo(x, FLOOR - 120); c.lineTo(x + 40, FLOOR - 40); c.stroke(); }
    c.fillStyle = OUT; c.fillRect(cx - 1200, FLOOR - 126, 2400, 8);
    c.fillStyle = gray(52); c.fillRect(cx - 1200, FLOOR, 2400, 900);   // pista
    c.fillStyle = 'rgba(240,238,232,0.55)'; for (const y of [FLOOR + 6, FLOOR + 70, FLOOR + 170, FLOOR + 330]) c.fillRect(cx - 1200, y, 2400, 6);
    for (let x = Math.floor((cx - 1200) / 500) * 500; x < cx + 1200; x += 500) { c.fillStyle = 'rgba(240,238,232,0.5)'; c.fillRect(x, FLOOR + 12, 8, 58); }
  }
  // rua com vitrine
  function drawStreet(c, t, cx, S, R) {
    c.fillStyle = '#08090c'; c.fillRect(cx - 1200, FLOOR - 1400, 2400, 1400);
    for (let k = Math.floor((cx - 1300) / 620); k <= Math.floor((cx + 1300) / 620); k++) { const x = k * 620, r = mulberry32(500 + k), h = 700 + 260 * r();
      c.fillStyle = gray(18 + Math.round(8 * r())); c.fillRect(x, FLOOR - h, 600, h);
      c.fillStyle = 'rgba(200,198,186,0.18)'; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) if (r() > 0.35) c.fillRect(x + 40 + i * 140, FLOOR - h + 60 + j * 170, 70, 100); }
    // a vitrine iluminada (onde o Ego para)
    const vx0 = EWX - 260, vx1 = EWX + 240, vy0 = FLOOR - 470, vy1 = FLOOR - 70;
    c.fillStyle = OUT; c.fillRect(vx0 - 16, vy0 - 16, vx1 - vx0 + 32, vy1 - vy0 + 32);
    const g = c.createLinearGradient(0, vy0, 0, vy1); g.addColorStop(0, 'rgb(170,170,168)'); g.addColorStop(1, 'rgb(110,110,112)'); c.fillStyle = g; c.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
    c.fillStyle = 'rgba(60,60,64,0.6)'; for (const [x, h] of [[vx0 + 60, 200], [vx0 + 210, 260], [vx0 + 360, 180]]) { c.fillRect(x, vy1 - h, 70, h); disc(c, [x + 35, vy1 - h - 30], 30, 'rgba(60,60,64,0.6)'); }   // manequins
    if (S && R) { c.save(); c.beginPath(); c.rect(vx0, vy0, vx1 - vx0, vy1 - vy0); c.clip(); c.globalAlpha = 0.3; c.translate(0, -26); drawSide(c, R, 0.55, {}); c.restore(); }   // reflexo do Ego
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.beginPath(); c.moveTo(vx0 + 40, vy0); c.lineTo(vx0 + 120, vy0); c.lineTo(vx0 + 20, vy1); c.lineTo(vx0 - 60 + 60, vy1); c.fill();
    c.save(); c.globalCompositeOperation = 'lighter'; glow(c, (vx0 + vx1) / 2, FLOOR - 200, 600, 0.16); c.restore();
    // postes da rua
    for (let k = Math.floor((cx - 1300) / 900); k <= Math.floor((cx + 1300) / 900); k++) { const x = k * 900 + 450; c.fillStyle = OUT; c.fillRect(x - 7, FLOOR - 620, 14, 620); c.fillRect(x - 7, FLOOR - 620, 90, 12);
      disc(c, [x + 80, FLOOR - 600], 12, 'rgb(250,248,240)'); c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x + 80, FLOOR - 600, 380, 0.22); c.restore(); }
    c.fillStyle = gray(36); c.fillRect(cx - 1200, FLOOR, 2400, 900);   // calçada molhada
    c.fillStyle = gray(56); c.fillRect(cx - 1200, FLOOR, 2400, 10);
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; for (let x = Math.floor((cx - 1200) / 160) * 160; x < cx + 1200; x += 160) { c.beginPath(); c.moveTo(x, FLOOR + 10); c.lineTo(x - 60, FLOOR + 300); c.stroke(); }
    c.fillStyle = 'rgba(190,190,186,0.12)'; c.fillRect(vx0, FLOOR + 14, vx1 - vx0, 60);   // reflexo da vitrine no chão molhado
  }
  // ladeira (casas e postes ficam em pé na tela: giram de volta pela inclinação)
  function upright(c, x, y, f) { c.save(); c.translate(x, y); c.rotate(SLOPE); f(); c.restore(); }
  function drawHill(c, t, cx, race) {
    c.fillStyle = '#07080b'; c.fillRect(cx - 1800, FLOOR - 2200, 3600, 2200);
    upright(c, cx, FLOOR, () => { const g = c.createLinearGradient(0, -1600, 0, 0); g.addColorStop(0, '#06070a'); g.addColorStop(1, '#16171c'); c.fillStyle = g; c.fillRect(-1900, -1800, 3800, 1900); });
    for (let k = Math.floor((cx - 1500) / 300); k <= Math.floor((cx + 1500) / 300); k++) { const x = k * 300, r = mulberry32(900 + k), h = 300 + 240 * r(), w = 260 + 40 * r();
      upright(c, x, FLOOR - 40, () => { c.fillStyle = gray(17 + Math.round(10 * r())); c.fillRect(0, -h, w, h + 120); c.fillStyle = OUT; c.beginPath(); c.moveTo(-14, -h); c.lineTo(w / 2, -h - 70 - 30 * r()); c.lineTo(w + 14, -h); c.fill();
        c.fillStyle = r() > 0.5 ? 'rgba(220,216,200,0.32)' : 'rgba(120,120,120,0.25)'; c.fillRect(40, -h + 60, 60, 70); if (r() > 0.4) c.fillRect(w - 110, -h + 60, 60, 70); c.fillStyle = OUT; c.fillRect(w / 2 - 30, -120, 60, 120); }); }
    // chão (a ladeira)
    c.fillStyle = gray(40); c.fillRect(cx - 1800, FLOOR - 40, 3600, 40);   // calçada do fundo
    c.fillStyle = gray(30); c.fillRect(cx - 1800, FLOOR, 3600, 1600);
    c.fillStyle = gray(58); c.fillRect(cx - 1800, FLOOR - 4, 3600, 8);
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; for (let x = Math.floor((cx - 1800) / 120) * 120; x < cx + 1800; x += 120) { c.beginPath(); c.moveTo(x, FLOOR + 8); c.lineTo(x - 30, FLOOR + 90); c.stroke(); }
    c.fillStyle = 'rgba(240,238,232,0.35)'; for (let x = Math.floor((cx - 1800) / 260) * 260; x < cx + 1800; x += 260) c.fillRect(x, FLOOR + 160, 130, 10);   // faixa do meio da rua
    if (race) {   // largada e chegada
      upright(c, FINX - 30, FLOOR, () => { c.fillStyle = OUT; c.fillRect(-10, -620, 20, 620); c.fillRect(-10, -620, 420, 20); c.fillStyle = gray(210); c.fillRect(30, -600, 340, 90);
        c.fillStyle = OUT; for (let i = 0; i < 8; i++) c.fillRect(42 + i * 41, -596 + (i % 2) * 41, 41, 41); });
    }
    for (const px of POSTS) { if (Math.abs(px - cx) > 1600) continue; const isR = race && px === POSTR;
      upright(c, px, FLOOR, () => { c.fillStyle = OUT; c.fillRect(-9, -620, 18, 625); c.fillRect(-9, -620, 110, 12); c.fillStyle = gray(isR ? 70 : 54); c.fillRect(-5, -610, 10, 612);
        disc(c, [96, -600], 13, 'rgb(250,248,240)'); c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 96, -600, 420, 0.26);
        c.fillStyle = 'rgba(246,242,230,0.06)'; c.beginPath(); c.moveTo(80, -600); c.lineTo(112, -600); c.lineTo(260, 0); c.lineTo(-60, 0); c.fill(); c.restore(); }); }
  }
  function burst(c, t, ti, px, py, n, spd, seed, a = 1) {   // respingos de água/poeira
    const d = t - ti; if (d < 0 || d > 0.9) return;
    c.save(); c.globalAlpha = 0.4 * a * (1 - d / 0.9); const g = c.createRadialGradient(px, py, 0, px, py, 30 + 150 * d); g.addColorStop(0, 'rgba(200,200,204,0.9)'); g.addColorStop(1, 'rgba(200,200,204,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(px, py, 30 + 170 * d, 18 + 60 * d, 0, 0, TAU); c.fill(); c.restore();
    const r = mulberry32(seed); c.fillStyle = '#d8d8dc';
    for (let i = 0; i < n; i++) { const vx = (r() - 0.5) * spd * 2, vy = -spd * (0.6 + r()), x = px + vx * d, y = py + vy * d + 900 * d * d; c.globalAlpha = 0.9 * (1 - d / 0.9); c.beginPath(); c.arc(x, y, 2 + 2.5 * r(), 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  }
  function confetti(c, t) {   // papel picado na chegada
    const d = t - FIN; if (d < 0 || d > 3.5) return; const r = mulberry32(77);
    for (let i = 0; i < 46; i++) { const vx = (r() - 0.3) * 520, vy = -(300 + 520 * r()), x = FINX + 140 + vx * d, y = FLOOR - 560 + vy * d + 420 * d * d, a = r() * TAU + d * (4 + 6 * r());
      if (y > FLOOR + 40) continue; c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = 0.9 * (1 - d / 3.5); c.fillStyle = i % 3 ? '#f2f0ea' : '#b8b8bc'; c.fillRect(-9, -4, 18, 8); c.restore(); }
  }
  const lightOf = (t) => clamp(0.86 + 0.5 * lit(t), 0, 1.3);
  function drawChar(c, k, t, st, R) {
    c.save(); if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, Math.min(1, lightOf(t)), o); c.restore();
    if (k === HERO && pain(t) > 0.05) { const hp = rigW(st).sh; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
  }

  // ---------- nomes ----------
  function drawLabel(c, k, x, y, font, a) {
    if (a < 0.01) return; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a; c.font = `700 ${font}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], x, y); c.fillStyle = k === HERO ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], x, y); c.restore();
  }
  const labelPt = (M, st, R) => { const pts = [R.head, R.armF[2], R.armB[2]].map((p) => toWorld(st, p)), hd = pts[0]; const top = Math.min(hd[1] - 50, ...pts.slice(1).map((p) => p[1] - 18)); return proj(M, [hd[0], top - 12]); };

  // ---------- render ----------
  function renderAt(t) {
    t = ((t % DUR) + DUR) % DUR; t = clamp(t, 0, DUR - 1e-4);
    const w = wt(t), Z = shake(t), { S, R } = statesAt(w);
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.fillStyle = '#060607'; lc.fillRect(0, 0, W, H);
    const c = ctx; let blur = 0; const labs = [];
    if (!isRace(w)) {
      const G = gridG(t);
      for (const k of ['mot', 'dis', 'ego', 'obs']) {
        const [px, py] = PAN[k], C = panelCam(k, w), hill = k === 'obs', M = matOf(C, px + PW / 2, py + PH / 2, G, hill, Z);
        const rx = px * G.s + G.tx, ry = py * G.s + G.ty, rw = PW * G.s, rh = PH * G.s; if (rx > W || ry > H || rx + rw < 0 || ry + rh < 0) continue;
        lc.save(); lc.beginPath(); lc.rect(rx, ry, rw, rh); lc.clip();
        lc.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
        if (k === 'mot') drawGym(lc, w); else if (k === 'dis') drawTrack(lc, w, C.cx); else if (k === 'ego') drawStreet(lc, w, C.cx, S.ego, R.ego); else drawHill(lc, w, C.cx, false);
        drawChar(lc, k, w, S[k], R[k]);
        if (k === 'obs') { burst(lc, w, OFALL1 + 0.2, 520, FLOOR - 10, 10, 220, 21, 0.8); burst(lc, w, OFALL2 + 0.25, 2340, FLOOR - 10, 10, 220, 22, 0.8); burst(lc, w, OUP, 520, FLOOR - 10, 8, 200, 23, 0.6); }
        if (k === 'mot') { burst(lc, w, MLAND1, 400, FLOOR - 10, 8, 200, 24, 0.7); burst(lc, w, MLAND2, 370, FLOOR - 10, 10, 240, 25, 0.8); }
        lc.setTransform(1, 0, 0, 1, 0, 0);
        drawRain(lc, w, rx, ry, rw, rh, k === 'mot' ? 0 : 60, 0.26);
        const f = focusOf(k, w); if (f < 0.999) { lc.fillStyle = `rgba(0,0,0,${(0.5 * (1 - f)).toFixed(3)})`; lc.fillRect(rx, ry, rw, rh); }
        lc.restore();
        const p = labelPt(M, S[k], R[k]), font = Math.round(clamp(13 * C.s * G.s, 20, 34));
        labs.push([k, clamp(p[0], rx + 90, rx + rw - 90), Math.max(p[1], ry + 40), font, (0.45 + 0.55 * f) * (p[1] > ry + 10 && p[1] < ry + rh ? 1 : 0) * (1 - kbDark(t))]);
      }
      lc.fillStyle = '#060607'; const G2 = G; lc.fillRect(540 * G2.s + G2.tx - 4, 0, 8, H); lc.fillRect(0, 960 * G2.s + G2.ty - 4, W, 8);   // divisórias
    } else {
      const C = camRace(t), M = matOf(C, 540, 960, { s: 1, tx: 0, ty: 0 }, true, Z), P = camRace(Math.max(BOLT, t - 1 / 30)), MP = matOf(P, 540, 960, { s: 1, tx: 0, ty: 0 }, true, { ox: 0, oy: 0, k: 1 });
      const q = [C.cx, C.cy], d1 = proj(M, q), d0 = proj(MP, q), sp = Math.hypot(d1[0] - d0[0], d1[1] - d0[1]) + 900 * Math.abs(Math.log(C.s / P.s));
      blur = t < BOLT + 0.05 ? 0 : clamp((sp - 24) * 0.035, 0, 5);
      lc.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
      drawHill(lc, w, C.cx, true);
      for (const k of ['ego', 'dis', 'mot', 'obs']) drawChar(lc, k, w, S[k], R[k]);
      burst(lc, w, MFALL + 0.2, XS + 960, FLOOR - 10, 10, 240, 31, 0.7); burst(lc, w, DFALL, XS + 2250, FLOOR - 10, 12, 260, 32, 0.8); burst(lc, w, OFALL3 + 0.1, XS + 3120, FLOOR - 10, 14, 280, 33, 0.9);
      burst(lc, w, BOOM, POSTR, FLOOR - 10, 14, 320, 34, 1.0); burst(lc, w, RACE0, XS, FLOOR - 10, 12, 260, 35, 0.7); burst(lc, w, EKNEE, XS + 4280, FLOOR - 10, 8, 200, 36, 0.6);
      if (w > SAVE - 0.05 && w < SAVE + 1) burst(lc, w, SAVE, POSTR, FLOOR - 70, 8, 140, 37, 0.6);
      confetti(lc, w);
      lc.setTransform(1, 0, 0, 1, 0, 0); drawRain(lc, w, 0, 0, W, H, 110, 0.28);
      const font = Math.round(clamp(14 * C.s, 20, 36));
      for (const k of KS) { const p = labelPt(M, S[k], R[k]); labs.push([k, p[0], p[1], font, (1 - kbDark(t)) * (1 - smooth(seg(p[1], 420, 330))) * (k === 'mot' && w >= MFALL + 1 && w < MIN ? 0 : 1) * (k === 'dis' && w >= 19.8 && w < DIN ? 0 : 1)]); }
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
    if (blur > 0.6) { c.save(); c.filter = `blur(${blur.toFixed(1)}px)`; c.drawImage(layer, 0, 0); c.restore(); } else c.drawImage(layer, 0, 0);
    // nomes (se dois se encostam, o de cima sobe uma linha)
    labs.sort((a, b) => b[2] - a[2]);
    for (let i = 1; i < labs.length; i++) for (let pass = 0; pass < 4; pass++) { let hit = false; c.font = `700 ${labs[i][3]}px "Space Mono", monospace`;
      for (let j = 0; j < i; j++) { const A = labs[i], B = labs[j], wa = c.measureText(NAMES[A[0]]).width + 16, wb = c.measureText(NAMES[B[0]]).width + 16;
        if (Math.abs(A[1] - B[1]) < (wa + wb) / 2 && Math.abs(A[2] - B[2]) < A[3] * 1.25) { A[2] = B[2] - A[3] * 1.3; hit = true; } }
      if (!hit) break; }
    for (const [k, x, y, font, a] of labs) drawLabel(c, k, x, y, font, a);
    let fl = 0; for (const [ti, a] of IMPACTS) if (a >= 1 && t >= ti) fl = Math.max(fl, (Math.abs(ti - rt(BOOM)) < 0.01 || ti === BOLT ? 0.55 : 0.16 * a) * Math.exp(-(t - ti) * 7));
    fl = Math.max(fl, 0.5 * lit(w)); if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${Math.min(0.85, fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const slow = span(t, SM0, SM0 + 0.08, SM1 - 0.05, SM1 + 0.05); if (slow > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.18 * slow).toFixed(3)})`; c.fillRect(0, 0, W, 150); c.fillRect(0, H - 150, W, 150); }   // faixas da câmera lenta
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const bo = blackout(t); if (bo > 0.005) { c.fillStyle = `rgba(0,0,0,${bo.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }
  function renderText(t) { kbRender(t); }   // fim com teclado (teclado.js)

  // agenda de sons (tempo real)
  const R_ = (x) => +rt(x).toFixed(3);
  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]).concat([[ZOOM0, 0.6]]), impacts: IMPACTS.map(([a, b]) => [a, b]), grid: [0, ZOOM1, RESET],
    ofall: [OFALL1, OFALL2 + 0.2], opost: [OPOST1, OPOST2], oup: [OUP, OUP2], mfling: [MFLING, MFLING2], mland: [MLAND1, MLAND2], mpress: MPRESS, mcheer: [MCHEER, MCHEER2], dwatch: DWATCH,
    estop: ESTOP + 0.2, eflex: EFLEX, bolt: BOLT, gun: RACE0, eelb: EELB, mfall: MFALL + 0.2, etrip: ETRIP, dfall: DFALL, opass: OPASS, epush: EPUSH, ofall3: OFALL3 + 0.1,
    quiet: [21.6, R_(BOOM)], save: R_(SAVE), boom: R_(BOOM), slow: [SM0, SM1, SM2], opass2: OPASS2, fin: FIN, eknee: EKNEE, lightning: LIGHTNING, up0: UP0, dark: [DK0, END0],
    runs: { grid: [[0, ZOOM1], [RESET, DUR]], race: [[RACE0, 21.0, 0.16], [R_(BOOM) + 0.2, FIN, 0.14], [MIN, MIN + 1.0, 0.18], [DIN, DIN + 1.3, 0.2]] },
    claps: [DIN + 1.4, 31.3, 0.8], hops: [MIN + 1.0, 31.3],
    moans: [OFALL1 + 0.05, 1.5, OFALL2 + 0.25, 11.1, OFALL3 + 0.15, OTRY + 0.1, 22.6, R_(SAVE) + 0.02, R_(BOOM) + 0.05], egoGrunts: [EELB - 0.05, ETRIP - 0.05, EPUSH - 0.05, EFLEX, EKNEE], ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
