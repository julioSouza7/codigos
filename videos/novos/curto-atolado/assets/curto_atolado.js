// Formato curto (atolado): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · ATOLADO — SITUAÇÃO DO DIA A DIA: OS 4 E UM CARRO NA LAMA (35 s, papéis invertidos) =================
  // Formato novo (20/12): não é corrida, nem luta, nem tela dividida, nem flashback, nem prova de fôlego. É um problema do dia a dia:
  // um carro atolado numa estrada de terra, de noite, na chuva. Todos tentam tirá-lo da lama; o EGO, sentado no teto, sabota.
  // Sem frase no começo; o único texto é o teclado no fim.
  //  - 0 s (capa): a Obsessão sozinha empurrando o carro, tremendo; o Ego sentado no teto de braços cruzados.
  //    0,3 s: o carro balança e a lama espirra na cara dela (flash); 1,9 s: o Ego pula e pisa no teto, o carro afunda, volta e a derruba (2º golpe);
  //  - Motivação (2,3–6 s): chega correndo, explode no empurrão, o carro quase sai, ela comemora antes da hora, o Ego pisa de novo
  //    no teto e o carro volta e a joga na lama; ela fica sentada, tonta;
  //  - Disciplina (8–14 s): chega andando, empurra no ritmo, sem pressa, e o carro avança; o Ego desce pela frente e empurra contra;
  //    empate; ele pega lama e joga por cima do carro, na cara dela (trapaça); ela cai;
  //  - Obsessão × Ego (14,2–19 s): a liderança vira três vezes; o Ego dá um tranco, o carro volta e ela cai de cara na lama; ele sobe no teto.
  //  - A SALVAÇÃO: um relâmpago mostra uma TÁBUA meio enterrada ao lado da mão dela; câmera lenta + close na mão e no rosto; ela enfia
  //    a tábua embaixo da roda, empurra com tudo, o carro sai da lama e o Ego cai do teto dentro do buraco. Ela fica de pé em cima dele.
  //    No fim tudo escurece e é o começo de novo: o fim emenda no 1º quadro.
  const DUR = 35.0, TAU = 2 * Math.PI;
  const ACCB = [168, 62, 52];
  const KS = ['mot', 'dis', 'obs', 'ego'];
  const NAMES = { ego: 'EGO', obs: 'OBSESSÃO', mot: 'MOTIVAÇÃO', dis: 'DISCIPLINA' };
  const HERO = 'obs';   // papéis invertidos (16/12): a Obsessão sempre sai por cima; o vermelho de dor é só dela
  const PITX = 600;     // o buraco de lama (embaixo da roda de trás)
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
  const GO = 0.3, ESTAND = 1.15, EJ1 = 1.55, STOMP = 1.9, OFALL = 2.15, MRUN = 2.3, MPUSH = 3.05, MOUT = 4.2, MCHEER = 4.25, EJ2 = 4.55, STOMP2 = 4.9, MHIT = 5.1, MFALL = 5.35;
  const OTRY = 6.4, OSLIP = 7.1, DIN = 8.0, DPUSH = 9.5, DP1 = 11.0, EJ3 = 10.45, ELAND1 = 10.85, EPUSH = 11.05, DSTALL = 12.65, EGRAB = 12.7, THROW = 12.95, MUDHIT = 13.25, DFALL = 13.55;
  const OUP = 14.2, ORUN = 14.55, OPUSH = 15.0, LEAD1 = 15.9, ELEAD = 16.05, LEAD2 = 17.0, SHOVE = 18.0, OFLOOR = 18.25, EJ4 = 18.6, ESEAT = 19.1, QUIET = 19.5;
  const SINK = 20.6, LIT3 = 21.4, SAVE = 22.0, WEDGE = 22.3, BOOM = 22.45, ELAND = 23.0, CHEER = 23.6, OOVER = 26.6;
  const UP0 = 31.4, DK0 = 33.15, RESET = 33.45, END0 = 33.5;
  // câmera lenta + arrancada (tempo real -> tempo do mundo): 0,7 s a 0,3x e depois 0,7 s a 1,7x (soma zero, o resto do vídeo não muda)
  const SM0 = 21.9, SM1 = 22.6, SM2 = 23.3;
  const wt = (r) => (r < SM0 || r >= SM2 ? r : r < SM1 ? SM0 + 0.3 * (r - SM0) : SM0 + 0.3 * (SM1 - SM0) + 1.7 * (r - SM1));
  const rt = (w) => { const w1 = SM0 + 0.3 * (SM1 - SM0); return w < SM0 || w >= SM2 ? w : w < w1 ? SM0 + (w - SM0) / 0.3 : SM1 + (w - w1) / 1.7; };
  const IMPACTS = [[GO, 1.4], [STOMP, 1.3], [OFALL, 0.8], [MPUSH + 0.05, 0.7], [STOMP2, 1.0], [MHIT, 1.0], [MFALL, 0.8], [OSLIP, 0.7], [ELAND1, 0.9], [EPUSH, 0.5], [MUDHIT, 1.0], [DFALL, 0.8],
    [OPUSH, 0.6], [ELEAD, 0.6], [LEAD2, 0.6], [SHOVE, 1.1], [OFLOOR, 1.0], [ESEAT, 0.7], [LIT3, 1.0], [rt(SAVE), 0.9], [rt(BOOM), 1.7], [rt(ELAND), 1.0]];
  const LIGHTNING = [[6.0, 0.4], [14.6, 0.5], [LIT3, 1.0]];
  const jitOf = (t, ph) => Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph);
  const pain = (t) => { if (t < STOMP) return 0;   // branca na capa; o vermelho cresce a cada vez que o Ego ganha e chega no máximo na salvação
    const up = 0.15 * smooth(seg(t, STOMP, 2.6)) + 0.1 * smooth(seg(t, OSLIP, 7.8)) + 0.2 * smooth(seg(t, ELEAD, LEAD2)) + 0.15 * smooth(seg(t, SHOVE, 19.0)) + 0.4 * smooth(seg(t, QUIET, SAVE));
    return clamp(up * (1 - smooth(seg(t, 25.5, 30.5)))); };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));
  const lit = (t) => { let s = 0; for (const [ti, a] of LIGHTNING) { const d = t - ti; if (d >= 0 && d < 1.2) s += a * (Math.exp(-d * 9) + (d > 0.13 ? 0.7 * Math.exp(-(d - 0.13) * 11) : 0)); } return s; };
  const blackout = (t) => 0.95 * smooth(seg(t, DK0, DK0 + 0.28)) * (1 - smooth(seg(t, END0 + 0.1, 34.35)));

  // ---------- o carro: posição da roda da frente (x), afundamento da roda de trás no buraco, inclinação ----------
  const CK = [[0, 940], [0.22, 951, 'o'], [0.32, 936, 'i'], [0.7, 940], [STOMP, 940], [STOMP + 0.2, 916, 'o'], [2.6, 922], [MPUSH, 922], [MOUT, 1030, 'l'], [STOMP2, 1030], [MHIT + 0.1, 920, 'i'], [DPUSH, 920],
    [DP1, 985], [DSTALL, 998], [MUDHIT, 998], [MUDHIT + 0.45, 925, 'i'], [OPUSH, 925], [LEAD1, 990], [ELEAD, 990], [16.8, 924], [LEAD2, 924], [17.7, 1002], [SHOVE, 1002], [SHOVE + 0.28, 925, 'i'],
    [BOOM, 925], [BOOM + 0.55, 1140, 'o'], [24.3, 1300, 'o'], [DUR, 1300]];
  function carF(t) {
    if (t >= RESET) return 940;
    let x = curve(CK, t);
    if (t >= DPUSH && t < DP1) { const k = (t - DPUSH) / 0.5, n = Math.floor(k), f = smooth(Math.min(1, (k - n) * 1.8)); x = 920 + 65 * Math.min(1, (n + f) / 3); }   // a Disciplina: empurrões no ritmo
    if (t >= MPUSH + 0.1 && t < MOUT) x += 4 * Math.sin(t * 38);
    if (t >= EPUSH && t < DSTALL + 0.1) x += 3 * Math.sin(t * 11);
    if (t >= OPUSH && t < SHOVE) x += 2.5 * Math.sin(t * 17);
    return x;
  }
  const stompB = (t) => { let s = 0; for (const [ti, a] of [[GO, 6], [STOMP, 14], [STOMP2, 14], [ESEAT, 6]]) { const d = t - ti; if (d >= 0 && d < 1) s += a * Math.exp(-d * 6) * Math.cos(d * 22); } return s; };
  const dropOf = (t) => { const rx = carF(t) - 340; return 44 * clamp(1 - Math.pow((rx - PITX) / 125, 2)) + (t >= RESET ? 0 : stompB(t)); };
  const carTh = (t) => -Math.asin(clamp(dropOf(t) / 340, -0.3, 0.3));
  const carPt = (t, p) => { const th = carTh(t), c = Math.cos(th), s = Math.sin(th), F = [carF(t), FLOOR + 4]; return [F[0] + p[0] * c - p[1] * s, F[1] + p[0] * s + p[1] * c]; };
  const GRAB = (t) => carPt(t, [-462, -150]), FRONT = (t) => carPt(t, [112, -128]), SEAT = (t) => carPt(t, [-205, -287]);
  // ---------- poses (coordenadas locais; face -1 espelha em torno de x) ----------
  const L0 = (x, o) => Object.assign({ prefF: 'down', prefB: 'down', face: 1 }, o);
  const lift = (st, dy) => { st.hipY += dy; st.hands = st.hands.map((h) => [h[0], h[1] + dy]); return st; };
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

  // ---------- empurrar ----------
  function pushSt(x, o = {}) {   // corpo deitado para a frente, mãos no para-choque; o.slip empurra o pé de trás para trás (escorregando)
    const face = o.face || 1, sl = o.slip || 0, hip = [x, FLOOR - 132 + (o.dy || 0)];
    const tg = o.tg ? o.tg.map((p) => loc(x, face, p)) : [[x + 150, hip[1] - 30], [x + 140, hip[1] - 20]];
    return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.95, head: o.head ?? -0.6, legs: legsTo(hip, [x + 34 - 0.3 * sl, FLOOR - 12], [x - 104 - sl, FLOOR - 12]), hands: tg, face });
  }
  const pushAt = (t, o = {}) => { const g = GRAB(t), j = o.j || 0, x = g[0] - 165; return pushSt(x, Object.assign({}, o, { tg: [[g[0] + j, g[1] + j * 0.6], [g[0] - 8, g[1] + 16 - j]] })); };
  const pushFront = (t, o = {}) => { const f = FRONT(t), j = o.j || 0, x = f[0] + 165; return pushSt(x, Object.assign({}, o, { face: -1, tg: [[f[0] - j, f[1]], [f[0] + 8, f[1] + 16 - j]] })); };
  const jumpArc = (t, t0, t1, A, B, face, h) => { const u = seg(t, t0, t1), x = lerp(A[0], B[0], u), y = lerp(A[1], B[1], u) - h * Math.sin(Math.PI * u); return lift(armsUp(x, face, { lean: 0.12 }), y - FLOOR); };
  const egoSeat = (t, o = {}) => { const s = SEAT(t); return lift(floorSit(s[0], { face: -1, lean: o.lean ?? -0.2, head: o.head ?? (-0.1 + 0.05 * breathe(t)), hands: o.hands || ((y) => [[s[0] + 58, y - 70], [s[0] + 40, y - 76]]) }), s[1] - FLOOR); };
  const egoRoof = (t, o = {}) => { const s = SEAT(t); return lift(standSt(s[0], { face: -1, lean: o.lean ?? -0.05, head: o.head ?? -0.1, dy: o.dy || 0 }), s[1] - FLOOR); };
  const egoRoofUp = (t) => { const s = SEAT(t); return lift(armsUp(s[0], -1, { pump: 20 * Math.sin(TAU * t / 0.45) }), s[1] - FLOOR); };
  const inPit = (st) => lift(st, 34);   // sentado dentro do buraco (a borda da lama cobre as pernas)

  // ---------- a tábua ----------
  const PLANK0 = [440, FLOOR - 4, -0.06], PLANKW = [548, FLOOR - 16, -0.34];
  const plankAt = (t) => { if (t < SAVE || t >= RESET) return PLANK0; const u = smooth(seg(t, SAVE + 0.05, WEDGE));
    return [lerp(PLANK0[0], PLANKW[0], u), lerp(PLANK0[1], PLANKW[1], u) - 40 * Math.sin(Math.PI * u), lerp(PLANK0[2], PLANKW[2], u)]; };
  const plankHands = (t) => { const p = plankAt(t); return [[p[0] - 30, p[1] - 8], [p[0] - 55, p[1] - 4]]; };

  // ---------- personagens ----------
  const OSIT = -80, MSIT = 70, DSIT = 225;
  const capaO = (t) => { const a = 2.2 + 5 * span(t, 0.2, 0.3, 0.7, 1.3); return pushAt(t, { j: a * jitOf(t, 1.3), lean: 0.98 + 0.01 * jitOf(t, 0.4), head: -0.62, slip: 6 + 3 * Math.sin(t * 13) }); };
  const stateOf = {
    obs: (t) => {
      if (t >= RESET) return capaO(t);
      return seqSt([
        [0, capaO],
        [STOMP + 0.05, (tt) => stumbleBack(240, {}), 0.15],
        [OFALL, (tt) => floorSit(OSIT, { lean: -0.65, head: 0.3 }), 0.25, easeOut],
        [2.9, (tt) => floorSit(OSIT, { lean: 0.15, head: 0.55, hands: (y) => [[OSIT + 70, y - 110], [OSIT + 50, y - 100]] }), 0.5],   // limpa a lama do rosto
        [OTRY, (tt) => kneelSt(OSIT + 20, { lean: 0.5, head: -0.2 }), 0.4],
        [6.85, (tt) => standSt(OSIT + 30, { lean: 0.45, head: -0.2, fB: [OSIT - 40, FLOOR - 12] }), 0.25],
        [OSLIP, (tt) => floorSit(OSIT, { lean: -0.75, head: 0.2 }), 0.18, easeIn],
        [7.7, (tt) => floorSit(OSIT, { lean: 0.1, head: 0.45 + 0.04 * breathe(tt), hands: (y) => [[OSIT + 60, y - 40 + 4 * jitOf(tt, 0.7)], [OSIT - 50, FLOOR - 14]] }), 0.5],
        [OUP, (tt) => kneelSt(OSIT + 20, { lean: 0.45, head: -0.35 }), 0.3],
        [ORUN, (tt) => { const x = curve([[0, OSIT + 30, 's'], [ORUN, OSIT + 30, 's'], [OPUSH, GRAB(OPUSH)[0] - 165, 'l'], [DUR, 0, 's']], tt); return runSt(x, phD(x, 260), { lean: 0.45 }); }, 0.2],
        [OPUSH - 0.05, (tt) => pushAt(tt, { j: 3 * jitOf(tt, 1.3), lean: 0.98, slip: 8 * Math.sin(tt * 9) }), 0.12],
        [ELEAD, (tt) => pushAt(tt, { j: 5 * jitOf(tt, 1.1), lean: 0.86, head: -0.4, slip: 22 + 10 * Math.sin(tt * 15) }), 0.2],   // o Ego empurra de volta: os pés escorregam
        [LEAD2, (tt) => pushAt(tt, { j: 3 * jitOf(tt, 1.3), lean: 1.05, slip: 6 }), 0.2],
        [SHOVE + 0.05, (tt) => stumbleFwd(330, {}), 0.12],
        [OFLOOR, (tt) => proneSt(300, { head: -0.3 }), 0.15, easeIn],   // de cara na lama
        [19.0, (tt) => proneSt(300, { head: 0.15 + 0.04 * breathe(tt) }), 0.6],
        [SINK, (tt) => proneSt(300, { head: 0.3, reach: -30, lift: -6 }), 0.8],
        [LIT3, (tt) => proneSt(300, { head: -0.55, reach: 0 }), 0.25],   // o relâmpago: ela levanta a cabeça e vê a tábua
        [21.8, (tt) => proneSt(300, { head: -0.6, reach: 10 }), 0.2],
        [SAVE, (tt) => kneelSt(430, { lean: 1.0, head: -0.45, hands: () => plankHands(tt) }), 0.18],   // agarra a tábua e enfia embaixo da roda
        [BOOM, (tt) => pushAt(tt, { lean: 1.12, head: -0.35 }), 0.08],
        [BOOM + 0.3, (tt) => stumbleFwd(520), 0.15],
        [23.2, (tt) => armsUp(430, 1, { pump: 22 * Math.sin(TAU * tt / 0.45) }), 0.4],
        [OOVER, (tt) => standSt(420, { lean: -0.04, head: 0.35, hands: (y) => [[452, y - 12], [402, y - 10]] }), 0.6],   // de pé em cima do Ego, mãos na cintura
      ], t);
    },
    ego: (t) => {
      if (t >= RESET) return egoSeat(t);
      return seqSt([
        [0, (tt) => egoSeat(tt)],
        [ESTAND, (tt) => egoRoof(tt), 0.3],
        [EJ1, (tt) => jumpArc(tt, EJ1, STOMP, SEAT(EJ1), SEAT(STOMP), -1, 120), 0.1],
        [STOMP, (tt) => egoRoof(tt, { dy: 30, lean: 0.2 }), 0.06, easeIn],
        [STOMP + 0.25, (tt) => egoRoofUp(tt), 0.2],
        [2.7, (tt) => egoSeat(tt), 0.35],
        [4.3, (tt) => egoRoof(tt), 0.25],
        [EJ2, (tt) => jumpArc(tt, EJ2, STOMP2, SEAT(EJ2), SEAT(STOMP2), -1, 120), 0.08],
        [STOMP2, (tt) => egoRoof(tt, { dy: 30, lean: 0.2 }), 0.06, easeIn],
        [STOMP2 + 0.25, (tt) => egoRoofUp(tt), 0.2],
        [5.8, (tt) => egoSeat(tt, { head: -0.25 + 0.08 * Math.sin(tt * 14) }), 0.35],   // ri
        [7.2, (tt) => egoSeat(tt), 0.5],
        [10.05, (tt) => egoRoof(tt), 0.25],
        [EJ3, (tt) => jumpArc(tt, EJ3, ELAND1, SEAT(EJ3), [FRONT(ELAND1)[0] + 165, FLOOR], -1, 90), 0.08],   // desce pela frente
        [ELAND1, (tt) => standSt(FRONT(tt)[0] + 165, { face: -1, dy: 30, lean: 0.3 }), 0.06, easeIn],
        [EPUSH, (tt) => pushFront(tt, { j: 3 * jitOf(tt, 2.2), lean: 0.95 }), 0.2],
        [EGRAB, (tt) => { const x = FRONT(tt)[0] + 175; return standSt(x, { face: -1, lean: 1.0, dy: 40, head: 0.1, hands: () => [loc(x, -1, [x - 95, FLOOR - 16]), loc(x, -1, [x - 75, FLOOR - 14])] }); }, 0.15],   // pega lama
        [THROW - 0.08, (tt) => { const x = FRONT(tt)[0] + 175; return standSt(x, { face: -1, lean: -0.25, head: -0.3, hands: () => [loc(x, -1, [x - 60, FLOOR - 390]), loc(x, -1, [x + 30, FLOOR - 200])] }); }, 0.1],   // joga por cima do carro
        [13.35, (tt) => { const x = FRONT(tt)[0] + 175; return standSt(x, { face: -1, lean: -0.2, head: -0.35 + 0.08 * Math.sin(tt * 14), hands: (y) => [[x + 30, y - 20], [x - 10, y - 18]] }); }, 0.25],   // ri
        [14.6, (tt) => pushFront(tt, { j: 3 * jitOf(tt, 2.2), lean: 0.92 }), 0.3],
        [ELEAD, (tt) => pushFront(tt, { j: 4 * jitOf(tt, 2.0), lean: 1.12, head: -0.5 }), 0.2],
        [LEAD2, (tt) => pushFront(tt, { j: 4 * jitOf(tt, 2.0), lean: 0.82, head: -0.3, slip: 24 }), 0.2],
        [SHOVE - 0.1, (tt) => pushFront(tt, { lean: 1.25, head: -0.6 }), 0.1],   // o tranco
        [SHOVE + 0.3, (tt) => { const x = FRONT(tt)[0] + 175; return standSt(x, { face: -1, lean: -0.1, head: -0.2, hands: (y) => [[x + 30, y - 20], [x - 10, y - 18]] }); }, 0.2],
        [EJ4, (tt) => jumpArc(tt, EJ4, ESEAT, [FRONT(EJ4)[0] + 175, FLOOR], SEAT(ESEAT), -1, 110), 0.08],   // volta para o teto
        [ESEAT, (tt) => egoSeat(tt), 0.15],
        [QUIET, (tt) => egoSeat(tt, { lean: -0.35, head: -0.25 + 0.04 * breathe(tt) }), 0.5],
        [BOOM, (tt) => { const u = seg(tt, BOOM, ELAND), A = SEAT(BOOM), x = lerp(A[0], PITX, u), y = lerp(A[1], FLOOR + 34, u) - 150 * Math.sin(Math.PI * u);   // cai do teto para trás
          return lift(floorSit(x, { face: -1, lean: -1.0 + 0.7 * u, head: 0.4, hands: (yy) => [[x + 60, yy - 170], [x - 40, yy - 160]] }), y - FLOOR); }, 0.06],
        [ELAND, (tt) => inPit(floorSit(PITX, { face: -1, lean: -0.6, head: 0.35 })), 0.1, easeIn],
        [23.7, (tt) => inPit(floorSit(PITX, { face: -1, lean: 0.35, head: 0.75, hands: () => [[PITX + 32, FLOOR - 170], [PITX + 10, FLOOR - 162]] })), 0.5],   // mãos na cabeça
        [OOVER, (tt) => inPit(floorSit(PITX, { face: -1, lean: -0.1, head: -0.4, hands: () => [[PITX + 60, FLOOR - 96], [PITX - 50, FLOOR - 14]] })), 0.6],   // olha para cima, para ela
      ], t);
    },
    mot: (t) => {
      if (t >= RESET) return runSt(-420, 0);
      return seqSt([
        [0, (tt) => runSt(-420, 0)],
        [MRUN, (tt) => { const x = curve([[0, -380, 's'], [MRUN, -380, 's'], [MPUSH, GRAB(MPUSH)[0] - 165, 'l'], [DUR, 0, 's']], tt); return runSt(x, phD(x, 270), { lean: 0.42 }); }, 0.05],
        [MPUSH - 0.05, (tt) => pushAt(tt, { j: 6 * jitOf(tt, 0.3), lean: 1.08, head: -0.7 }), 0.1],   // explode no empurrão
        [MCHEER, (tt) => armsUp(GRAB(MOUT)[0] - 160, 1, { dy: -16 * hop(tt), pump: 24 * Math.sin(TAU * tt / 0.4) }), 0.15],   // comemora antes da hora
        [MHIT, (tt) => stumbleBack(380, { kick: 50 }), 0.1],
        [MFALL, (tt) => floorSit(MSIT, { lean: -0.6, head: 0.4 }), 0.22, easeIn],
        [6.0, (tt) => floorSit(MSIT, { lean: -0.15, head: 0.55 + 0.05 * Math.sin(tt * 3), hands: (y) => [[MSIT + 50, y - 150], [MSIT - 50, FLOOR - 14]] }), 0.5],   // tonta
        [CHEER, (tt) => bounceSt(MSIT + 110, 1, tt), 0.4],
      ], t);
    },
    dis: (t) => {
      if (t >= RESET) return walkSt(-420, 0);
      return seqSt([
        [0, (tt) => walkSt(-420, 0)],
        [DIN, (tt) => { const x = curve([[0, -380, 's'], [DIN, -380, 's'], [DPUSH, GRAB(DPUSH)[0] - 165, 'l'], [DUR, 0, 's']], tt); return walkSt(x, phD(x, 230)); }, 0.05],
        [DPUSH - 0.05, (tt) => { const k = Math.sin(TAU * (tt - DPUSH) / 0.5); return pushAt(tt, { j: 1.5 * jitOf(tt, 2.0), lean: 0.92 + 0.06 * k, head: -0.55 }); }, 0.25],   // no ritmo, sem pressa
        [MUDHIT - 0.02, (tt) => { const x = GRAB(MUDHIT)[0] - 175; return standSt(x, { lean: -0.45, head: -0.35, hands: (y) => [[x + 40, y - 175], [x + 20, y - 160]] }); }, 0.1],   // lama na cara
        [DFALL, (tt) => floorSit(DSIT, { lean: -0.7, head: 0.25, hands: (y) => [[DSIT + 30, y - 150], [DSIT - 50, FLOOR - 14]] }), 0.2, easeIn],
        [14.3, (tt) => floorSit(DSIT, { lean: 0.1, head: 0.5, hands: (y) => [[DSIT + 55, y - 120], [DSIT - 50, FLOOR - 14]] }), 0.5],   // limpa o rosto
        [CHEER + 0.2, (tt) => clapSt(DSIT + 60, 1, tt), 0.5],
      ], t);
    },
  };
  const statesAt = (w) => { const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](w); R[k] = rigP(S[k]); } return { S, R }; };
  const hipW = (k, w) => { const st = stateOf[k](w); return [st.x, st.hipY]; };
  // a bola de lama que o Ego joga por cima do carro
  let MUDA = null, MUDB = null;
  const mudAt = (t) => { if (t < THROW || t >= MUDHIT) return null; if (!MUDA) { MUDA = rigW(stateOf.ego(THROW)).hF; MUDB = rigW(stateOf.dis(MUDHIT)).head; }
    const u = seg(t, THROW, MUDHIT); return [lerp(MUDA[0], MUDB[0], u), lerp(MUDA[1], MUDB[1], u) - 330 * Math.sin(Math.PI * u)]; };

  // ---------- câmera: planos de 1–2 s, transições suaves; alguns seguem alguém (fol) ----------
  const F0 = { cx: 470, cy: FLOOR - 215, s: 1.5, r: -0.03, fx: 1 };   // capa: ela empurrando sozinha, o Ego no teto
  const fol = (k, o) => Object.assign({ s: 1.6, r: 0, fx: 1, fol: k, dx: 40, dy: -60 }, o);
  const SH = [
    [0.0, F0, 0],
    [GO, { cx: 420, cy: FLOOR - 200, s: 1.95, r: 0.04, fx: 1 }, 0.15],          // a lama na cara
    [0.95, { cx: 640, cy: FLOOR - 300, s: 1.25, r: -0.02, fx: 1 }, 0.3],        // o Ego se levanta no teto
    [1.82, { cx: 380, cy: FLOOR - 180, s: 1.7, r: 0.05, fx: 1 }, 0.16],         // o pisão: o carro volta e a derruba
    [2.45, { cx: 90, cy: FLOOR - 210, s: 1.2, r: -0.02, fx: 1 }, 0.35],        // a Motivação chega correndo
    [3.15, fol('mot', { s: 1.65, r: 0.03, dx: 120, dy: -100 }), 0.3],           // explode no empurrão
    [4.15, { cx: 600, cy: FLOOR - 250, s: 1.2, r: -0.03, fx: 1 }, 0.3],         // o carro quase sai; ela comemora; o Ego pula
    [4.98, { cx: 380, cy: FLOOR - 180, s: 1.75, r: 0.04, fx: 1 }, 0.16],        // o carro volta e a acerta
    [5.9, { cx: 50, cy: FLOOR - 140, s: 1.55, r: -0.02, fx: 1 }, 0.4],         // as duas na lama
    [6.75, { cx: -30, cy: FLOOR - 160, s: 2.1, r: 0.03, fx: 1 }, 0.3],          // tenta levantar e escorrega
    [7.85, fol('dis', { s: 1.4, r: -0.02, dx: 160, dy: -110 }), 0.4],           // a Disciplina chega andando
    [9.45, { cx: 450, cy: FLOOR - 220, s: 1.6, r: 0.03, fx: 1 }, 0.3],          // empurra no ritmo
    [10.3, { cx: 900, cy: FLOOR - 330, s: 1.15, r: -0.02, fx: 1 }, 0.3],        // o Ego desce pela frente
    [11.2, { cx: 1170, cy: FLOOR - 210, s: 1.75, r: 0.04, fx: 1 }, 0.28],       // empurra contra
    [12.0, { cx: 790, cy: FLOOR - 300, s: 0.92, r: 0, fx: 1 }, 0.4],            // aberto: empate; ele pega lama e joga
    [13.2, { cx: 360, cy: FLOOR - 220, s: 1.75, r: -0.04, fx: 1 }, 0.18],       // lama na cara; ela cai
    [14.1, { cx: 20, cy: FLOOR - 180, s: 1.55, r: 0.03, fx: 1 }, 0.35],        // a Obsessão se levanta
    [14.8, fol('obs', { s: 1.5, r: -0.02, dx: 150, dy: -120 }), 0.3],           // corre e empurra
    [15.7, { cx: 1150, cy: FLOOR - 220, s: 1.6, r: -0.03, fx: 1 }, 0.28],       // o Ego empurra de volta
    [16.45, { cx: 300, cy: FLOOR - 120, s: 2.05, r: 0.04, fx: 1 }, 0.25],       // os pés escorregam
    [17.2, { cx: 740, cy: FLOOR - 260, s: 1.0, r: -0.02, fx: 1 }, 0.3],         // ela vira
    [17.92, { cx: 420, cy: FLOOR - 170, s: 1.8, r: -0.05, fx: 1 }, 0.16],       // o tranco; ela cai de cara
    [18.7, { cx: 820, cy: FLOOR - 340, s: 1.25, r: 0.02, fx: 1 }, 0.35],        // o Ego volta para o teto
    [19.6, { cx: 470, cy: FLOOR - 140, s: 1.3, r: 0, fx: 1 }, 0.5],             // silêncio
    [20.5, { cx: 400, cy: FLOOR - 90, s: 2.1, r: 0.03, fx: 1 }, 0.5],           // afunda
    [LIT3 - 0.02, { cx: 440, cy: FLOOR - 120, s: 1.55, r: 0, fx: 1 }, 0.14],    // o relâmpago mostra a tábua
    [SM0, { cx: 455, cy: FLOOR - 40, s: 3.1, r: 0.05, fx: 1 }, 0.25],           // câmera lenta: a mão na tábua
    [22.3, { cx: 520, cy: FLOOR - 170, s: 2.9, r: -0.03, fx: 1 }, 0.18],        // o rosto
    [rt(BOOM) - 0.02, { cx: 700, cy: FLOOR - 260, s: 1.25, r: -0.05, fx: 1 }, 0.16],   // explode; o carro sai; o Ego voa
    [23.95, { cx: 600, cy: FLOOR - 150, s: 1.85, r: 0.03, fx: 1 }, 0.3],        // o Ego no buraco
    [24.7, { cx: 420, cy: FLOOR - 240, s: 1.45, r: -0.02, fx: 1 }, 0.35],       // ela comemora
    [25.7, { cx: 280, cy: FLOOR - 210, s: 1.2, r: 0.02, fx: 1 }, 0.4],          // a Motivação pula, a Disciplina aplaude
    [26.7, { cx: 520, cy: FLOOR - 220, s: 1.6, r: -0.03, fx: 1 }, 0.4],         // ela de pé em cima do Ego
    [28.1, { cx: 780, cy: FLOOR - 250, s: 1.05, r: 0.02, fx: 1 }, 0.45],        // o carro fora da lama
    [29.5, { cx: 540, cy: FLOOR - 170, s: 2.0, r: 0.03, fx: 1 }, 0.45],         // o Ego olha para cima
    [UP0, { cx: 650, cy: FLOOR + 20, s: 0.95, r: 0, fx: 1 }, 0.45],             // durante o teclado: a cena inteira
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

  // ---------- cenário: estrada de terra de noite, chuva, árvores, cerca; o buraco de lama ----------
  const amb = (t) => clamp(lit(t));
  const TREES = (() => { const r = mulberry32(53), o = []; for (let x = -1100; x < 2600; x += 90 + 120 * r()) o.push([x, 180 + 260 * r(), 60 + 70 * r()]); return o; })();
  const groundFill = (c, L) => { const g = c.createLinearGradient(0, FLOOR - 6, 0, FLOOR + 700); g.addColorStop(0, rgb(mixC([40, 38, 36], [120, 118, 114], L))); g.addColorStop(0.25, rgb(mixC([24, 23, 22], [70, 68, 66], L))); g.addColorStop(1, '#070707'); return g; };
  function drawBG(c, t) {
    const L = amb(t);
    const sky = c.createLinearGradient(0, FLOOR - 1800, 0, FLOOR); sky.addColorStop(0, rgb(mixC([7, 8, 11], [150, 152, 162], 0.6 * L))); sky.addColorStop(1, rgb(mixC([26, 28, 34], [210, 212, 220], 0.7 * L)));
    c.fillStyle = sky; c.fillRect(-1400, FLOOR - 2200, 4400, 2210);
    c.fillStyle = rgb(mixC([15, 16, 20], [70, 72, 80], L)); c.beginPath(); c.moveTo(-1400, FLOOR);   // morros ao longe
    for (let x = -1400; x <= 3000; x += 100) c.lineTo(x, FLOOR - 300 - 70 * Math.sin(x * 0.004) - 40 * Math.sin(x * 0.011 + 1)); c.lineTo(3000, FLOOR); c.closePath(); c.fill();
    const tc = rgb(mixC([10, 10, 12], [40, 40, 44], L));
    for (const [x, h, w] of TREES) { c.fillStyle = tc; c.fillRect(x - 7, FLOOR - h * 0.5, 14, h * 0.5); c.beginPath(); c.ellipse(x, FLOOR - h * 0.62, w * 0.55, h * 0.42, 0, 0, TAU); c.fill(); }
    c.strokeStyle = rgb(mixC([30, 30, 33], [110, 110, 116], L)); c.lineWidth = 3;   // cerca
    for (const y of [FLOOR - 120, FLOOR - 80]) { c.beginPath(); c.moveTo(-1400, y); c.lineTo(3000, y + 4); c.stroke(); }
    c.fillStyle = rgb(mixC([22, 22, 25], [90, 90, 96], L)); for (let x = -1350; x < 3000; x += 210) c.fillRect(x, FLOOR - 140, 12, 130);
    c.fillStyle = groundFill(c, L); c.fillRect(-1400, FLOOR - 6, 4400, 1400);
    c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 7;   // sulcos dos pneus
    for (const y0 of [FLOOR + 26, FLOOR + 80, FLOOR + 170]) { c.beginPath(); for (let x = -1400; x <= 3000; x += 40) { const y = y0 + 5 * Math.sin(x * 0.013 + y0); x === -1400 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); }
    for (const [x, y, w] of [[-260, FLOOR + 50, 150], [180, FLOOR + 120, 120], [980, FLOOR + 60, 180], [1500, FLOOR + 130, 140], [-700, FLOOR + 140, 160]]) {   // poças refletindo o céu
      c.fillStyle = rgb(mixC([34, 36, 42], [200, 202, 210], L)); c.beginPath(); c.ellipse(x, y, w, 10 + w * 0.05, 0, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(8,8,8,0.85)'; c.beginPath(); c.ellipse(PITX + 10, FLOOR + 8, 170, 22, 0, 0, TAU); c.fill();   // o buraco
  }
  function drawLip(c, t) {   // a borda de lama na frente do buraco: esconde o fundo da roda de trás e as pernas de quem cai lá dentro
    const L = amb(t); c.fillStyle = groundFill(c, L); c.beginPath(); c.moveTo(PITX - 130, FLOOR + 90); c.lineTo(PITX - 130, FLOOR + 4);
    for (let x = PITX - 130; x <= PITX + 150; x += 20) c.lineTo(x, FLOOR - 4 - 6 * Math.sin((x - PITX) * 0.05) - 4 * Math.cos(x * 0.13));
    c.lineTo(PITX + 150, FLOOR + 4); c.lineTo(PITX + 150, FLOOR + 90); c.closePath(); c.fill();
    c.strokeStyle = rgb(mixC([70, 68, 64], [170, 168, 162], L)); c.lineWidth = 3; c.beginPath();
    for (let x = PITX - 120; x <= PITX + 140; x += 20) { const y = FLOOR - 4 - 6 * Math.sin((x - PITX) * 0.05) - 4 * Math.cos(x * 0.13); x === PITX - 120 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
  }
  function drawBeam(c, t) {   // farol do carro iluminando a chuva na estrada
    const p = carPt(t, [108, -140]); c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createLinearGradient(p[0], 0, p[0] + 1000, 0); g.addColorStop(0, 'rgba(240,238,228,0.24)'); g.addColorStop(1, 'rgba(240,238,228,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(p[0], p[1] - 10); c.lineTo(p[0] + 1000, p[1] - 200); c.lineTo(p[0] + 1000, FLOOR + 260); c.lineTo(p[0], p[1] + 14); c.closePath(); c.fill(); c.restore();
  }
  function drawCar(c, t) {   // um carro velho de lado (frente para a direita); origem = contato da roda da frente
    const th = carTh(t), F = [carF(t), FLOOR + 4], l = clamp(0.5 + 0.6 * amb(t));
    const body = rgb(mixC([52, 53, 58], [170, 171, 176], l)), dk = rgb(mixC([16, 16, 19], [64, 66, 72], l)), win = rgb(mixC([20, 22, 28], [130, 136, 146], l)), hl = rgb(mixC([84, 85, 90], [214, 214, 218], l));
    c.save(); c.translate(F[0], F[1]); c.rotate(th);
    const P = [[-460, -62], [-462, -172], [-440, -192], [-345, -196], [-290, -286], [-120, -290], [-55, -200], [80, -188], [110, -162], [112, -70], [100, -62]];
    c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath();
    c.lineJoin = 'round'; c.lineWidth = 12; c.strokeStyle = OUT; c.stroke(); c.fillStyle = body; c.fill();
    c.fillStyle = hl; c.fillRect(-455, -190, 560, 8);   // reflexo na linha da cintura
    for (const W of [[[-330, -202], [-282, -274], [-212, -276], [-212, -202]], [[-198, -202], [-198, -276], [-130, -278], [-78, -202]]]) {
      c.beginPath(); W.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fillStyle = win; c.fill(); }
    c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.moveTo(-205, -200); c.lineTo(-205, -70); c.stroke(); c.beginPath(); c.moveTo(-68, -196); c.lineTo(-74, -72); c.stroke();
    c.fillStyle = OUT; c.fillRect(-170, -160, 30, 7); c.fillRect(-470, -96, 30, 34); c.fillRect(100, -96, 22, 34);   // maçaneta e para-choques
    c.fillStyle = rgb(mixC([70, 70, 74], [190, 190, 194], l)); c.fillRect(-462, -168, 12, 30);   // lanterna traseira (cinza, sem vermelho)
    disc(c, [106, -140], 11, 'rgb(250,248,236)');   // farol
    for (const wx of [-340, 0]) {
      c.fillStyle = OUT; c.beginPath(); c.arc(wx, -52, 66, Math.PI, 0); c.fill();   // caixa de roda
      const a = -(carF(t) - 940) / 52; disc(c, [wx, -52], 54, OUT); disc(c, [wx, -52], 45, dk); disc(c, [wx, -52], 20, body);
      c.strokeStyle = body; c.lineWidth = 5; for (let k = 0; k < 5; k++) { const b = a + k * TAU / 5; c.beginPath(); c.moveTo(wx + Math.cos(b) * 20, -52 + Math.sin(b) * 20); c.lineTo(wx + Math.cos(b) * 38, -52 + Math.sin(b) * 38); c.stroke(); }
    }
    c.restore();
  }
  function drawPlank(c, t) {
    const [x, y, a] = plankAt(t), L = amb(t), glow = span(t, LIT3, LIT3 + 0.1, BOOM, BOOM + 0.6) + 0.5 * span(t, 21.0, 21.3, LIT3, LIT3 + 0.05);
    c.save(); c.translate(x, y); c.rotate(a);
    if (glow > 0.01) { c.save(); c.globalAlpha = 0.6 * clamp(glow); c.filter = 'blur(12px)'; c.fillStyle = '#f6f4ec'; c.fillRect(-80, -26, 160, 40); c.restore(); }
    c.fillStyle = OUT; c.fillRect(-70, -16, 140, 22); c.fillStyle = rgb(mixC([70, 66, 60], [214, 210, 200], clamp(0.35 + L + 0.6 * glow))); c.fillRect(-66, -12, 132, 14);
    c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-50, -6); c.lineTo(40, -4); c.stroke();
    c.restore();
  }
  function splash(c, t, ti, px, py, n, spd, dir, seed, a = 1) {   // lama espirrando (dir: -1 para a esquerda, 1 para a direita, 0 para os dois lados)
    const d = t - ti; if (d < 0 || d > 1.0) return;
    const r = mulberry32(seed), fade = 1 - d / 1.0;
    for (let i = 0; i < n; i++) {
      const s0 = dir === 0 ? (r() < 0.5 ? -1 : 1) : dir, vx = s0 * spd * (0.25 + 0.8 * r()), vy = -spd * (0.6 + 0.9 * r()), x = px + vx * d, y = py + vy * d + 1500 * d * d, rad = 3 + 6 * r() * a;
      if (y > FLOOR + 30) continue;
      c.globalAlpha = 0.95 * fade; disc(c, [x, y], rad + 2, OUT); disc(c, [x, y], rad, '#6c6862');
    }
    c.globalAlpha = 1;
  }
  const lightOf = (k, t) => clamp(0.6 + 0.55 * amb(t));
  function drawChar(c, k, t, st, R) {
    c.save();
    if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, lightOf(k, t), o);
    c.restore();
  }
  function mudSpots(c, st, R, seed, n, a) {   // manchas de lama no corpo
    if (a < 0.02) return; const r = mulberry32(seed), pts = [R.sh, R.hip, R.armF[1], R.armF[2], R.legF[1], R.armB[1]].map((p) => toWorld(st, p));
    c.save(); c.globalAlpha = a; for (let i = 0; i < n; i++) { const p = pts[i % pts.length]; disc(c, [p[0] + (r() - 0.5) * 24, p[1] + (r() - 0.5) * 24], 4 + 5 * r(), '#5a5650'); } c.restore();
  }
  function drawWorld(c, t, C, M, S, R) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawBG(c, t); drawBeam(c, t); drawCar(c, t);
    if (t < SAVE || t >= RESET) { drawPlank(c, t); drawLip(c, t); }   // a tábua meio enterrada
    if (t >= ELAND && t < RESET) drawPlank(c, t);   // depois que o Ego cai, a tábua fica atrás dele
    for (const k of KS) drawChar(c, k, t, S[k], R[k]);
    if (t >= SAVE && t < ELAND) { drawLip(c, t); drawPlank(c, t); }
    if (t >= ELAND && t < RESET) drawLip(c, t);
    const reset = t >= RESET;
    if (!reset) { mudSpots(c, S.dis, R.dis, 31, 2, t >= MUDHIT ? 1 - 0.5 * smooth(seg(t, 14.5, 18)) : 0); mudSpots(c, S.ego, R.ego, 32, 9, t >= ELAND ? 0.85 : 0); }
    const m = mudAt(t); if (m) { disc(c, m, 22, OUT); disc(c, m, 17, '#6c6862'); }
    if (pain(t) > 0.05) { const hp = rigW(S.obs).sh; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
    if (!reset) {
      splash(c, t, GO, 470, FLOOR - 40, 14, 420, -1, 41, 1);
      splash(c, t, STOMP, 520, FLOOR - 20, 18, 400, -1, 42, 1.1);
      splash(c, t, OFALL, OSIT, FLOOR - 10, 10, 260, 0, 43, 0.8);
      splash(c, t, STOMP2, 600, FLOOR - 20, 14, 380, 0, 44, 1);
      splash(c, t, MFALL, MSIT, FLOOR - 10, 10, 260, 0, 45, 0.8);
      splash(c, t, OSLIP, OSIT, FLOOR - 10, 8, 240, 0, 46, 0.7);
      splash(c, t, ELAND1, FRONT(ELAND1)[0] + 165, FLOOR - 10, 10, 260, 0, 47, 0.8);
      if (MUDB) splash(c, t, MUDHIT, MUDB[0], MUDB[1], 12, 260, -1, 48, 0.9);
      splash(c, t, DFALL, DSIT, FLOOR - 10, 10, 260, 0, 49, 0.8);
      splash(c, t, SHOVE + 0.25, 520, FLOOR - 20, 12, 340, -1, 50, 1);
      splash(c, t, OFLOOR, 380, FLOOR - 10, 16, 320, 0, 51, 1);
      splash(c, t, BOOM, 600, FLOOR - 20, 30, 620, -1, 52, 1.3);   // a roda pega na tábua e joga lama para trás
      splash(c, t, ELAND, PITX, FLOOR - 10, 28, 520, 0, 53, 1.3);
      for (const [a, b] of [[MPUSH + 0.1, MOUT], [OPUSH, SHOVE]]) for (let ti = a; ti < b; ti += 0.35) if (t > ti && t < ti + 1) splash(c, t, ti, 560, FLOOR - 15, 3, 260, -1, 60 + Math.round(ti * 10), 0.6);   // a roda espirra enquanto empurram
    }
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
  const RAIN = (() => { const r = mulberry32(81), o = []; for (let i = 0; i < 130; i++) o.push([r(), r(), 0.5 + r()]); return o; })();
  function drawRain(c, t) {
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.lineWidth = 2;
    for (const [a, b, sp] of RAIN) { const y = ((b + (t / DUR) * Math.round(50 * sp)) % 1) * 2120 - 100, x = (((a * 1300 - y * 0.2) % 1300) + 1300) % 1300 - 110;
      c.strokeStyle = `rgba(214,218,226,${(0.12 + 0.14 * sp).toFixed(3)})`; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 8, y + 40); c.stroke(); }
    c.restore();
  }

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
    drawRain(c, t);
    labels(c, w, M, C, S, R);
    c.setTransform(1, 0, 0, 1, 0, 0);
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
  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), impacts: IMPACTS, lightning: LIGHTNING,
    splashes: [[GO, 1.0], [STOMP, 1.1], [OFALL, 0.8], [STOMP2, 1.0], [MFALL, 0.8], [OSLIP, 0.6], [ELAND1, 0.7], [MUDHIT, 0.9], [DFALL, 0.8], [SHOVE + 0.25, 0.9], [OFLOOR, 1.0], [R_(BOOM), 1.3], [R_(ELAND), 1.3]],
    creaks: [GO, STOMP, STOMP2, MHIT, MUDHIT + 0.1, SHOVE + 0.1, ESEAT], stomps: [STOMP, STOMP2], spin: [[MPUSH + 0.1, MOUT], [DPUSH, DSTALL], [OPUSH, SHOVE], [R_(BOOM), R_(BOOM) + 0.6]],
    roll: [R_(BOOM), 24.3], mudThrow: [THROW, MUDHIT], wedge: R_(WEDGE), save: R_(SAVE), boom: R_(BOOM), eland: R_(ELAND), slow: [SM0, SM1, SM2], quiet: [QUIET, R_(BOOM)], up0: UP0, dark: [DK0, END0],
    steps: [[MRUN, MPUSH, 0.2], [DIN, DPUSH, 0.32], [ORUN, OPUSH, 0.19]], claps: [CHEER + 0.6, 31.2, 0.8], cheerHop: [[MCHEER, MHIT], [CHEER + 0.3, 31.2]],
    moans: [GO + 0.05, STOMP + 0.1, OSLIP + 0.05, 15.3, ELEAD + 0.1, OFLOOR + 0.05, 20.7, R_(SAVE) + 0.02, R_(BOOM) + 0.05], egoGrunts: [EJ1, EJ2, ELAND1, THROW, ELEAD, SHOVE, EJ4], pushGrunts: [MPUSH + 0.2, DPUSH + 0.1, 10.0, 10.5], ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
