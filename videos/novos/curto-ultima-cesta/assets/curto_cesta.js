// Formato curto (cesta): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ---------- braços em pêndulo (andar/correr) — regra de 19/12 ----------
  // O braço balança a partir do ombro: ângulo = ±swing·sin(ph), oposto à perna do mesmo lado; o cotovelo dobra sempre
  // para trás (antebraço um pouco à frente) e a mão fica a ~90–95% do alcance, então o IK nunca estica nem inverte.
  // Coordenadas locais (o face −1 espelha depois em volta de st.x). Devolve { hands, prefF, prefB } para espalhar no estado.
  // o.swing: amplitude (rad, padrão 0,42) · o.bend: dobra do cotovelo (rad, padrão 0,6; correndo ~1,4) · o.lift: antebraço sobe na ida.
  function armSwing(x, hipY, lean, ph, o = {}) {
    const sw = o.swing ?? 0.42, bend = o.bend ?? 0.6, lift = o.lift ?? 0.1, s = Math.sin(ph);
    const sh = [x + Math.sin(lean) * (D.torso - 12), hipY - Math.cos(lean) * (D.torso - 12)];
    const one = (th) => {   // th > 0 = braço para a frente
      const a = th + 0.25 * lean, E = [sh[0] + Math.sin(a) * D.uArm, sh[1] + Math.cos(a) * D.uArm];
      const f = a + bend + lift * Math.max(0, th) / Math.max(sw, 1e-3);   // antebraço gira para a frente (cotovelo atrás)
      return [E[0] + Math.sin(f) * D.fArm * 0.98, E[1] + Math.cos(f) * D.fArm * 0.98];
    };
    return { hands: [one(-sw * s), one(sw * s)], prefF: 'back', prefB: 'back' };
  }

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
  // ================= CURTO · A ÚLTIMA CESTA — BASQUETE DE RUA NO ESTACIONAMENTO (35 s, papéis invertidos) =================
  // Formato novo (24/12): jogo de bola mano a mano, com posse (quem tem a bola manda; a bola troca de mãos o tempo todo).
  // Não é perseguição, conflito dentro da cabeça, dia em capítulos, corrida de times nem prova de força por tentativas.
  // O estacionamento vazio de um mercado fechado, de noite, com poças no asfalto; uma tabela velha presa no poste de luz.
  // O EGO é o dono da cesta e enterra em cima de todo mundo. Um carrinho de compras abandonado fica no canto da quadra.
  //  - 0 s (capa): a Obsessão no ar, arremessando, e o Ego no ar na frente dela, os dois no alto, tremendo.
  //    0,28 s: o toco (flash), a bola explode no chão e ela cai; 1,95 s: o Ego enterra por cima dela e a derruba (2º golpe).
  //  - A Motivação dribla como louca, arremessa de longe e comemora antes da hora, de costas: a bola gira no aro e sai.
  //    O Ego pega o rebote e enterra por cima dela; a bola cai do aro na cabeça dela.
  //  - A Disciplina joga no mesmo ritmo: arremessa, acerta, rouba a bola do Ego e acerta de novo. O Ego chuta o carrinho
  //    de compras nela (trapaça): ela cai dentro, o carrinho bate no poste e ela voa.
  //  - Obsessão × Ego: toco dele, ela rouba e o Ego cai no drible (a liderança vira), ele dá uma cotovelada nela no ar e fica
  //    pendurado no aro com a bola na mão, rindo; ela cai longe, toda vermelha.
  //  - A SALVAÇÃO: os faróis de um carro varrem o estacionamento e iluminam o carrinho do lado da mão dela; câmera lenta + close
  //    na mão no carrinho e no rosto; ela empurra o carrinho correndo, sobe nele, salta, arranca a bola da mão do Ego e enterra:
  //    o aro quebra, o Ego cai dentro do carrinho e o carrinho bate no poste. As outras comemoram. No fim escurece (o loop).
  const DUR = 35.0, TAU = 2 * Math.PI;
  const ACCB = [168, 62, 52];
  const KS = ['mot', 'dis', 'obs', 'ego'];
  const NAMES = { ego: 'EGO', obs: 'OBSESSÃO', mot: 'MOTIVAÇÃO', dis: 'DISCIPLINA' };
  const HERO = 'obs';   // papéis invertidos (16/12): a Obsessão sempre sai por cima; o vermelho de dor é só dela
  function drawSide(c, R, light, o = {}) {
    const f = rgb(mixC(DARK, WHITE, light)), b = rgb(mixC(DARKB, BACK, light)), ra = o.red || 0;
    const fR = ra > 0.001 ? rgb(mixC(mixC(DARK, WHITE, light), mixC(DARK, ACC, light), ra)) : f;
    const bR = ra > 0.001 ? rgb(mixC(mixC(DARKB, BACK, light), mixC(DARKB, ACCB, light), ra)) : b;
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
  const mixB = (A, B, u) => (A && B ? P2(A, B, u) : u < 0.5 ? A : B);
  const mixP = (A, B, u) => ({ x: lerp(A.x, B.x, u), hipY: lerp(A.hipY, B.hipY, u), lean: lerp(A.lean, B.lean, u), head: lerp(A.head || 0, B.head || 0, u),
    legs: mixL(A.legs, B.legs, u), hands: [P2(A.hands[0], B.hands[0], u), P2(A.hands[1], B.hands[1], u)], prefF: u < 0.5 ? A.prefF : B.prefF, prefB: u < 0.5 ? A.prefB : B.prefB,
    face: u < 0.5 ? (A.face || 1) : (B.face || 1), dep: lerp(A.dep || 0, B.dep || 0, u), ball: (A.face || 1) === (B.face || 1) ? mixB(A.ball, B.ball, u) : (u < 0.5 ? A.ball : B.ball) });
  function seqSt(keys, t) {
    let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const cur = keys[i][1](t); if (i === 0) return cur;
    const t1 = keys[i][0], dur = keys[i][2] || 0.3, ease = keys[i][3] || easeInOut, u = ease(seg(t, t1, t1 + dur));
    if (u >= 1) return cur;
    const prev = keys[i - 1][1](t1);
    if ((prev.face || 1) !== (cur.face || 1)) { const m = Object.assign({}, prev); m.face = cur.face; m.x = prev.x; m.hands = prev.hands.map((h) => [2 * prev.x - h[0], h[1]]); if (prev.ball) m.ball = [2 * prev.x - prev.ball[0], prev.ball[1]];
      m.lean = -prev.lean; m.head = -(prev.head || 0); const L = prev.legs; m.legs = { fT: -L.fT, fS: -L.fS, bT: -L.bT, bS: -L.bS };
      const mm = mixP(m, cur, u); if (u < 0.5 && prev.ball) mm.ball = m.ball; return mm; }
    return mixP(prev, cur, u);
  }
  const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)));   // usado pelo teclado.js
  const span = (t, a0, a1, b0, b1) => smooth(seg(t, a0, a1)) * (1 - smooth(seg(t, b0, b1)));
  const curve = (K, t) => { let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
    const [a, va] = K[i], [b, vb, e] = K[i + 1], u = clamp((t - a) / (b - a)), q = e === 'o' ? 1 - Math.pow(1 - u, 3) : e === 'i' ? u * u : e === 'l' ? u : smooth(u);
    return lerp(va, vb, q); };

  // ---------- a quadra ----------
  const POLE = 905, RIMX = 805, RIMY = FLOOR - 500, RIMR = 42, BOARD = 852, BR = 22;   // aro: centro, raio (visto de lado); bola: raio
  const RIMTOP = [RIMX, RIMY - BR], RIMG = [RIMX - RIMR + 6, RIMY - 2];   // onde a bola entra / onde a mão segura o aro (lado da quadra)
  const BF = FLOOR - BR;   // a bola no chão

  // ---------- linha do tempo (tempo do mundo; a câmera lenta da salvação mexe só no relógio do mundo) ----------
  const W1 = TAU * 300 / DUR, W3 = TAU * 410 / DUR;
  const GO = 0.28, OSIT = 0.62, E1T = 1.62, E1 = 1.95, OHIT = 1.95, OSIT2 = 2.25;
  const MIN = 2.8, MPICK = 3.3, MSHOT = 4.95, MREL = 5.25, RAT0 = 5.95, RAT1 = 6.45, E2C = 7.05, E2T = 7.22, E2 = 7.55, MBONK = 7.78, MSIT = 8.1;
  const DIN = 9.6, DPICK = 10.55, DSHOT = 12.05, DREL = 12.35, DS1 = 12.95, ECATCH = 13.35, STEAL = 14.45, DLAY = 14.5, DREL2 = 14.78, DS2 = 14.95;
  const KICKC = 15.5, CHIT = 15.72, CRASH1 = 16.05, DSIT = 16.35;
  const OIN = 16.85, PASS = 17.6, OCATCH = 17.85, OSHOT = 18.3, BLOCK2 = 18.5, OPICK = 19.15, ANKLE = 19.45, ESIT = 19.55, OLAY = 19.7, OREL = 19.92, OS1 = 20.05;
  const ECATCH2 = 20.4, E3T = 21.02, ELB = 21.2, HANG = 21.35, OLAND = 21.65, QUIET = 22.55;
  const LAMP = 23.0, SAVE = 23.55, MGRAB = 23.68, HOP = 24.1, LEAP = 24.22, SNATCH = 24.32, BOOM = 24.45, ELAND = 24.62, CRASH2 = 24.72, OLAND2 = 24.72, CATCH3 = 25.05, CHEER = 25.35;
  const UP0 = 31.4, DK0 = 33.15, RESET = 33.45, END0 = 33.5;
  // câmera lenta + arrancada (tempo real -> tempo do mundo): 0,7 s a 0,3x e depois 0,7 s a 1,7x (soma zero, o resto do vídeo não muda)
  const SM0 = 23.45, SM1 = 24.15, SM2 = 24.85;
  const wt = (r) => (r < SM0 || r >= SM2 ? r : r < SM1 ? SM0 + 0.3 * (r - SM0) : SM0 + 0.3 * (SM1 - SM0) + 1.7 * (r - SM1));
  const rt = (w) => { const w1 = SM0 + 0.3 * (SM1 - SM0); return w < SM0 || w >= SM2 ? w : w < w1 ? SM0 + (w - SM0) / 0.3 : SM1 + (w - w1) / 1.7; };
  const DUNKS = [E1, E2, BOOM], NETS = [E1, E2, DS1, DS2, OS1, BOOM];
  const IMPACTS = [[GO, 1.3], [GO + 0.14, 0.7], [OSIT, 0.8], [E1, 1.2], [OSIT2, 0.9], [E2, 1.0], [MBONK, 0.7], [MSIT, 0.6], [DS1, 0.3], [STEAL, 0.5], [DS2, 0.4],
    [KICKC, 0.6], [CHIT, 0.8], [CRASH1, 1.1], [DSIT, 0.8], [BLOCK2, 1.0], [ESIT, 0.9], [OS1, 0.4], [ELB, 1.1], [OLAND, 1.0], [HANG, 0.6],
    [LAMP, 0.5], [rt(SAVE), 0.9], [rt(BOOM), 1.7], [rt(ELAND), 0.9], [rt(CRASH2), 1.2]];
  const jitOf = (t, ph) => Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph);
  const pain = (t) => { if (t < GO || t >= RESET) return 0;   // branca na capa; o vermelho cresce a cada pancada e chega no máximo na salvação
    const up = 0.08 * smooth(seg(t, GO, 0.9)) + 0.08 * smooth(seg(t, OHIT, 2.6)) + 0.12 * smooth(seg(t, BLOCK2, 19.0)) + 0.22 * smooth(seg(t, ELB, OLAND + 0.3)) + 0.5 * smooth(seg(t, OLAND + 0.3, SAVE));
    return clamp(up * (1 - smooth(seg(t, 26.0, 30.5)))); };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));
  const blackout = (t) => 0.95 * smooth(seg(t, DK0, DK0 + 0.28)) * (1 - smooth(seg(t, END0 + 0.1, 34.35)));
  const quietK = (t) => span(t, QUIET, QUIET + 0.4, SAVE, SAVE + 0.25);
  const carOn = (t) => (t >= RESET || t < LAMP ? 0 : smooth(seg(t, LAMP, LAMP + 0.12)) * (1 - 0.5 * smooth(seg(t, 30.0, 32.5))));   // os faróis do carro
  const sweepX = (t) => curve([[LAMP, -900], [LAMP + 0.5, 180, 'o'], [DUR, 180]], t);   // para onde os faróis apontam
  const lampK = (t) => { let k = 1; for (const d of DUNKS) { const dd = t - d; if (dd >= 0 && dd < 0.4) k *= Math.sin(dd * 90) > 0 ? 0.35 : 1; } return k * (1 - 0.45 * quietK(t)); };   // a lâmpada do poste pisca nas enterradas

  // ---------- o carrinho de compras ----------
  const CART0 = 330;
  const cartX = (t) => (t >= RESET ? CART0 : curve([[0, CART0], [KICKC, CART0], [CHIT, 538, 'l'], [CRASH1, 840, 'l'], [17.2, 180, 'o'], [MGRAB, 180], [HOP, 600, 'i'], [LEAP, 650, 'l'], [ELAND, 790, 'l'], [CRASH2, 840, 'l'], [DUR, 840]], t));
  const cartShake = (t) => { let a = 0; for (const c of [CHIT, CRASH1, CRASH2]) { const d = t - c; if (d >= 0 && d < 0.6) a += 0.12 * Math.exp(-d * 7) * Math.sin(d * 40); } return a; };
  const cartTop = (x) => [x, FLOOR - 162];

  // ---------- poses (coordenadas locais; face -1 espelha em torno de x) ----------
  const L0 = (x, o) => Object.assign({ prefF: 'down', prefB: 'down', face: 1 }, o);
  const lift = (st, dy) => { st.hipY += dy; st.hands = st.hands.map((h) => [h[0], h[1] + dy]); if (st.ball) st.ball = [st.ball[0], st.ball[1] + dy]; return st; };
  const loc = (x, face, p) => (face === -1 ? [2 * x - p[0], p[1]] : p);   // alvo do mundo -> coordenada local
  function runSt(x, ph, o = {}) {
    const amp = o.amp ?? 1, s = Math.sin(ph), c = Math.cos(ph);
    const hipY = FLOOR - 150 - 9 * Math.abs(c) * amp + (o.dy || 0);
    const fF = [x + 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, c) * amp], fB = [x - 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, -c) * amp];
    const lean0 = (o.lean ?? 0.32), ru = clamp((amp - 0.45) / 0.55);   // braços em pêndulo (19/12): andando solto, correndo dobrado
    const sw = armSwing(x, hipY, lean0, ph, { swing: 0.42 + 0.4 * ru, bend: 0.6 + 0.8 * ru, lift: 0.1 + 0.25 * ru });
    return L0(x, { prefF: 'back', prefB: 'back', x, hipY, lean: lean0, head: o.head ?? -0.15, legs: legsTo([x, hipY], fF, fB), hands: sw.hands, face: o.face || 1, dep: o.dep || 0 });
  }
  const walkSt = (x, ph, o = {}) => runSt(x, ph, Object.assign({ amp: 0.45, lean: 0.08, head: -0.05 }, o));
  const standSt = (x, o = {}) => { const hip = [x, FLOOR - 160 + (o.dy || 0)]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.08, head: o.head ?? -0.05,
    legs: legsTo(hip, o.fF || [x + 22, FLOOR - 12], o.fB || [x - 30, FLOOR - 12]), hands: o.hands ? o.hands(hip[1]) : [[x + 22, hip[1] + 62], [x + 2, hip[1] + 64]], face: o.face || 1, dep: o.dep || 0,
    prefF: o.prefF || 'down', prefB: o.prefB || 'down', ball: o.ball ? o.ball(hip[1]) : null }); };
  const proneSt = (x, o = {}) => { const hip = [x, FLOOR - 40 - (o.up || 0)]; return L0(x, { x, hipY: hip[1], lean: 1.5 - 0.5 * (o.up || 0) / 60, head: o.head ?? -0.7, legs: legsTo(hip, [x - 150, FLOOR - 16], [x - 158, FLOOR - 26]),
    hands: o.hand ? [o.hand, [x + 105, FLOOR - 14]] : [[x + 150 + (o.reach || 0), FLOOR - 14 - (o.lift || 0)], [x + 105, FLOOR - 14]], prefF: 'back', prefB: 'back', face: o.face || 1 }); };
  const kneelSt = (x, o = {}) => { const hip = [x, FLOOR - 92]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.35, head: o.head ?? -0.25, legs: legsTo(hip, [x + 72, FLOOR - 12], [x - 92, FLOOR - 16]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 66, FLOOR - 104], [x + 34, FLOOR - 82]], face: o.face || 1 }); };
  const stumbleBack = (x, o = {}) => { const hip = [x, FLOOR - 112 - (o.air || 0)]; return L0(x, { x, hipY: hip[1], lean: -0.42, head: -0.3, legs: legsTo(hip, [x + 55, hip[1] + 100 - (o.kick || 0)], [x - 62, hip[1] + 100]),
    hands: [[x + 40, hip[1] - 120], [x - 90, hip[1] - 60]], face: o.face || 1 }); };
  const floorSit = (x, o = {}) => { const hip = [x, FLOOR - 26]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? -0.28, head: o.head ?? 0.15, legs: legsTo(hip, [x + 128, FLOOR - 14], [x + 78, FLOOR - 14]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 52, FLOOR - 80], [x - 55, FLOOR - 14]], prefB: 'back', face: o.face || 1 }); };
  const armsUp = (x, face, o = {}) => standSt(x, { face, lean: o.lean ?? -0.04, head: -0.3, dy: o.dy || 0, hands: (y) => [[x + 34, y - 205 + (o.pump || 0)], [x - 6, y - 198 - (o.pump || 0)]], dep: o.dep, ball: o.ball });
  const clapSt = (x, face, t) => { const k = Math.abs(Math.sin(TAU * t / 0.8)); return standSt(x, { face, lean: 0.05, head: -0.05, hands: (y) => [[x + 44, y - 62], [x + 44 - 26 * k, y - 60 + 18 * k]] }); };
  const bounceSt = (x, face, t) => { const b = hop(t); return standSt(x, { face, lean: 0.14, head: -0.08, dy: -10 * b, hands: (y) => [[x + 30, y - 200 + 8 * breathe(t)], [x + 6, y - 190]] }); };
  const crossSt = (x, face, o = {}) => standSt(x, { face, lean: o.lean ?? -0.06, head: o.head ?? -0.12, hands: (y) => [[x + 30, y - 70], [x + 12, y - 76]] });   // braços cruzados
  const flexSt = (x, face, t, o = {}) => { const k = 6 * Math.sin(TAU * t / 0.5); return standSt(x, { face, lean: -0.1, head: o.head ?? -0.2, prefF: 'back', prefB: 'back',
    hands: (y) => [[x + 52, y - 150 + k], [x - 44, y - 150 - k]] }); };   // pose de bíceps, se exibindo
  const tiredSit = (x, face, t, o = {}) => floorSit(x, { face, lean: 0.25, head: (o.head ?? 0.1) + 0.05 * breathe(t), hands: (y) => [[x + 100, FLOOR - 70], [x + 70, FLOOR - 64]] });   // sentada, braços nos joelhos
  const headHands = (x, face, o = {}) => standSt(x, { face, lean: o.lean ?? 0.02, head: o.head ?? -0.5, hands: (y) => [[x + 30, y - 168], [x - 10, y - 160]] });
  const benchSt = (x, face, o = {}) => { const hip = [x, FLOOR - 104]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.05, head: o.head ?? 0, legs: legsTo(hip, [x + 70, FLOOR - 12], [x + 52, FLOOR - 12]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 64, hip[1] - 6], [x + 50, hip[1] - 2]], face, prefF: 'back', prefB: 'back' }); };
  const phD = (d, stride = 240) => TAU * d / stride;
  const toWorld = (st, p) => (st.face === -1 ? [2 * st.x - p[0], p[1]] : p);
  const rigW = (st) => { const R = rigP(st), f = (p) => toWorld(st, p);
    return { hip: f(R.hip), sh: f(R.sh), head: f(R.head), hF: f(R.armF[2]), hB: f(R.armB[2]), knee: f(R.legF[1]), ank: f(R.legF[2]), ankB: f(R.legB[2]) }; };

  // no ar / agachado: o quadril sobe air, desce dy; os pés acompanham (no chão quando dá, encolhidos no ar)
  function airSt(x, face, air, o = {}) {
    const hipY = FLOOR - 160 - air + (o.dy || 0), tuck = o.tuck ?? 1;
    const fF = [x + 18 + 10 * tuck, Math.min(FLOOR - 12, hipY + 150 - 16 * tuck)], fB = [x - 24 - 8 * tuck, Math.min(FLOOR - 12, hipY + 146 - 12 * tuck)];
    return L0(x, { x, hipY, lean: o.lean ?? 0.05, head: o.head ?? -0.2, legs: legsTo([x, hipY], fF, fB), hands: o.hands ? o.hands(hipY) : [[x + 30, hipY + 50], [x, hipY + 55]],
      face, dep: o.dep || 0, prefF: o.prefF || 'down', prefB: o.prefB || 'down', ball: o.ball ? o.ball(hipY) : null });
  }
  // driblando: a bola desce até o chão e volta para a mão (per = período da quicada); x pode andar (ph = fase dos passos)
  const dribY = (t, per, hy) => { const u = (((t / per) % 1) + 1) % 1; return BF - (BF - hy) * Math.abs(Math.cos(Math.PI * u)); };
  function dribSt(x, face, t, o = {}) {
    const per = o.per || 0.36, moving = o.ph != null;
    const st = moving ? runSt(x, o.ph, { amp: o.amp ?? 0.7, lean: o.lean ?? 0.3, face, head: -0.1 }) : airSt(x, face, 0, { dy: o.dy ?? 22, lean: o.lean ?? 0.3, head: o.head ?? -0.1, tuck: 0 });
    const u = (((t / per) % 1) + 1) % 1, side = o.cross ? (Math.floor(t / per) % 2 ? 1 : 0) : 0;
    const hx = x + (side ? 10 : 58) + (o.cross ? 6 * Math.sin(TAU * t / per) : 0), hy = st.hipY + 48;
    const by = dribY(t, per, hy + BR + 4), hand = [hx, hy + 20 * (1 - Math.abs(Math.cos(Math.PI * u)))];
    st.hands = side ? [st.hands[0], hand] : [hand, st.hands[1]]; st.ball = [hx + 4, by]; st.prefF = 'back'; st.prefB = 'back';
    if (moving) { const sh = [x + Math.sin(st.lean) * 88, st.hipY - Math.cos(st.lean) * 88]; const fr = side ? 0 : 1; const H = st.hands[fr];
      if (Math.hypot(H[0] - sh[0], H[1] - sh[1]) > 108) { const a = Math.atan2(H[1] - sh[1], H[0] - sh[0]); st.hands[fr] = [sh[0] + 108 * Math.cos(a), sh[1] + 108 * Math.sin(a)]; } }
    return st;
  }
  // a bola segura no peito com as duas mãos
  const holdSt = (x, face, o = {}) => standSt(x, { face, lean: o.lean ?? 0.12, head: o.head ?? -0.08, dy: o.dy || 0, hands: (y) => [[x + 50, y - 72], [x + 40, y - 52]], ball: (y) => [x + 68, y - 64] });
  // arremesso com pulo: k de 0 a 1 (agacha, sobe, solta no alto (rel), cai); a bola só fica na mão antes de rel
  function shootSt(x, face, k, o = {}) {
    const rel = o.rel ?? 0.55, airMax = o.air ?? 120, air = airMax * Math.sin(Math.PI * seg(k, 0.22, 0.9)), dy = 30 * bump(k, 0, 0.26) + 22 * bump(k, 0.86, 1.0);
    const up = smooth(seg(k, 0.08, 0.3)), j = o.j || 0;
    return airSt(x, face, air, { dy, lean: o.lean ?? -0.02, head: o.head ?? -0.35, tuck: air > 4 ? 1 : 0,
      hands: (y) => k < rel ? [[lerp(x + 48, x + 40, up) + j, lerp(y - 66, y - 214, up) + j], [lerp(x + 38, x + 16, up) - j, lerp(y - 52, y - 216, up)]]
        : [[x + 74, y - 196], [x + 26, y - 150]],
      ball: k < rel ? (y) => [lerp(x + 66, x + 30, up) + j, lerp(y - 64, y - 244, up) + j] : null });
  }
  // toco: pula com os braços para cima; no tapa (swat) a mão da frente desce na bola
  function blockSt(x, face, k, o = {}) {
    const air = (o.air ?? 130) * Math.sin(Math.PI * seg(k, 0.15, 0.95)), sw = o.swat != null ? smooth(seg(k, o.swat - 0.04, o.swat + 0.08)) : 0, j = o.j || 0;
    return airSt(x, face, air, { dy: 26 * bump(k, 0, 0.18) + 18 * bump(k, 0.9, 1), lean: lerp(0.0, 0.25, sw), head: -0.3,
      hands: (y) => [[lerp(x + 36, x + 92, sw) + j, lerp(y - 214, y - 130, sw) - j], [x + 14 - j, y - 210]] });
  }
  // bandeja: corre e sobe de x0 até x1 com a bola numa mão, solta no alto
  function laySt(x0, x1, face, k, o = {}) {
    const x = lerp(x0, x1, smooth(k)), rel = o.rel ?? 0.6, air = (o.air ?? 170) * Math.sin(Math.PI * seg(k, 0.1, 0.95));
    return airSt(x, face, air, { dy: 20 * bump(k, 0, 0.12), lean: 0.12, head: -0.4, tuck: 0.6,
      hands: (y) => k < rel ? [[x + 52, y - 214], [x + 30, y - 120]] : [[x + 60, y - 206], [x + 20, y - 110]], ball: k < rel ? (y) => [x + 58, y - 240] : null });
  }
  // enterrada: sai do chão em x0 no tempo t0 e chega com a mão no aro em t1 (a bola na mão da frente)
  function dunkSt(x0, face, t, t0, t1, o = {}) {
    const u = seg(t, t0, t1), H = o.H || [RIMX - 6, RIMY - 30], hipE = [H[0] - (face === -1 ? -36 : 36), H[1] + 206];
    const hip = [lerp(x0, hipE[0], u), lerp(FLOOR - 150, hipE[1], easeOut(u)) - 30 * Math.sin(Math.PI * u)];
    const st = airSt(hip[0], face, FLOOR - 160 - hip[1], { lean: lerp(0.1, -0.05, u), head: -0.35, tuck: 1,
      hands: (y) => { const h = loc(hip[0], face, [lerp(hip[0] + (face === -1 ? -50 : 50), H[0], u), lerp(y - 70, H[1], u)]); return [h, [hip[0] + 20, y - 120]]; } });
    if (!o.noBall) st.ball = [st.hands[0][0] + 8, st.hands[0][1] - 20];
    return st;
  }
  // pendurado no aro pela mão da frente (hw no mundo); o corpo balança; a outra mão livre (ou com a bola)
  function hangSt(face, t, o = {}) {
    const hw = o.hw || RIMG, sw = (o.sw ?? 14) * Math.sin(TAU * t / 0.9), hx = hw[0] + (face === -1 ? 12 : -12) + sw;
    const hipY = hw[1] + 198, x = hx;
    const st = L0(x, { x, hipY, lean: -0.02 + 0.002 * sw, head: o.head ?? -0.15, legs: legsTo([x, hipY], [x + 14 - 0.5 * sw, hipY + 152], [x - 12 - 0.5 * sw, hipY + 150]),
      hands: [loc(x, face, hw), o.other ? loc(x, face, o.other) : [x - 20, hipY - 20]], face, prefF: 'back', prefB: 'down' });
    if (o.ballOut) st.ball = [st.hands[1][0] + 18, st.hands[1][1] - 16];
    return st;
  }
  // defendendo: base larga, braços abertos, quicando um pouco
  const defSt = (x, face, t, o = {}) => { const b = 5 * Math.abs(Math.sin(TAU * t / 0.42)); return airSt(x, face, 0, { dy: 30 - b, lean: 0.25, head: -0.1, tuck: 0,
    hands: (y) => [[x + 78, y - 50 + 6 * Math.sin(TAU * t / 0.42)], [x + 30, y - 128]] }); };
  // pegando a bola no chão (bw no mundo)
  const pickSt = (x, face, bw, o = {}) => { const hip = [x, FLOOR - 80], b = loc(x, face, bw);
    return L0(x, { x, hipY: hip[1], lean: 1.0, head: -0.5, legs: legsTo(hip, [x + 60, FLOOR - 12], [x - 76, FLOOR - 16]), hands: [[b[0] - 4, b[1] - 18], [b[0] - 22, b[1] + 6]], face, prefF: 'back', prefB: 'back', ball: b }); };
  // empurrando o carrinho: corre com as mãos no cabo
  const pushSt = (x, ph, Hw) => { const st = runSt(x, ph, { lean: 0.5, head: -0.25, amp: 0.95 }); st.hands = [[Hw[0], Hw[1]], [Hw[0] - 8, Hw[1] + 6]]; st.prefF = 'down'; st.prefB = 'down'; return st; };
  // sentada dentro do carrinho (cx = centro do carrinho), pernas para cima por cima da frente
  const inCart = (cx, face, t, o = {}) => { const x = cx - (face === 1 ? 6 : -6), hipY = FLOOR - 136, fl = o.flail ? 18 * Math.sin(TAU * t / 0.3) : 0;
    return L0(x, { x, hipY, lean: o.lean ?? -0.7, head: o.head ?? 0.2, legs: legsTo([x, hipY], [x + 118, hipY - 70 + fl], [x + 108, hipY - 52 - fl]),
      hands: o.hands ? o.hands(hipY) : [[x - 30 + fl, hipY - 170], [x + 40 - fl, hipY - 160]], face, prefF: 'back', prefB: 'back' }); };

  function leapSt(tt) {
    const u = seg(tt, LEAP, BOOM), x0 = cartX(LEAP), hip = [lerp(x0, RIMX - 42, u), lerp(FLOOR - 288, FLOOR - 324, u) - 70 * Math.sin(Math.PI * u)];
    if (!memo.egoBall) memo.egoBall = ballOf(stateOf.ego(SNATCH - 1e-3)) || [700, FLOOR - 480];
    const B = [memo.egoBall[0] - 8, memo.egoBall[1] + 20], Hr = [RIMX - 6, RIMY - 30], h0 = [x0 + 50, FLOOR - 288 - 120];
    const hand = tt < SNATCH ? P2(h0, B, smooth(seg(tt, LEAP, SNATCH))) : P2(B, Hr, easeIn(seg(tt, SNATCH, BOOM)));
    const st = airSt(hip[0], 1, FLOOR - 160 - hip[1], { lean: lerp(0.2, -0.05, u), head: -0.4, tuck: 1, hands: (y) => [hand, [hip[0] + 10, y - 130]] });
    if (tt >= SNATCH) st.ball = [hand[0] + 8, hand[1] - 20];
    return st;
  }
  // ---------- personagens ----------
  const jO = (t) => 2.4 * jitOf(t, 1.3), jE = (t) => 2.4 * jitOf(t, 2.1);
  const capaO = (t) => shootSt(545, 1, 0.5, { j: jO(t), head: -0.38 });
  const capaE = (t) => blockSt(685, -1, 0.5, { j: jE(t) });
  const laugh = (t) => 0.28 + 0.08 * Math.sin(t * 14);
  const cH = (t) => { const x = cartX(t); return [x - 72, FLOOR - 168]; };   // o cabo do carrinho
  const stateOf = {
    obs: (t) => {
      if (t >= RESET) return capaO(t);
      return seqSt([
        [0, capaO],
        [GO, (tt) => { const u = seg(tt, GO, OSIT); return lift(stumbleBack(lerp(545, 470, u), { air: 0, kick: 40 }), -150 * Math.sin(Math.PI * (0.5 + 0.5 * u))); }, 0.06],   // o toco: ela cai de costas
        [OSIT, (tt) => floorSit(470, { lean: -0.8, head: 0.35 }), 0.1, easeIn],
        [1.0, (tt) => kneelSt(500, { head: -0.4 }), 0.2],
        [1.22, (tt) => { const x = curve([[0, 500], [1.22, 500], [1.6, 748, 'l'], [DUR, 748]], tt); return runSt(x, phD(x, 270), { lean: 0.35 }); }, 0.12],
        [1.6, (tt) => blockSt(748, -1, seg(tt, 1.66, 2.05), { air: 70 }), 0.08],   // vira para tentar tocar a enterrada
        [OHIT, (tt) => { const u = seg(tt, OHIT, OSIT2); return lift(stumbleBack(lerp(748, 885, u), { face: -1, air: 0, kick: 50 }), -140 * Math.sin(Math.PI * (0.35 + 0.65 * u))); }, 0.05],   // a enterrada a derruba
        [OSIT2, (tt) => floorSit(885, { face: -1, lean: -0.75, head: 0.4 }), 0.1, easeIn],
        [2.9, (tt) => kneelSt(905, { face: 1, head: -0.4 }), 0.3],
        [3.15, (tt) => { const x = curve([[0, 905], [3.15, 905], [3.7, 1000, 'l'], [DUR, 1000]], tt); return walkSt(x, phD(x, 230)); }, 0.2],
        [3.7, (tt) => tiredSit(1000, -1, tt, { head: tt > 15.9 && tt < 16.5 ? -0.25 : 0.1 }), 0.35],   // sentada atrás do poste, sem fôlego
        [OIN, (tt) => { const x = curve([[0, 1000], [OIN, 1000], [17.65, 380, 'l'], [DUR, 380]], tt); return runSt(x, phD(-x, 270), { face: -1, lean: 0.3, amp: 0.85 }); }, 0.25],
        [17.65, (tt) => standSt(380, { face: 1, lean: 0.1, head: -0.1, hands: (y) => [[430, y - 70], [420, y - 50]] }), 0.18],   // espera o passe
        [OCATCH, (tt) => holdSt(380, 1), 0.06],
        [17.95, (tt) => { const x = curve([[0, 380], [17.95, 380], [18.3, 500, 'l'], [DUR, 500]], tt); return dribSt(x, 1, tt, { ph: phD(x, 250), per: 0.3 }); }, 0.1],
        [OSHOT, (tt) => shootSt(500, 1, seg(tt, OSHOT - 0.06, OSHOT + 0.55), { rel: 0.62 }), 0.06],   // arremessa... toco
        [18.85, (tt) => { const x = curve([[0, 500], [18.85, 500], [OPICK - 0.04, 355, 'l'], [DUR, 355]], tt); return runSt(x, phD(-x, 260), { face: -1, lean: 0.4 }); }, 0.1],
        [OPICK - 0.04, (tt) => pickSt(355, -1, ballRest(OPICK)), 0.08],
        [19.2, (tt) => { const x = curve([[0, 355], [19.2, 355], [OLAY, 690, 'l'], [DUR, 690]], tt); return dribSt(x, 1, tt, { ph: phD(x, 270), per: 0.25, cross: tt > 19.36 && tt < 19.56 }); }, 0.12],
        [OLAY, (tt) => laySt(690, 760, 1, seg(tt, OLAY, OLAY + 0.5), { rel: 0.44, air: 160 }), 0.05],   // a bandeja: cesta
        [20.22, (tt) => { const x = curve([[0, 760], [20.22, 760], [20.55, 690, 'l'], [DUR, 690]], tt); return walkSt(x, phD(-x, 230), { face: -1 }); }, 0.15],
        [20.55, (tt) => defSt(690, -1, tt), 0.15],
        [E3T + 0.03, (tt) => blockSt(690, -1, seg(tt, E3T + 0.03, E3T + 0.6), { air: 110 }), 0.06],
        [ELB, (tt) => { const u = seg(tt, ELB, OLAND); return lift(stumbleBack(lerp(690, -20, u), { face: -1, air: 0, kick: 60 }), -230 * Math.sin(Math.PI * (0.25 + 0.75 * u))); }, 0.05],   // a cotovelada no ar
        [OLAND, (tt) => floorSit(-20, { face: -1, lean: -0.85, head: 0.45 }), 0.08, easeIn],
        [21.95, (tt) => proneSt(-20, { head: 0.05 }), 0.3],   // vira de bruços
        [22.2, (tt) => proneSt(-20, { up: 34, head: -0.25 }), 0.2],   // tenta levantar
        [22.45, (tt) => proneSt(-20, { head: 0.2 + 0.04 * breathe(tt) }), 0.12, easeIn],   // desaba
        [LAMP + 0.12, (tt) => proneSt(-20, { head: -0.5, reach: -6 }), 0.25],   // os faróis: ela levanta a cabeça e vê o carrinho
        [SAVE - 0.07, (tt) => proneSt(-20, { head: -0.6, hand: [cartX(tt) - 50, FLOOR - 44] }), 0.07],   // a mão no carrinho
        [MGRAB - 0.04, (tt) => kneelSt(40, { lean: 0.45, head: -0.45, hands: () => [cH(tt), [cH(tt)[0] - 6, cH(tt)[1] + 10]] }), 0.06],
        [MGRAB + 0.06, (tt) => { const x = cartX(tt) - 118; return pushSt(x, phD(x, 250), cH(tt)); }, 0.08],   // empurra correndo
        [HOP, (tt) => { const u = seg(tt, HOP, LEAP), x = lerp(cartX(HOP) - 118, cartX(LEAP), u); return lift(airSt(x, 1, 0, { dy: 30, lean: 0.25, head: -0.35, tuck: 0, hands: (y) => [[x + 50, y - 90], [x + 20, y - 80]] }), -158 * Math.sin(Math.PI * 0.5 * u) - 40 * Math.sin(Math.PI * u)); }, 0.03],   // sobe no carrinho
        [LEAP, leapSt, 0.04],   // salta: arranca a bola e enterra
        [BOOM + 0.02, (tt) => { const u = seg(tt, BOOM + 0.02, OLAND2); return airSt(lerp(763, 715, u), 1, lerp(164, 0, easeIn(u)), { lean: 0, head: -0.3, tuck: 1 - u, hands: (y) => [[lerp(780, 750, u), y - 205], [715, y - 160]] }); }, 0.05],
        [OLAND2, (tt) => airSt(715, 1, 0, { dy: 34, lean: 0.3, head: -0.2, tuck: 0, hands: (y) => [[780, y + 10], [730, y + 30]] }), 0.06, easeIn],   // cai agachada
        [CATCH3 - 0.12, (tt) => armsUp(715, 1, { dy: -8 * hop(tt), pump: 12 * Math.sin(TAU * tt / 0.5), ball: (y) => [752, y - 248 + 12 * Math.sin(TAU * tt / 0.5)] }), 0.12],   // a bola lá em cima
        [28.4, (tt) => standSt(715, { face: 1, lean: -0.04, head: -0.2, hands: (y) => [[745, y - 205], [700, y + 50]], ball: (y) => [745, y - 230] }), 0.4],   // a bola girando no dedo
        [UP0, (tt) => holdSt(715, 1, { head: -0.05 + 0.03 * breathe(tt) }), 0.5],
      ], t);
    },
    ego: (t) => {
      if (t >= RESET) return capaE(t);
      return seqSt([
        [0, capaE],
        [0.24, (tt) => blockSt(685, -1, lerp(0.5, 1, seg(tt, 0.24, 0.6)), { swat: 0.55, j: 0 }), 0.03],   // o toco
        [0.62, (tt) => holdSt(640, -1, { lean: 0.2, dy: 8 }), 0.2],   // pega a bola
        [0.9, (tt) => { const x = curve([[0, 640], [0.9, 640], [1.5, 655, 'l'], [DUR, 655]], tt); return dribSt(x, 1, tt, { per: 0.3 }); }, 0.15],
        [E1T - 0.08, (tt) => airSt(650, 1, 0, { dy: 34, lean: 0.3, head: -0.3, tuck: 0, hands: (y) => [[700, y - 40], [690, y - 30]], ball: (y) => [716, y - 34] }), 0.08],
        [E1T, (tt) => dunkSt(650, 1, tt, E1T, E1), 0.04],   // a enterrada por cima dela
        [E1, (tt) => hangSt(1, tt, { head: -0.3 }), 0.04],
        [2.45, (tt) => { const u = seg(tt, 2.45, 2.65); return airSt(768, 1, lerp(144, 0, easeIn(u)), { head: -0.1, tuck: 1 - u, hands: (y) => [[790, y - 120], [760, y - 110]] }); }, 0.06],
        [2.65, (tt) => flexSt(770, -1, tt, { head: laugh(tt) }), 0.15],   // se exibe
        [3.3, (tt) => { const x = curve([[0, 770], [3.3, 770], [3.7, 580, 'l'], [DUR, 580]], tt); return walkSt(x, phD(-x, 230), { face: -1 }); }, 0.15],
        [3.7, (tt) => defSt(580 + 18 * Math.sin(TAU * tt / 0.36) * (tt > 4.2 && tt < 4.9 ? 1 : 0.2), -1, tt), 0.2],   // marca a Motivação
        [MSHOT + 0.05, (tt) => blockSt(560, -1, seg(tt, MSHOT + 0.05, MSHOT + 0.6), { air: 60 }), 0.06],
        [5.6, (tt) => standSt(570, { face: 1, head: -0.45, lean: 0.0 }), 0.25],   // olha a bola
        [6.2, (tt) => { const x = curve([[0, 570], [6.2, 570], [6.55, 690, 'l'], [DUR, 690]], tt); return walkSt(x, phD(x, 230)); }, 0.15],
        [6.55, (tt) => airSt(690, 1, 0, { dy: 20, lean: 0.15, head: -0.5, tuck: 0, hands: (y) => [[730, y - 120], [700, y - 110]] }), 0.2],   // espera o rebote
        [E2C - 0.05, (tt) => holdSt(680, 1, { dy: 14 }), 0.06],
        [E2T - 0.06, (tt) => airSt(660, 1, 0, { dy: 34, lean: 0.3, head: -0.3, tuck: 0, hands: (y) => [[710, y - 40], [700, y - 30]], ball: (y) => [726, y - 34] }), 0.06],
        [E2T, (tt) => dunkSt(660, 1, tt, E2T, E2), 0.04],
        [E2, (tt) => hangSt(1, tt, { head: -0.3 }), 0.04],
        [7.95, (tt) => { const u = seg(tt, 7.95, 8.15); return airSt(740, 1, lerp(144, 0, easeIn(u)), { head: -0.1, tuck: 1 - u, hands: (y) => [[770, y - 120], [730, y - 110]] }); }, 0.06],
        [8.15, (tt) => flexSt(720, -1, tt, { head: laugh(tt) }), 0.15],
        [9.4, (tt) => { const x = curve([[0, 720], [9.4, 720], [9.8, 640, 'l'], [DUR, 640]], tt); return walkSt(x, phD(-x, 230), { face: -1 }); }, 0.15],
        [9.8, (tt) => defSt(curve([[0, 640], [10.9, 640], [12.0, 690], [DUR, 690]], tt), -1, tt), 0.2],   // a Disciplina o empurra para trás passo a passo
        [DSHOT + 0.08, (tt) => blockSt(690, -1, seg(tt, DSHOT + 0.08, DSHOT + 0.6), { air: 50 }), 0.06],
        [12.65, (tt) => standSt(690, { face: 1, head: -0.5 }), 0.2],   // preocupado: ela acertou
        [13.05, (tt) => { const x = curve([[0, 690], [13.05, 690], [ECATCH, 780, 'l'], [DUR, 780]], tt); return runSt(x, phD(x, 260)); }, 0.12],
        [ECATCH, (tt) => { const x = curve([[0, 780], [ECATCH, 780], [14.0, 470, 'l'], [DUR, 470]], tt); return dribSt(x, -1, tt, { ph: phD(-x, 250), per: 0.32 }); }, 0.1],
        [14.0, (tt) => { const x = curve([[0, 470], [14.0, 470], [STEAL, 570, 'l'], [DUR, 570]], tt); return dribSt(x, 1, tt, { ph: phD(x, 250), per: 0.28 }); }, 0.12],
        [STEAL, (tt) => { const x = curve([[0, 570], [STEAL, 570], [14.75, 600, 'o'], [DUR, 600]], tt); return airSt(x, 1, 0, { dy: 26, lean: 0.5, head: -0.2, tuck: 0, hands: (y) => [[x + 70, y + 20], [x + 30, y - 20]] }); }, 0.08],   // a bola some da mão
        [14.85, (tt) => standSt(600, { face: 1, lean: 0.05, head: 0.15 + 0.12 * Math.sin(tt * 16), hands: (y) => [[650, y - 60], [560, y - 60]] }), 0.2],   // bravo
        [15.0, (tt) => { const x = curve([[0, 600], [15.0, 600], [15.38, 240, 'l'], [DUR, 240]], tt); return runSt(x, phD(-x, 270), { face: -1, lean: 0.35 }); }, 0.1],
        [15.38, (tt) => { const k = smooth(seg(tt, 15.38, KICKC)) * (1 - smooth(seg(tt, KICKC + 0.15, 15.85))), x = 240, hip = [x, FLOOR - 160];   // o chute no carrinho
          return L0(x, { x, hipY: hip[1], lean: lerp(0.05, -0.3, k), head: tt > KICKC + 0.1 ? laugh(tt) : -0.1, legs: legsTo(hip, [lerp(x + 22, x + 128, k), lerp(FLOOR - 12, FLOOR - 90, k)], [x - 30, FLOOR - 12]),
            hands: [[x + 30, hip[1] + 50], [x - 50, hip[1] + 20]], face: 1 }); }, 0.12],
        [16.0, (tt) => { const x = curve([[0, 240], [16.0, 240], [16.4, 395, 'l'], [DUR, 395]], tt); return walkSt(x, phD(x, 230)); }, 0.15],
        [16.4, (tt) => pickSt(395, 1, ballRest(16.45)), 0.08],
        [16.6, (tt) => { const x = curve([[0, 395], [16.6, 395], [17.05, 640, 'l'], [DUR, 640]], tt); return dribSt(x, 1, tt, { ph: phD(x, 240), per: 0.34, amp: 0.5 }); }, 0.15],
        [17.05, (tt) => holdSt(640, -1, { head: laugh(tt) }), 0.25],
        [PASS - 0.12, (tt) => standSt(640, { face: -1, lean: 0.15, head: -0.05, hands: (y) => [[lerp(690, 740, seg(tt, PASS - 0.12, PASS)), y - 70], [lerp(680, 730, seg(tt, PASS - 0.12, PASS)), y - 56]],
          ball: tt < PASS ? (y) => [lerp(706, 756, seg(tt, PASS - 0.12, PASS)), y - 64] : null }), 0.08],   // o passe para ela
        [17.75, (tt) => defSt(curve([[0, 640], [17.75, 640], [18.3, 600], [DUR, 600]], tt), -1, tt), 0.15],
        [OSHOT + 0.02, (tt) => blockSt(590, -1, seg(tt, OSHOT + 0.02, OSHOT + 0.6), { air: 140, swat: 0.3 }), 0.05],   // toco nela (ele na frente)
        [18.95, (tt) => defSt(curve([[0, 590], [18.95, 590], [19.3, 510], [DUR, 510]], tt), -1, tt), 0.15],
        [19.32, (tt) => { const u = seg(tt, 19.32, ESIT); return airSt(lerp(510, 470, u), -1, 0, { dy: 30 + 20 * u, lean: lerp(0.3, 0.8, u), head: -0.1, tuck: 0, hands: (y) => [[lerp(430, 400, u), y + 10], [480, y - 60]] }); }, 0.06],   // o bote no drible
        [ESIT, (tt) => floorSit(470, { face: 1, lean: -0.7, head: 0.35 }), 0.1, easeIn],   // cai sentado (a liderança vira)
        [19.95, (tt) => kneelSt(480, { face: 1, head: -0.3 }), 0.2],
        [20.12, (tt) => { const x = curve([[0, 480], [20.12, 480], [ECATCH2, 790, 'l'], [DUR, 790]], tt); return runSt(x, phD(x, 270), { lean: 0.38 }); }, 0.1],
        [ECATCH2, (tt) => { const x = curve([[0, 790], [ECATCH2, 790], [20.8, 540, 'l'], [DUR, 540]], tt); return dribSt(x, -1, tt, { ph: phD(-x, 250), per: 0.3 }); }, 0.1],
        [20.8, (tt) => { const x = curve([[0, 540], [20.8, 540], [E3T, 620, 'l'], [DUR, 620]], tt); return dribSt(x, 1, tt, { ph: phD(x, 260), per: 0.26 }); }, 0.1],
        [E3T, (tt) => { const st = dunkSt(620, 1, tt, E3T, HANG, { H: [RIMX - 14, RIMY - 6] }); if (tt > ELB - 0.06 && tt < ELB + 0.1) { st.hands[1] = [st.x + 70, st.hipY - 110]; } return st; }, 0.04],   // sobe... e dá a cotovelada
        [HANG, (tt) => hangSt(-1, tt, { head: tt > 21.6 ? laugh(tt) : -0.1, other: [RIMG[0] - 60, RIMY + 30], ballOut: true, sw: 10 }), 0.06],   // pendurado no aro com a bola na mão, rindo
        [LAMP + 0.3, (tt) => hangSt(-1, tt, { head: 0.1, other: [RIMG[0] - 60, RIMY + 30], ballOut: tt < SNATCH, sw: 8 }), 0.3],
        [BOOM, (tt) => { const u = seg(tt, BOOM, ELAND), cx = cartX(ELAND); return airSt(lerp(RIMG[0] - 12, cx, u), -1, lerp(144, 30, easeIn(u)), { head: 0.3, tuck: 0.5, lean: -0.3, hands: (y) => [[RIMG[0] - 40, y - 170], [RIMG[0] + 20, y - 160]] }); }, 0.04],   // o aro quebra: ele cai
        [ELAND, (tt) => inCart(cartX(tt), -1, tt, { flail: tt < CRASH2 }), 0.05, easeIn],   // dentro do carrinho
        [CRASH2, (tt) => inCart(cartX(tt), -1, tt, { lean: 0.35, head: -0.6 }), 0.05, easeOut],   // de cara no poste
        [CRASH2 + 0.25, (tt) => inCart(cartX(tt), -1, tt, { lean: -0.55, head: 0.7 + 0.08 * Math.sin(tt * 3), hands: (y) => [[cartX(tt) + 60, y - 150], [cartX(tt) - 40, y - 60]] }), 0.4],   // tonto
      ], t);
    },
    mot: (t) => {
      if (t >= RESET) return runSt(-700, 0);
      return seqSt([
        [0, (tt) => runSt(-700, 0)],
        [MIN, (tt) => { const x = curve([[0, -260], [MIN, -260], [MPICK, 440, 'l'], [DUR, 440]], tt); return runSt(x, phD(x, 280), { lean: 0.42 }); }, 0.05],
        [MPICK - 0.06, (tt) => pickSt(450, 1, ballRest(MPICK)), 0.06],
        [3.4, (tt) => { const x = curve([[0, 450], [3.4, 450], [4.2, 380, 'l'], [DUR, 380]], tt); return dribSt(x, tt < 3.75 ? -1 : 1, tt, { ph: phD(x, 230), per: 0.2, amp: 0.8 }); }, 0.12],   // dribla como louca
        [4.2, (tt) => dribSt(380 + 24 * Math.sin(TAU * tt / 0.36), 1, tt, { per: 0.18, cross: true, dy: 30 }), 0.1],   // crossover sem parar
        [MSHOT, (tt) => shootSt(380, 1, seg(tt, MSHOT, MSHOT + 0.55), { rel: 0.55, air: 140 }), 0.05],   // arremessa de longe
        [5.42, (tt) => armsUp(390, -1, { dy: -16 * hop(tt), pump: 26 * Math.sin(TAU * tt / 0.4) }), 0.15],   // comemora antes da hora, de costas para a cesta
        [RAT1 + 0.05, (tt) => headHands(400, 1, { head: -0.6 }), 0.15],   // a bola saiu
        [6.9, (tt) => { const x = curve([[0, 400], [6.9, 400], [7.3, 770, 'l'], [DUR, 770]], tt); return runSt(x, phD(x, 270), { lean: 0.4 }); }, 0.1],
        [7.3, (tt) => blockSt(770, -1, seg(tt, 7.34, 7.85), { air: 80 }), 0.06],   // tenta tocar a enterrada
        [7.84, (tt) => { const k = seg(tt, MBONK, MSIT); return standSt(780 + 30 * k, { face: -1, lean: -0.3 * k, head: 0.4 + 0.3 * Math.sin(tt * 20), hands: (y) => [[800, y - 150], [770, y - 160]] }); }, 0.06],   // a bola na cabeça
        [MSIT, (tt) => floorSit(810, { face: -1, lean: -0.6, head: 0.4 }), 0.1, easeIn],
        [8.4, (tt) => floorSit(810, { face: -1, lean: -0.15, head: 0.55 + 0.05 * Math.sin(tt * 3), hands: (y) => [[860, y - 150], [760, FLOOR - 14]] }), 0.4],   // tonta
        [8.95, (tt) => { const x = curve([[0, 810], [8.95, 810], [9.6, 1095, 'l'], [DUR, 1095]], tt); return runSt(x, phD(x, 250), { amp: 0.6, lean: 0.2 }); }, 0.25],
        [9.6, (tt) => benchSt(1095, -1, { head: 0.2, lean: 0.25 }), 0.4],   // senta no caixote
        [15.95, (tt) => benchSt(1095, -1, { head: -0.3, lean: -0.2 }), 0.15],   // a Disciplina voa do lado
        [16.8, (tt) => benchSt(1095, -1, { head: 0.15, lean: 0.25 }), 0.4],
        [20.8, (tt) => benchSt(1095, -1, { head: -0.4, lean: 0.0 }), 0.4],
        [CHEER, (tt) => { const x = curve([[0, 1095], [CHEER, 1095], [CHEER + 0.55, 560, 'l'], [DUR, 560]], tt); return runSt(x, phD(-x, 270), { face: -1, lean: 0.35 }); }, 0.2],
        [CHEER + 0.55, (tt) => bounceSt(560, 1, tt), 0.3],
      ], t);
    },
    dis: (t) => {
      if (t >= RESET) return walkSt(-800, 0);
      return seqSt([
        [0, (tt) => walkSt(-800, 0)],
        [DIN, (tt) => { const x = curve([[0, -260], [DIN, -260], [DPICK - 0.06, 410, 'l'], [DUR, 410]], tt); return walkSt(x, phD(x, 230)); }, 0.05],
        [DPICK - 0.06, (tt) => pickSt(410, 1, ballRest(DPICK)), 0.1],
        [10.8, (tt) => { const x = curve([[0, 410], [10.8, 410], [10.9, 410], [12.0, 560, 'l'], [DUR, 560]], tt); return dribSt(x, 1, tt, { ph: phD(x, 260), per: 0.5, amp: 0.45, lean: 0.2 }); }, 0.2],   // no mesmo ritmo
        [DSHOT, (tt) => shootSt(560, 1, seg(tt, DSHOT, DSHOT + 0.6), { rel: 0.5, head: -0.3 }), 0.05],
        [12.7, (tt) => standSt(560, { face: 1, head: -0.3 }), 0.2],
        [13.3, (tt) => { const x = curve([[0, 560], [13.3, 560], [13.75, 640, 'l'], [DUR, 640]], tt); return walkSt(x, phD(x, 230)); }, 0.15],
        [13.75, (tt) => defSt(curve([[0, 640], [14.0, 640], [STEAL, 615], [DUR, 615]], tt), -1, tt), 0.25],   // marca o Ego
        [STEAL - 0.08, (tt) => airSt(615, -1, 0, { dy: 34, lean: 0.55, head: -0.2, tuck: 0, hands: (y) => [[680, y + 30], [640, y - 40]] }), 0.06],   // rouba a bola
        [STEAL + 0.1, (tt) => holdSt(620, 1, { dy: 10 }), 0.06],
        [DLAY + 0.06, (tt) => laySt(620, 740, 1, seg(tt, DLAY + 0.06, DLAY + 0.55), { rel: 0.45, air: 150 }), 0.05],   // acerta de novo
        [15.1, (tt) => { const x = curve([[0, 740], [15.1, 740], [CHIT, 600, 'l'], [DUR, 600]], tt); return walkSt(x, phD(-x, 230), { face: -1 }); }, 0.15],
        [CHIT, (tt) => stumbleBack(cartX(tt) + 44, { face: -1, air: 30, kick: 60 }), 0.06],   // o carrinho a acerta
        [CHIT + 0.1, (tt) => inCart(cartX(tt), -1, tt, { flail: true }), 0.08],   // cai dentro
        [CRASH1, (tt) => { const u = seg(tt, CRASH1, DSIT); return lift(stumbleBack(lerp(840, 690, u), { face: -1, air: 0, kick: 50 }), -220 * Math.sin(Math.PI * (0.12 + 0.88 * u))); }, 0.05],   // o tranco no poste a joga de volta
        [DSIT, (tt) => floorSit(690, { face: 1, lean: -0.8, head: 0.4 }), 0.1, easeIn],
        [16.85, (tt) => kneelSt(700, { face: 1, head: -0.3 }), 0.25],
        [17.2, (tt) => { const x = curve([[0, 700], [17.2, 700], [17.75, 1000, 'l'], [DUR, 1000]], tt); return walkSt(x, phD(x, 230)); }, 0.2],
        [17.75, (tt) => crossSt(1000, -1, { head: -0.15 }), 0.3],   // assiste de braços cruzados
        [20.8, (tt) => crossSt(1000, -1, { head: -0.45 }), 0.4],
        [CHEER + 0.1, (tt) => { const x = curve([[0, 1000], [CHEER + 0.1, 1000], [CHEER + 0.75, 390, 'l'], [DUR, 390]], tt); return runSt(x, phD(-x, 270), { face: -1, lean: 0.3 }); }, 0.2],
        [CHEER + 0.75, (tt) => clapSt(390, 1, tt), 0.4],
      ], t);
    },
  };
  const statesAt = (w) => { const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](w); R[k] = rigP(S[k]); } return { S, R }; };
  const hipW = (k, w) => { const st = stateOf[k](w); return [st.x, st.hipY]; };

  // ---------- a bola: com quem está, voando, no aro, quicando ----------
  const ballOf = (st) => (st && st.ball ? toWorld(st, st.ball) : null);
  const memo = {};
  const at = (k, tt) => () => { const key = k + tt; if (!memo[key]) memo[key] = ballOf(stateOf[k](tt)) || [600, BF]; return memo[key]; };
  const fixed = (p) => () => p;
  const rimRattle = (t, t0, d) => { const u = seg(t, t0, t0 + d), a = Math.PI + u * TAU * 1.6; return [RIMX + (RIMR - 8) * Math.cos(a), RIMY - BR - 6 * Math.abs(Math.sin(a * 2))]; };
  // [início, tipo, ...]: own k | fly alvo(fn) duração arco | roll de x até x2 em d | rattle d
  const BALL = [
    [0, 'own', 'obs'],
    [GO, 'fly', fixed([530, BF]), 0.14, -20],   // o toco: a bola explode no chão
    [GO + 0.14, 'fly', at('ego', 0.62), 0.48, 150],   // quica até a mão do Ego
    [0.62, 'own', 'ego'],
    [E1, 'net', 0.3], [E1 + 0.3, 'roll', 470, 1.05],
    [MPICK, 'own', 'mot'],
    [MREL, 'fly', fixed(RIMTOP), RAT0 - MREL, 330], [RAT0, 'rattle', RAT1 - RAT0], [RAT1, 'fly', fixed([690, BF]), 0.4, 120], [6.85, 'fly', at('ego', E2C), E2C - 6.85, 70],
    [E2C, 'own', 'ego'],
    [E2, 'fly', () => { const h = rigW(stateOf.mot(MBONK)).head; return [h[0] + 4, h[1] - D.headR - BR]; }, MBONK - E2, -10],   // passa pela rede e cai na cabeça dela
    [MBONK, 'fly', fixed([560, BF]), 0.4, 110], [MBONK + 0.4, 'roll', 440, 0.9],
    [DPICK, 'own', 'dis'],
    [DREL, 'fly', fixed(RIMTOP), DS1 - DREL, 260], [DS1, 'net', 0.25], [DS1 + 0.25, 'fly', at('ego', ECATCH), ECATCH - DS1 - 0.25, 60],
    [ECATCH, 'own', 'ego'],
    [STEAL, 'fly', at('dis', STEAL + 0.1), 0.1, 10],
    [STEAL + 0.1, 'own', 'dis'],
    [DREL2, 'fly', fixed(RIMTOP), DS2 - DREL2, 40], [DS2, 'net', 0.22], [DS2 + 0.22, 'roll', 420, 0.9],
    [16.45, 'own', 'ego'],
    [PASS, 'fly', at('obs', OCATCH), OCATCH - PASS, 30],
    [OCATCH, 'own', 'obs'],
    [BLOCK2, 'fly', fixed([340, BF]), 0.2, -20], [BLOCK2 + 0.2, 'roll', 330, 0.45],   // o toco nela
    [OPICK, 'own', 'obs'],
    [OREL, 'fly', fixed(RIMTOP), OS1 - OREL, 30], [OS1, 'net', 0.22], [OS1 + 0.22, 'fly', at('ego', ECATCH2), ECATCH2 - OS1 - 0.22, 60],
    [ECATCH2, 'own', 'ego'],
    [SNATCH, 'own', 'obs'],
    [BOOM, 'net', 0.2], [BOOM + 0.2, 'fly', () => [cartX(CATCH3) - 100, BF], 0.2, 140], [BOOM + 0.4, 'fly', at('obs', CATCH3), CATCH3 - BOOM - 0.4, 160],
    [CATCH3, 'own', 'obs'],
  ];
  function ballSeg(t) { let i = 0; while (i < BALL.length - 1 && t >= BALL[i + 1][0]) i++; return i; }
  function ballAt(t, S) {
    if (t >= RESET) t = 0;
    const i = ballSeg(t), s = BALL[i];
    const startOf = () => { const key = 'b' + i; if (!memo[key]) memo[key] = ballAt(s[0] - 1e-4, null); return memo[key]; };
    if (s[1] === 'own') { const st = S ? S[s[2]] : stateOf[s[2]](t), p = ballOf(st); if (p) return p; return startOf(); }
    if (s[1] === 'fly') { const A = startOf(), B = s[2](), u = seg(t, s[0], s[0] + s[3]);
      return [lerp(A[0], B[0], u), lerp(A[1], B[1], u) - s[4] * 4 * u * (1 - u)]; }
    if (s[1] === 'net') { const u = easeIn(seg(t, s[0], s[0] + s[2])), x = s[0] === BOOM ? RIMX - 30 : RIMX; return [x, lerp(RIMY - BR, BF, u)]; }
    if (s[1] === 'rattle') return rimRattle(t, s[0], s[2]);
    if (s[1] === 'roll') { const A = startOf(), u = seg(t, s[0], s[0] + s[3]), x = lerp(A[0], s[2], easeOut(u)), b = 90 * Math.exp(-u * 5) * Math.abs(Math.sin(u * 13)); return [x, Math.min(A[1], BF) - b]; }
    return [600, BF];
  }
  const ballRest = (tt) => ballAt(tt - 1e-3, null);
  const netK = (t) => { let k = 0; for (const n of NETS) { const d = t - n; if (d >= -0.02 && d < 0.8) k += Math.exp(-Math.max(0, d) * 6) * Math.sin(Math.max(0, d) * 30 + 1); } return k; };
  const rimBreak = (t) => (t >= RESET ? 0 : smooth(seg(t, BOOM, BOOM + 0.18)) * (1.25 + 0.12 * Math.exp(-(t - BOOM) * 3) * Math.sin((t - BOOM) * 18)));
  const rimWob = (t) => { let a = 0; for (const d of [E1, E2, HANG]) { const dd = t - d; if (dd >= 0 && dd < 1.0) a += 0.12 * Math.exp(-dd * 4) * Math.sin(dd * 26); }
    if (t > HANG && t < BOOM) a += 0.05 + 0.02 * Math.sin(TAU * t / 0.9); return a; };

  // ---------- câmera: planos de 1–2 s, transições suaves ----------
  const F0 = { cx: 625, cy: FLOOR - 400, s: 1.55, r: -0.03, fx: 1 };   // capa: os dois no alto, a cesta no quadro
  const fol = (k, o) => Object.assign({ s: 1.3, r: 0, fx: 1, fol: k, dx: 140, dy: -120 }, o);
  const C_ = (cx, cy, s, r) => ({ cx, cy: FLOOR - cy, s, r, fx: 1 });
  const SH = [
    [0.0, F0, 0],
    [0.22, C_(600, 470, 1.45, 0.04), 0.1],      // o toco
    [0.48, C_(540, 230, 1.45, -0.03), 0.22],    // a bola explode no chão, ela cai
    [0.95, C_(660, 340, 1.3, 0.02), 0.3],       // o Ego dribla
    [1.5, C_(720, 430, 1.15, -0.03), 0.25],     // sobe para enterrar
    [1.9, C_(790, 470, 1.5, 0.04), 0.1],        // a enterrada por cima dela
    [2.3, C_(850, 260, 1.45, -0.02), 0.25],     // ela no chão
    [2.8, C_(760, 320, 1.5, 0.02), 0.3],        // ele se exibe
    [3.2, fol('mot', { s: 1.35, dx: 120 }), 0.3],   // a Motivação chega correndo
    [3.95, C_(470, 330, 1.5, -0.03), 0.3],      // crossover
    [4.6, C_(480, 420, 1.1, 0.02), 0.3],
    [5.05, C_(420, 400, 1.55, -0.03), 0.2],     // o arremesso de longe
    [5.42, C_(600, 600, 0.98, 0.02), 0.3],      // a bola no ar e ela comemorando de costas
    [5.92, C_(800, 520, 2.1, -0.03), 0.22],     // a bola girando no aro
    [6.48, C_(480, 330, 1.45, 0.03), 0.25],     // ela vê
    [6.95, C_(700, 430, 1.2, -0.02), 0.3],      // rebote e enterrada
    [7.48, C_(780, 440, 1.6, 0.03), 0.12],
    [7.82, C_(790, 270, 1.6, -0.04), 0.15],     // a bola na cabeça
    [8.45, C_(770, 300, 1.35, 0.02), 0.3],      // ele ri, ela tonta
    [9.2, C_(560, 460, 0.9, 0.0), 0.4],         // aberto
    [9.85, fol('dis', { s: 1.3, dx: 130 }), 0.35],  // a Disciplina chega andando
    [10.85, C_(520, 330, 1.45, -0.02), 0.3],    // dribla no ritmo
    [11.5, C_(610, 360, 1.2, 0.02), 0.3],       // ele vai para trás
    [12.05, C_(560, 430, 1.5, -0.03), 0.25],    // o arremesso
    [12.6, C_(800, 520, 1.75, 0.03), 0.25],     // cesta
    [13.1, C_(700, 330, 1.3, -0.02), 0.3],      // o Ego com a bola
    [13.8, C_(560, 360, 1.35, 0.02), 0.3],      // a marcação
    [14.32, C_(600, 330, 1.75, -0.03), 0.15],   // o roubo
    [14.6, C_(730, 470, 1.35, 0.03), 0.25],     // cesta de novo
    [15.05, C_(420, 330, 1.12, -0.02), 0.3],    // ele vai até o carrinho
    [15.42, C_(330, 210, 1.55, 0.03), 0.15],    // o chute
    [15.66, C_(620, 300, 1.2, -0.03), 0.12],    // o carrinho a acerta
    [15.95, C_(870, 330, 1.35, 0.04), 0.12],    // bate no poste
    [16.3, C_(1000, 260, 1.35, -0.02), 0.3],    // ela voa do lado da Obsessão
    [16.9, fol('obs', { s: 1.25, dx: -60 }), 0.3],  // a Obsessão entra
    [17.6, C_(520, 380, 1.1, 0.02), 0.3],       // o passe
    [18.2, C_(540, 450, 1.5, -0.03), 0.22],     // o toco
    [18.78, C_(390, 300, 1.4, 0.03), 0.25],     // ela corre atrás da bola
    [19.3, C_(470, 320, 1.6, -0.03), 0.2],      // o drible: ele cai sentado
    [19.65, C_(730, 470, 1.35, 0.03), 0.25],    // a bandeja dela
    [20.25, C_(650, 360, 1.15, -0.02), 0.3],
    [20.92, C_(650, 430, 1.4, 0.03), 0.18],     // ele sobe; a cotovelada
    [21.3, C_(330, 330, 0.95, -0.04), 0.15],    // ela voa longe
    [21.85, C_(740, 560, 1.35, 0.02), 0.3],     // ele pendurado no aro, rindo, com a bola
    [22.4, C_(90, 170, 1.6, 0.0), 0.3],        // ela no chão, vermelha
    [22.95, C_(260, 330, 0.95, 0.02), 0.25],    // os faróis varrem o estacionamento
    [SM0, C_(140, 80, 3.0, 0.05), 0.25],        // câmera lenta: a mão no carrinho
    [23.86, C_(100, 90, 2.6, -0.03), 0.16],     // o rosto
    [rt(MGRAB) - 0.02, C_(380, 330, 1.05, 0.02), 0.12],   // empurra correndo
    [rt(HOP) - 0.02, C_(690, 470, 1.02, -0.04), 0.12],    // salta do carrinho: arranca a bola e enterra
    [24.95, C_(800, 380, 1.15, 0.03), 0.25],    // o Ego no carrinho, de cara no poste
    [25.6, C_(700, 340, 1.4, -0.02), 0.3],      // ela com a bola lá em cima
    [26.6, C_(620, 360, 1.12, 0.02), 0.35],     // as outras comemoram
    [27.7, C_(830, 260, 1.6, -0.02), 0.35],     // o Ego tonto no carrinho
    [28.6, C_(700, 560, 1.0, 0.01), 0.4],       // o aro quebrado
    [29.9, C_(680, 380, 1.4, 0), 0.4],          // a bola girando no dedo
    [UP0, C_(640, -40, 0.62, 0), 0.45],         // durante o teclado: o estacionamento inteiro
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

  // ---------- cenário: estacionamento do mercado fechado (céu, prédios, fachada, postes, poças, faixas no asfalto) ----------
  const HOR = FLOOR - 120;
  const STARS = (() => { const r = mulberry32(47), o = []; for (let i = 0; i < 90; i++) o.push([4200 * r() - 1500, FLOOR - 2300 + 1700 * r(), r()]); return o; })();
  const BLD = (() => { const r = mulberry32(57), o = []; let x = -1600; while (x < 2800) { const w = 140 + 220 * r(), h = 300 + 520 * r(); o.push([x, w, h, r()]); x += w + 10 + 40 * r(); } return o; })();
  const PUD = [[-60, 160, 1.0], [520, 210, 0.8], [980, 140, 0.9], [1350, 200, 0.7], [-520, 180, 0.8]];
  const ambK = (t) => clamp(0.8 - 0.28 * quietK(t) + 0.12 * carOn(t));
  function drawBG(c, t) {
    const A = ambK(t), cr = carOn(t);
    const sky = c.createLinearGradient(0, FLOOR - 2300, 0, HOR); sky.addColorStop(0, '#07080b'); sky.addColorStop(1, '#1d1e24');
    c.fillStyle = sky; c.fillRect(-1700, FLOOR - 2600, 5000, 2600 - (FLOOR - HOR) + 4);
    for (const [x, y, r] of STARS) { c.globalAlpha = 0.2 + 0.45 * r; disc(c, [x, y], 1.3 + 1.4 * r, '#f0efe8'); } c.globalAlpha = 1;
    // prédios da cidade ao fundo, com janelas acesas aqui e ali
    for (const [x, w, h, k] of BLD) { c.fillStyle = rgb(mixC([14, 14, 18], [24, 24, 30], k)); c.fillRect(x, HOR - 260 - h, w, h + 270);
      const r = mulberry32(Math.round(x * 7 + 3)); c.fillStyle = 'rgba(236,232,214,0.32)';
      for (let yy = HOR - 230 - h; yy < HOR - 300; yy += 46) for (let xx = x + 16; xx < x + w - 24; xx += 38) if (r() > 0.83) c.fillRect(xx, yy, 14, 20); }
    // a fachada do mercado fechado (letreiro apagado, sem letras) e a porta de enrolar
    c.fillStyle = '#121216'; c.fillRect(-1500, HOR - 300, 2300, 300);
    c.fillStyle = '#18181d'; c.fillRect(-1500, HOR - 300, 2300, 26);
    c.fillStyle = '#1e1e24'; c.fillRect(-600, HOR - 380, 900, 70); c.fillStyle = '#0d0d10'; c.fillRect(-586, HOR - 368, 872, 46);
    c.fillStyle = '#17171c'; for (let i = 0; i < 6; i++) c.fillRect(-1300 + i * 340, HOR - 210, 220, 210);
    c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 2; for (let i = 0; i < 6; i++) for (let y = HOR - 200; y < HOR; y += 14) { c.beginPath(); c.moveTo(-1300 + i * 340, y); c.lineTo(-1080 + i * 340, y); c.stroke(); }
    // fila de carrinhos encostados na fachada
    for (let i = 0; i < 5; i++) { const x = -980 + i * 26; c.strokeStyle = '#2a2a30'; c.lineWidth = 4; c.strokeRect(x, HOR - 70, 70, 40); }
    // postes de luz ao fundo (um apagado) com o cone de luz
    for (const [px, on] of [[-1100, 1], [200, 0], [1500, 1]]) { strokePts(c, [[px, HOR + 10], [px, HOR - 560]], 8, '#0c0c0e'); strokePts(c, [[px, HOR - 560], [px + 60, HOR - 570]], 6, '#0c0c0e');
      if (on) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(px + 60, HOR - 560, 0, px + 60, HOR - 560, 260); g.addColorStop(0, 'rgba(236,232,214,0.22)'); g.addColorStop(1, 'rgba(236,232,214,0)'); c.fillStyle = g; c.fillRect(px - 220, HOR - 830, 560, 560); c.restore(); disc(c, [px + 60, HOR - 562], 9, '#efece0'); } }
    // o asfalto
    const back = c.createLinearGradient(0, HOR, 0, FLOOR); back.addColorStop(0, rgb(mixC([16, 16, 18], [34, 34, 36], A))); back.addColorStop(1, rgb(mixC([22, 22, 24], [58, 58, 60], A)));
    c.fillStyle = back; c.fillRect(-1700, HOR, 5000, FLOOR - HOR);
    const fl = c.createLinearGradient(0, FLOOR - 6, 0, FLOOR + 700); fl.addColorStop(0, rgb(mixC([24, 24, 25], [84, 84, 86], A))); fl.addColorStop(0.35, rgb(mixC([14, 14, 15], [50, 50, 52], A))); fl.addColorStop(1, '#060607');
    c.fillStyle = fl; c.fillRect(-1700, FLOOR - 6, 5000, 1400);
    // faixas das vagas no fundo e a linha do garrafão pintada no asfalto
    c.fillStyle = rgb(mixC([40, 40, 42], [120, 120, 122], A), 1, 0.5); for (let x = -1400; x < 2600; x += 210) { c.beginPath(); c.moveTo(x, HOR + 6); c.lineTo(x + 8, HOR + 6); c.lineTo(x - 30, FLOOR - 40); c.lineTo(x - 44, FLOOR - 40); c.closePath(); c.fill(); }
    c.fillStyle = rgb(mixC([50, 50, 52], [170, 170, 170], A), 1, 0.55); c.fillRect(360, FLOOR + 6, 500, 6); c.fillRect(520, FLOOR + 6, 8, 60); c.fillRect(-200, FLOOR + 40, 1300, 5);
    // poças refletindo a lâmpada do poste
    for (const [x, w, k] of PUD) { c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(x, FLOOR + 70, w, 14, 0, 0, TAU); c.fill();
      c.fillStyle = `rgba(230,228,220,${(0.07 * k * A + 0.12 * cr).toFixed(3)})`; c.beginPath(); c.ellipse(x, FLOOR + 68, w * 0.8, 9, 0, 0, TAU); c.fill(); }
    drawCrate(c, t);
  }
  function drawCrate(c, t) {   // o caixote onde a Motivação senta
    const A = ambK(t), col = rgb(mixC([30, 30, 32], [112, 110, 106], A)), dk = rgb(mixC([18, 18, 20], [76, 74, 72], A)), x = 1095;
    c.fillStyle = OUT; c.fillRect(x - 58, FLOOR - 98, 116, 100); c.fillStyle = col; c.fillRect(x - 52, FLOOR - 92, 104, 88);
    c.fillStyle = dk; c.fillRect(x - 52, FLOOR - 64, 104, 6); c.fillRect(x - 52, FLOOR - 34, 104, 6);
  }
  // os faróis do carro que entra no estacionamento (a salvação)
  function drawHeadlights(c, t) {
    const k = carOn(t); if (k < 0.01) return; const sx = sweepX(t), src = [-760, FLOOR - 60];
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const dy of [0, 26]) { const g = c.createLinearGradient(src[0], 0, sx + 500, 0); g.addColorStop(0, `rgba(255,252,240,${(0.3 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(255,252,240,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(src[0], src[1] + dy - 8); c.lineTo(sx + 500, FLOOR - 330 + dy); c.lineTo(sx + 500, FLOOR + 90 + dy); c.lineTo(src[0], src[1] + dy + 8); c.closePath(); c.fill(); }
    const g = c.createRadialGradient(sx, FLOOR - 90, 0, sx, FLOOR - 90, 300); g.addColorStop(0, `rgba(255,252,240,${(0.22 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(255,252,240,0)'); c.fillStyle = g; c.fillRect(sx - 300, FLOOR - 390, 600, 600);
    c.restore();
  }
  // ---------- a tabela: poste, braço, tabela, lâmpada em cima ----------
  function drawHoopBack(c, t) {
    const A = ambK(t), L = lampK(t), col = rgb(mixC([26, 26, 30], [92, 92, 98], A)), wob = rimWob(t) * 0.3;
    strokePts(c, [[POLE, FLOOR + 4], [POLE, FLOOR - 760]], 26, OUT); strokePts(c, [[POLE, FLOOR + 4], [POLE, FLOOR - 760]], 16, col);
    strokePts(c, [[POLE, RIMY - 70], [BOARD + 8, RIMY - 70 + wob * 20]], 14, OUT); strokePts(c, [[POLE, RIMY - 70], [BOARD + 8, RIMY - 70 + wob * 20]], 7, col);
    strokePts(c, [[POLE, RIMY - 10], [BOARD + 8, RIMY - 40 + wob * 20]], 12, OUT); strokePts(c, [[POLE, RIMY - 10], [BOARD + 8, RIMY - 40 + wob * 20]], 6, col);
    c.save(); c.translate(BOARD, RIMY - 60); c.rotate(wob * 0.3); c.fillStyle = OUT; c.fillRect(-12, -120, 24, 196); c.fillStyle = rgb(mixC([40, 40, 44], [176, 176, 172], A)); c.fillRect(-7, -115, 14, 186); c.restore();
    // a lâmpada no alto do poste, virada para a quadra
    strokePts(c, [[POLE, FLOOR - 760], [POLE - 150, FLOOR - 790]], 12, OUT); strokePts(c, [[POLE, FLOOR - 760], [POLE - 150, FLOOR - 790]], 6, col);
    c.fillStyle = OUT; c.fillRect(POLE - 200, FLOOR - 806, 70, 26); c.fillStyle = rgb(mixC([60, 60, 60], [250, 248, 236], L)); c.fillRect(POLE - 196, FLOOR - 788, 62, 8);
    c.save(); c.globalCompositeOperation = 'lighter'; const lp = [POLE - 165, FLOOR - 780];
    const g = c.createLinearGradient(0, lp[1], 0, FLOOR + 40); g.addColorStop(0, `rgba(255,250,236,${(0.16 * L).toFixed(3)})`); g.addColorStop(1, `rgba(255,250,236,${(0.04 * L).toFixed(3)})`);
    c.fillStyle = g; c.beginPath(); c.moveTo(lp[0] - 30, lp[1]); c.lineTo(lp[0] + 30, lp[1]); c.lineTo(lp[0] + 480, FLOOR + 40); c.lineTo(lp[0] - 620, FLOOR + 40); c.closePath(); c.fill();
    const g2 = c.createRadialGradient(lp[0], lp[1], 0, lp[0], lp[1], 90); g2.addColorStop(0, `rgba(255,250,236,${(0.5 * L).toFixed(3)})`); g2.addColorStop(1, 'rgba(255,250,236,0)'); c.fillStyle = g2; c.fillRect(lp[0] - 90, lp[1] - 90, 180, 180);
    c.restore();
  }
  // o aro (visto de lado) e a rede; quebra na salvação e fica pendurado
  function rimPts(t) { const a = -(rimWob(t) + rimBreak(t)), o = [BOARD - 8, RIMY], p = (dx, dy) => [o[0] + dx * Math.cos(a) - dy * Math.sin(a), o[1] + dx * Math.sin(a) + dy * Math.cos(a)];
    return { a, o, p }; }
  function drawRim(c, t, front) {
    const A = ambK(t), { a, p } = rimPts(t), nk = netK(t), L = clamp(A + 0.15);
    const ctr = p(-(BOARD - 8 - RIMX), 0), dir = [Math.cos(a), Math.sin(a)];
    if (!front) { strokePts(c, [p(0, 0), p(-(2 * RIMR + 6), 0)], 12, OUT); return; }
    // rede: linhas do aro descendo e afinando
    c.save(); c.globalAlpha = 0.85; const top = (u) => [ctr[0] - RIMR * dir[0] * (1 - 2 * u), ctr[1] - RIMR * dir[1] * (1 - 2 * u)];
    const down = [-Math.sin(a), Math.cos(a)], sway = 10 * nk;
    for (let i = 0; i <= 6; i++) { const u = i / 6, s0 = top(u), bx = ctr[0] + (u - 0.5) * 44 + sway * Math.sin(u * 3) + 72 * down[0], by = ctr[1] + 72 * down[1] - 6 * nk;
      strokePts(c, [s0, [bx, by]], 5, OUT); strokePts(c, [s0, [bx, by]], 2.4, rgb(mixC([70, 70, 74], [220, 220, 214], L))); }
    for (const v of [0.35, 0.7]) { const l = top(0), r = top(1), lb = [lerp(l[0], ctr[0] - 22 + 72 * down[0], v), lerp(l[1], ctr[1] + 72 * down[1], v)], rb = [lerp(r[0], ctr[0] + 22 + 72 * down[0], v), lerp(r[1], ctr[1] + 72 * down[1], v)];
      strokePts(c, [lb, rb], 2.4, rgb(mixC([70, 70, 74], [210, 210, 204], L))); }
    c.restore();
    strokePts(c, [p(0, 0), p(-(2 * RIMR + 6), 0)], 13, OUT); strokePts(c, [p(0, 0), p(-(2 * RIMR + 6), 0)], 7, rgb(mixC([70, 70, 74], [236, 234, 226], L)));
  }
  // o carrinho de compras (cesto aramado, cabo, rodinhas); quem está dentro é desenhado entre o fundo e a frente
  function drawCart(c, t, front) {
    const x = cartX(t), A = ambK(t), hl = carOn(t) * (1 - smooth(seg(Math.abs(x - sweepX(t)), 120, 420))), L = clamp(A + 0.5 * hl), sh = cartShake(t);
    const glow = span(t, LAMP + 0.3, LAMP + 0.45, MGRAB, MGRAB + 0.4);
    c.save(); c.translate(x, FLOOR - 14); c.rotate(sh); c.translate(-x, -(FLOOR - 14));
    const col = rgb(mixC([56, 56, 60], [206, 206, 202], L)), dk = rgb(mixC([34, 34, 38], [130, 130, 128], L));
    const bL = [x - 64, FLOOR - 162], bR = [x + 66, FLOOR - 162], dL = [x - 50, FLOOR - 72], dR = [x + 56, FLOOR - 76];
    if (!front) {
      if (glow > 0.01) { c.save(); c.globalAlpha = 0.22 * glow; c.filter = 'blur(18px)'; c.fillStyle = '#f6f4ec'; c.fillRect(x - 80, FLOOR - 180, 160, 170); c.restore(); }   // o brilho no carrinho
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(x, FLOOR - 4, 80, 8, 0, 0, TAU); c.fill();
      for (const w of [[x - 44, FLOOR - 14], [x + 48, FLOOR - 14]]) { disc(c, w, 15, OUT); disc(c, w, 9, dk); }
      strokePts(c, [[x - 44, FLOOR - 14], dL], 10, OUT); strokePts(c, [[x + 48, FLOOR - 14], dR], 10, OUT); strokePts(c, [[x - 44, FLOOR - 14], dL], 5, dk); strokePts(c, [[x + 48, FLOOR - 14], dR], 5, dk);
      strokePts(c, [[x - 44, FLOOR - 30], [x + 48, FLOOR - 30]], 8, OUT); strokePts(c, [[x - 44, FLOOR - 30], [x + 48, FLOOR - 30]], 4, dk);
      strokePts(c, [bL, [x - 74, FLOOR - 168]], 12, OUT); strokePts(c, [bL, [x - 74, FLOOR - 168]], 6, col);   // o cabo
      strokePts(c, [[x - 80, FLOOR - 168], [x - 70, FLOOR - 168]], 14, OUT);
    }
    c.save(); c.globalAlpha = front ? 0.9 : 0.55;
    for (let i = 0; i <= 7; i++) { const u = i / 7; strokePts(c, [P2(bL, bR, u), P2(dL, dR, u)], front ? 4 : 3, dk); }
    for (let j = 1; j <= 3; j++) { const v = j / 4; strokePts(c, [P2(bL, dL, v), P2(bR, dR, v)], front ? 4 : 3, dk); }
    c.restore();
    strokePts(c, [bL, bR, dR, dL, bL], 11, OUT); strokePts(c, [bL, bR, dR, dL, bL], 5, col);
    c.restore();
  }
  function drawBall(c, t, p) {
    if (!p) return; const A = ambK(t), L = clamp(A + 0.12 + 0.3 * carOn(t) * (1 - smooth(seg(Math.abs(p[0] - sweepX(t)), 150, 500))));
    const sh = clamp(1 - (BF - p[1]) / 500); c.fillStyle = `rgba(0,0,0,${(0.35 * sh).toFixed(3)})`; c.beginPath(); c.ellipse(p[0], FLOOR - 2, 26 * (0.5 + 0.5 * sh), 6, 0, 0, TAU); c.fill();
    disc(c, p, BR + D.ol, OUT); disc(c, p, BR, rgb(mixC([60, 60, 62], [212, 210, 204], L)));
    const rot = p[0] / BR; c.save(); c.translate(p[0], p[1]); c.rotate(rot); c.strokeStyle = 'rgba(12,12,14,0.85)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-BR, 0); c.lineTo(BR, 0); c.stroke(); c.beginPath(); c.moveTo(0, -BR); c.lineTo(0, BR); c.stroke();
    c.beginPath(); c.arc(-BR * 1.15, 0, BR * 0.8, -0.95, 0.95); c.stroke(); c.beginPath(); c.arc(BR * 1.15, 0, BR * 0.8, Math.PI - 0.95, Math.PI + 0.95); c.stroke(); c.restore();
    c.fillStyle = 'rgba(255,255,255,0.16)'; c.beginPath(); c.arc(p[0] - 6, p[1] - 7, 8, 0, TAU); c.fill();
  }
  const lightOf = (k, t, st) => clamp(ambK(t) + 0.12 * lampK(t) * (1 - smooth(seg(Math.abs(st.x - 700), 250, 600))) + 0.3 * carOn(t) * (1 - smooth(seg(Math.abs(st.x - sweepX(t)), 150, 500))));
  function drawChar(c, k, t, st, R) {
    c.save();
    if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, lightOf(k, t, st), o);
    c.restore();
  }
  function dust(c, t, ti, px, py, n, spd, seed) {   // poeira / respingo quando alguém cai
    const d = t - ti; if (d < 0 || d > 0.8) return;
    const r = mulberry32(seed), fade = 1 - d / 0.8;
    for (let i = 0; i < n; i++) { const vx = (r() - 0.5) * 2 * spd, vy = -spd * (0.3 + 0.7 * r()), x = px + vx * d, y = py + vy * d + 900 * d * d; if (y > FLOOR + 10) continue;
      c.globalAlpha = 0.8 * fade; disc(c, [x, y], 2 + 3 * r(), 'rgba(220,218,210,1)'); }
    c.globalAlpha = 1;
  }
  function sparks(c, t, ti, px, py, n, seed) {   // faíscas no aro / no poste
    const d = t - ti; if (d < 0 || d > 0.45) return; const r = mulberry32(seed);
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) { const a = -Math.PI * r(), sp = 300 + 500 * r(), x = px + Math.cos(a) * sp * d, y = py + Math.sin(a) * sp * d + 700 * d * d;
      c.globalAlpha = (1 - d / 0.45) * (0.5 + 0.5 * r()); strokePts(c, [[x, y], [x - Math.cos(a) * 14, y - Math.sin(a) * 14 - 8]], 3, '#fffbee'); }
    c.restore(); c.globalAlpha = 1;
  }
  const IN_CART = (k, t) => (k === 'dis' && t >= CHIT && t < CRASH1 + 0.02) || (k === 'ego' && t >= ELAND - 0.04);
  function drawWorld(c, t, C, M, S, R) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawBG(c, t);
    drawHoopBack(c, t); drawRim(c, t, false);
    drawCart(c, t, false);
    for (const k of KS) if (!IN_CART(k, t)) drawChar(c, k, t, S[k], R[k]);
    const bp = t < RESET ? ballAt(t, S) : ballAt(0, null);
    const inNet = BALL[ballSeg(t)][1] === 'net' && t < RESET;
    if (!inNet) drawBall(c, t, bp);
    for (const k of KS) if (IN_CART(k, t)) drawChar(c, k, t, S[k], R[k]);
    drawCart(c, t, true);
    if (inNet) drawBall(c, t, bp);
    drawRim(c, t, true);
    drawHeadlights(c, t);
    if (pain(t) > 0.05) { const hp = rigW(S.obs).sh; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
    if (t < RESET) {
      for (const d of DUNKS) sparks(c, t, d, RIMX - 20, RIMY, d === BOOM ? 40 : 14, Math.round(d * 100));
      sparks(c, t, CRASH1, POLE - 20, FLOOR - 120, 20, 81); sparks(c, t, CRASH2, POLE - 20, FLOOR - 140, 26, 82);
      dust(c, t, GO + 0.14, 530, FLOOR - 10, 22, 300, 11); dust(c, t, OSIT, 470, FLOOR - 10, 12, 220, 16); dust(c, t, OSIT2, 885, FLOOR - 10, 12, 220, 17); dust(c, t, MSIT, 810, FLOOR - 10, 12, 220, 18);
      dust(c, t, DSIT, 690, FLOOR - 10, 14, 240, 19); dust(c, t, ESIT, 470, FLOOR - 10, 14, 240, 20); dust(c, t, OLAND, -20, FLOOR - 10, 16, 260, 21);
      dust(c, t, OLAND2, 715, FLOOR - 10, 18, 300, 22); dust(c, t, BLOCK2 + 0.2, 340, FLOOR - 10, 12, 220, 23);
    }
  }
  // ---------- nomes ----------
  function label(c, k, t, x, y, font, vis) {
    const hide = Math.max(kbDark(t), 1 - smooth(seg(y, 330, 420)), 1 - vis); if (hide > 0.99 || x < -150 || x > W + 150) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (1 - hide); c.font = `700 ${font}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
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
    for (const o of L) if (o.y > -100 && o.y < H + 100 && o.x > -o.w / 2 && o.x < W + o.w / 2) label(c, o.k, t, clamp(o.x, o.w / 2 + 6, W - o.w / 2 - 6), o.y, font, o.vis);   // o nome nunca sai da tela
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
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${Math.min(0.6, fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const lz = w >= LAMP && w < LAMP + 0.3 ? 0.1 * (1 - seg(w, LAMP, LAMP + 0.3)) : 0; if (lz > 0.01) { c.fillStyle = `rgba(255,252,240,${lz.toFixed(3)})`; c.fillRect(0, 0, W, H); }   // os faróis acendem
    const slow = span(t, SM0, SM0 + 0.08, SM1 - 0.05, SM1 + 0.05); if (slow > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.18 * slow).toFixed(3)})`; c.fillRect(0, 0, W, 150); c.fillRect(0, H - 150, W, 150); }   // faixas da câmera lenta
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const bo = blackout(t); if (bo > 0.005) { c.fillStyle = `rgba(0,0,0,${bo.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }

  // agenda de sons (tempo real): as quicadas da bola saem da própria trajetória
  const R_ = (x) => +rt(x).toFixed(3);
  const BOUNCES = (() => { const o = []; let prev = null, pv = 0; for (let w = 0.01; w < RESET; w += 1 / 240) { const y = ballAt(w, null)[1], v = prev == null ? 0 : y - prev;
    if (pv > 0.6 && v <= 0.05 && y > BF - 6) o.push(R_(w)); pv = v; prev = y; } return o; })();
  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), impacts: IMPACTS, boom: R_(BOOM), save: R_(SAVE), mgrab: R_(MGRAB), hop: R_(HOP), leap: R_(LEAP), eland: R_(ELAND), crash2: R_(CRASH2),
    bounces: BOUNCES, dunks: [E1, E2], nets: [E1, E2, DS1, DS2, OS1], rattle: [RAT0, RAT1], blocks: [GO, BLOCK2], bonk: MBONK, steal: STEAL, kick: KICKC, chit: CHIT, crash1: CRASH1, hang: HANG,
    cartRoll: [[KICKC, CRASH1], [CRASH1, 17.2], [R_(MGRAB), R_(CRASH2)]], lamp: LAMP, quiet: [QUIET, R_(SAVE)], slow: [SM0, SM1, SM2], up0: UP0, dark: [DK0, END0],
    squeaks: [1.6, 3.75, 4.3, 4.65, 7.3, 13.75, 14.0, 17.65, 19.36, 19.45, 20.8, 20.55], shots: [MREL, DREL, DREL2, OREL, 0.2, PASS].map((x) => +(x - 0.05).toFixed(3)), jumps: [E1T, E2T, MSHOT + 0.1, DSHOT + 0.1, OSHOT + 0.05, OLAY, E3T, R_(LEAP)],
    falls: [[OSIT, 0.8], [OSIT2, 0.9], [MSIT, 0.8], [DSIT, 1.0], [ESIT, 0.9], [OLAND, 1.0], [R_(OLAND2), 0.6]],
    steps: [[1.22, 1.6, 0.2], [3.15, 3.7, 0.28], [3.3, 3.7, 0.28], [MIN, MPICK, 0.17], [6.2, 6.55, 0.25], [6.9, 7.3, 0.17], [8.95, 9.6, 0.2], [9.4, 9.8, 0.26], [DIN, DPICK, 0.27], [13.05, ECATCH, 0.17], [13.3, 13.75, 0.27],
      [15.0, 15.38, 0.17], [15.1, CHIT, 0.27], [16.0, 16.4, 0.27], [OIN, 17.65, 0.18], [18.85, OPICK, 0.17], [20.12, ECATCH2, 0.16], [20.22, 20.55, 0.27], [17.2, 17.6, 0.27], [R_(MGRAB), R_(HOP), 0.08], [CHEER, CHEER + 0.75, 0.17]],
    claps: [CHEER + 0.8, 31.3, 0.8], cheerHop: [[5.42, RAT1], [CHEER + 0.55, 31.3]],
    moans: [GO + 0.02, OSIT + 0.02, OHIT + 0.02, OSIT2 + 0.05, BLOCK2 + 0.02, ELB + 0.02, OLAND + 0.1, 22.2, R_(SAVE) + 0.02, R_(LEAP) + 0.01, R_(BOOM) + 0.02],
    egoGrunts: [E1 - 0.05, E2 - 0.05, KICKC - 0.05, BLOCK2 - 0.05, ESIT, ELB - 0.03, R_(ELAND), R_(CRASH2)], laughs: [2.8, 8.3, 15.65, 17.1, 21.7, 22.6],
    effort: [MSHOT + 0.1, DSHOT + 0.1, MSIT, MBONK, STEAL, CHIT].map((x) => x - 0.05), ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
