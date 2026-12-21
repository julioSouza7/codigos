// Formato curto (telhado): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · TELHADO — PERSEGUIÇÃO PELOS TELHADOS: A MEDALHA (35 s, papéis invertidos) =================
  // Formato novo (21/12): perseguição contínua, a câmera corre junto, da esquerda para a direita, de telhado em telhado.
  // Não é assalto, nem jogo de festa, nem cooperação, nem prova de fôlego, nem flashback (os 5 anteriores). De madrugada,
  // telhados de prédios velhos com a cidade ao fundo. O Ego roubou a medalha da Obsessão e foge. Sem música.
  //  - 0 s (capa): os dois correndo em câmera lenta na beira do 1º telhado; os dedos dela a um palmo da medalha.
  //    0,3 s: ela agarra a fita (flash); ele arranca e pula o vão. 1,9 s: ele chuta um tambor de volta e o tambor a
  //    derruba na beira do vão (2º golpe): ela fica sentada na beira, quase caindo.
  //  - A Motivação faz polichinelo no 2º telhado; dispara atrás dele, passa, toma a medalha e comemora antes da hora;
  //    o Ego a empurra e ela cai de costas dentro da caixa d'água (ele pega a medalha no ar).
  //  - A Disciplina guarda a tábua entre dois telhados: firme, empurra o Ego de volta passo a passo; ele pula com tudo na
  //    ponta da tábua (trapaça), a tábua chicoteia e ela é arremessada.
  //  - A Obsessão o alcança: cabo de guerra pela fita (a liderança vira duas vezes), ela toma a medalha e dispara; ele agarra
  //    o tornozelo dela, ela cai de cara, ele pega a medalha, cruza o vão por uma escada de mão e chuta a escada lá embaixo.
  //    Ela freia na beira; o vão é grande demais; ele provoca e vai embora; ela cai de joelhos.
  //  - A SALVAÇÃO: o vento empurra um cabide pelo varal que desce do poste até o outro prédio; câmera lenta + close no cabide
  //    e no rosto; ela agarra o cabide, desce pelo fio e acerta os dois pés nas costas dele. A medalha voa e ela pega no ar.
  //    As outras comemoram do outro lado do vão. No fim escurece e volta à capa (o loop).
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
  const mixP = (A, B, u) => ({ x: lerp(A.x, B.x, u), hipY: lerp(A.hipY, B.hipY, u), lean: lerp(A.lean, B.lean, u), head: lerp(A.head || 0, B.head || 0, u),
    legs: mixL(A.legs, B.legs, u), hands: [P2(A.hands[0], B.hands[0], u), P2(A.hands[1], B.hands[1], u)], prefF: u < 0.5 ? A.prefF : B.prefF, prefB: u < 0.5 ? A.prefB : B.prefB,
    face: u < 0.5 ? (A.face || 1) : (B.face || 1), back: u < 0.5 ? A.back : B.back, air: u < 0.5 ? A.air : B.air });
  function seqSt(keys, t) {
    let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const cur = keys[i][1](t); if (i === 0) return cur;
    const t1 = keys[i][0], dur = keys[i][2] || 0.3, ease = keys[i][3] || easeInOut, u = ease(seg(t, t1, t1 + dur));
    return u >= 1 ? cur : mixP(keys[i - 1][1](t1), cur, u);
  }
  const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)));
  const span = (t, a0, a1, b0, b1) => smooth(seg(t, a0, a1)) * (1 - smooth(seg(t, b0, b1)));
  const curve = (K, t) => { let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
    const [a, va] = K[i], [b, vb, e] = K[i + 1], u = clamp((t - a) / (b - a)), q = e === 'o' ? 1 - Math.pow(1 - u, 3) : e === 'i' ? u * u : e === 's' ? smooth(u) : u;
    return lerp(va, vb, q); };
  const angTo = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);

  // ---------- o lugar: quatro telhados (o último é mais baixo), vãos entre eles ----------
  const DROP = 160;                                         // o 4º prédio é mais baixo
  const ROOFS = [[-1200, 1500, 0], [1700, 3300, 0], [3500, 4990, 0], [5450, 7600, DROP]];
  const PLK = [3262, 3538];                                 // a tábua no 2º vão
  const LAD = [[4972, FLOOR - 4], [5478, FLOOR + DROP - 4]];  // a escada de mão no 3º vão
  const TKX = 3090, TKTOP = FLOOR - 330, TKBOT = FLOOR - 118, TKW = 190;   // caixa d'água
  const WA = [4830, FLOOR - 420], WB = [5720, FLOOR + DROP - 300];         // o varal: do poste até o poste do prédio baixo
  const wireY = (x) => { const u = clamp((x - WA[0]) / (WB[0] - WA[0])); return lerp(WA[1], WB[1], u) + 14 * Math.sin(Math.PI * u); };

  // ---------- linha do tempo (tempo do mundo; a câmera lenta da salvação mexe só no relógio do mundo) ----------
  const GO1 = 0.3, YANK = 0.6, ELEAP0 = 0.7, ELEAP1 = 1.05, KICKD = 1.62, DHIT = 1.9, OEDGE = 2.2, OUP = 3.9, OJOG = 4.2;
  const MTURN = 3.0, MRUN = 3.1, MSNATCH = 3.95, MCELEB = 4.25, SHOVE = 4.98, MCATCH = 5.45, SPLASH = 5.45, MPOP = 6.0;
  const DSTEP = 6.05, PUSH0 = 6.6, DPUSH = 7.35, EHOP = 8.3, STOMP = 8.75, DLAND = 9.45;
  const OPLK = 9.9, OGRAB = 11.05, OFLIP = 11.3, YANK2 = 11.65, TRIP = 12.3, OPRONE = 12.55, EPICK = 13.47, ELAD0 = 13.85, ELAD1 = 14.6, LKICK = 14.85;
  const OEDGE2 = 14.85, TAUNT = 15.05, OKNEEL = 17.6, EWALK = 17.3, QUIET = 17.8, WIND = 18.5, LOOKUP = 18.95;
  const GRIP = 19.42, ZIP0 = 19.55, BOOM = 20.55, ODROP = 20.75, OLAND2 = 20.95, ELAND = 20.95, OCATCH = 21.3, ORAISE = 21.6, NECK = 25.0;
  const UP0 = 31.4, DK0 = 33.15, RESET = 33.45, END0 = 33.5;
  // câmera lenta + arrancada (tempo real -> tempo do mundo): 0,7 s a 0,3x e depois 0,7 s a 1,7x (soma zero)
  const SM0 = 19.3, SM1 = 20.0, SM2 = 20.7;
  const wt = (r) => (r < SM0 || r >= SM2 ? r : r < SM1 ? SM0 + 0.3 * (r - SM0) : SM0 + 0.3 * (SM1 - SM0) + 1.7 * (r - SM1));
  const rt = (w) => { const w1 = SM0 + 0.3 * (SM1 - SM0); return w < SM0 || w >= SM2 ? w : w < w1 ? SM0 + (w - SM0) / 0.3 : SM1 + (w - w1) / 1.7; };
  const IMPACTS = [[GO1, 1.4], [YANK, 0.7], [ELEAP1, 0.6], [1.4, 0.5], [KICKD, 0.8], [DHIT, 1.2], [OEDGE, 0.8], [MSNATCH, 0.6], [SHOVE, 1.1], [SPLASH, 1.0],
    [PUSH0, 0.7], [DPUSH, 0.5], [STOMP, 1.2], [DLAND, 0.9], [OGRAB, 0.9], [OFLIP, 0.6], [YANK2, 1.0], [TRIP, 0.9], [OPRONE, 1.0], [LKICK, 1.0],
    [15.55, 0.5], [16.7, 0.5], [OKNEEL, 0.6], [rt(GRIP), 0.9], [rt(BOOM), 1.7], [rt(ELAND), 1.0], [rt(OCATCH), 0.8]];
  const jitOf = (t, ph) => Math.sin(TAU * 300 * t / DUR + ph) + 0.6 * Math.sin(TAU * 410 * t / DUR + 2 * ph);
  const pain = (t) => { if (t < GO1 || t >= RESET) return 0;   // branca na capa; o vermelho cresce a cada golpe e chega no máximo na salvação
    const up = 0.06 * smooth(seg(t, GO1, YANK)) + 0.14 * smooth(seg(t, DHIT, 2.5)) + 0.08 * smooth(seg(t, 4, 10)) + 0.1 * smooth(seg(t, OGRAB, YANK2))
      + 0.12 * smooth(seg(t, TRIP, TRIP + 0.5)) + 0.13 * smooth(seg(t, 15, 16.2)) + 0.37 * smooth(seg(t, QUIET, GRIP));
    return clamp(up * (1 - smooth(seg(t, 23.5, 29.5)))); };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));
  const blackout = (t) => 0.95 * smooth(seg(t, DK0, DK0 + 0.28)) * (1 - smooth(seg(t, END0 + 0.1, 34.35)));
  const capT = (t) => (t >= RESET ? t - DUR : t);   // relógio da capa (contínuo na emenda)

  // ---------- poses (coordenadas locais; face -1 espelha em torno de x) ----------
  const L0 = (x, o) => Object.assign({ prefF: 'down', prefB: 'down', face: 1 }, o);
  const lift = (st, dy) => { st.hipY += dy; st.hands = st.hands.map((h) => [h[0], h[1] + dy]); return st; };
  const low = (st) => lift(st, DROP);   // no prédio baixo
  const loc = (x, face, p) => (face === -1 ? [2 * x - p[0], p[1]] : p);   // alvo do mundo -> coordenada local
  const setHand = (st, i, P) => { st.hands[i] = loc(st.x, st.face || 1, P); return st; };
  const rootW = (st) => { const lx = st.x + Math.sin(st.lean) * (D.torso - 12), ly = st.hipY - Math.cos(st.lean) * (D.torso - 12); return [(st.face || 1) === -1 ? 2 * st.x - lx : lx, ly]; };
  const air = (st) => { st.air = true; return st; };
  function runSt(x, ph, o = {}) {
    const amp = o.amp ?? 1, s = Math.sin(ph), c = Math.cos(ph);
    const hipY = FLOOR - 150 - 9 * Math.abs(c) * amp;
    const fF = [x + 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, c) * amp], fB = [x - 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, -c) * amp];
    const lean0 = (o.lean ?? 0.32), ru = clamp((amp - 0.45) / 0.55);   // braços em pêndulo (19/12): andando solto, correndo dobrado
    const sw = armSwing(x, hipY, lean0, ph, { swing: 0.42 + 0.4 * ru, bend: 0.6 + 0.8 * ru, lift: 0.1 + 0.25 * ru });
    return L0(x, { prefF: 'back', prefB: 'back', x, hipY, lean: lean0, head: o.head ?? -0.15, legs: legsTo([x, hipY], fF, fB), hands: sw.hands, face: o.face || 1 });
  }
  const walkSt = (x, ph, o = {}) => runSt(x, ph, Object.assign({ amp: 0.45, lean: 0.08, head: -0.05 }, o));
  const phD = (d, stride = 260) => TAU * d / stride;
  const runX = (x, o = {}) => runSt(x, phD(x, o.stride || 260) * (o.face === -1 ? -1 : 1), o);
  const walkX = (x, o = {}) => walkSt(x, phD(x, 210) * (o.face === -1 ? -1 : 1), o);
  function leapSt(xa, xb, u, o = {}) {   // salto longo: pernas abertas, braços para a frente
    const x = lerp(xa, xb, u), h = (o.h ?? 95) * Math.sin(Math.PI * u), hipY = FLOOR - 165 - h, k = Math.sin(Math.PI * u);
    const st = L0(x, { x, hipY, lean: 0.35 - 0.15 * k, head: -0.25, prefF: 'back', prefB: 'back', face: o.face || 1,
      legs: legsTo([x, hipY], [x + 70 + 40 * k, hipY + 120 - 40 * k], [x - 90, hipY + 110 - 20 * k]), hands: [[x + 100, hipY - 150], [x - 40, hipY - 140]] });
    return air(st);
  }
  const standSt = (x, o = {}) => { const hip = [x, FLOOR - 160 + (o.dy || 0)]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.08, head: o.head ?? -0.05,
    legs: legsTo(hip, o.fF || [x + 22, FLOOR - 12], o.fB || [x - 30, FLOOR - 12]), hands: o.hands ? o.hands(hip[1]) : [[x + 22, hip[1] + 62], [x + 2, hip[1] + 64]], face: o.face || 1 }); };
  const proneSt = (x, o = {}) => { const hip = [x, FLOOR - 40]; return L0(x, { x, hipY: hip[1], lean: 1.5, head: o.head ?? -0.7, legs: legsTo(hip, [x - 150, FLOOR - 16], [x - 158, FLOOR - 26]),
    hands: [[x + 150 + (o.reach || 0), FLOOR - 14 - (o.lift || 0)], [x + 105 + 0.5 * (o.reach || 0), FLOOR - 14]], prefF: 'back', prefB: 'back', face: o.face || 1 }); };
  const kneelSt = (x, o = {}) => { const hip = [x, FLOOR - 92]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.35, head: o.head ?? -0.25, legs: legsTo(hip, [x + 72, FLOOR - 12], [x - 92, FLOOR - 16]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 66, FLOOR - 104], [x + 34, FLOOR - 82]], face: o.face || 1 }); };
  const stumbleBack = (x, o = {}) => { const hip = [x, FLOOR - 112]; return L0(x, { x, hipY: hip[1], lean: -0.42, head: -0.3, legs: legsTo(hip, [x + 55, FLOOR - 12 - (o.kick || 0)], [x - 62, FLOOR - 12]),
    hands: [[x + 40, hip[1] - 120], [x - 90, hip[1] - 60]], face: o.face || 1 }); };
  const floorSit = (x, o = {}) => { const hip = [x, FLOOR - 26]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? -0.28, head: o.head ?? 0.15, legs: legsTo(hip, [x + 128, FLOOR - 14 - (o.kneeUp || 0)], [x + 78, FLOOR - 14]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 52, FLOOR - 80], [x - 55, FLOOR - 14]], prefB: 'back', face: o.face || 1 }); };
  const armsUp = (x, face, o = {}) => standSt(x, { face, lean: o.lean ?? -0.04, head: o.head ?? -0.3, dy: o.dy || 0, hands: (y) => [[x + 34, y - 205 + (o.pump || 0)], [x - 6, y - 198 - (o.pump || 0)]] });
  const clapSt = (x, face, t) => { const k = Math.abs(Math.sin(TAU * t / 0.8)); return standSt(x, { face, lean: 0.05, head: -0.05, hands: (y) => [[x + 44, y - 62], [x + 44 - 26 * k, y - 60 + 18 * k]] }); };
  const bounceSt = (x, face, t) => { const b = hop(t); return standSt(x, { face, lean: 0.14, head: -0.08, dy: -10 * b, hands: (y) => [[x + 30, y - 200 + 8 * breathe(t)], [x + 6, y - 190]] }); };
  const jackSt = (x, t, face) => { const k = 0.5 - 0.5 * Math.cos(TAU * 44 * t / DUR), hipY = FLOOR - 160 - 16 * Math.sin(Math.PI * k);   // polichinelo
    return L0(x, { x, hipY, lean: 0.02, head: -0.05, face, legs: legsTo([x, hipY], [x + 18 + 40 * k, FLOOR - 12], [x - 18 - 40 * k, FLOOR - 12]),
      hands: [[x + 40 + 70 * Math.sin(Math.PI * 0.5 * (1 + k)) * 0 + 40 * (1 - k), hipY + 40 - 260 * k], [x - 40 - 40 * (1 - k), hipY + 40 - 260 * k]], prefF: 'down', prefB: 'down' }); };
  function hangSt(G, kick, o = {}) {   // pendurada no cabide: as duas mãos em cima, o corpo embaixo; kick 0 = joelhos dobrados, 1 = pés para a frente
    const hip = [G[0] - 14, G[1] + 196], st = L0(hip[0], { x: hip[0], hipY: hip[1], lean: -0.06, head: o.head ?? -0.2, prefF: 'back', prefB: 'back',
      legs: legsTo(hip, P2([hip[0] + 64, hip[1] + 128], [hip[0] + 152, hip[1] - 4], kick), P2([hip[0] + 44, hip[1] + 138], [hip[0] + 140, hip[1] + 16], kick)), hands: [[G[0] + 7, G[1]], [G[0] - 7, G[1] + 2]] });
    return air(st);
  }
  const toWorld = (st, p) => (st.face === -1 ? [2 * st.x - p[0], p[1]] : p);
  const rigW = (st) => { const R = rigP(st), f = (p) => toWorld(st, p);
    return { hip: f(R.hip), sh: f(R.sh), head: f(R.head), hF: f(R.armF[2]), hB: f(R.armB[2]), knee: f(R.legF[1]), ank: f(R.legF[2]), ankB: f(R.legB[2]) }; };
  const tense = (st, t, ph, a = 0.04) => { st.head = (st.head || 0) + a * jitOf(t, ph); return st; };
  const windmill = (st, t, sp = 15) => { const R = rootW(st);   // braços girando para não cair
    setHand(st, 0, [R[0] + 100 * Math.cos(sp * t), R[1] + 100 * Math.sin(sp * t)]); return setHand(st, 1, [R[0] + 100 * Math.cos(sp * t + 2.4), R[1] + 100 * Math.sin(sp * t + 2.4)]); };

  // a tábua chicoteia quando o Ego pula na ponta
  const plankSag = (x, t) => { if (x < PLK[0] || x > PLK[1]) return 0; const u = clamp((x - 3300) / 200), sh = Math.sin(Math.PI * u);
    let a = 4 + 6 * span(t, PUSH0, PUSH0 + 0.2, EHOP, EHOP + 0.2); if (t >= STOMP && t < STOMP + 1.4) a += 46 * Math.exp(-(t - STOMP) * 4) * Math.cos((t - STOMP) * 24);
    return a * sh; };
  const ladLift = (x) => DROP * clamp((x - LAD[0][0]) / (LAD[1][0] - LAD[0][0]));

  // ---------- personagens ----------
  const EX0 = 1385, OX0 = 1170;
  const capEgo = (t) => { const c = capT(t), x = EX0 + 32 * c, st = runSt(x, 1.1 + 1.7 * c, { lean: 0.36, head: -0.2 }); return setHand(st, 1, [x - 80, st.hipY - 70 + 4 * Math.sin(3 * c)]); };
  const ego = (t) => {
    if (t >= RESET || t < GO1) return capEgo(t);
    const S = seqSt([
      [GO1, (tt) => { const x = EX0 + 12, st = standSt(x, { lean: 0.5, head: -0.25, fF: [x + 70, FLOOR - 12], fB: [x - 40, FLOOR - 12] }); setHand(st, 0, [x + 110, FLOOR - 200]); return setHand(st, 1, [x - 85 + 5 * jitOf(tt, 1), FLOOR - 205]); }, 0.08],   // ela agarra a fita: ele puxa
      [YANK, (tt) => runX(curve([[YANK, EX0 + 20], [ELEAP0, 1470]], tt), { lean: 0.5 }), 0.06],
      [ELEAP0, (tt) => leapSt(1470, 1745, seg(tt, ELEAP0, ELEAP1)), 0.05],   // pula o vão
      [ELEAP1, (tt) => runX(curve([[ELEAP1, 1745], [1.5, 2050]], tt)), 0.06],
      [1.5, (tt) => standSt(2050, { face: -1, lean: 0.15, head: -0.1 }), 0.1],   // vira
      [KICKD - 0.05, (tt) => standSt(2050, { face: -1, lean: -0.3, fF: [2050 + 140, FLOOR - 120], fB: [2050 - 30, FLOOR - 12] }), 0.06, easeOut],   // chuta o tambor
      [1.85, (tt) => standSt(2050, { face: -1, lean: -0.15, head: -0.4 + 0.08 * Math.sin(tt * 14), hands: (y) => [[2090, y - 10], [2070, y - 5]] }), 0.25],   // ri
      [2.45, (tt) => runX(curve([[2.45, 2050], [MSNATCH, 2832]], tt)), 0.15],
      [MSNATCH, (tt) => { const x = curve([[MSNATCH, 2832], [MCELEB, 2790, 'o']], tt), st = standSt(x, { lean: -0.2, head: -0.3 }); return setHand(st, 1, [x + 60, FLOOR - 250]); }, 0.08],   // ela tomou
      [MCELEB, (tt) => { const x = curve([[MCELEB, 2790], [SHOVE - 0.1, 2878]], tt); return walkX(x, { head: -0.1 }); }, 0.2],
      [SHOVE - 0.1, (tt) => standSt(2880, { lean: 0.5, head: -0.1, fF: [2940, FLOOR - 12], fB: [2820, FLOOR - 12], hands: (y) => [[2985, y - 95], [2975, y - 80]] }), 0.08, easeOut],   // o empurrão
      [5.1, (tt) => setHand(standSt(2890, { lean: -0.05, head: -0.45 }), 1, [2915, FLOOR - 320]), 0.2],   // olha a medalha voando
      [MCATCH, (tt) => setHand(standSt(2895, { lean: -0.12, head: -0.4 + 0.06 * Math.sin(tt * 13) }), 1, [2925, FLOOR - 370 + 10 * Math.sin(tt * 13)]), 0.12],   // pega no ar e ri
      [5.75, (tt) => runX(curve([[5.75, 2895], [6.35, 3250]], tt)), 0.15],
      [6.35, (tt) => walkX(curve([[6.35, 3250], [PUSH0, 3290]], tt), { lean: 0.25 }), 0.12],
      [PUSH0, (tt) => { const x = 3290 + 6 * Math.sin(tt * 9), st = standSt(x, { lean: 0.5, head: -0.1, fF: [x + 55, FLOOR - 12], fB: [x - 70, FLOOR - 12] }); setHand(st, 0, [3390, FLOOR - 240]); return setHand(st, 1, [x - 70, FLOOR - 170]); }, 0.08],   // empurra
      [7.0, (tt) => { const x = 3272, st = standSt(x, { lean: 0.2, head: -0.2, dy: -14 }); return setHand(st, 1, [x - 70, FLOOR - 180]); }, 0.12],   // finta
      [7.2, (tt) => { const x = 3290, st = standSt(x, { lean: 0.55, head: -0.05, fF: [x + 55, FLOOR - 12], fB: [x - 75, FLOOR - 12] }); setHand(st, 0, [3390, FLOOR - 240]); return setHand(st, 1, [x - 70, FLOOR - 170]); }, 0.08],
      [DPUSH, (tt) => { const x = curve([[DPUSH, 3290], [EHOP, 3235]], tt), st = standSt(x, { lean: 0.35, head: -0.25, fF: [x + 40, FLOOR - 12], fB: [x - 60, FLOOR - 12] });
        setHand(st, 0, [x + 98, FLOOR - 240]); return setHand(st, 1, [x - 70, FLOOR - 170]); }, 0.15],   // empurrado para trás, passo a passo
      [EHOP, (tt) => { const u = seg(tt, EHOP, 8.5), x = lerp(3235, 3215, u); return setHand(lift(standSt(x, { lean: 0.1, head: -0.15 }), -40 * Math.sin(Math.PI * u)), 1, [x - 70, FLOOR - 170]); }, 0.08],
      [8.5, (tt) => setHand(kneelSt(3230, { lean: 0.3, head: -0.3 }), 1, [3170, FLOOR - 120]), 0.08],   // agacha
      [8.58, (tt) => { const u = seg(tt, 8.58, STOMP), x = lerp(3230, 3292, u); return air(setHand(lift(standSt(x, { lean: 0.1, head: -0.2, fF: [x + 30, FLOOR - 40], fB: [x - 30, FLOOR - 50] }), -150 * Math.sin(Math.PI * u)), 1, [x - 60, FLOOR - 330])); }, 0.06],   // pula alto
      [STOMP, (tt) => setHand(standSt(3292, { lean: 0.3, head: -0.1, dy: 34, fF: [3340, FLOOR - 12], fB: [3240, FLOOR - 12] }), 1, [3230, FLOOR - 200]), 0.04, easeOut],   // cai com tudo na tábua
      [9.0, (tt) => runX(curve([[9.0, 3292], [10.35, 4100]], tt)), 0.15],
      [10.35, (tt) => { const st = standSt(4100, { face: -1, lean: -0.12, head: -0.3 + 0.07 * Math.sin(tt * 10) }); return setHand(st, 1, [4100 - 20 + 28 * Math.cos(tt * 12), FLOOR - 360 + 16 * Math.sin(tt * 12)]); }, 0.15],   // provoca girando a medalha
      [OGRAB, (tt) => { const x = curve([[OGRAB, 4092], [OFLIP, 4118, 'o'], [11.45, 4118], [YANK2, 4100]], tt), pull = tt < OFLIP ? 0.5 : tt < 11.45 ? 1 : 0.4;
        const st = standSt(x, { face: -1, lean: -0.3 * pull - 0.05, head: -0.15, fF: [x + 40, FLOOR - 12], fB: [x - 55, FLOOR - 12] }); return setHand(st, 1, tugPt(tt)); }, 0.06],   // cabo de guerra pela fita
      [YANK2, (tt) => floorSit(curve([[YANK2, 4110], [11.85, 4165, 'o']], tt), { face: -1, lean: -0.8, head: 0.35, kneeUp: 40 }), 0.06, easeIn],   // cai sentado
      [12.0, (tt) => proneSt(curve([[12.0, 4150], [TRIP, 4185, 'o']], tt), { face: 1, head: -0.4, reach: tt < TRIP ? 10 : 0 }), 0.15],   // mergulha no tornozelo dela
      [12.75, (tt) => kneelSt(4190, { lean: 0.4, head: -0.3 }), 0.15],
      [12.9, (tt) => { const x = curve([[12.9, 4190], [ELAD0, 4972]], tt), st = runX(x, { lean: 0.45 }); lift(st, -70 * span(x, 4330, 4440, 4500, 4610));
        if (x > 4330 && x < 4610) st.air = true; return tt > 13.35 && tt < 13.59 ? setHand(st, 1, [x - 20, FLOOR - 40 + 300 * Math.abs(tt - EPICK)]) : st; }, 0.12],   // pula por cima dela e pega a medalha do chão
      [ELAD0, (tt) => { const x = curve([[ELAD0, 4972], [ELAD1, 5470]], tt); return air(lift(runX(x, { amp: 0.7, lean: 0.25 }), ladLift(x))); }, 0.05],   // cruza pela escada
      [ELAD1, (tt) => low(standSt(5492, { face: -1, lean: 0.1, head: -0.2 })), 0.12],   // vira
      [LKICK - 0.08, (tt) => low(standSt(5492, { face: -1, lean: -0.3, fF: [5492 + 120, FLOOR - 60], fB: [5492 - 30, FLOOR - 12] })), 0.06, easeOut],   // chuta a escada
      [TAUNT, (tt) => { const st = low(standSt(5500, { face: -1, lean: -0.1, head: -0.3 + 0.08 * Math.sin(tt * 9) })); return setHand(st, 1, [5520 + 30 * Math.cos(tt * 11), FLOOR + DROP - 370 + 18 * Math.sin(tt * 11)]); }, 0.2],   // provoca do outro lado
      [EWALK, (tt) => { const x = curve([[EWALK, 5500], [19.3, 5650]], tt); return setHand(low(walkX(x, { head: -0.35 })), 1, [x + 50, FLOOR + DROP - 330]); }, 0.3],   // vai embora admirando a medalha
      [19.3, (tt) => setHand(low(standSt(5650, { lean: -0.12, head: -0.5 })), 1, [5690, FLOOR + DROP - 360]), 0.3],
      [BOOM, (tt) => { const u = seg(tt, BOOM, ELAND), x = lerp(5655, 5900, easeOut(u)); const st = low(standSt(x, { lean: lerp(0.7, 1.3, u), head: 0.3, fF: [x - 40, FLOOR - 60], fB: [x - 100, FLOOR - 40] }));
        return air(lift(st, -110 * Math.sin(Math.PI * u))); }, 0.04],   // voa com os pés dela nas costas
      [ELAND, (tt) => low(proneSt(5905, { head: -0.2 })), 0.08, easeIn],
      [22.2, (tt) => low(floorSit(5880, { lean: 0.25, head: 0.5, hands: (y) => [[5900 + 8 * Math.sin(tt * 18), y - 150], [5878, y - 156]] })), 0.4],   // esfrega a cara
      [26.6, (tt) => low(floorSit(5880, { face: -1, lean: -0.12, head: -0.3, hands: (y) => [[5880 - 0 + 80, y - 40], [5880 - 55, FLOOR - 14]].map((p) => [p[0], p[1]]) })), 0.6],   // olha para ela
    ], t);
    return S;
  };
  // o ponto da fita no cabo de guerra (os dois seguram aqui)
  const tugPt = (t) => [curve([[OGRAB, 4040], [OFLIP, 4072, 'o'], [11.45, 4072], [YANK2, 4040]], t) + 4 * jitOf(t, 2), FLOOR - 262];

  const obs = (t) => {
    if (t >= RESET || t < GO1) {   // a capa: correndo atrás dele em câmera lenta, a mão a um palmo da medalha
      const c = capT(t), x = OX0 + 32 * c, st = runSt(x, 2.6 + 1.7 * c, { lean: 0.42, head: -0.3 }), md = medalAt(t);
      setHand(st, 0, [md[0] - 30 + 3 * jitOf(t, 0.4), md[1] - 6 + 3 * jitOf(t, 1.1)]);
      return tense(st, t, 1.3, 0.05);
    }
    return seqSt([
      [GO1, (tt) => { const x = OX0 + 75, st = standSt(x, { lean: -0.3, head: -0.2, fF: [x + 50, FLOOR - 12], fB: [x - 60, FLOOR - 12] }); const R = rigW(ego(tt)).hB; setHand(st, 0, [R[0] - 6, R[1] + 4]); return setHand(st, 1, [R[0] - 20, R[1] + 10]); }, 0.06],   // agarra a fita
      [YANK, (tt) => runX(curve([[YANK, OX0 + 95], [0.85, 1300], [1.0, 1470]], tt), { lean: 0.6, head: -0.3 }), 0.08],   // a fita escapa: ela tropeça para a frente e corre
      [1.0, (tt) => leapSt(1470, 1745, seg(tt, 1.0, 1.4)), 0.05],
      [1.4, (tt) => runX(curve([[1.4, 1745], [DHIT, 1805]], tt), { amp: 0.7, lean: 0.4 }), 0.06],
      [DHIT, (tt) => { const u = seg(tt, DHIT, OEDGE); return air(lift(stumbleBack(lerp(1805, 1728, easeOut(u)), { kick: 80 }), -70 * Math.sin(Math.PI * u))); }, 0.04],   // o tambor acerta: ela voa para trás
      [OEDGE, (tt) => windmill(floorSit(1728, { lean: -0.6, head: 0.1, kneeUp: 40 }), tt, 16), 0.08, easeIn],   // na beira do vão, quase caindo
      [2.8, (tt) => floorSit(1728, { lean: 0.35, head: 0.3 + 0.04 * breathe(tt), hands: (y) => [[1790, FLOOR - 40], [1760, FLOOR - 30]] }), 0.3],   // se segura para a frente
      [3.3, (tt) => floorSit(1728, { lean: 0.1, head: 0.55, hands: (y) => [[1780, y - 40], [1690, FLOOR - 14]] }), 0.35],   // olha o vão
      [OUP, (tt) => kneelSt(1735, { lean: 0.45, head: -0.3 }), 0.25],
      [OJOG, (tt) => tense(runX(curve([[OJOG, 1740], [OPLK, 3296]], tt), { amp: 0.8, lean: 0.38, head: -0.2 }), tt, 1.3), 0.2],
      [OPLK, (tt) => runX(curve([[OPLK, 3296], [10.25, 3525], [11.0, 3990]], tt), { lean: 0.48 }), 0.05],
      [OGRAB, (tt) => { const p = tugPt(tt), pull = tt < OFLIP ? -0.4 : tt < 11.45 ? 0.35 : -0.6, x = p[0] - 92 + 30 * clamp(pull);
        const st = standSt(x, { lean: 0.3 * pull - 0.02, head: -0.2, fF: [x + 45, FLOOR - 12], fB: [x - 55, FLOOR - 12] }); setHand(st, 0, [p[0] - 4, p[1] + 2]); return setHand(st, 1, [p[0] - 16, p[1] + 8]); }, 0.06],   // cabo de guerra
      [YANK2, (tt) => { const x = curve([[YANK2, 3955], [11.8, 3935, 'o'], [TRIP, 4390]], tt), st = runX(x, { lean: 0.5 }); lift(st, -95 * span(x, 3990, 4050, 4170, 4235)); return st; }, 0.08],   // toma a medalha e dispara (pula as pernas dele)
      [TRIP, (tt) => { const u = seg(tt, TRIP, OPRONE), x = lerp(4390, 4470, u); const st = standSt(x, { lean: lerp(0.6, 1.45, u), head: -0.4, fF: [x - 60, FLOOR - 60], fB: [x - 110, FLOOR - 30] });
        return air(lift(st, lerp(0, 110, easeIn(u)))); }, 0.04],   // tropeça: voa de cara
      [OPRONE, (tt) => proneSt(4470, { head: 0.1 }), 0.06, easeIn],
      [12.85, (tt) => proneSt(4470, { head: -0.45 + 0.05 * breathe(tt), reach: 30 * span(tt, 13.0, 13.2, 13.4, 13.55) }), 0.3],   // a mão tenta pegar a medalha
      [13.55, (tt) => kneelSt(4480, { lean: 0.4, head: -0.3 }), 0.2],
      [13.8, (tt) => tense(runX(curve([[13.8, 4485], [OEDGE2, 4972]], tt), { lean: 0.5 }), tt, 1.3), 0.15],
      [OEDGE2, (tt) => windmill(standSt(4975, { lean: -0.35, head: -0.2, fF: [4990, FLOOR - 12], fB: [4935, FLOOR - 12] }), tt, 14), 0.06],   // freia na beira: a escada cai na frente dela
      [15.5, (tt) => walkSt(curve([[15.5, 4975], [16.05, 4890]], tt), -phD(curve([[15.5, 4975], [16.05, 4890]], tt), 210), { head: -0.1 }), 0.15],   // recua
      [16.05, (tt) => standSt(4890, { lean: 0.12, head: -0.15 + 0.03 * breathe(tt) }), 0.2],
      [16.3, (tt) => runX(curve([[16.3, 4890], [16.7, 4972]], tt), { lean: 0.5 }), 0.1],   // tenta tomar distância e pular
      [16.7, (tt) => windmill(standSt(4975, { lean: -0.32, head: -0.2, fF: [4990, FLOOR - 12], fB: [4935, FLOOR - 12] }), tt, 13), 0.06],   // não dá
      [17.15, (tt) => standSt(4950, { lean: 0.2, head: 0.3 }), 0.25],
      [OKNEEL, (tt) => kneelSt(4950, { lean: 0.55, head: 0.35 + 0.04 * breathe(tt), hands: (y) => [[5010, FLOOR - 16], [4985, FLOOR - 14]] }), 0.3],   // cai de joelhos
      [LOOKUP, (tt) => kneelSt(4950, { lean: -0.05, head: -0.85 }), 0.25],   // o cabide desce pelo fio: ela olha para cima
      [19.15, (tt) => { const G = gripAt(tt), st = standSt(4945, { lean: -0.05, head: -0.6, fF: [4960, FLOOR - 26], fB: [4915, FLOOR - 30] }); return setHand(setHand(st, 0, [G[0] + 7, G[1] + 30]), 1, [G[0] - 7, G[1] + 34]); }, 0.12],   // levanta e estica as mãos
      [GRIP, (tt) => { const G = gripAt(tt), st = standSt(4945, { lean: -0.05, head: -0.55, fF: [4960, FLOOR - 30], fB: [4915, FLOOR - 34] }); return setHand(setHand(st, 0, [G[0] + 7, G[1]]), 1, [G[0] - 7, G[1] + 2]); }, 0.06],   // agarra o cabide
      [ZIP0, (tt) => hangSt(gripAt(tt), smooth(seg(tt, 20.2, BOOM - 0.05)), { head: -0.25 }), 0.08],   // desce pelo fio
      [ODROP, (tt) => { const u = seg(tt, ODROP, OLAND2), G = gripAt(ODROP), x = lerp(G[0] - 14, 5598, u); return air(low(standSt(x, { lean: 0.1, head: -0.3, dy: lerp(G[1] + 196 - (FLOOR + DROP - 160), 0, easeIn(u)) - 0, fF: [x + 30, FLOOR - 40], fB: [x - 30, FLOOR - 50] }))); }, 0.06],
      [OLAND2, (tt) => low(kneelSt(5600, { lean: 0.3, head: -0.4 })), 0.06, easeIn],
      [21.08, (tt) => setHand(low(standSt(5600, { lean: -0.05, head: -0.5 })), 0, [5650, FLOOR + DROP - 340]), 0.15],   // estica a mão para a medalha
      [OCATCH, (tt) => setHand(low(standSt(5600, { lean: 0.0, head: -0.4 })), 0, [5640, FLOOR + DROP - 330]), 0.08],
      [ORAISE, (tt) => { const p = 16 * Math.sin(TAU * tt / 0.5); return setHand(low(standSt(5600, { lean: -0.06, head: -0.35 })), 0, [5622, FLOOR + DROP - 408 + p]); }, 0.25],   // a medalha no alto
      [24.55, (tt) => low(standSt(5600, { lean: -0.02, head: 0.15, hands: (y) => [[5612, y - 205], [5584, y - 200]] })), 0.3],   // põe a medalha no pescoço
      [NECK, (tt) => low(standSt(5600, { lean: -0.04, head: -0.12 + 0.03 * breathe(tt), hands: (y) => [[5640, y - 10], [5560, y - 6]] })), 0.4],   // a dona da medalha
    ], t);
  };
  const motTank = (hy, tt, o = {}) => { const x = TKX - 10, hy0 = FLOOR - 160 + hy; const st = standSt(x, { face: -1, lean: o.lean ?? 0.05, head: o.head ?? -0.1, dy: hy, fF: [x + 40, hy0 + 70], fB: [x - 10, hy0 + 80], hands: o.hands || ((y) => [[TKX - TKW / 2 + 8, TKTOP - 4], [TKX + TKW / 2 - 8, TKTOP - 2]]) });
    st.back = true; return st; };
  const mot = (t) => {
    if (t >= RESET || t < MTURN) return jackSt(2350, t, -1);
    return seqSt([
      [MTURN, (tt) => jackSt(2350, tt, -1)],
      [MTURN + 0.01, (tt) => standSt(2350, { face: 1, lean: 0.25, head: -0.2 }), 0.1],   // vê o Ego passar
      [MRUN, (tt) => runX(curve([[MRUN, 2350], [MSNATCH, 2842]], tt), { lean: 0.6, amp: 1.1 }), 0.08],   // dispara
      [MSNATCH, (tt) => { const x = curve([[MSNATCH, 2842], [MCELEB, 2968, 'o']], tt), st = runX(x, { lean: 0.3 }); return setHand(st, 0, [x + 60, FLOOR - 330]); }, 0.06],   // toma a medalha
      [MCELEB, (tt) => armsUp(2968, -1, { dy: -16 * hop(tt), pump: 26 * Math.sin(TAU * tt / 0.38) }), 0.12],   // comemora antes da hora
      [SHOVE, (tt) => { const u = seg(tt, SHOVE, SPLASH), x = lerp(2968, TKX - 10, u), y = lerp(0, -170, u) - 260 * Math.sin(Math.PI * u); return air(lift(stumbleBack(x, { face: -1, kick: 90 }), y)); }, 0.04],   // voa de costas
      [SPLASH, (tt) => motTank(lerp(-150, -40, smooth(seg(tt, SPLASH, SPLASH + 0.2))), tt, { lean: -0.3, hands: (y) => [[TKX + 20, TKTOP - 150], [TKX - 40, TKTOP - 130]] }), 0.05],   // afunda
      [MPOP, (tt) => motTank(-120, tt, { head: 0.15 + 0.08 * Math.sin(tt * 20) * span(tt, MPOP, MPOP + 0.1, 6.6, 6.8) }), 0.12],   // sai cuspindo água
      [7.0, (tt) => motTank(-118, tt, { head: -0.05, lean: 0.12 }), 0.3],
      [19.4, (tt) => { const u = seg(tt, 19.4, 19.8), x = lerp(TKX - 10, 3200, u), st = standSt(x, { face: 1, lean: 0.2, dy: lerp(-120, 0, u) - 120 * Math.sin(Math.PI * u) }); return air(st); }, 0.15],   // pula para fora
      [19.8, (tt) => runX(curve([[19.8, 3200], [22.6, 4955]], tt), { lean: 0.55, amp: 1.05 }), 0.1],
      [22.6, (tt) => bounceSt(4955, 1, tt), 0.3],   // comemora do outro lado do vão
    ], t);
  };
  const dis = (t) => {
    const stretch = (tt) => { const k = Math.sin(TAU * 6 * tt / DUR); return standSt(3580, { face: -1, lean: 0.05 + 0.08 * k, head: -0.05, hands: (y) => [[3580 + 10 + 30 * k, y - 210], [3580 - 10 + 30 * k, y - 205]] }); };   // alongando
    if (t >= RESET || t < DSTEP) return stretch(t);
    return seqSt([
      [DSTEP, stretch],
      [DSTEP + 0.01, (tt) => walkX(curve([[DSTEP, 3580], [6.5, 3470]], tt), { face: -1, lean: 0.12 }), 0.15],   // entra na tábua
      [6.5, (tt) => standSt(3470, { face: -1, lean: 0.28, head: -0.1, fF: [3470 + 50, FLOOR - 12], fB: [3470 - 70, FLOOR - 12] }), 0.1],
      [PUSH0, (tt) => { const st = standSt(3470, { face: -1, lean: 0.32, head: -0.05, fF: [3470 + 50, FLOOR - 12], fB: [3470 - 75, FLOOR - 12] }); setHand(st, 0, [3395, FLOOR - 250]); return setHand(st, 1, [3400, FLOOR - 236]); }, 0.08],   // segura firme
      [DPUSH, (tt) => { const x = curve([[DPUSH, 3470], [EHOP, 3405]], tt), st = standSt(x, { face: -1, lean: 0.42, head: -0.05, fF: [x + 48, FLOOR - 12], fB: [x - 70, FLOOR - 12] });
        const e = curve([[DPUSH, 3290], [EHOP, 3235]], tt); setHand(st, 0, [e + 105, FLOOR - 250]); return setHand(st, 1, [e + 110, FLOOR - 236]); }, 0.12],   // empurra no passo dela
      [EHOP, (tt) => standSt(3405, { face: -1, lean: 0.1, head: -0.1, fF: [3405 + 40, FLOOR - 12], fB: [3405 - 50, FLOOR - 12], hands: (y) => [[3405 + 60, y - 70], [3405 + 40, y - 60]] }), 0.2],   // espera, calma
      [STOMP, (tt) => { const u = seg(tt, STOMP, DLAND), x = lerp(3405, 3700, u); return air(lift(stumbleBack(x, { face: -1, kick: 100 }), -300 * Math.sin(Math.PI * u))); }, 0.04],   // a tábua chicoteia: voa
      [DLAND, (tt) => floorSit(3690, { face: -1, lean: -0.9, head: 0.3, kneeUp: 50 }), 0.08, easeIn],
      [10.6, (tt) => floorSit(3690, { face: -1, lean: 0.15, head: 0.2 + 0.12 * Math.sin(tt * 5), hands: (y) => [[3690 - 20, y - 60], [3690 - 70, y - 30]] }), 0.5],   // sentada, esfregando as costas
      [19.6, (tt) => standSt(3690, { face: 1, lean: 0.1 }), 0.3],
      [19.9, (tt) => runX(curve([[19.9, 3690], [22.8, 4760]], tt), { amp: 0.8, lean: 0.35 }), 0.15],
      [22.8, (tt) => clapSt(4760, 1, tt), 0.3],
    ], t);
  };
  const stateOf = { ego, obs, mot, dis };

  // ---------- a medalha, o tambor, o cabide e a escada ----------
  const handOf = (k, t, which) => { const r = rigW(stateOf[k](t)); return which === 'B' ? r.hB : r.hF; };
  const hangOf = (k, t, which) => add(handOf(k, t, which), [0, 40]);
  const arcP = (a, b, u, h) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - h * Math.sin(Math.PI * u)];
  function medalAt(t) {   // centro do disco (a fita vai da mão até ele)
    if (t >= RESET || t < GO1) { const st = capEgo(t), R = rigW(st); return add(R.hB, [0, 40]); }
    if (t < YANK) return add(tugMid(t), [0, 34]);
    if (t < MSNATCH) return hangOf('ego', t, 'B');
    if (t < SHOVE) return hangOf('mot', t, 'F');
    if (t < MCATCH) return arcP(hangOf('mot', SHOVE, 'F'), hangOf('ego', MCATCH, 'B'), seg(t, SHOVE, MCATCH), 220);
    if (t < OGRAB) return hangOf('ego', t, 'B');
    if (t < YANK2) return add(tugPt(t), [0, 36]);
    if (t < TRIP) return hangOf('obs', t, 'F');
    if (t < 12.75) return arcP(hangOf('obs', TRIP, 'F'), [4640, FLOOR - 16], seg(t, TRIP, 12.75), 120);
    if (t < EPICK) return [4640, FLOOR - 16];
    if (t < BOOM) return hangOf('ego', t, 'B');
    if (t < OCATCH) return arcP(hangOf('ego', BOOM, 'B'), hangOf('obs', OCATCH, 'F'), seg(t, BOOM, OCATCH), 240);
    if (t < 24.75) return hangOf('obs', t, 'F');
    if (t < NECK) { const a = hangOf('obs', 24.75, 'F'), b = add(rigW(stateOf.obs(NECK)).sh, [12, 62]); return P2(a, b, smooth(seg(t, 24.75, NECK))); }
    return add(rigW(stateOf.obs(t)).sh, [12, 62]);
  }
  const tugMid = (t) => { const a = handOf('ego', t, 'B'), b = handOf('obs', t, 'F'); return P2(a, b, 0.5); };
  function ribbonOf(t, m) {   // pontos de onde a fita sai (uma ou duas mãos)
    if (t >= RESET || t < GO1) return [handOf('ego', t, 'B')];
    if (t < YANK) return [handOf('ego', t, 'B'), handOf('obs', t, 'F')];
    if (t < MSNATCH) return [handOf('ego', t, 'B')];
    if (t < SHOVE) return [handOf('mot', t, 'F')];
    if (t < MCATCH) return [add(m, [0, -40])];
    if (t < OGRAB) return [handOf('ego', t, 'B')];
    if (t < YANK2) return [handOf('ego', t, 'B'), handOf('obs', t, 'F')];
    if (t < TRIP) return [handOf('obs', t, 'F')];
    if (t < EPICK) return [add(m, [-30, -6])];
    if (t < BOOM) return [handOf('ego', t, 'B')];
    if (t < OCATCH) return [add(m, [0, -40])];
    if (t < 24.75) return [handOf('obs', t, 'F')];
    const sh = rigW(stateOf.obs(t)).sh; return [add(sh, [-14, -10]), add(sh, [30, -4])];
  }
  function drumAt(t) {   // tambor: em pé até o chute; rolando de volta; acerta ela, quica e cai no vão
    if (t >= RESET || t < KICKD) return { x: 1985, y: FLOOR - 62, r: 0, a: 1 };
    const d = t - KICKD;
    if (t < DHIT) return { x: 1985 - 640 * d, y: FLOOR - 42, r: Math.PI / 2 - d * 14, a: 1 };
    const u = t - DHIT, x = 1985 - 640 * (DHIT - KICKD) - 420 * u, y = FLOOR - 42 - 260 * u + 0.5 * 2600 * u * u;
    return { x, y, r: Math.PI / 2 - (DHIT - KICKD) * 14 - u * 9, a: 1 - smooth(seg(u, 1.0, 1.4)) };
  }
  const HANG0 = 4862;
  function hangerX(t) {
    if (t >= RESET || t < WIND) return HANG0;
    if (t < ZIP0) return lerp(HANG0, 4938, easeOut(seg(t, WIND, LOOKUP - 0.05)));
    if (t < BOOM) return lerp(4938, 5532, Math.pow(seg(t, ZIP0, BOOM), 1.6));
    if (t < ODROP) return lerp(5532, 5580, easeOut(seg(t, BOOM, ODROP)));
    return lerp(5580, WB[0] - 18, easeOut(seg(t, ODROP, 21.6)));
  }
  const hangerSwing = (t) => (t >= WIND && t < GRIP ? 0.35 * Math.exp(-(t - WIND) * 2.2) * Math.sin((t - WIND) * 11) : t >= ODROP && t < 23 ? 0.3 * Math.exp(-(t - ODROP) * 2) * Math.sin((t - ODROP) * 10) : 0.03 * Math.sin(t * 2));
  const gripAt = (t) => { const x = hangerX(t); return [x, wireY(x) + 46]; };
  function ladderAt(t) {   // { a: ponta de cá, b: ponta de lá, alpha }
    if (t >= RESET || t < LKICK) return { a: LAD[0], b: LAD[1], al: 1 };
    const u = t - LKICK, dy = 0.5 * 2400 * u * u, rot = 0.9 * u;
    const c = P2(LAD[0], LAD[1], 0.5), hl = Math.hypot(LAD[1][0] - LAD[0][0], LAD[1][1] - LAD[0][1]) / 2, a0 = angTo(LAD[0], LAD[1]) + rot;
    const cc = [c[0] - 40 * u, c[1] + dy];
    return { a: [cc[0] - Math.cos(a0) * hl, cc[1] - Math.sin(a0) * hl], b: [cc[0] + Math.cos(a0) * hl, cc[1] + Math.sin(a0) * hl], al: 1 - smooth(seg(u, 0.5, 0.9)) };
  }

  const statesAt = (w) => { const S = {}, R = {};
    for (const k of KS) { const st = stateOf[k](w); if (!st.air) { const g = plankSag(st.x, w); if (g) lift(st, g); } S[k] = st; R[k] = rigP(st); }
    return { S, R }; };
  const hipW = (k, w) => { const st = stateOf[k](w); return [st.x, st.hipY]; };

  // ---------- câmera: planos de 1–2 s, transições suaves; alguns seguem alguém (fol) ----------
  const F0 = { cx: 1300, cy: FLOOR - 250, s: 1.55, r: -0.03, fx: 1 };   // capa: os dois correndo, os dedos dela na medalha
  const fol = (k, o) => Object.assign({ s: 1.4, r: 0, fx: 1, fol: k, dx: 0, dy: -100 }, o);
  const SH = [
    [0.0, F0, 0],
    [GO1, { cx: 1330, cy: FLOOR - 255, s: 1.85, r: 0.04, fx: 1 }, 0.12],        // ela agarra a fita
    [YANK + 0.02, { cx: 1600, cy: FLOOR - 220, s: 1.05, r: -0.02, fx: 1 }, 0.25], // os dois pulam o vão
    [1.45, { cx: 1880, cy: FLOOR - 230, s: 1.3, r: 0.03, fx: 1 }, 0.18],        // o chute no tambor; o tambor a derruba
    [2.15, { cx: 1740, cy: FLOOR - 110, s: 1.85, r: 0.05, fx: 1 }, 0.2],        // na beira do vão
    [2.95, fol('ego', { s: 1.25, r: -0.02, dx: 40, dy: -170 }), 0.35],          // ele corre e passa pela Motivação
    [3.6, { cx: 2730, cy: FLOOR - 250, s: 1.25, r: 0.02, fx: 1 }, 0.3],         // a Motivação passa ele
    [4.2, { cx: 2930, cy: FLOOR - 270, s: 1.6, r: -0.03, fx: 1 }, 0.22],        // comemora antes da hora
    [5.02, { cx: 3000, cy: FLOOR - 340, s: 1.15, r: 0.03, fx: 1 }, 0.14],       // voa para dentro da caixa d'água
    [5.8, { cx: 3070, cy: FLOOR - 380, s: 1.95, r: -0.02, fx: 1 }, 0.22],       // sai cuspindo água
    [6.3, { cx: 3390, cy: FLOOR - 250, s: 1.45, r: 0.0, fx: 1 }, 0.3],          // a Disciplina guarda a tábua
    [7.3, { cx: 3370, cy: FLOOR - 240, s: 1.95, r: -0.04, fx: 1 }, 0.25],       // ela empurra no passo dela
    [8.4, { cx: 3400, cy: FLOOR - 320, s: 1.1, r: 0.03, fx: 1 }, 0.22],         // ele pula na tábua: ela voa
    [9.4, { cx: 3620, cy: FLOOR - 220, s: 1.5, r: -0.02, fx: 1 }, 0.25],        // ela cai; ele passa
    [10.0, { cx: 3500, cy: FLOOR - 260, s: 1.3, r: 0.03, fx: 1 }, 0.3],         // a Obsessão cruza a tábua
    [10.5, fol('obs', { s: 1.2, r: 0, dx: 190, dy: -200 }), 0.3],               // corre até ele
    [11.0, { cx: 4060, cy: FLOOR - 260, s: 1.8, r: -0.03, fx: 1 }, 0.2],        // cabo de guerra pela fita
    [11.75, { cx: 4250, cy: FLOOR - 230, s: 1.35, r: 0.03, fx: 1 }, 0.2],       // ela dispara; ele agarra o tornozelo
    [12.6, { cx: 4480, cy: FLOOR - 120, s: 1.95, r: -0.03, fx: 1 }, 0.18],      // de cara no chão
    [13.2, fol('ego', { s: 1.1, r: 0.02, dx: 60, dy: -160 }), 0.3],             // ele pula por cima dela e cruza a escada
    [14.75, { cx: 5180, cy: FLOOR - 170, s: 1.15, r: -0.02, fx: 1 }, 0.2],      // chuta a escada; ela freia
    [15.4, { cx: 5000, cy: FLOOR - 170, s: 1.9, r: 0.04, fx: 1 }, 0.2],         // na beira, a escada lá embaixo
    [16.0, { cx: 5230, cy: FLOOR - 160, s: 1.02, r: -0.02, fx: 1 }, 0.35],      // ele provoca; ela tenta e não dá
    [17.3, { cx: 5280, cy: FLOOR - 200, s: 1.3, r: 0.02, fx: 1 }, 0.4],         // ele vai embora; ela cai de joelhos
    [18.25, { cx: 4935, cy: FLOOR - 200, s: 1.75, r: -0.02, fx: 1 }, 0.4],      // silêncio; o vento; o cabide
    [SM0, { cx: 4920, cy: FLOOR - 370, s: 3.0, r: 0.05, fx: 1 }, 0.2],          // câmera lenta: as mãos no cabide
    [19.68, { cx: 4955, cy: FLOOR - 280, s: 2.7, r: -0.03, fx: 1 }, 0.15],      // o rosto
    [SM1, { cx: 5300, cy: FLOOR - 160, s: 1.1, r: -0.04, fx: 1 }, 0.2],         // desce pelo fio
    [20.72, { cx: 5700, cy: FLOOR - 40, s: 1.3, r: 0.03, fx: 1 }, 0.18],        // os pés nas costas dele; a medalha voa
    [21.85, { cx: 5630, cy: FLOOR - 170, s: 1.6, r: -0.02, fx: 1 }, 0.3],       // a medalha no alto
    [23.0, { cx: 4870, cy: FLOOR - 250, s: 1.4, r: 0.02, fx: 1 }, 0.35],       // as outras comemoram do outro lado
    [24.35, { cx: 5620, cy: FLOOR - 130, s: 1.8, r: 0.03, fx: 1 }, 0.4],        // a medalha no pescoço
    [26.0, { cx: 5330, cy: FLOOR - 250, s: 0.8, r: 0.02, fx: 1 }, 0.45],       // aberto: o vão, o fio, todo mundo
    [28.0, { cx: 5800, cy: FLOOR + 30, s: 1.7, r: -0.02, fx: 1 }, 0.45],        // o Ego no chão olha para ela
    [29.6, { cx: 5630, cy: FLOOR - 120, s: 1.85, r: 0.03, fx: 1 }, 0.45],       // ela com a medalha
    [UP0, { cx: 5340, cy: FLOOR + 200, s: 0.8, r: 0, fx: 1 }, 0.45],           // durante o teclado: a cena inteira
    [END0, F0, 0.75],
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

  // ---------- cenário: telhados de madrugada, a cidade ao fundo ----------
  const SKY = (() => { const r = mulberry32(4242), B = []; let x = -1800;
    while (x < 3800) { const w = 120 + 160 * r(), h = 260 + 620 * r(), wins = []; for (let yy = 40; yy < h - 30; yy += 46) for (let xx = 18; xx < w - 22; xx += 34) if (r() < 0.16) wins.push([xx, yy, r()]);
      B.push({ x, w, h, wins, ant: r() < 0.3 }); x += w + 10 + 60 * r(); }
    return B; })();
  const STARS = (() => { const r = mulberry32(99), S = []; for (let i = 0; i < 60; i++) S.push([r() * 1080, r() * 900, r()]); return S; })();
  function drawSky(c, t, C) {   // céu e lua (tela), cidade ao fundo (paralaxe)
    c.setTransform(1, 0, 0, 1, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#07080b'); g.addColorStop(0.55, '#14161c'); g.addColorStop(1, '#1d1f26'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (const [x, y, k] of STARS) { c.fillStyle = `rgba(230,230,225,${(0.2 + 0.4 * k * (0.7 + 0.3 * Math.sin(t * 3 + k * 9))).toFixed(3)})`; c.fillRect(x, y, 2, 2); }
    const mx = 820 - 0.04 * (C.cx - 3000), my = 330 - 0.04 * (C.cy - FLOOR);
    c.save(); c.globalAlpha = 0.45; c.filter = 'blur(40px)'; disc(c, [mx, my], 110, '#e9e8e2'); c.restore(); disc(c, [mx, my], 58, '#d8d7d0');
    const P = { cx: C.cx * 0.32 + 900, cy: FLOOR - 250 + (C.cy - (FLOOR - 250)) * 0.4, s: 1 + (C.s - 1) * 0.35, r: C.r * 0.6, fx: 1, ox: C.ox * 0.3, oy: C.oy * 0.3, sy: C.sy };
    const M = matOf(P); c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    const base = FLOOR + 320;
    for (const b of SKY) {
      c.fillStyle = '#101116'; c.fillRect(b.x, base - b.h, b.w, b.h + 2000);
      if (b.ant) { c.strokeStyle = '#101116'; c.lineWidth = 5; c.beginPath(); c.moveTo(b.x + b.w / 2, base - b.h); c.lineTo(b.x + b.w / 2, base - b.h - 90); c.stroke(); }
      for (const [xx, yy, k] of b.wins) { c.fillStyle = `rgba(214,210,196,${(0.18 + 0.3 * k).toFixed(3)})`; c.fillRect(b.x + xx, base - b.h + yy, 16, 22); }
    }
    c.fillStyle = 'rgba(20,21,26,0.5)'; c.fillRect(-4000, base - 40, 12000, 3000);   // névoa baixa
  }
  function drawGapBack(c) {   // fundo dos vãos: rua lá embaixo, escura, com um poste distante
    const g = c.createLinearGradient(0, FLOOR + 30, 0, FLOOR + 1100); g.addColorStop(0, 'rgba(8,8,10,0.0)'); g.addColorStop(0.25, '#08080a'); g.addColorStop(1, '#030304');
    c.fillStyle = g; c.fillRect(-2000, FLOOR + 30, 12000, 3000);
    for (const [x, y] of [[1600, FLOOR + 900], [3400, FLOOR + 950], [5220, FLOOR + 1000]]) { c.save(); c.globalAlpha = 0.35; c.filter = 'blur(26px)'; disc(c, [x, y], 60, '#d9d2b8'); c.restore(); }
  }
  function drawRoofs(c) {
    for (const [x0, x1, dy] of ROOFS) {
      const top = FLOOR + dy;
      c.fillStyle = '#17181d'; c.fillRect(x0, top, x1 - x0, 3000);   // a fachada
      c.fillStyle = 'rgba(255,255,255,0.03)'; for (let y = top + 120; y < top + 1600; y += 190) for (let x = x0 + 40; x < x1 - 80; x += 150) c.fillRect(x, y, 60, 90);   // janelas apagadas
      c.fillStyle = 'rgba(205,200,180,0.08)'; for (let y = top + 310; y < top + 1600; y += 380) for (let x = x0 + 190; x < x1 - 80; x += 450) c.fillRect(x, y, 60, 90);   // algumas acesas
      c.fillStyle = OUT; c.fillRect(x0 - 6, top - 6, x1 - x0 + 12, 22);
      c.fillStyle = '#5a5a61'; c.fillRect(x0, top - 2, x1 - x0, 10);   // a laje
      c.fillStyle = '#2b2c32'; c.fillRect(x0, top + 8, x1 - x0, 8);
      // sombra na beira, para ler o vão
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x0, top + 16, 18, 3000); c.fillRect(x1 - 18, top + 16, 18, 3000);
    }
  }
  const s2 = (c, pts, w, col) => { strokePts(c, pts, w + 8, OUT); strokePts(c, pts, w, col); };
  function drawProps(c, t) {   // coisas em cada telhado (atrás dos personagens)
    // telhado 1: respiros e um ar-condicionado
    for (const [x, w, h] of [[300, 70, 120], [820, 140, 90]]) { c.fillStyle = OUT; c.fillRect(x - 6, FLOOR - h - 6, w + 12, h + 6); c.fillStyle = '#2f3036'; c.fillRect(x, FLOOR - h, w, h); }
    // telhado 3: antena parabólica
    s2(c, [[3870, FLOOR], [3870, FLOOR - 120]], 8, '#3a3b42'); c.fillStyle = OUT; c.beginPath(); c.ellipse(3870, FLOOR - 150, 40, 62, -0.5, 0, TAU); c.fill(); c.fillStyle = '#3d3e45'; c.beginPath(); c.ellipse(3870, FLOOR - 150, 32, 54, -0.5, 0, TAU); c.fill();
    // telhado 4: claraboia
    c.fillStyle = OUT; c.fillRect(6060, FLOOR + DROP - 96, 220, 96); c.fillStyle = '#3a3b42'; c.fillRect(6066, FLOOR + DROP - 90, 208, 90); c.fillStyle = '#4a4c55'; c.fillRect(6076, FLOOR + DROP - 80, 188, 30);
    // o poste e o varal (o fio desce até o poste do prédio baixo)
    s2(c, [[WA[0], FLOOR], [WA[0], WA[1] - 30]], 12, '#4a4b52'); s2(c, [[WA[0] - 30, WA[1] - 10], [WA[0] + 30, WA[1] - 10]], 6, '#4a4b52');
    s2(c, [[WB[0], FLOOR + DROP], [WB[0], WB[1] - 20]], 12, '#4a4b52');
    const pts = []; for (let k = 0; k <= 30; k++) { const x = lerp(WA[0], WB[0], k / 30); pts.push([x, wireY(x)]); }
    strokePts(c, pts, 6, OUT); strokePts(c, pts, 2.5, '#9a9aa2');
    // camiseta presa no fio (o vento sacode)
    const gust = span(t, WIND - 0.1, WIND + 0.2, WIND + 1.2, WIND + 2.2), fl = 6 * Math.sin(t * 3) + 26 * gust * Math.sin(t * 17);
    const sx = 5000, sy0 = wireY(sx - 32), sy1 = wireY(sx + 32);
    c.fillStyle = OUT; c.beginPath(); c.moveTo(sx - 38, sy0 - 3); c.lineTo(sx + 38, sy1 - 3); c.lineTo(sx + 36 + fl, sy1 + 74); c.lineTo(sx - 36 + fl * 0.8, sy0 + 74); c.closePath(); c.fill();
    c.fillStyle = '#6c6d74'; c.beginPath(); c.moveTo(sx - 32, sy0); c.lineTo(sx + 32, sy1); c.lineTo(sx + 30 + fl, sy1 + 68); c.lineTo(sx - 30 + fl * 0.8, sy0 + 68); c.closePath(); c.fill();
  }
  function drawTank(c, t) {   // caixa d'água (na frente de quem está dentro)
    const x0 = TKX - TKW / 2, x1 = TKX + TKW / 2;
    for (const x of [x0 + 18, x1 - 18]) s2(c, [[x, TKBOT], [x, FLOOR]], 10, '#3a3b42');
    s2(c, [[x0 + 18, FLOOR - 60], [x1 - 18, FLOOR - 60]], 5, '#3a3b42');
    c.fillStyle = OUT; c.fillRect(x0 - 6, TKTOP - 6, TKW + 12, TKBOT - TKTOP + 12);
    c.fillStyle = '#4b4c53'; c.fillRect(x0, TKTOP, TKW, TKBOT - TKTOP);
    c.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = TKTOP + 40; y < TKBOT; y += 44) c.fillRect(x0, y, TKW, 5);
    c.fillStyle = '#62636b'; c.fillRect(x0 - 4, TKTOP - 4, TKW + 8, 12);
  }
  function drawSplash(c, t) {
    const sp = (t0, n, x, y, vx, vy, sz) => { const u = t - t0; if (u < 0 || u > 1.0) return; const r = mulberry32(Math.round(t0 * 100));
      for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.2, v = vy * (0.5 + r()); const px = x + (r() - 0.5) * 120 + Math.cos(a) * v * u * 0.6 + vx * u, py = y + Math.sin(a) * v * u + 0.5 * 2400 * u * u;
        c.fillStyle = `rgba(214,220,228,${(0.8 * (1 - u)).toFixed(3)})`; c.beginPath(); c.arc(px, py, sz * (0.6 + r()), 0, TAU); c.fill(); } };
    sp(SPLASH, 26, TKX, TKTOP - 10, 0, 900, 7);
    if (t >= MPOP && t < 6.8) { const h = rigW(stateOf.mot(t)).head; sp(MPOP + 0.02, 10, h[0] - 40, h[1] + 6, -300, 380, 4); sp(6.35, 8, h[0] - 40, h[1] + 6, -280, 320, 4); }
  }
  function drawDrum(c, t) {
    const d = drumAt(t); if (d.a < 0.01) return;
    c.save(); c.globalAlpha = d.a; c.translate(d.x, d.y); c.rotate(d.r);
    c.fillStyle = OUT; c.fillRect(-44, -66, 88, 132); c.fillStyle = '#55565d'; c.fillRect(-38, -60, 76, 120);
    c.fillStyle = '#34353b'; c.fillRect(-38, -24, 76, 8); c.fillRect(-38, 18, 76, 8); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(-28, -60, 10, 120);
    c.restore();
  }
  function drawPlank(c, t) {
    const pts = []; for (let k = 0; k <= 16; k++) { const x = lerp(PLK[0], PLK[1], k / 16); pts.push([x, FLOOR - 2 + plankSag(x, t)]); }
    strokePts(c, pts, 22, OUT); strokePts(c, pts, 13, '#7a7368');
  }
  function drawLadder(c, t) {
    const L = ladderAt(t); if (L.al < 0.01) return;
    c.save(); c.globalAlpha = L.al;
    const n = [L.b[1] - L.a[1], -(L.b[0] - L.a[0])], nl = Math.hypot(n[0], n[1]), o = [n[0] / nl * 11, n[1] / nl * 11];
    const r1 = [add(L.a, o), add(L.b, o)], r2 = [add(L.a, [-o[0], -o[1]]), add(L.b, [-o[0], -o[1]])];
    for (let k = 1; k < 12; k++) { const u = k / 12; s2(c, [P2(r1[0], r1[1], u), P2(r2[0], r2[1], u)], 4, '#8b8478'); }
    s2(c, r1, 6, '#8b8478'); s2(c, r2, 6, '#8b8478');
    c.restore();
  }
  function drawHanger(c, t) {
    const x = hangerX(t), y = wireY(x), a = hangerSwing(t);
    c.save(); c.translate(x, y); c.rotate(a);
    const col = '#c9c9cf';
    c.strokeStyle = OUT; c.lineWidth = 9; c.beginPath(); c.arc(0, 6, 8, Math.PI, 0.2); c.moveTo(0, 14); c.lineTo(0, 22); c.moveTo(-40, 46); c.lineTo(0, 22); c.lineTo(40, 46); c.lineTo(-40, 46); c.stroke();
    c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.arc(0, 6, 8, Math.PI, 0.2); c.moveTo(0, 14); c.lineTo(0, 22); c.moveTo(-40, 46); c.lineTo(0, 22); c.lineTo(40, 46); c.lineTo(-40, 46); c.stroke();
    c.restore();
    const g = span(t, LOOKUP - 0.1, LOOKUP + 0.1, ZIP0, ZIP0 + 0.4);   // um brilho no cabide quando ela vê
    if (g > 0.01) { c.save(); c.globalAlpha = 0.5 * g; c.filter = 'blur(12px)'; disc(c, [x, y + 30], 46, '#fffbe8'); c.restore(); }
  }
  function drawMedal(c, t) {
    const m = medalAt(t), rib = ribbonOf(t, m);
    for (const p of rib) { strokePts(c, [p, m], 10, OUT); strokePts(c, [p, m], 5, '#8d8d94'); }
    c.save(); c.globalAlpha = 0.35; c.filter = 'blur(10px)'; disc(c, m, 26, '#fffbe8'); c.restore();
    disc(c, m, 21, OUT); disc(c, m, 16, '#eceae2'); disc(c, m, 9, '#bdbbb2'); disc(c, [m[0] - 5, m[1] - 5], 4, '#ffffff');
  }
  const LIGHT = 0.6;
  function drawChar(c, k, t, st, R) {
    c.save();
    if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, LIGHT, o);
    c.restore();
  }
  function drawWorld(c, t, C, M, S, R) {
    drawSky(c, t, C);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawGapBack(c);
    const L = ladderAt(t); if (t >= LKICK && t < RESET) drawLadder(c, t);   // caindo: atrás das fachadas
    drawRoofs(c); drawProps(c, t); drawPlank(c, t);
    if (!(t >= LKICK && t < RESET)) drawLadder(c, t);
    drawDrum(c, t);
    for (const k of KS) if (S[k].back) drawChar(c, k, t, S[k], R[k]);
    drawTank(c, t);
    for (const k of KS) if (!S[k].back) drawChar(c, k, t, S[k], R[k]);
    drawHanger(c, t); drawMedal(c, t); drawSplash(c, t);
    if (pain(t) > 0.05) { const hp = rigW(S.obs).sh; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
  }
  // ---------- nomes ----------
  function label(c, k, t, x, y, font) {
    const hide = Math.max(kbDark(t), 1 - smooth(seg(y, 330, 420))); if (hide > 0.99 || x < -150 || x > W + 150) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (1 - hide) * 0.95; c.font = `700 ${font}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], x, y); c.fillStyle = k === HERO ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], x, y); c.restore();
  }
  function labels(c, t, M, C, S, R) {   // nomes em cima de cada um; se dois se encostam, o de cima sobe uma linha
    const font = Math.round(clamp(14 * C.s, 20, 36)); c.save(); c.font = `700 ${font}px "Space Mono", monospace`;
    const md = medalAt(t);
    const L = KS.map((k) => { const pts = [R[k].head, R[k].armF[2], R[k].armB[2]].map((p) => toWorld(S[k], p)), hd = pts[0];
      let top = Math.min(hd[1] - 50, ...pts.slice(1).map((p) => p[1] - 18));
      if (pts.slice(1).some((p) => Math.hypot(p[0] - md[0], p[1] + 40 - md[1]) < 30)) top = Math.min(top, md[1] - 70);   // quem segura a medalha no alto
      const p = proj(M, [hd[0], top - 12]); return { k, x: p[0], y: p[1], w: c.measureText(NAMES[k]).width + 16 }; });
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
    const blur = t < 0.04 ? 0 : clamp((sp - 30) * 0.03, 0, 4.5);
    const { S, R } = statesAt(w);
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H);
    drawWorld(lc, w, C, M, S, R);
    const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
    if (blur > 0.6) { c.save(); c.filter = `blur(${blur.toFixed(1)}px)`; c.drawImage(layer, 0, 0); c.restore(); } else c.drawImage(layer, 0, 0);
    labels(c, w, M, C, S, R);
    c.setTransform(1, 0, 0, 1, 0, 0);
    let fl = 0; for (const [ti, a] of IMPACTS) if (a >= 1 && t >= ti) fl = Math.max(fl, (Math.abs(ti - rt(BOOM)) < 0.01 ? 0.55 : 0.16 * a) * Math.exp(-(t - ti) * 7));
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${Math.min(0.6, fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const slow = span(t, SM0, SM0 + 0.08, SM1 - 0.05, SM1 + 0.05); if (slow > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.18 * slow).toFixed(3)})`; c.fillRect(0, 0, W, 150); c.fillRect(0, H - 150, W, 150); }   // faixas da câmera lenta
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const bo = blackout(t); if (bo > 0.005) { c.fillStyle = `rgba(0,0,0,${bo.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }

  // agenda de sons (tempo real)
  const R_ = (x) => +rt(x).toFixed(3);
  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), impacts: IMPACTS,
    runs: [[0.0, GO1, 0.34], [YANK, ELEAP0, 0.15], [ELEAP1, 1.5, 0.15], [1.4, DHIT, 0.2], [2.45, MSNATCH, 0.16], [MRUN, MSNATCH, 0.14], [5.75, 6.35, 0.16], [OJOG, 5.6, 0.22],
      [9.0, 10.35, 0.16], [OPLK, 11.0, 0.15], [11.8, TRIP, 0.14], [12.9, ELAD0, 0.13], [13.8, OEDGE2, 0.15], [16.3, 16.7, 0.14], [19.8, 22.6, 0.14]],
    walks: [[6.35, PUSH0, 0.25], [DSTEP, 6.5, 0.3], [15.5, 16.05, 0.3], [EWALK, 19.3, 0.4]], leaps: [[ELEAP0, ELEAP1], [1.0, 1.4], [8.58, STOMP]],
    drum: [KICKD, DHIT, DHIT + 1.0], splash: SPLASH, spit: [MPOP + 0.02, 6.35], plank: [PUSH0, DPUSH, STOMP], ladder: [ELAD0, ELAD1], ladderFall: [LKICK, LKICK + 0.75],
    falls: [[OEDGE, 0.9], [DLAND, 1.0], [YANK2 + 0.2, 0.8], [OPRONE, 1.1], [OKNEEL, 0.5], [R_(ELAND), 1.2], [R_(OLAND2), 0.8]], skids: [[OEDGE2, OEDGE2 + 0.35], [16.7, 17.0]],
    whooshes: [YANK, KICKD, SHOVE, STOMP, TRIP, LKICK], wind: [WIND - 0.2, LOOKUP + 0.4], hangerClink: [WIND + 0.1, LOOKUP - 0.05], grip: R_(GRIP), zip: [R_(ZIP0), R_(ODROP)], boom: R_(BOOM),
    slow: [SM0, SM1, SM2], quiet: [QUIET, R_(GRIP)], medalClinks: [GO1, MSNATCH, MCATCH, OGRAB, YANK2, 12.75, EPICK, R_(OCATCH)], up0: UP0, dark: [DK0, END0],
    claps: [23.0, 31.2, 0.8], cheerHop: [[MCELEB, SHOVE], [22.6, 31.2]],
    moans: [GO1 + 0.05, DHIT + 0.05, OEDGE + 0.3, OGRAB + 0.1, OPRONE + 0.05, 15.0, OKNEEL + 0.05, 18.2, R_(GRIP) + 0.02],
    egoGrunts: [YANK, KICKD, SHOVE, PUSH0 + 0.1, STOMP, YANK2, TRIP, LKICK, R_(BOOM) + 0.03, R_(ELAND) + 0.05], laughs: [1.9, 5.5, 10.45, 15.6],
    motYell: MCELEB + 0.05, ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
