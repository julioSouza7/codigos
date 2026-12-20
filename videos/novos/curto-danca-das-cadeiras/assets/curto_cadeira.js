// Formato curto (cadeira): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · CADEIRA — JOGO DE FESTA: DANÇA DAS CADEIRAS NA LAJE (35 s, papéis invertidos) =================
  // Formato novo (20/12): um jogo de festa com eliminação por rodadas. Não é corrida, nem luta, nem tela dividida, nem flashback,
  // nem prova de fôlego, nem cooperação. Uma laje de noite com um varal de lâmpadas, cadeiras em cima de um tapete velho.
  // A regra do jogo é a luz: quando o varal apaga, todo mundo senta; quem fica sem cadeira sai. Sem música (só o som do lugar).
  // Sem frase no começo; o único texto é o teclado no fim.
  //  - 0 s (capa): os 4 andando em volta de 3 cadeiras, tensos, debaixo do varal aceso.
  //    0,3 s: a luz estoura e apaga, todos mergulham nas cadeiras; a Motivação senta na frente da Obsessão, que cai no chão;
  //    1,15 s: a Motivação pula comemorando antes da hora; 1,9 s: a Obsessão se joga na cadeira vazia e a Motivação senta no chão (2º golpe).
  //  - A Motivação leva a cadeira que sobrou para o canto e assiste emburrada.
  //  - Rodada 2 (Ego, Disciplina, Obsessão; 2 cadeiras): a Disciplina anda no ritmo, sem pressa; o Ego finge que vai sentar.
  //    A luz apaga: a Disciplina senta primeiro, com calma; o Ego puxa a cadeira de baixo dela (trapaça) e senta. Depois chuta
  //    a outra cadeira para fora da laje. A Disciplina vai assistir ao lado da Motivação.
  //  - Final (Ego × Obsessão; 1 cadeira): a luz pisca e o Ego senta à toa; corre, dá uma ombrada nela e ela cai de joelhos;
  //    ela se levanta, corre e passa ele. A luz apaga: ela senta primeiro; o Ego a empurra por cima do encosto e ela cai longe.
  //    Ele se exibe para as duas, faz reverência e vai sentar devagar.
  //  - A SALVAÇÃO: um fogo de artifício ilumina a ponta do TAPETE do lado da mão dela; câmera lenta + close na mão e no rosto;
  //    ela puxa o tapete, a cadeira vem até ela e o Ego senta no ar e cai no chão. As luzes voltam com fogos; ela sobe na cadeira.
  //    No fim tudo escurece e é o começo de novo: o fim emenda no 1º quadro.
  const DUR = 35.0, TAU = 2 * Math.PI;
  const ACCB = [168, 62, 52];
  const KS = ['mot', 'dis', 'obs', 'ego'];
  const NAMES = { ego: 'EGO', obs: 'OBSESSÃO', mot: 'MOTIVAÇÃO', dis: 'DISCIPLINA' };
  const HERO = 'obs';   // papéis invertidos (16/12): a Obsessão sempre sai por cima; o vermelho de dor é só dela
  const SEATY = FLOOR - 118;   // altura do assento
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
    face: u < 0.5 ? (A.face || 1) : (B.face || 1), dep: lerp(A.dep || 0, B.dep || 0, u), ly: lerp(A.ly || 0, B.ly || 0, u) });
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
  // rodada 1 (4 jogadores, 3 cadeiras)
  const GO1 = 0.3, MSIT1 = 0.55, OBUMP = 0.6, OFALL = 0.72, MCHEER = 1.15, OSTEAL = 1.85, OSIT1 = 2.02, MBACK = 2.05, MFALL = 2.25, LON1 = 3.2;
  const DRAG0 = 3.35, DRAG1 = 4.85, MSEAT = 5.05, W2 = 4.3;
  // rodada 2 (3 jogadores, 2 cadeiras)
  const EFAKE = 6.0, GO2 = 7.6, DSIT2 = 7.85, OSIT2 = 7.9, EGRAB = 8.1, YANK2 = 8.18, DFALL = 8.4, ESIT2 = 8.75, LON2 = 9.6, OUP2 = 9.7, EUP2 = 9.8, KICK = 10.12, DWALK = 10.0, DSEAT = 11.25;
  // final (Ego × Obsessão; 1 cadeira)
  const W3S = 11.4, FK = 12.9, EFSIT = 13.08, EFUP = 13.55, BUMP = 14.6, OKNEE = 14.9, ORUN = 15.3, GO3 = 16.8, OSIT3 = 17.0, PUSH = 17.18, OLAND = 17.55;
  const SHOW = 17.8, BOW = 18.85, QUIET = 19.45, FWS = 19.9, ESIT0 = 20.1, GRIP = 20.32, YANK = 20.5, ELAND = 20.82, BOOM = 20.86, OSIT4 = 21.05, OSTAND = 21.75, CHEER = 21.6, ORELAX = 24.9;
  const UP0 = 31.4, DK0 = 33.15, RESET = 33.45, END0 = 33.5;
  // câmera lenta + arrancada (tempo real -> tempo do mundo): 0,7 s a 0,3x e depois 0,7 s a 1,7x (soma zero, o resto do vídeo não muda)
  const SM0 = 20.25, SM1 = 20.95, SM2 = 21.65;
  const wt = (r) => (r < SM0 || r >= SM2 ? r : r < SM1 ? SM0 + 0.3 * (r - SM0) : SM0 + 0.3 * (SM1 - SM0) + 1.7 * (r - SM1));
  const rt = (w) => { const w1 = SM0 + 0.3 * (SM1 - SM0); return w < SM0 || w >= SM2 ? w : w < w1 ? SM0 + (w - SM0) / 0.3 : SM1 + (w - w1) / 1.7; };
  const IMPACTS = [[GO1, 1.4], [MSIT1, 0.6], [OFALL, 0.9], [OSIT1, 1.2], [MFALL, 1.0], [LON1, 0.6], [EFAKE + 0.15, 0.5], [GO2, 1.0], [YANK2, 0.8], [DFALL, 1.0], [ESIT2, 0.5], [LON2, 0.5], [KICK, 1.1],
    [FK, 0.7], [EFSIT, 0.6], [BUMP, 1.0], [OKNEE, 0.7], [GO3, 1.1], [OSIT3, 0.6], [PUSH, 1.0], [OLAND, 1.1], [rt(GRIP), 0.9], [rt(YANK), 1.0], [rt(BOOM), 1.7], [rt(OSIT4), 0.7]];
  // a luz do varal: 1 aceso, 0 apagado (a regra do jogo)
  const OFFS = [[GO1, LON1], [GO2, LON2], [FK, FK + 0.15], [GO3, BOOM]];
  const lamp = (t) => { if (t >= RESET) return 1; let v = 1; for (const [a, b] of OFFS) if (t >= a - 0.01 && t < b + 0.08) v = Math.min(v, 1 - clamp((t - a + 0.01) / 0.04) + clamp((t - b) / 0.08)); return clamp(v); };
  // fogos de artifício: [tempo, x, y, tamanho]
  const FW = [[FWS, 860, FLOOR - 900, 1.0], [BOOM, 300, FLOOR - 1000, 1.3], [BOOM + 0.25, 800, FLOOR - 1150, 1.1], [BOOM + 0.6, 560, FLOOR - 850, 0.9], [22.6, 120, FLOOR - 950, 1.0],
    [23.4, 950, FLOOR - 1050, 1.1], [24.3, 420, FLOOR - 1180, 1.0], [25.6, 760, FLOOR - 920, 0.9], [27.0, 200, FLOOR - 1100, 1.0], [28.4, 900, FLOOR - 980, 1.0], [29.8, 480, FLOOR - 1050, 0.9]];
  const fwFlash = (t) => { let s = 0; for (const [ti, , , a] of FW) { const d = t - ti; if (d >= 0 && d < 1.0) s += 0.55 * a * Math.exp(-d * 5); } return s; };
  const jitOf = (t, ph) => Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph);
  const pain = (t) => { if (t < OFALL || t >= RESET) return 0;   // branca na capa; o vermelho cresce a cada vez que ela perde e chega no máximo na salvação
    const up = 0.12 * smooth(seg(t, OFALL, OFALL + 0.6)) + 0.08 * smooth(seg(t, EFAKE, EFAKE + 0.6)) + 0.15 * smooth(seg(t, BUMP, BUMP + 0.5)) + 0.25 * smooth(seg(t, OLAND, OLAND + 0.6)) + 0.4 * smooth(seg(t, QUIET, GRIP));
    return clamp(up * (1 - smooth(seg(t, 24.5, 30.0)))); };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));
  const blackout = (t) => 0.95 * smooth(seg(t, DK0, DK0 + 0.28)) * (1 - smooth(seg(t, END0 + 0.1, 34.35)));

  // ---------- poses (coordenadas locais; face -1 espelha em torno de x) ----------
  const L0 = (x, o) => Object.assign({ prefF: 'down', prefB: 'down', face: 1 }, o);
  const lift = (st, dy) => { st.hipY += dy; st.hands = st.hands.map((h) => [h[0], h[1] + dy]); return st; };
  const inLane = (st, ly) => { lift(st, ly); st.ly = ly; return st; };   // ly > 0: mais perto da câmera; ly < 0: atrás das cadeiras
  const loc = (x, face, p) => (face === -1 ? [2 * x - p[0], p[1]] : p);   // alvo do mundo -> coordenada local
  function runSt(x, ph, o = {}) {
    const amp = o.amp ?? 1, s = Math.sin(ph), c = Math.cos(ph);
    const hipY = FLOOR - 150 - 9 * Math.abs(c) * amp;
    const fF = [x + 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, c) * amp], fB = [x - 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, -c) * amp];
    const lean0 = (o.lean ?? 0.32) - 0.5 * (o.up || 0), ru = clamp((amp - 0.45) / 0.55);   // braços em pêndulo (19/12): andando solto, correndo dobrado
    const sw = armSwing(x, hipY, lean0, ph, { swing: 0.42 + 0.4 * ru, bend: 0.6 + 0.8 * ru, lift: 0.1 + 0.25 * ru });
    let hands = sw.hands, pf = o.hands || (o.up || 0) > 0.5 ? 'down' : 'back';
    if (o.hands) hands = o.hands(hipY, hands);
    return L0(x, { prefF: pf, prefB: pf, x, hipY, lean: o.lean ?? 0.32, head: o.head ?? -0.15, legs: legsTo([x, hipY], fF, fB), hands, face: o.face || 1, dep: o.dep || 0 });
  }
  const walkSt = (x, ph, o = {}) => runSt(x, ph, Object.assign({ amp: 0.45, lean: 0.08, head: -0.05 }, o));
  const standSt = (x, o = {}) => { const hip = [x, FLOOR - 160 + (o.dy || 0)]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.08, head: o.head ?? -0.05,
    legs: legsTo(hip, o.fF || [x + 22, FLOOR - 12], o.fB || [x - 30, FLOOR - 12]), hands: o.hands ? o.hands(hip[1]) : [[x + 22, hip[1] + 62], [x + 2, hip[1] + 64]], face: o.face || 1, dep: o.dep || 0 }); };
  const stumbleFwd = (x, o = {}) => { const hip = [x, FLOOR - 118]; return L0(x, { x, hipY: hip[1], lean: 1.05, head: 0.3, legs: legsTo(hip, [x + 50, FLOOR - 12], [x - 70, FLOOR - 60]),
    hands: [[x + 150, FLOOR - 120], [x + 130, FLOOR - 140]], face: o.face || 1 }); };
  const proneSt = (x, o = {}) => { const hip = [x, FLOOR - 40]; return L0(x, { x, hipY: hip[1], lean: 1.5, head: o.head ?? -0.7, legs: legsTo(hip, [x - 150, FLOOR - 16], [x - 158, FLOOR - 26]),
    hands: [[x + 150 + (o.reach || 0), FLOOR - 14 - (o.lift || 0)], [x + 105 + 0.5 * (o.reach || 0), FLOOR - 14]], prefF: 'back', prefB: 'back', face: o.face || 1 }); };
  const kneelSt = (x, o = {}) => { const hip = [x, FLOOR - 92]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.35, head: o.head ?? -0.25, legs: legsTo(hip, [x + 72, FLOOR - 12], [x - 92, FLOOR - 16]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 66, FLOOR - 104], [x + 34, FLOOR - 82]], face: o.face || 1 }); };
  const stumbleBack = (x, o = {}) => { const hip = [x, FLOOR - 112]; return L0(x, { x, hipY: hip[1], lean: -0.42, head: -0.3, legs: legsTo(hip, [x + 55, FLOOR - 12 - (o.kick || 0)], [x - 62, FLOOR - 12]),
    hands: [[x + 40, hip[1] - 120], [x - 90, hip[1] - 60]], face: o.face || 1 }); };
  const floorSit = (x, o = {}) => { const hip = [x, FLOOR - 26]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? -0.28, head: o.head ?? 0.15, legs: legsTo(hip, [x + 128, FLOOR - 14 - (o.kneeUp || 0)], [x + 78, FLOOR - 14]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 52, FLOOR - 80], [x - 55, FLOOR - 14]], prefB: 'back', face: o.face || 1 }); };
  const armsUp = (x, face, o = {}) => standSt(x, { face, lean: o.lean ?? -0.04, head: -0.3, dy: o.dy || 0, hands: (y) => [[x + 34, y - 205 + (o.pump || 0)], [x - 6, y - 198 - (o.pump || 0)]] });
  const clapSt = (x, face, t) => { const k = Math.abs(Math.sin(TAU * t / 0.8)); return standSt(x, { face, lean: 0.05, head: -0.05, hands: (y) => [[x + 44, y - 62], [x + 44 - 26 * k, y - 60 + 18 * k]] }); };
  const bounceSt = (x, face, t) => { const b = hop(t); return standSt(x, { face, lean: 0.14, head: -0.08, dy: -10 * b, hands: (y) => [[x + 30, y - 200 + 8 * breathe(t)], [x + 6, y - 190]] }); };
  function sitEdge(x, y, o = {}) {   // sentado na cadeira, pés no chão
    const hip = [x, y - 24];
    return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.12, head: o.head ?? -0.1, legs: legsTo(hip, o.fF || [x + 86, FLOOR - 12], o.fB || [x + 64, FLOOR - 12]),
      hands: o.hands ? o.hands(hip) : [[x + 70, y - 40], [x + 50, y - 36]], face: o.face || 1 });
  }
  const phD = (d, stride = 220) => TAU * d / stride;
  const toWorld = (st, p) => (st.face === -1 ? [2 * st.x - p[0], p[1]] : p);
  const rigW = (st) => { const R = rigP(st), f = (p) => toWorld(st, p);
    return { hip: f(R.hip), sh: f(R.sh), head: f(R.head), hF: f(R.armF[2]), hB: f(R.armB[2]), knee: f(R.legF[1]), ank: f(R.legF[2]), ankB: f(R.legB[2]) }; };

  // ---------- o tapete (as cadeiras ficam em cima; a Obsessão puxa no fim) ----------
  const RUG0 = 200, RUG1 = 700;
  const rugOff = (t) => (t >= RESET || t < YANK ? 0 : 250 * easeOut(seg(t, YANK, YANK + 0.25)));
  // ---------- as cadeiras: x, lado para onde olham, altura (voo), giro ----------
  const chairs = (t) => {
    const reset = t >= RESET;
    // C0: a cadeira que fica até o fim (o Ego a puxa de baixo da Disciplina e ela vai para 430)
    const c0 = reset ? 330 : t < YANK2 ? 330 : t < YANK ? lerp(330, 430, easeOut(seg(t, YANK2, YANK2 + 0.2))) : 430 + rugOff(t);
    // C1: a do meio; o Ego chuta para fora da laje
    let c1 = { x: 540, face: 1, y: 0, rot: 0 };
    if (!reset && t >= KICK) { const u = seg(t, KICK, KICK + 1.0); c1 = { x: 540 + 1100 * u, face: 1, y: -760 * Math.sin(Math.PI * 0.62 * u) + 300 * u * u, rot: 7 * u }; }
    // C2: a Motivação leva para o canto e assiste sentada
    let c2 = { x: 750, face: -1, y: 0, rot: 0 };
    if (!reset && t >= DRAG0) { const u = seg(t, DRAG0 + 0.1, DRAG1); c2 = { x: lerp(750, -170, smooth(u)), face: t >= MSEAT - 0.12 ? 1 : -1, y: 0, rot: (t < DRAG1 ? 0.12 * span(t, DRAG0, DRAG0 + 0.2, DRAG1 - 0.2, DRAG1) : 0) }; }
    return [{ x: c0, face: -1, y: 0, rot: 0 }, c1, c2];
  };
  const seatOf = (ch, k = 8) => ch.x - k * ch.face;   // x do quadril de quem senta
  const chairSit = (ch, o = {}) => sitEdge(seatOf(ch), SEATY, Object.assign({ face: ch.face }, o));

  // ---------- as voltas em torno das cadeiras (elipse vista de lado: na frente anda para a direita, atrás para a esquerda) ----------
  const laneP = (cx, A, th) => ({ x: cx + A * Math.cos(th), ly: 45 * Math.sin(th), face: Math.sin(th) >= 0 ? 1 : -1, d: -A * th });
  const laneWalk = (P, o = {}) => inLane((o.run ? runSt : walkSt)(P.x, phD(P.d, o.run ? 260 : 210), Object.assign({ face: P.face }, o.run ? { lean: 0.4 } : { lean: 0.12, head: -0.1 })), P.ly);
  const TH1 = { obs: 1.697, ego: 2.197, mot: 4.839, dis: 5.439 };
  const lane1 = (k, t) => laneP(540, 330, TH1[k] - 0.42 * (t >= RESET ? t - DUR : t));
  const TH2 = { dis: 2.03, obs: 5.17, ego: 4.25 };
  const lane2 = (k, t) => laneP(435, 240, TH2[k] - 0.54 * (t - GO2));
  const thO = (t) => { const base = -Math.PI / 2 - 0.65 * (t - FK); if (t < BUMP) return base; const tb = -Math.PI / 2 - 0.65 * (BUMP - FK); if (t < ORUN) return tb; return tb - 1.36 * (t - ORUN); };
  const thE = (t) => -Math.PI / 2 - 0.65 * (t - FK) + lerp(Math.PI, 0.45, smooth(seg(t, EFUP, 14.45)));
  const lane3 = (k, t) => laneP(430, 200, k === 'obs' ? thO(t) : thE(t));
  // andar de um ponto a outro ([x, ly]), olhando para onde vai
  const walkSeg = (t, t0, t1, A, B, o = {}) => { const u = seg(t, t0, t1), x = lerp(A[0], B[0], u), ly = lerp(A[1], B[1], u), face = o.face || (B[0] >= A[0] ? 1 : -1);
    return inLane((o.run ? runSt : walkSt)(x, phD(Math.abs(x - A[0]) + 30 * u, o.run ? 260 : 210), { face, lean: o.run ? 0.4 : 0.12, hands: o.hands }), ly); };
  const L2 = (k, t) => { const P = lane2(k, t); return [P.x, P.ly]; };
  const L3 = (k, t) => { const P = lane3(k, t); return [P.x, P.ly]; };
  const tense = (st, t, ph) => { st.head = (st.head || 0) + 0.04 * jitOf(t, ph); return st; };

  // ---------- personagens ----------
  const MX = -170, DX = -40;   // o cantinho de quem saiu
  const stateOf = {
    obs: (t) => {
      if (t >= RESET || t < GO1) return tense(laneWalk(lane1('obs', t)), t, 1.3);
      const C = chairs(t);
      return seqSt([
        [GO1, (tt) => tense(laneWalk(lane1('obs', tt)), tt, 1.3)],
        [GO1 + 0.02, (tt) => inLane(stumbleFwd(560, { face: -1 }), 20), 0.25],   // mergulha na cadeira do meio...
        [OBUMP, (tt) => inLane(stumbleBack(610, { face: -1 }), 20), 0.1],          // ...mas a Motivação chegou antes
        [OFALL, (tt) => inLane(floorSit(640, { face: -1, lean: -0.6, head: 0.3 }), 20), 0.14, easeIn],
        [1.2, (tt) => inLane(floorSit(640, { face: -1, lean: 0.1, head: 0.35 + 0.04 * breathe(tt), hands: (y) => [[700, y - 50], [600, FLOOR - 14]] }), 20), 0.4],
        [OSTEAL - 0.15, (tt) => inLane(kneelSt(620, { face: -1, lean: 0.6, head: -0.3 }), 20), 0.15],
        [OSTEAL, (tt) => chairSit(chairs(tt)[1], { lean: 0.3, head: -0.2 }), 0.17, easeOut],   // se joga na cadeira vazia
        [2.4, (tt) => chairSit(chairs(tt)[1], { lean: 0.05, head: -0.15 + 0.03 * breathe(tt), hands: (h) => [[h[0] + 60, h[1] - 10], [h[0] + 45, h[1] - 8]] }), 0.4],
        [LON1 + 0.1, (tt) => walkSeg(tt, LON1 + 0.1, W2, [seatOf(C[1]) + 30, 0], L2('obs', W2)), 0.25],
        [W2, (tt) => tense(laneWalk(lane2('obs', tt)), tt, 1.3), 0.15],
        [EFAKE + 0.05, (tt) => { const st = laneWalk(lane2('obs', tt)); st.lean = 0.55; st.hipY += 18; return st; }, 0.12],   // cai na finta do Ego
        [EFAKE + 0.55, (tt) => tense(laneWalk(lane2('obs', tt)), tt, 1.3), 0.3],
        [GO2, (tt) => chairSit(chairs(tt)[1], { lean: 0.25 }), OSIT2 - GO2, easeOut],
        [8.3, (tt) => chairSit(chairs(tt)[1], { lean: 0.0, head: 0.25 }), 0.3],   // vê a trapaça
        [OUP2, (tt) => inLane(standSt(640, { face: -1, head: 0.1 }), -40), 0.35],
        [KICK + 0.05, (tt) => inLane(stumbleBack(660, { face: 1 }), -40), 0.12],   // a cadeira passa voando
        [10.6, (tt) => walkSeg(tt, 10.6, W3S, [650, -40], L3('obs', W3S)), 0.3],
        [W3S, (tt) => tense(laneWalk(lane3('obs', tt)), tt, 1.3), 0.15],
        [FK + 0.05, (tt) => { const st = laneWalk(lane3('obs', tt)); st.head = -0.25; return st; }, 0.15],   // não cai na piscada da luz
        [EFUP, (tt) => tense(laneWalk(lane3('obs', tt)), tt, 1.3), 0.3],
        [BUMP, (tt) => { const P = lane3('obs', BUMP); return inLane(stumbleFwd(P.x - 40, { face: -1 }), P.ly + 30); }, 0.12],   // a ombrada
        [OKNEE, (tt) => { const P = lane3('obs', BUMP); return inLane(kneelSt(P.x - 90, { face: -1, lean: 0.75, head: -0.1 }), P.ly + 40); }, 0.15, easeIn],
        [ORUN, (tt) => tense(laneWalk(lane3('obs', tt), { run: true }), tt, 1.3), 0.3],   // levanta, corre e passa ele
        [GO3, (tt) => chairSit(chairs(tt)[0], { lean: 0.3 }), OSIT3 - GO3, easeOut],
        [PUSH, (tt) => { const u = seg(tt, PUSH, OLAND), x = lerp(450, 840, u), y = lerp(-30, 0, u) - 170 * Math.sin(Math.PI * u);   // voa por cima do encosto
          return lift(stumbleBack(x, { face: -1, kick: 60 }), y); }, 0.06],
        [OLAND, (tt) => proneSt(860, { face: -1, head: -0.2 }), 0.12, easeIn],   // cai longe, de cara no chão
        [18.2, (tt) => proneSt(870, { face: -1, head: 0.1 + 0.04 * breathe(tt), reach: -20 }), 0.6],
        [FWS, (tt) => proneSt(870, { face: -1, head: -0.5, reach: -10 }), 0.25],   // o fogo ilumina a ponta do tapete
        [GRIP - 0.1, (tt) => proneSt(870, { face: -1, head: -0.55, reach: 10, lift: 4 }), 0.12],   // a mão fecha no tapete
        [YANK, (tt) => proneSt(890, { face: -1, head: -0.45, reach: -70, lift: 6 }), 0.12],   // puxa
        [YANK + 0.2, (tt) => kneelSt(760, { face: -1, lean: 0.55, head: -0.3 }), 0.2],
        [OSIT4 - 0.1, (tt) => chairSit(chairs(tt)[0], { lean: 0.1, head: -0.2 }), 0.18, easeOut],   // senta na cadeira que veio até ela
        [OSTAND, (tt) => { const ch = chairs(tt)[0]; return lift(armsUp(ch.x, -1, { pump: 22 * Math.sin(TAU * tt / 0.45) }), SEATY - FLOOR + 12); }, 0.35],   // de pé em cima da cadeira
        [ORELAX, (tt) => chairSit(chairs(tt)[0], { lean: -0.12, head: 0.05 + 0.03 * breathe(tt), fF: [seatOf(chairs(tt)[0]) + 96, FLOOR - 70], hands: (h) => [[h[0] + 30, h[1] - 70], [h[0] + 12, h[1] - 64]] }), 0.6],   // a dona da cadeira
      ], t);
    },
    ego: (t) => {
      if (t >= RESET || t < GO1) return laneWalk(lane1('ego', t));
      const C = chairs(t);
      return seqSt([
        [GO1, (tt) => laneWalk(lane1('ego', tt))],
        [GO1 + 0.02, (tt) => chairSit(chairs(tt)[0], { lean: 0.2 }), 0.3, easeOut],
        [0.9, (tt) => chairSit(chairs(tt)[0], { lean: -0.15, head: -0.3 + 0.06 * Math.sin(tt * 14), hands: (h) => [[h[0] + 40, h[1] - 60], [h[0] + 20, h[1] - 56]] }), 0.3],   // ri
        [LON1 + 0.05, (tt) => walkSeg(tt, LON1 + 0.05, W2, [seatOf(C[0]) - 20, 0], L2('ego', W2)), 0.25],
        [W2, (tt) => laneWalk(lane2('ego', tt)), 0.15],
        [EFAKE - 0.1, (tt) => { const P = lane2('ego', tt); return inLane(sitEdge(P.x, SEATY + 30, { face: -1, lean: 0.25 }), P.ly); }, 0.15],   // finge que vai sentar
        [EFAKE + 0.35, (tt) => { const st = laneWalk(lane2('ego', tt)); st.head = -0.35 + 0.08 * Math.sin(tt * 14); st.lean = -0.1; return st; }, 0.2],   // ri dela
        [7.0, (tt) => laneWalk(lane2('ego', tt)), 0.3],
        [GO2, (tt) => walkSeg(tt, GO2, EGRAB, L2('ego', GO2), [420, -10], { run: true, face: -1 }), 0.1],
        [EGRAB, (tt) => { const ch = chairs(tt)[0], x = ch.x + 95; return inLane(standSt(x, { face: -1, lean: 0.25, hands: () => [loc(x, -1, [ch.x + 40, FLOOR - 250]), loc(x, -1, [ch.x + 42, FLOOR - 200])] }), -10); }, 0.08],   // puxa a cadeira
        [8.45, (tt) => { const ch = chairs(tt)[0], x = ch.x + 95; return inLane(standSt(x, { face: -1, lean: -0.1, head: -0.3 + 0.08 * Math.sin(tt * 14), hands: (y) => [[x + 30, y - 20], [x - 10, y - 18]] }), -10); }, 0.12],
        [8.6, (tt) => chairSit(chairs(tt)[0], { lean: -0.2, head: -0.15 }), 0.15, easeIn],
        [8.95, (tt) => chairSit(chairs(tt)[0], { lean: -0.3, head: -0.2, fF: [seatOf(chairs(tt)[0]) + 96, FLOOR - 70], hands: (h) => [[h[0] + 26, h[1] - 72], [h[0] + 10, h[1] - 66]] }), 0.3],   // braços cruzados
        [EUP2, (tt) => standSt(470, { face: 1, lean: 0.0 }), 0.25],
        [KICK - 0.12, (tt) => standSt(470, { face: 1, lean: -0.2, fF: [500, FLOOR - 40], fB: [440, FLOOR - 12] }), 0.1],
        [KICK, (tt) => standSt(470, { face: 1, lean: -0.35, fF: [590, FLOOR - 120], fB: [440, FLOOR - 12], hands: (y) => [[440, y - 40], [420, y - 30]] }), 0.07, easeOut],   // o chute
        [10.45, (tt) => standSt(470, { face: 1, lean: -0.15, head: -0.3 + 0.08 * Math.sin(tt * 14), hands: (y) => [[500, y - 20], [460, y - 18]] }), 0.2],
        [10.8, (tt) => walkSeg(tt, 10.8, W3S, [470, 0], L3('ego', W3S)), 0.2],
        [W3S, (tt) => laneWalk(lane3('ego', tt)), 0.15],
        [FK, (tt) => chairSit(chairs(tt)[0], { lean: 0.25 }), EFSIT - FK, easeOut],   // a luz pisca e ele senta à toa
        [EFSIT + 0.1, (tt) => chairSit(chairs(tt)[0], { lean: -0.05, head: Math.sin(tt * 9) * 0.35 }), 0.2],   // olha para os lados
        [EFUP, (tt) => laneWalk(lane3('ego', tt), { run: true }), 0.25],   // corre atrás dela
        [BUMP - 0.12, (tt) => { const P = lane3('ego', tt); return inLane(runSt(P.x, phD(P.d, 260), { face: -1, lean: 0.75, hands: (y) => [[P.x + 80, y - 120], [P.x + 70, y - 100]] }), P.ly); }, 0.1],   // a ombrada
        [BUMP + 0.25, (tt) => laneWalk(lane3('ego', tt), { run: true }), 0.2],
        [GO3, (tt) => walkSeg(tt, GO3, PUSH - 0.05, L3('ego', GO3), [330, 0], { run: true, face: 1 }), 0.1],
        [PUSH - 0.05, (tt) => standSt(345, { face: 1, lean: 0.55, fF: [400, FLOOR - 12], fB: [270, FLOOR - 12], hands: (y) => [[440, y - 110], [430, y - 90]] }), 0.07],   // empurra
        [PUSH + 0.3, (tt) => standSt(350, { face: 1, lean: -0.1, head: -0.2, hands: (y) => [[380, y - 20], [340, y - 18]] }), 0.2],
        [SHOW, (tt) => armsUp(340, -1, { pump: 24 * Math.sin(TAU * tt / 0.42) }), 0.25],   // se exibe para as duas
        [BOW, (tt) => standSt(340, { face: -1, lean: 0.95, head: 0.3, hands: (y) => [[300, y + 40], [330, y + 30]] }), 0.25],   // reverência
        [QUIET, (tt) => standSt(350, { face: -1, lean: -0.05, head: -0.25, hands: (y) => [[384, y - 72], [364, y - 66]] }), 0.35],   // braços cruzados, de costas para a cadeira
        [ESIT0, (tt) => { const u = smooth(seg(tt, ESIT0, 20.75)), x = lerp(350, 420, u); return sitEdge(x, lerp(FLOOR - 15, SEATY + 8, u), { face: -1, lean: lerp(0.05, 0.2, u), head: -0.25, hands: (h) => [[h[0] + 34, h[1] - 72], [h[0] + 14, h[1] - 66]] }); }, 0.3],   // senta devagar
        [YANK + 0.12, (tt) => { const u = easeIn(seg(tt, YANK + 0.12, ELAND)); return lift(floorSit(420, { face: -1, lean: lerp(0.1, -0.9, u), head: 0.4, kneeUp: 60 * u, hands: (y) => [[480, y - 120], [400, y - 140]] }), lerp(-90, 0, u)); }, 0.08],   // senta no ar
        [ELAND, (tt) => floorSit(420, { face: -1, lean: -0.75, head: 0.4, kneeUp: 40 }), 0.08, easeIn],
        [21.5, (tt) => floorSit(420, { face: -1, lean: 0.2, head: 0.6, hands: (y) => [[440, y - 150], [400, y - 158]] }), 0.5],   // mãos na cabeça
        [26.2, (tt) => floorSit(420, { face: -1, lean: -0.15, head: -0.45, hands: (y) => [[480, y - 50], [370, FLOOR - 14]] }), 0.6],   // olha para ela
      ], t);
    },
    mot: (t) => {
      if (t >= RESET || t < GO1) return laneWalk(lane1('mot', t));
      return seqSt([
        [GO1, (tt) => laneWalk(lane1('mot', tt))],
        [GO1 + 0.02, (tt) => chairSit(chairs(tt)[1], { lean: 0.25 }), MSIT1 - GO1, easeOut],
        [MCHEER, (tt) => { const x = lerp(520, 470, smooth(seg(tt, MCHEER, MCHEER + 0.3))); return inLane(armsUp(x, -1, { dy: -18 * hop(tt), pump: 26 * Math.sin(TAU * tt / 0.38) }), 25); }, 0.15],   // comemora antes da hora
        [MBACK, (tt) => inLane(standSt(480, { face: -1, lean: 0.35, head: 0.1 }), 15), 0.1],   // volta para sentar...
        [MFALL, (tt) => inLane(floorSit(470, { face: -1, lean: -0.7, head: 0.35, kneeUp: 30 }), 15), 0.12, easeIn],   // ...e senta no chão
        [2.6, (tt) => inLane(floorSit(470, { face: -1, lean: 0.1, head: 0.55, hands: (y) => [[500, y - 150], [440, y - 160]] }), 15), 0.4],   // mãos na cabeça
        [DRAG0, (tt) => { const ch = chairs(tt)[2], x = ch.x - 85; return inLane(runSt(x, phD(x, 240), { face: -1, lean: 0.35, hands: () => [loc(x, -1, [ch.x - 20, FLOOR - 250]), loc(x, -1, [ch.x - 30, FLOOR - 230])] }), 10); }, 0.25],   // leva a cadeira que sobrou
        [MSEAT - 0.1, (tt) => chairSit(chairs(tt)[2], { lean: -0.15, head: 0.1, hands: (h) => [[h[0] + 26, h[1] - 72], [h[0] + 10, h[1] - 66]] }), 0.2],   // emburrada
        [DFALL, (tt) => chairSit(chairs(tt)[2], { lean: 0.2, head: 0.4, hands: (h) => [[h[0] + 20, h[1] - 150], [h[0] + 2, h[1] - 156]] }), 0.25],   // a trapaça do Ego
        [10.2, (tt) => chairSit(chairs(tt)[2], { lean: 0.3, head: -0.1, hands: (h) => [[h[0] + 70, h[1] - 30], [h[0] + 50, h[1] - 28]] }), 0.4],   // torce
        [FK + 0.15, (tt) => chairSit(chairs(tt)[2], { lean: -0.2, head: -0.35 + 0.07 * Math.sin(tt * 14), hands: (h) => [[h[0] + 30, h[1] - 30], [h[0] + 10, h[1] - 28]] }), 0.2],   // ri do Ego
        [14.2, (tt) => chairSit(chairs(tt)[2], { lean: 0.35, head: -0.1, hands: (h) => [[h[0] + 70, h[1] - 30], [h[0] + 50, h[1] - 28]] }), 0.4],
        [CHEER, (tt) => bounceSt(MX + 60, 1, tt), 0.35],
      ], t);
    },
    dis: (t) => {
      if (t >= RESET || t < GO1) return laneWalk(lane1('dis', t));
      const C = chairs(t);
      return seqSt([
        [GO1, (tt) => laneWalk(lane1('dis', tt))],
        [GO1 + 0.05, (tt) => chairSit(chairs(tt)[2], { lean: 0.1 }), 0.35],   // senta sem pressa
        [LON1 + 0.05, (tt) => walkSeg(tt, LON1 + 0.05, W2, [728, 0], L2('dis', W2)), 0.25],
        [W2, (tt) => laneWalk(lane2('dis', tt)), 0.15],
        [GO2, (tt) => chairSit(chairs(tt)[0], { lean: 0.05 }), DSIT2 - GO2],   // senta primeiro, com calma
        [YANK2, (tt) => lift(chairSit({ x: 330, face: -1 }, { lean: -0.3, head: 0.2 }), 30 * easeIn(seg(tt, YANK2, DFALL))), 0.05],   // a cadeira sai de baixo
        [DFALL, (tt) => floorSit(330, { face: -1, lean: -0.75, head: 0.3, kneeUp: 40 }), 0.12, easeIn],
        [8.9, (tt) => floorSit(330, { face: -1, lean: 0.1, head: 0.35 + 0.15 * Math.sin(tt * 6), hands: (y) => [[300, y - 40], [390, FLOOR - 14]] }), 0.4],   // balança a cabeça
        [DWALK, (tt) => walkSeg(tt, DWALK, DSEAT - 0.25, [330, 0], [DX, 0]), 0.3],
        [DSEAT - 0.25, (tt) => floorSit(DX, { face: 1, lean: 0.05, head: 0.05, hands: (y) => [[DX + 70, y - 40], [DX + 50, y - 36]] }), 0.3],
        [FK + 0.2, (tt) => floorSit(DX, { face: 1, lean: 0.05, head: 0.2 + 0.12 * Math.sin(tt * 6), hands: (y) => [[DX + 70, y - 40], [DX + 50, y - 36]] }), 0.2],   // balança a cabeça
        [14.0, (tt) => floorSit(DX, { face: 1, lean: 0.2, head: -0.05, hands: (y) => [[DX + 70, y - 40], [DX + 50, y - 36]] }), 0.3],
        [CHEER + 0.2, (tt) => clapSt(DX + 40, 1, tt), 0.45],
      ], t);
    },
  };
  const statesAt = (w) => { const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](w); R[k] = rigP(S[k]); } return { S, R }; };
  const hipW = (k, w) => { const st = stateOf[k](w); return [st.x, st.hipY]; };

  // ---------- câmera: planos de 1–2 s, transições suaves; alguns seguem alguém (fol) ----------
  const F0 = { cx: 530, cy: FLOOR - 215, s: 1.45, r: -0.02, fx: 1 };   // capa: os 4 em volta das 3 cadeiras, tensos
  const fol = (k, o) => Object.assign({ s: 1.6, r: 0, fx: 1, fol: k, dx: 0, dy: -60 }, o);
  const SH = [
    [0.0, F0, 0],
    [GO1, { cx: 560, cy: FLOOR - 210, s: 1.55, r: 0.04, fx: 1 }, 0.14],         // a luz estoura: todos mergulham
    [0.95, { cx: 560, cy: FLOOR - 190, s: 1.95, r: -0.03, fx: 1 }, 0.3],        // a Motivação comemora; a Obsessão no chão
    [1.75, { cx: 540, cy: FLOOR - 200, s: 1.65, r: 0.05, fx: 1 }, 0.14],        // ela rouba a cadeira
    [2.55, { cx: 490, cy: FLOOR - 120, s: 2.05, r: -0.02, fx: 1 }, 0.35],       // a Motivação no chão
    [3.3, { cx: 330, cy: FLOOR - 250, s: 1.1, r: 0, fx: 1 }, 0.4],             // a luz volta; ela leva a cadeira
    [4.55, { cx: -60, cy: FLOOR - 220, s: 1.45, r: 0.03, fx: 1 }, 0.35],        // senta emburrada no canto
    [5.35, { cx: 460, cy: FLOOR - 240, s: 1.3, r: -0.03, fx: 1 }, 0.4],         // rodada 2
    [5.92, { cx: 560, cy: FLOOR - 210, s: 1.85, r: 0.04, fx: 1 }, 0.22],        // a finta do Ego
    [6.85, { cx: 430, cy: FLOOR - 250, s: 1.15, r: -0.02, fx: 1 }, 0.35],
    [GO2 - 0.02, { cx: 420, cy: FLOOR - 210, s: 1.5, r: 0.04, fx: 1 }, 0.14],   // apaga
    [8.08, { cx: 380, cy: FLOOR - 200, s: 1.9, r: -0.04, fx: 1 }, 0.18],        // ele puxa a cadeira; ela cai
    [8.9, { cx: 430, cy: FLOOR - 220, s: 1.35, r: 0.02, fx: 1 }, 0.35],         // ele de braços cruzados
    [9.9, { cx: 700, cy: FLOOR - 330, s: 0.95, r: -0.02, fx: 1 }, 0.3],         // o chute: a cadeira voa para fora da laje
    [10.95, { cx: 180, cy: FLOOR - 240, s: 1.05, r: 0.02, fx: 1 }, 0.4],        // a Disciplina vai para o canto; a final começa
    [11.85, { cx: 430, cy: FLOOR - 230, s: 1.45, r: -0.03, fx: 1 }, 0.35],      // os dois em volta da última cadeira
    [FK - 0.02, { cx: 430, cy: FLOOR - 190, s: 1.85, r: 0.04, fx: 1 }, 0.14],   // a luz pisca; o Ego senta à toa
    [13.6, { cx: 400, cy: FLOOR - 250, s: 1.2, r: -0.02, fx: 1 }, 0.3],         // corre atrás dela
    [14.45, { cx: 330, cy: FLOOR - 200, s: 1.75, r: 0.04, fx: 1 }, 0.2],        // a ombrada
    [15.3, { cx: 420, cy: FLOOR - 240, s: 1.25, r: -0.03, fx: 1 }, 0.3],        // ela corre e passa ele
    [16.2, fol('obs', { s: 1.6, r: 0.03, dx: 0, dy: -80 }), 0.3],
    [GO3 - 0.02, { cx: 420, cy: FLOOR - 210, s: 1.6, r: -0.04, fx: 1 }, 0.14],  // apaga: ela senta primeiro
    [PUSH - 0.04, { cx: 600, cy: FLOOR - 280, s: 1.15, r: 0.04, fx: 1 }, 0.14], // o empurrão: ela voa por cima do encosto
    [17.85, { cx: 160, cy: FLOOR - 240, s: 1.3, r: -0.02, fx: 1 }, 0.35],       // ele se exibe para as duas
    [18.8, { cx: 360, cy: FLOOR - 200, s: 1.75, r: 0.02, fx: 1 }, 0.35],        // reverência
    [QUIET, { cx: 820, cy: FLOOR - 90, s: 1.75, r: 0.02, fx: 1 }, 0.5],         // silêncio: ela no chão
    [19.85, { cx: 600, cy: FLOOR - 170, s: 1.3, r: 0, fx: 1 }, 0.22],           // o fogo: a ponta do tapete; o Ego vai sentar
    [SM0, { cx: 712, cy: FLOOR - 25, s: 3.1, r: 0.05, fx: 1 }, 0.22],           // câmera lenta: a mão no tapete
    [20.62, { cx: 745, cy: FLOOR - 75, s: 2.9, r: -0.03, fx: 1 }, 0.16],        // o rosto
    [rt(YANK) - 0.03, { cx: 560, cy: FLOOR - 220, s: 1.2, r: -0.05, fx: 1 }, 0.14],   // puxa: a cadeira vem, o Ego senta no ar
    [22.35, { cx: 540, cy: FLOOR - 200, s: 1.5, r: 0.03, fx: 1 }, 0.3],        // o Ego no chão
    [23.2, { cx: 640, cy: FLOOR - 360, s: 1.3, r: -0.02, fx: 1 }, 0.35],        // ela de pé em cima da cadeira; fogos
    [24.4, { cx: -60, cy: FLOOR - 230, s: 1.3, r: 0.02, fx: 1 }, 0.4],          // a Motivação pula, a Disciplina aplaude
    [25.5, { cx: 580, cy: FLOOR - 220, s: 1.55, r: -0.03, fx: 1 }, 0.4],        // a dona da cadeira e o Ego no chão
    [27.2, { cx: 400, cy: FLOOR - 330, s: 0.92, r: 0.02, fx: 1 }, 0.45],        // aberto, com fogos
    [29.0, { cx: 470, cy: FLOOR - 140, s: 1.9, r: 0.03, fx: 1 }, 0.45],         // o Ego olha para ela
    [UP0, { cx: 420, cy: FLOOR + 40, s: 0.9, r: 0, fx: 1 }, 0.45],              // durante o teclado: a cena inteira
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

  // ---------- cenário: laje de noite, cidade ao fundo, mureta, caixa d'água, varal de lâmpadas ----------
  const amb = (t) => clamp(0.3 + 0.7 * lamp(t) + 0.6 * fwFlash(t));
  const BLD = (() => { const r = mulberry32(61), o = []; for (let x = -1300; x < 2700; x += 70 + 110 * r()) o.push([x, 60 + 90 * r(), 120 + 520 * r(), r()]); return o; })();
  const WALLY = FLOOR - 150;   // topo da mureta
  function drawBG(c, t) {
    const L = amb(t), on = lamp(t), fl = fwFlash(t);
    const sky = c.createLinearGradient(0, FLOOR - 2000, 0, FLOOR); sky.addColorStop(0, rgb(mixC([6, 7, 10], [60, 62, 72], 0.5 * fl))); sky.addColorStop(1, rgb(mixC([24, 25, 31], [110, 112, 122], 0.6 * fl)));
    c.fillStyle = sky; c.fillRect(-1400, FLOOR - 2300, 4400, 2310);
    drawFireworks(c, t);
    for (const [x, w, h, s] of BLD) {   // prédios da cidade com janelas acesas
      const top = WALLY - h; c.fillStyle = rgb(mixC([13, 14, 18], [44, 45, 52], 0.5 * fl)); c.fillRect(x, top, w, h + 10);
      const r = mulberry32(Math.round(x * 7 + 3)); c.fillStyle = 'rgba(226,224,214,0.5)';
      for (let yy = top + 16; yy < WALLY - 20; yy += 34) for (let xx = x + 10; xx < x + w - 14; xx += 24) if (r() < 0.22) c.fillRect(xx, yy, 9, 14);
    }
    c.fillStyle = rgb(mixC([26, 26, 30], [120, 120, 126], 0.55 * L)); c.fillRect(-1400, WALLY, 4400, FLOOR - WALLY);   // a mureta
    c.fillStyle = rgb(mixC([36, 36, 40], [160, 160, 166], 0.55 * L)); c.fillRect(-1400, WALLY - 8, 4400, 10);
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; for (let x = -1400; x < 3000; x += 120) { c.beginPath(); c.moveTo(x, WALLY); c.lineTo(x, FLOOR); c.stroke(); }   // blocos
    const tk = rgb(mixC([22, 22, 26], [110, 110, 118], 0.55 * L));   // a caixa d'água no canto
    c.fillStyle = tk; c.fillRect(1180, FLOOR - 470, 26, 470); c.fillRect(1380, FLOOR - 470, 26, 470); c.fillRect(1150, FLOOR - 660, 290, 200);
    c.beginPath(); c.ellipse(1295, FLOOR - 660, 145, 26, 0, 0, TAU); c.fill();
    const g = c.createLinearGradient(0, FLOOR - 6, 0, FLOOR + 700); g.addColorStop(0, rgb(mixC([40, 39, 38], [128, 126, 122], 0.6 * L))); g.addColorStop(0.3, rgb(mixC([22, 22, 22], [70, 69, 67], 0.6 * L))); g.addColorStop(1, '#070707');
    c.fillStyle = g; c.fillRect(-1400, FLOOR - 6, 4400, 1400);   // o piso da laje
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 3; for (const y of [FLOOR + 60, FLOOR + 160]) { c.beginPath(); c.moveTo(-1400, y); c.lineTo(3000, y); c.stroke(); }
    // os postes do varal e o fio com as lâmpadas
    c.fillStyle = rgb(mixC([30, 30, 34], [120, 120, 126], 0.55 * L)); c.fillRect(-338, FLOOR - 620, 16, 620); c.fillRect(1222, FLOOR - 620, 16, 620);
    const wire = (x) => { const u = (x + 330) / 1560; return FLOOR - 600 + 120 * 4 * u * (1 - u); };
    c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); for (let x = -330; x <= 1230; x += 20) (x === -330 ? c.moveTo(x, wire(x)) : c.lineTo(x, wire(x))); c.stroke();
    for (let x = -280, i = 0; x < 1200; x += 78, i++) {
      const y = wire(x) + 14, sw = 3 * Math.sin(t * 2 + i);
      c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 14); c.lineTo(x + sw, y); c.stroke();
      if (on > 0.05) { c.save(); c.globalAlpha = 0.5 * on; c.filter = 'blur(10px)'; disc(c, [x + sw, y + 8], 22, '#fffbe8'); c.restore(); }
      disc(c, [x + sw, y + 8], 11, OUT); disc(c, [x + sw, y + 8], 8, rgb(mixC([60, 60, 64], [255, 252, 238], on)));
    }
  }
  function drawFireworks(c, t) {
    for (const [ti, x, y, a] of FW) {
      const d = t - ti; if (d < -0.6 || d > 1.6) continue;
      if (d < 0) { const u = (d + 0.6) / 0.6; c.fillStyle = 'rgba(240,238,230,0.8)'; disc(c, [x, lerp(FLOOR - 200, y, u)], 4, 'rgba(240,238,230,0.8)'); continue; }   // o rojão subindo
      const r = mulberry32(Math.round(ti * 100)), R0 = 260 * a * (1 - Math.exp(-d * 4)), fade = clamp(1 - d / 1.6);
      for (let i = 0; i < 34; i++) { const ang = TAU * i / 34 + 0.2 * r(), rr = R0 * (0.75 + 0.25 * r()), px = x + Math.cos(ang) * rr, py = y + Math.sin(ang) * rr + 90 * d * d;
        c.strokeStyle = `rgba(244,242,236,${(0.8 * fade).toFixed(3)})`; c.lineWidth = 3; c.beginPath(); c.moveTo(px, py); c.lineTo(px - Math.cos(ang) * 22 * fade, py - Math.sin(ang) * 22 * fade); c.stroke(); }
      if (d < 0.3) { c.save(); c.globalAlpha = 0.5 * (1 - d / 0.3); c.filter = 'blur(30px)'; disc(c, [x, y], 140 * a, '#fffdf2'); c.restore(); }
    }
  }
  function drawRug(c, t) {   // tapete velho no chão; a ponta da direita é dobrada (é ela que a Obsessão vê e puxa)
    const o = rugOff(t), a = RUG0 + o, b = RUG1 + o, L = amb(t), glow = span(t, FWS, FWS + 0.1, YANK + 0.3, YANK + 0.8);
    const col = rgb(mixC([44, 43, 42], [150, 146, 140], 0.6 * L)), dk = rgb(mixC([30, 30, 30], [100, 98, 94], 0.6 * L));
    c.fillStyle = OUT; c.beginPath(); c.moveTo(a - 24, FLOOR + 26); c.lineTo(b + 24, FLOOR + 26); c.lineTo(b + 4, FLOOR - 10); c.lineTo(a + 4, FLOOR - 10); c.closePath(); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(a - 18, FLOOR + 22); c.lineTo(b + 18, FLOOR + 22); c.lineTo(b, FLOOR - 6); c.lineTo(a + 8, FLOOR - 6); c.closePath(); c.fill();
    c.strokeStyle = dk; c.lineWidth = 4; for (const y of [FLOOR + 2, FLOOR + 12]) { c.beginPath(); c.moveTo(a, y); c.lineTo(b + 8, y); c.stroke(); }
    c.strokeStyle = col; c.lineWidth = 2; for (let i = 0; i < 8; i++) { const y = FLOOR - 4 + i * 3.6; c.beginPath(); c.moveTo(a - 18 + i * 2, y); c.lineTo(a - 32 + i * 2, y + 2); c.stroke(); }   // franja
    if (glow > 0.01) { c.save(); c.globalAlpha = 0.65 * glow; c.filter = 'blur(12px)'; disc(c, [b + 12, FLOOR - 4], 46, '#f6f4ec'); c.restore(); }
    c.fillStyle = OUT; c.beginPath(); c.moveTo(b - 30, FLOOR - 8); c.lineTo(b + 26, FLOOR + 24); c.lineTo(b + 30, FLOOR - 26); c.closePath(); c.fill();   // a ponta dobrada
    c.fillStyle = rgb(mixC([70, 68, 66], [214, 210, 200], clamp(0.35 + 0.5 * L + 0.7 * glow))); c.beginPath(); c.moveTo(b - 24, FLOOR - 8); c.lineTo(b + 22, FLOOR + 18); c.lineTo(b + 25, FLOOR - 20); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(244,242,236,0.6)'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(b + 24, FLOOR - 18 + i * 6); c.lineTo(b + 36, FLOOR - 20 + i * 6); c.stroke(); }
  }
  function drawChair(c, t, ch) {   // cadeira de bar vista de lado; face = para onde o assento olha
    if (ch.x < -900 || ch.x > 2400) return;
    const L = amb(t), col = rgb(mixC([60, 60, 64], [196, 196, 200], clamp(0.35 + 0.6 * L))), f = ch.face;
    c.save(); c.translate(ch.x, FLOOR + ch.y); c.rotate(ch.rot); c.scale(f, 1);
    const seg2 = (pts, w) => { strokePts(c, pts, w + 8, OUT); strokePts(c, pts, w, col); };
    seg2([[-38, -118], [-40, -300]], 10);   // encosto
    seg2([[-40, -270], [-38, -200]], 10);
    seg2([[-38, -118], [-36, -6]], 9); seg2([[38, -118], [36, -6]], 9);   // pernas
    seg2([[-36, -56], [36, -56]], 6);
    seg2([[-44, -118], [46, -118]], 14);   // assento
    c.fillStyle = col; c.fillRect(-46, -290, 12, 70);
    c.restore();
  }
  const lightOf = (k, t, st) => clamp(0.48 + 0.5 * lamp(t) + 0.45 * fwFlash(t)) * (1 - 0.3 * clamp(-(st.ly || 0) / 45));
  function drawChar(c, k, t, st, R) {
    c.save();
    if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, lightOf(k, t, st), o);
    c.restore();
  }
  function drawWorld(c, t, C, M, S, R) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawBG(c, t); drawRug(c, t);
    const order = KS.slice().sort((a, b) => (S[a].ly || 0) - (S[b].ly || 0));
    for (const k of order) if ((S[k].ly || 0) < -6) drawChar(c, k, t, S[k], R[k]);
    for (const ch of chairs(t)) drawChair(c, t, ch);
    for (const k of order) if ((S[k].ly || 0) >= -6) drawChar(c, k, t, S[k], R[k]);
    if (pain(t) > 0.05) { const hp = rigW(S.obs).sh; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
  }
  // ---------- nomes ----------
  function label(c, k, t, x, y, font, vis, st) {
    const hide = Math.max(kbDark(t), 1 - smooth(seg(y, 330, 420)), 1 - vis); if (hide > 0.99 || x < -150 || x > W + 150) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (1 - hide) * (0.35 + 0.65 * lightOf(k, t, st)); c.font = `700 ${font}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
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
    for (const o of L) if (o.y > -100 && o.y < H + 100) label(c, o.k, t, o.x, o.y, font, o.vis, S[o.k]);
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
    fl = Math.max(fl, 0.12 * fwFlash(w)); if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${Math.min(0.6, fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const slow = span(t, SM0, SM0 + 0.08, SM1 - 0.05, SM1 + 0.05); if (slow > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.18 * slow).toFixed(3)})`; c.fillRect(0, 0, W, 150); c.fillRect(0, H - 150, W, 150); }   // faixas da câmera lenta
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const bo = blackout(t); if (bo > 0.005) { c.fillStyle = `rgba(0,0,0,${bo.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }

  // agenda de sons (tempo real)
  const R_ = (x) => +rt(x).toFixed(3);
  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), impacts: IMPACTS,
    lightsOff: OFFS.map(([a]) => R_(a)), lightsOn: OFFS.map(([, b]) => R_(b)), fireworks: FW.map(([ti, x, , a]) => [R_(ti), (x - 540) / 900, a]),
    sits: [MSIT1, OSIT1, 0.6, 0.65, DSIT2, OSIT2, ESIT2, EFSIT, OSIT3, R_(OSIT4)], falls: [[OFALL, 0.8], [MFALL, 1.0], [DFALL, 1.0], [OKNEE, 0.7], [OLAND, 1.1], [R_(ELAND), 1.3]],
    scrapes: [[DRAG0 + 0.1, DRAG1], [YANK2, YANK2 + 0.25], [R_(YANK), R_(YANK + 0.3)]], kick: KICK, chairLand: KICK + 1.0, grip: R_(GRIP), yank: R_(YANK), boom: R_(BOOM), eland: R_(ELAND),
    slow: [SM0, SM1, SM2], quiet: [QUIET, R_(YANK)], up0: UP0, dark: [DK0, END0],
    steps: [[0, GO1, 0.36], [W2, GO2, 0.34], [W3S, FK, 0.32], [EFUP, GO3, 0.2], [RESET, DUR, 0.36]], claps: [CHEER + 0.6, 31.2, 0.8], cheerHop: [[MCHEER, MBACK], [CHEER + 0.3, 31.2]],
    moans: [OFALL + 0.02, BUMP + 0.05, OKNEE + 0.05, OLAND + 0.05, 19.0, R_(GRIP) + 0.02, R_(YANK) + 0.03], egoGrunts: [EFAKE, YANK2, KICK, BUMP, PUSH, SHOW + 0.1, R_(ELAND) + 0.05],
    laughs: [0.95, EFAKE + 0.4, 8.5, 10.5], ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
