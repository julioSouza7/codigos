// Formato curto (cabeca): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · SALA DE CONTROLE — CONFLITO INTERNO DENTRO DA CABEÇA (35 s, papéis invertidos) =================
  // Formato novo (22/12): não é corrida, luta, tela dividida, flashback, prova de fôlego, cooperação, jogo de festa, assalto nem perseguição.
  // Os 4 moram dentro da cabeça de um cara que está levantando peso. Na sala de controle há uma ALAVANCA, e o monitor mostra o cara:
  // alavanca para a direita = a barra sobe; para a esquerda = a barra cai. Quem domina a alavanca manda no corpo. O EGO quer largar a barra.
  // Sem frase no começo; o único texto é o teclado no fim.
  //  - 0 s (capa): Obsessão × Ego na alavanca, cara a cara, tremendo; no monitor o cara está no meio da subida, travado.
  //    0,3 s: o Ego dá um tranco, a alavanca desce e a barra cai pela metade (flash); 1,9 s: ele chuta a Obsessão contra a mesa e senta na alavanca (2º golpe);
  //  - Motivação (2,6–5 s): entra pela porta correndo, explode e joga a alavanca lá em cima com o Ego sentado nela (o cara sobe de uma vez);
  //    comemora antes da hora, solta, a alavanca volta com o peso do Ego e a acerta; ela voa e cai sentada;
  //  - Disciplina (7,4–13 s): entra andando e empurra a alavanca dente por dente, sem pressa; o Ego empurra contra e empata;
  //    então ele vai até a tomada e puxa o fio (trapaça): a luz apaga, a trava solta, a alavanca volta e derruba a Disciplina;
  //  - Obsessão × Ego (14–19 s): a liderança vira três vezes; ele dá uma ombrada, ela cai e ele senta na alavanca. No monitor o cara senta no chão e desiste.
  //  - A SALVAÇÃO: a foto colada na mesa (o cara criança erguendo um troféu) despenca ao lado da mão dela; câmera lenta + close na foto e no rosto;
  //    ela agarra a foto, levanta e joga a alavanca lá em cima: o Ego é catapultado para o outro lado da sala e o cara trava a barra lá no alto.
  //    No fim escurece e é o começo de novo: o fim emenda no 1º quadro.
  const DUR = 35.0, TAU = 2 * Math.PI;
  const ACCB = [168, 62, 52];
  const KS = ['mot', 'dis', 'obs', 'ego'];
  const NAMES = { ego: 'EGO', obs: 'OBSESSÃO', mot: 'MOTIVAÇÃO', dis: 'DISCIPLINA' };
  const HERO = 'obs';   // papéis invertidos (16/12): a Obsessão sempre sai por cima; o vermelho de dor é só dela
  function drawSide(c, R, light, o = {}) {
    const f = rgb(mixC(DARK, WHITE, light)), b = rgb(mixC(DARKB, BACK, light)), ra = o.red || 0;
    const fR = ra > 0.001 ? rgb(mixC(mixC(DARK, WHITE, light), mixC(DARK, ACC, light), ra)) : f;
    const bR = ra > 0.001 ? rgb(mixC(mixC(DARKB, BACK, light), mixC(DARKB, ACCB, light), ra)) : b;
    if (light > 0.5 && !o.flat) { c.save(); c.globalAlpha *= 0.5 * (light - 0.5) * 2; c.filter = 'blur(8px)'; for (const L of [R.legB, R.armB, R.legF, R.armF, [R.hip, R.sh]]) strokePts(c, L, D.limb + 14, 'rgb(214,212,206)'); disc(c, R.head, D.headR + 9, 'rgb(214,212,206)'); c.restore(); }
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
  const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)));   // usado pelo teclado.js
  const span = (t, a0, a1, b0, b1) => smooth(seg(t, a0, a1)) * (1 - smooth(seg(t, b0, b1)));
  const curve = (K, t) => { let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
    const [a, va] = K[i], [b, vb, e] = K[i + 1], u = clamp((t - a) / (b - a)), q = e === 'o' ? 1 - Math.pow(1 - u, 3) : e === 'i' ? u * u : e === 'l' ? u : smooth(u);
    return lerp(va, vb, q); };

  // ---------- linha do tempo (tempo do mundo; a câmera lenta da salvação mexe só no relógio do mundo) ----------
  const W1 = TAU * 300 / DUR, W3 = TAU * 410 / DUR;
  const GO = 0.3, OPB = 0.9, KICK0 = 1.62, STOMP = 1.9, OFALL = 2.2, EHOP = 2.15, EPERCH = 2.45;
  const DOOR1 = 2.5, MRUN = 2.6, MPUSH = 3.3, MUP = 3.95, MCHEER = 4.05, MDROP = 4.3, MHIT = 4.62, MFALL = 4.95, OTRY = 6.0, OSLIP = 6.9;
  const DIN = 7.4, EOFF = 8.3, DPUSH = 9.0, DP1 = 11.4, EBACK = 10.6, EOUT = 12.0, UNPLUG = 12.5, DHIT = 12.68, DFALL = 12.95, PLUG = 13.5, ERET = 14.0;
  const OUP = 14.0, ORUN = 14.35, OPUSH = 15.0, LEAD1 = 15.7, ELEAD = 16.0, LEAD2 = 16.9, SHOVE = 18.0, OFLOOR = 18.3, EJ4 = 18.6, EPERCH2 = 19.0, QUIET = 19.5;
  const SINK = 20.6, PH0 = 20.85, PHL = 21.55, SAVE = 22.0, GRIP = 22.25, BOOM = 22.45, ELAND = 23.0, CHEER = 23.6, OOVER = 26.6;
  const UP0 = 31.4, DK0 = 33.15, RESET = 33.45, END0 = 33.5;
  // câmera lenta + arrancada (tempo real -> tempo do mundo): 0,7 s a 0,3x e depois 0,7 s a 1,7x (soma zero, o resto do vídeo não muda)
  const SM0 = 21.9, SM1 = 22.6, SM2 = 23.3;
  const wt = (r) => (r < SM0 || r >= SM2 ? r : r < SM1 ? SM0 + 0.3 * (r - SM0) : SM0 + 0.3 * (SM1 - SM0) + 1.7 * (r - SM1));
  const rt = (w) => { const w1 = SM0 + 0.3 * (SM1 - SM0); return w < SM0 || w >= SM2 ? w : w < w1 ? SM0 + (w - SM0) / 0.3 : SM1 + (w - w1) / 1.7; };
  const IMPACTS = [[GO, 1.4], [STOMP, 1.3], [OFALL, 0.8], [MPUSH + 0.05, 0.7], [MUP, 0.8], [MHIT, 1.1], [MFALL, 0.8], [OSLIP, 0.7], [UNPLUG, 0.7], [DHIT, 1.1], [DFALL, 0.8],
    [OPUSH, 0.6], [ELEAD, 0.6], [LEAD2, 0.6], [SHOVE, 1.1], [OFLOOR, 1.0], [EPERCH2, 0.6], [rt(SAVE), 0.9], [rt(BOOM), 1.7], [rt(ELAND), 1.0]];
  const jitOf = (t, ph) => Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph);
  const pain = (t) => { if (t < STOMP) return 0;   // branca na capa; o vermelho cresce a cada vez que o Ego ganha e chega no máximo na salvação
    const up = 0.15 * smooth(seg(t, STOMP, 2.6)) + 0.1 * smooth(seg(t, OSLIP, 7.6)) + 0.2 * smooth(seg(t, ELEAD, LEAD2)) + 0.15 * smooth(seg(t, SHOVE, 19.0)) + 0.4 * smooth(seg(t, QUIET, SAVE));
    return clamp(up * (1 - smooth(seg(t, 25.5, 30.5)))); };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));
  const blackout = (t) => 0.95 * smooth(seg(t, DK0, DK0 + 0.28)) * (1 - smooth(seg(t, END0 + 0.1, 34.35)));
  // a luz da sala: o Ego puxa o fio da tomada (apaga) e depois põe de volta (pisca e acende)
  const pw = (t) => { if (t < UNPLUG || t >= PLUG + 0.5) return 1; if (t < PLUG) return 1 - smooth(seg(t, UNPLUG, UNPLUG + 0.05));
    const d = t - PLUG; return clamp(smooth(seg(d, 0, 0.08)) * (d < 0.35 ? (Math.sin(d * 70) > 0 ? 1 : 0.35) : 1)); };
  const amb = (t) => 0.2 + 0.8 * pw(t);

  // ---------- a alavanca: u = 0 (para a esquerda, a barra no chão) ... 1 (para a direita, a barra lá em cima) ----------
  const PIV = [540, FLOOR - 34], LLEN = 232;
  const angOf = (u) => lerp(-0.85, 0.85, u);
  const HND = (u) => { const a = angOf(u); return [PIV[0] + LLEN * Math.sin(a), PIV[1] - LLEN * Math.cos(a)]; };
  const UK = [[0, 0.55], [GO, 0.55], [0.55, 0.18, 'o'], [OPB, 0.2], [1.5, 0.34], [STOMP, 0.34], [2.2, 0, 'i'], [MPUSH, 0], [MUP, 0.92, 'o'], [MDROP, 0.92], [MHIT + 0.05, 0, 'i'],
    [DPUSH, 0], [DP1, 0.72], [EOUT, 0.72], [UNPLUG, 0.8], [UNPLUG + 0.25, 0, 'i'], [OPUSH, 0], [LEAD1, 0.62], [ELEAD, 0.62], [16.5, 0.3], [LEAD2, 0.3], [17.5, 0.78],
    [SHOVE, 0.78], [SHOVE + 0.3, 0, 'i'], [BOOM, 0], [BOOM + 0.3, 1, 'o'], [DUR, 1]];
  const SLAMS = [[2.2, 1], [MHIT + 0.05, 1], [UNPLUG + 0.25, 1], [SHOVE + 0.3, 1], [BOOM + 0.3, -1]];
  function uAt(t) {
    if (t >= RESET) return 0.55 + 0.012 * jitOf(t, 0.5);
    let u = curve(UK, t);
    if (t >= DPUSH && t < DP1) { const k = (t - DPUSH) / 0.6, n = Math.floor(k), f = smooth(Math.min(1, (k - n) * 1.7)); u = 0.72 * Math.min(1, (n + f) / 4); }   // a Disciplina: dente por dente
    if (t < GO) u += 0.012 * jitOf(t, 0.5);
    if (t >= OPB && t < STOMP) u += 0.01 * jitOf(t, 1.1);
    if (t >= DP1 && t < EOUT) u += 0.012 * jitOf(t, 0.9);
    if (t >= OPUSH && t < SHOVE) u += 0.015 * jitOf(t, 1.7);
    for (const [ti, s] of SLAMS) { const d = t - ti; if (d >= 0 && d < 0.8) u += s * 0.05 * Math.exp(-d * 7) * Math.abs(Math.sin(d * 22)); }
    return clamp(u);
  }
  const HAt = (t) => HND(uAt(t));
  // o cara do monitor desiste (senta no chão) quando o Ego senta na alavanca no fim do duelo; volta na salvação
  const quitOf = (t) => (t >= RESET ? 0 : smooth(seg(t, 19.3, 20.1)) * (1 - smooth(seg(t, BOOM - 0.05, BOOM + 0.2))));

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
  const stumbleBack = (x, o = {}) => { const hip = [x, FLOOR - 112 - (o.air || 0)]; return L0(x, { x, hipY: hip[1], lean: -0.42, head: -0.3, legs: legsTo(hip, [x + 55, hip[1] + 100 - (o.kick || 0)], [x - 62, hip[1] + 100]),
    hands: [[x + 40, hip[1] - 120], [x - 90, hip[1] - 60]], face: o.face || 1 }); };
  const floorSit = (x, o = {}) => { const hip = [x, FLOOR - 26]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? -0.28, head: o.head ?? 0.15, legs: legsTo(hip, [x + 128, FLOOR - 14], [x + 78, FLOOR - 14]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 52, FLOOR - 80], [x - 55, FLOOR - 14]], prefB: 'back', face: o.face || 1 }); };
  const armsUp = (x, face, o = {}) => standSt(x, { face, lean: o.lean ?? -0.04, head: -0.3, dy: o.dy || 0, hands: (y) => [[x + 34, y - 205 + (o.pump || 0)], [x - 6, y - 198 - (o.pump || 0)]], dep: o.dep });
  const clapSt = (x, face, t) => { const k = Math.abs(Math.sin(TAU * t / 0.8)); return standSt(x, { face, lean: 0.05, head: -0.05, hands: (y) => [[x + 44, y - 62], [x + 44 - 26 * k, y - 60 + 18 * k]] }); };
  const bounceSt = (x, face, t) => { const b = hop(t); return standSt(x, { face, lean: 0.14, head: -0.08, dy: -10 * b, hands: (y) => [[x + 30, y - 200 + 8 * breathe(t)], [x + 6, y - 190]] }); };
  const crossSt = (x, face, o = {}) => standSt(x, { face, lean: o.lean ?? -0.06, head: o.head ?? -0.12, hands: (y) => [[x + 30, y - 70], [x + 12, y - 76]] });   // braços cruzados
  const phD = (d, stride = 240) => TAU * d / stride;
  const toWorld = (st, p) => (st.face === -1 ? [2 * st.x - p[0], p[1]] : p);
  const rigW = (st) => { const R = rigP(st), f = (p) => toWorld(st, p);
    return { hip: f(R.hip), sh: f(R.sh), head: f(R.head), hF: f(R.armF[2]), hB: f(R.armB[2]), knee: f(R.legF[1]), ank: f(R.legF[2]), ankB: f(R.legB[2]) }; };

  // ---------- empurrar a alavanca (mãos na manopla); a distância sai do alcance do braço ----------
  function pushSt(x, o = {}) {
    const face = o.face || 1, sl = o.slip || 0, hip = [x, FLOOR - 132 + (o.dy || 0)];
    const tg = o.tg.map((p) => loc(x, face, p));
    return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.8, head: o.head ?? -0.5, legs: legsTo(hip, [x + 34 - 0.3 * sl, FLOOR - 12], [x - 104 - sl, FLOOR - 12]), hands: tg, face });
  }
  function pushLev(t, side, o = {}) {   // side 1: empurra da esquerda para a direita (sobe); side -1: o Ego, da direita (desce)
    const Hh = HAt(t), lean = o.lean ?? 0.8, j = o.j || 0, armY = FLOOR - 132 + (o.dy || 0) - 88 * Math.cos(lean), dy = Hh[1] - armY;
    const x = Hh[0] - side * (88 * Math.sin(lean) + Math.sqrt(Math.max(0, 104 * 104 - dy * dy)));
    return pushSt(x, Object.assign({}, o, { face: side, lean, tg: [[Hh[0] + j, Hh[1] + j * 0.6], [Hh[0] - side * 8, Hh[1] + 12 - j]] }));
  }
  const pushX = (t, side, lean = 0.8) => pushLev(t, side, { lean }).x;
  // o Ego sentado na manopla (pernas penduradas), virado para a esquerda
  function perch(t, o = {}) {
    const Hh = HAt(t), x = Hh[0], hipY = Hh[1] - 26, ride = o.ride || 0;
    const legs = legsTo([x, hipY], [x + 60 - 30 * ride, hipY + 125 - 30 * ride], [x + 32 - 20 * ride, hipY + 134 - 20 * ride]);
    const hands = ride > 0.5 ? [[x - 8, hipY + 30], [x - 22, hipY + 32]] : [[x + 30, hipY - 70], [x + 12, hipY - 76]];
    return L0(x, { x, hipY, lean: o.lean ?? -0.1, head: o.head ?? -0.1, legs, hands, face: -1, prefF: ride > 0.5 ? 'back' : 'down', prefB: ride > 0.5 ? 'back' : 'down' });
  }
  const jumpTo = (t, t0, t1, A, B, face, h, o = {}) => { const u = seg(t, t0, t1), x = lerp(A[0], B[0], u), y = lerp(A[1], B[1], u) - h * Math.sin(Math.PI * u);
    return lift(armsUp(x, face, { lean: o.lean ?? 0.12 }), y - FLOOR); };
  const OUTX = 1062, EOX = 985;   // a tomada (parede da direita) e onde o Ego fica para puxar o fio

  // ---------- a foto (o cara criança erguendo um troféu) ----------
  const PHOTO0 = [300, FLOOR - 238, 0.08], PHOTOL = [250, FLOOR - 8, -0.25];
  function photoAt(t, S) {
    if (t >= RESET || t < PH0) return { p: PHOTO0, held: false };
    if (t < SAVE + 0.04) { const u = seg(t, PH0, PHL), e = easeIn(u);
      return { p: [lerp(PHOTO0[0], PHOTOL[0], u) + 40 * Math.sin(u * 9) * (1 - u), lerp(PHOTO0[1], PHOTOL[1], e), lerp(PHOTO0[2], PHOTOL[2], u) + 0.6 * Math.sin(u * 11) * (1 - u)], held: false }; }
    const h = rigW(S.obs).hB; return { p: [h[0], h[1] - 18, -0.15], held: true };
  }

  // ---------- personagens ----------
  const OSIT = 150, MSIT = -70, DSIT = 250, DSIT2 = -190, OPR = 60;
  const capaO = (t) => { const a = 2.2 + 5 * span(t, 0.2, 0.3, 0.7, 1.3); return pushLev(t, 1, { j: a * jitOf(t, 1.3), lean: 0.82 + 0.01 * jitOf(t, 0.4), head: -0.55, slip: 6 + 3 * Math.sin(t * 13) }); };
  const capaE = (t) => pushLev(t, -1, { j: 2.5 * jitOf(t, 2.2), lean: 0.8 + 0.01 * jitOf(t, 1.4), head: -0.5, slip: 4 });
  const stateOf = {
    obs: (t) => {
      if (t >= RESET) return capaO(t);
      return seqSt([
        [0, capaO],
        [GO, (tt) => pushLev(tt, 1, { j: 6 * jitOf(tt, 1.1), lean: 0.62, head: -0.3, slip: 30 }), 0.12],   // o tranco: os pés escorregam
        [OPB, (tt) => pushLev(tt, 1, { j: 4 * jitOf(tt, 1.3), lean: 0.95, head: -0.6, slip: 10 }), 0.3],    // empurra de volta
        [STOMP + 0.03, (tt) => stumbleBack(300, { air: 40 }), 0.14],
        [OFALL, (tt) => floorSit(OSIT, { lean: -0.7, head: 0.3 }), 0.25, easeOut],   // bate na mesa
        [2.9, (tt) => floorSit(OSIT, { lean: -0.2, head: 0.5 + 0.04 * breathe(tt), hands: (y) => [[OSIT + 66, y - 112], [OSIT + 46, y - 104]] }), 0.5],
        [OTRY, (tt) => kneelSt(OSIT + 30, { lean: 0.5, head: -0.2 }), 0.4],
        [6.45, (tt) => standSt(OSIT + 40, { lean: 0.45, head: -0.2, fB: [OSIT - 30, FLOOR - 12] }), 0.25],
        [OSLIP, (tt) => floorSit(OSIT, { lean: -0.75, head: 0.2 }), 0.18, easeIn],
        [7.6, (tt) => floorSit(OSIT, { lean: 0.05, head: 0.45 + 0.04 * breathe(tt), hands: (y) => [[OSIT + 60, y - 40 + 4 * jitOf(tt, 0.7)], [OSIT - 50, FLOOR - 14]] }), 0.5],
        [OUP, (tt) => kneelSt(OSIT + 20, { lean: 0.45, head: -0.35 }), 0.3],
        [ORUN, (tt) => { const x = curve([[0, OSIT + 30, 's'], [ORUN, OSIT + 30, 's'], [OPUSH, pushX(OPUSH, 1), 'l'], [DUR, 0, 's']], tt); return runSt(x, phD(x, 240), { lean: 0.4 }); }, 0.2],
        [OPUSH - 0.05, (tt) => pushLev(tt, 1, { j: 3 * jitOf(tt, 1.3), lean: 0.9, slip: 8 * Math.sin(tt * 9) }), 0.12],
        [ELEAD, (tt) => pushLev(tt, 1, { j: 5 * jitOf(tt, 1.1), lean: 0.7, head: -0.35, slip: 24 + 10 * Math.sin(tt * 15) }), 0.2],   // o Ego vira: os pés escorregam
        [LEAD2, (tt) => pushLev(tt, 1, { j: 3 * jitOf(tt, 1.3), lean: 1.0, head: -0.6, slip: 6 }), 0.2],
        [SHOVE + 0.04, (tt) => stumbleBack(330, { air: 30 }), 0.12],   // a ombrada
        [OFLOOR, (tt) => kneelSt(OPR + 10, { lean: 0.9, head: 0.2 }), 0.2, easeIn],
        [18.75, (tt) => proneSt(OPR, { head: -0.3 }), 0.45, easeIn],   // desaba de cara no chão
        [19.4, (tt) => proneSt(OPR, { head: 0.15 + 0.04 * breathe(tt) }), 0.6],
        [SINK, (tt) => proneSt(OPR, { head: 0.3, reach: -30, lift: -6 }), 0.8],
        [21.6, (tt) => proneSt(OPR, { head: -0.55, reach: 0 }), 0.22],   // a foto cai do lado da mão: ela levanta a cabeça e vê
        [21.8, (tt) => proneSt(OPR, { head: -0.6, reach: 10 }), 0.15],
        [SAVE, (tt) => kneelSt(190, { lean: 0.6, head: -0.35, hands: () => [[PHOTOL[0] + 4, FLOOR - 30], [PHOTOL[0], PHOTOL[1] + 6]] }), 0.15],   // agarra a foto
        [GRIP, (tt) => pushLev(tt, 1, { lean: 1.0, head: -0.5, slip: 10 }), 0.12],   // as duas mãos na manopla
        [BOOM, (tt) => pushLev(tt, 1, { lean: 1.12, head: -0.35, slip: 30 }), 0.06],
        [BOOM + 0.32, (tt) => stumbleFwd(560), 0.15],
        [23.2, (tt) => { const p = 22 * Math.sin(TAU * tt / 0.45); return standSt(530, { lean: -0.04, head: -0.3, hands: (y) => [[564, y - 205 + p], [625, y - 130]] }); }, 0.4],   // comemora e mostra a foto
        [OOVER, (tt) => { const Hh = HAt(tt), x = Hh[0] - 120; return standSt(x, { lean: -0.04, head: -0.4, hands: () => [[Hh[0], Hh[1]], [x - 95, FLOOR - 250]] }); }, 0.6],   // mão na alavanca, a foto erguida, olhando o monitor
      ], t);
    },
    ego: (t) => {
      if (t >= RESET) return capaE(t);
      return seqSt([
        [0, capaE],
        [GO - 0.04, (tt) => pushLev(tt, -1, { j: 3 * jitOf(tt, 2.0), lean: 1.1, head: -0.65, slip: 14 }), 0.08],   // o tranco
        [OPB, (tt) => pushLev(tt, -1, { j: 3 * jitOf(tt, 2.2), lean: 0.78, head: -0.4, slip: 20 }), 0.3],
        [KICK0, (tt) => standSt(560, { face: -1, lean: -0.3, head: -0.2, fF: loc(560, -1, [440, FLOOR - 190]), hands: (y) => [[560 + 30, y - 80], [560 - 60, y - 40]] }), 0.2, easeOut],   // o chute
        [STOMP + 0.15, (tt) => crossSt(560, -1, { head: -0.25 }), 0.2],
        [EHOP, (tt) => jumpTo(tt, EHOP, EPERCH, [560, FLOOR], [HAt(EPERCH)[0], HAt(EPERCH)[1] + 134], -1, 90), 0.08],
        [EPERCH, (tt) => perch(tt), 0.08],
        [2.75, (tt) => perch(tt, { head: -0.25 + 0.08 * Math.sin(tt * 14) }), 0.2],   // ri
        [MPUSH, (tt) => perch(tt, { ride: 1, lean: 0.3, head: -0.45 }), 0.12],        // a Motivação joga a alavanca com ele em cima
        [4.75, (tt) => perch(tt, { head: -0.25 + 0.08 * Math.sin(tt * 14) }), 0.25],   // ri de novo
        [6.0, (tt) => perch(tt, { lean: -0.2, head: -0.05 + 0.04 * breathe(tt) }), 0.5],
        [EOFF, (tt) => jumpTo(tt, EOFF, EOFF + 0.4, [HAt(EOFF)[0], HAt(EOFF)[1] + 134], [700, FLOOR], -1, 60), 0.08],   // desce da alavanca
        [EOFF + 0.4, (tt) => crossSt(700, -1), 0.12],
        [EBACK - 0.2, (tt) => { const x = curve([[0, 700], [EBACK - 0.2, 700], [EBACK + 0.15, pushX(EBACK + 0.15, -1), 'l'], [DUR, 0]], tt); return walkSt(x, phD(x, 230), { face: -1 }); }, 0.15],
        [EBACK + 0.15, (tt) => pushLev(tt, -1, { j: 3 * jitOf(tt, 2.2), lean: 0.85, head: -0.45 }), 0.15],   // empurra contra: empate
        [EOUT, (tt) => { const x = curve([[0, 0], [EOUT, pushX(EOUT, -1)], [12.38, EOX, 'l'], [DUR, 0]], tt); return walkSt(x, phD(x, 230), { face: 1 }); }, 0.12],   // vai até a tomada
        [12.38, (tt) => standSt(EOX, { lean: 0.15, hands: () => [[OUTX - 6, FLOOR - 112], [OUTX - 14, FLOOR - 104]] }), 0.1],
        [UNPLUG, (tt) => standSt(EOX - 12, { lean: -0.3, head: -0.1, hands: (y) => [[EOX + 40, y - 30], [EOX + 30, y - 22]] }), 0.07, easeOut],   // puxa o fio
        [12.95, (tt) => standSt(EOX - 12, { face: -1, lean: -0.15, head: -0.3 + 0.08 * Math.sin(tt * 14), hands: (y) => [loc(EOX - 12, -1, [EOX + 20, y - 26]), loc(EOX - 12, -1, [EOX + 10, y - 20])] }), 0.2],   // ri no escuro
        [13.3, (tt) => standSt(EOX, { lean: 0.15, hands: () => [[OUTX - 6, FLOOR - 112], [OUTX - 14, FLOOR - 104]] }), 0.2],   // põe de volta
        [ERET, (tt) => { const x = curve([[0, EOX], [ERET, EOX], [14.85, pushX(14.85, -1), 'l'], [DUR, 0]], tt); return walkSt(x, phD(x, 230), { face: -1 }); }, 0.15],
        [14.85, (tt) => pushLev(tt, -1, { j: 3 * jitOf(tt, 2.2), lean: 0.85, head: -0.45 }), 0.15],
        [ELEAD - 0.1, (tt) => pushLev(tt, -1, { j: 4 * jitOf(tt, 2.0), lean: 1.05, head: -0.6 }), 0.2],
        [LEAD2, (tt) => pushLev(tt, -1, { j: 4 * jitOf(tt, 2.0), lean: 0.66, head: -0.3, slip: 26 }), 0.2],
        [SHOVE - 0.12, (tt) => pushLev(tt, -1, { lean: 1.25, head: -0.7 }), 0.1],   // a ombrada
        [SHOVE + 0.32, (tt) => crossSt(pushX(SHOVE + 0.32, -1), -1, { head: -0.25 + 0.08 * Math.sin(tt * 14) }), 0.2],
        [EJ4, (tt) => jumpTo(tt, EJ4, EPERCH2, [pushX(SHOVE + 0.32, -1), FLOOR], [HAt(EPERCH2)[0], HAt(EPERCH2)[1] + 134], -1, 90), 0.08],
        [EPERCH2, (tt) => perch(tt), 0.08],
        [QUIET, (tt) => perch(tt, { lean: -0.25, head: -0.25 + 0.04 * breathe(tt) }), 0.5],   // de braços cruzados, convencido
        [BOOM + 0.1, (tt) => { const u = seg(tt, BOOM + 0.1, ELAND), A = HND(0.5), x = lerp(A[0], 980, u), y = lerp(A[1] - 26, FLOOR - 26, u) - 330 * Math.sin(Math.PI * u);   // catapultado
          return lift(floorSit(x, { face: -1, lean: -1.2 + 0.9 * u, head: 0.4, hands: (yy) => [[x + 60, yy - 170], [x - 40, yy - 160]] }), y - (FLOOR - 26)); }, 0.05],
        [ELAND, (tt) => floorSit(980, { face: -1, lean: -0.7, head: 0.35 }), 0.1, easeIn],
        [23.7, (tt) => floorSit(980, { face: -1, lean: 0.3, head: 0.75 + 0.05 * Math.sin(tt * 3), hands: () => [[1012, FLOOR - 170], [990, FLOOR - 162]] }), 0.5],   // mãos na cabeça, tonto
      ], t);
    },
    mot: (t) => {
      if (t >= RESET) return runSt(-560, 0);
      return seqSt([
        [0, (tt) => runSt(-560, 0)],
        [MRUN, (tt) => { const x = curve([[0, -520, 's'], [MRUN, -520, 's'], [MPUSH, pushX(MPUSH, 1, 1.0), 'l'], [DUR, 0, 's']], tt); return runSt(x, phD(x, 270), { lean: 0.42 }); }, 0.05],
        [MPUSH - 0.05, (tt) => pushLev(tt, 1, { j: 6 * jitOf(tt, 0.3), lean: 1.0, head: -0.7, slip: 20 }), 0.1],   // explode
        [MCHEER, (tt) => armsUp(pushX(MUP, 1) - 40, 1, { dy: -16 * hop(tt), pump: 24 * Math.sin(TAU * tt / 0.4) }), 0.15],   // comemora antes da hora
        [MHIT, (tt) => stumbleBack(320, { kick: 50, air: 60 }), 0.1],   // a manopla volta e a acerta
        [MFALL, (tt) => floorSit(MSIT, { lean: -0.6, head: 0.4 }), 0.3, easeIn],
        [5.8, (tt) => floorSit(MSIT, { lean: -0.15, head: 0.55 + 0.05 * Math.sin(tt * 3), hands: (y) => [[MSIT + 50, y - 150], [MSIT - 50, FLOOR - 14]] }), 0.5],   // tonta
        [CHEER, (tt) => bounceSt(20, 1, tt), 0.4],
      ], t);
    },
    dis: (t) => {
      if (t >= RESET) return walkSt(-560, 0);
      return seqSt([
        [0, (tt) => walkSt(-560, 0)],
        [DIN, (tt) => { const x = curve([[0, -520, 's'], [DIN, -520, 's'], [DPUSH, pushX(DPUSH, 1), 'l'], [DUR, 0, 's']], tt); return walkSt(x, phD(x, 230)); }, 0.05],
        [DPUSH - 0.05, (tt) => { const k = Math.sin(TAU * (tt - DPUSH) / 0.6); return pushLev(tt, 1, { j: 1.5 * jitOf(tt, 2.0), lean: 0.82 + 0.06 * k, head: -0.5 }); }, 0.25],   // dente por dente
        [DHIT - 0.02, (tt) => stumbleBack(DSIT + 120, { air: 50, kick: 40 }), 0.1],   // a manopla volta e a derruba
        [DFALL, (tt) => floorSit(DSIT, { lean: -0.7, head: 0.25, hands: (y) => [[DSIT + 30, y - 150], [DSIT - 50, FLOOR - 14]] }), 0.2, easeIn],
        [13.7, (tt) => floorSit(DSIT2, { lean: 0.1, head: 0.5, hands: (y) => [[DSIT2 + 55, y - 120], [DSIT2 - 50, FLOOR - 14]] }), 0.6],   // se arrasta para o canto
        [CHEER + 0.2, (tt) => clapSt(-110, 1, tt), 0.5],
      ], t);
    },
  };
  const statesAt = (w) => { const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](w); R[k] = rigP(S[k]); } return { S, R }; };
  const hipW = (k, w) => { const st = stateOf[k](w); return [st.x, st.hipY]; };

  // ---------- o cara no monitor (levantamento terra visto de lado) ----------
  const MX = 470, MS = 0.78;
  function manSt(t) {
    const u = uAt(t), q = quitOf(t), x = MX, j = (t < GO || t >= RESET || (t >= OPUSH && t < SHOVE) || (t >= DP1 && t < EOUT)) ? 2.5 * jitOf(t, 0.2) : 0;
    const hipY = lerp(FLOOR - 104, FLOOR - 160, u), lean = lerp(1.0, 0.03, u);
    const bar = [lerp(x + 92, x + 24, u) + j, lerp(FLOOR - 48, FLOOR - 136, u) + 0.6 * j];
    let st = L0(x, { x, hipY, lean, head: lerp(-0.35, -0.08, u), legs: legsTo([x, hipY], [x + 20, FLOOR - 12], [x - 8, FLOOR - 12]), hands: [bar, [bar[0] - 4, bar[1] + 4]], prefF: 'down', prefB: 'down' });
    if (q > 0.001) st = mixP(st, floorSit(x - 40, { lean: 0.35, head: 0.6, hands: (y) => [[x + 30, y - 40], [x - 90, FLOOR - 14]] }), q);
    return { st, bar: q > 0.001 ? P2(bar, [x + 92, FLOOR - 48], smooth(q * 1.3)) : bar };
  }

  // ---------- câmera: planos de 1–2 s, transições suaves; alguns seguem alguém (fol) ----------
  const F0 = { cx: 540, cy: FLOOR - 300, s: 1.45, r: -0.02, fx: 1 };   // capa: os dois na alavanca, o monitor em cima
  const MON = (o) => Object.assign({ cx: 540, cy: FLOOR - 600, s: 1.5, r: 0, fx: 1 }, o);
  const fol = (k, o) => Object.assign({ s: 1.6, r: 0, fx: 1, fol: k, dx: 40, dy: -60 }, o);
  const SH = [
    [0.0, F0, 0],
    [GO, { cx: 545, cy: FLOOR - 250, s: 1.95, r: 0.04, fx: 1 }, 0.15],           // o tranco
    [0.85, MON({ s: 1.55, r: -0.02 }), 0.3],                                        // no monitor a barra cai pela metade
    [1.55, { cx: 450, cy: FLOOR - 230, s: 1.65, r: 0.05, fx: 1 }, 0.2],            // o chute
    [2.3, { cx: 330, cy: FLOOR - 230, s: 1.25, r: -0.02, fx: 1 }, 0.3],            // ela na mesa; o Ego senta na alavanca
    [2.85, fol('mot', { s: 1.35, r: 0.02, dx: 170, dy: -120 }), 0.3],              // a Motivação entra correndo
    [3.4, { cx: 560, cy: FLOOR - 420, s: 1.1, r: 0.03, fx: 1 }, 0.3],              // explode: a alavanca sobe com o Ego em cima
    [3.95, MON({ s: 1.6 }), 0.25],                                                   // o cara sobe de uma vez
    [4.35, { cx: 430, cy: FLOOR - 240, s: 1.65, r: -0.04, fx: 1 }, 0.18],          // a alavanca volta e a acerta
    [5.2, { cx: 60, cy: FLOOR - 160, s: 1.45, r: 0.02, fx: 1 }, 0.4],              // as duas no chão
    [6.2, { cx: 120, cy: FLOOR - 190, s: 1.8, r: 0.03, fx: 1 }, 0.3],              // tenta levantar e escorrega
    [7.3, fol('dis', { s: 1.35, r: -0.02, dx: 170, dy: -110 }), 0.4],              // a Disciplina entra andando
    [9.0, { cx: 430, cy: FLOOR - 250, s: 1.6, r: 0.03, fx: 1 }, 0.3],              // dente por dente
    [9.9, MON({ s: 1.45, r: -0.02 }), 0.3],                                         // o cara subindo devagar
    [10.6, { cx: 650, cy: FLOOR - 260, s: 1.55, r: -0.03, fx: 1 }, 0.3],           // o Ego empurra contra
    [11.45, { cx: 600, cy: FLOOR - 320, s: 1.0, r: 0, fx: 1 }, 0.35],              // aberto: empate; ele vai até a tomada
    [12.3, { cx: 1000, cy: FLOOR - 170, s: 1.85, r: 0.04, fx: 1 }, 0.2],           // o fio
    [12.6, { cx: 460, cy: FLOOR - 230, s: 1.3, r: -0.03, fx: 1 }, 0.15],           // escuro: a alavanca volta e a derruba
    [13.35, { cx: 880, cy: FLOOR - 220, s: 1.35, r: 0.02, fx: 1 }, 0.3],           // ele põe o fio de volta, rindo
    [14.1, { cx: 170, cy: FLOOR - 190, s: 1.55, r: 0.03, fx: 1 }, 0.35],           // a Obsessão se levanta
    [14.6, fol('obs', { s: 1.45, r: -0.02, dx: 170, dy: -120 }), 0.3],             // corre
    [15.5, { cx: 470, cy: FLOOR - 260, s: 1.75, r: -0.03, fx: 1 }, 0.28],          // o duelo de perto
    [16.25, MON({ s: 1.5, r: 0.02 }), 0.25],                                         // no monitor a barra desce
    [16.85, { cx: 450, cy: FLOOR - 250, s: 2.1, r: 0.04, fx: 1 }, 0.25],           // os rostos
    [17.45, { cx: 560, cy: FLOOR - 330, s: 1.05, r: -0.02, fx: 1 }, 0.3],          // aberto: ela vira
    [17.92, { cx: 420, cy: FLOOR - 220, s: 1.75, r: -0.05, fx: 1 }, 0.16],         // a ombrada
    [18.7, { cx: 300, cy: FLOOR - 270, s: 1.3, r: 0.02, fx: 1 }, 0.35],            // o Ego senta na alavanca
    [19.55, MON({ s: 1.4 }), 0.5],                                                   // no monitor o cara senta e desiste
    [20.4, { cx: 190, cy: FLOOR - 110, s: 2.0, r: 0.03, fx: 1 }, 0.5],             // ela no chão
    [20.95, { cx: 270, cy: FLOOR - 190, s: 1.5, r: 0, fx: 1 }, 0.3],               // a foto despenca da mesa
    [SM0, { cx: 245, cy: FLOOR - 40, s: 3.1, r: 0.05, fx: 1 }, 0.25],              // câmera lenta: a foto e a mão
    [22.3, { cx: 265, cy: FLOOR - 205, s: 2.8, r: -0.03, fx: 1 }, 0.18],           // o rosto
    [rt(BOOM) - 0.02, { cx: 650, cy: FLOOR - 360, s: 1.05, r: -0.05, fx: 1 }, 0.16],   // a alavanca lá em cima; o Ego voa
    [23.95, { cx: 960, cy: FLOOR - 170, s: 1.8, r: 0.03, fx: 1 }, 0.3],            // o Ego caído do outro lado
    [24.6, MON({ s: 1.45, r: -0.02 }), 0.35],                                       // o cara trava a barra lá no alto
    [25.4, { cx: 520, cy: FLOOR - 270, s: 1.45, r: -0.02, fx: 1 }, 0.35],          // ela ergue a foto
    [26.4, { cx: 0, cy: FLOOR - 220, s: 1.3, r: 0.02, fx: 1 }, 0.4],               // a Motivação pula, a Disciplina aplaude
    [27.6, { cx: 520, cy: FLOOR - 300, s: 1.6, r: 0.03, fx: 1 }, 0.4],             // ela com a mão na alavanca, olhando o monitor
    [28.9, { cx: 950, cy: FLOOR - 170, s: 1.7, r: 0, fx: 1 }, 0.45],               // o Ego tonto
    [29.9, { cx: 540, cy: FLOOR - 430, s: 1.1, r: 0, fx: 1 }, 0.45],
    [UP0, { cx: 450, cy: FLOOR + 20, s: 0.8, r: 0, fx: 1 }, 0.45],               // durante o teclado: a sala inteira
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

  // ---------- cenário: a sala de controle (parede com painéis, monitor grande, mesa de botões, porta, tomada) ----------
  const MR = [205, FLOOR - 815, 670, 380];   // tela do monitor (x, y, largura, altura)
  const DOORX = -300, DOORW = 170;
  const doorOpen = (t) => (t >= RESET ? 0 : Math.max(span(t, DOOR1 - 0.04, DOOR1 + 0.08, DOOR1 + 0.9, DOOR1 + 1.4), span(t, DIN - 0.04, DIN + 0.12, DIN + 1.1, DIN + 1.6)));
  const LAMPS = (() => { const r = mulberry32(19), o = []; for (let i = 0; i < 26; i++) o.push([200 + 740 * r(), FLOOR - 296 + 10 * r(), r()]); return o; })();
  function drawBG(c, t) {
    const L = amb(t), P = pw(t);
    const wall = c.createLinearGradient(0, FLOOR - 1500, 0, FLOOR); wall.addColorStop(0, rgb(mixC([8, 8, 10], [26, 26, 30], L))); wall.addColorStop(1, rgb(mixC([14, 14, 17], [58, 58, 64], L)));
    c.fillStyle = wall; c.fillRect(-1400, FLOOR - 2200, 4400, 2210);
    c.strokeStyle = rgb(mixC([4, 4, 5], [16, 16, 19], L)); c.lineWidth = 4;   // painéis na parede
    for (let x = -1300; x < 2600; x += 230) { c.beginPath(); c.moveTo(x, FLOOR - 1500); c.lineTo(x, FLOOR); c.stroke(); }
    for (const y of [FLOOR - 940, FLOOR - 360]) { c.beginPath(); c.moveTo(-1400, y); c.lineTo(3000, y); c.stroke(); }
    c.fillStyle = rgb(mixC([12, 12, 14], [40, 40, 45], L)); c.fillRect(-1400, FLOOR - 1010, 4400, 26);   // calha de cabos
    // lâmpada do teto (cone de luz em cima da alavanca)
    if (P > 0.02) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(540, FLOOR - 1000, 10, 540, FLOOR - 400, 820);
      g.addColorStop(0, `rgba(240,238,230,${(0.16 * P).toFixed(3)})`); g.addColorStop(1, 'rgba(240,238,230,0)'); c.fillStyle = g; c.fillRect(-300, FLOOR - 1100, 1700, 1150); c.restore(); }
    // porta (à esquerda)
    const dO = doorOpen(t);
    c.fillStyle = OUT; c.fillRect(DOORX - 12, FLOOR - 352, DOORW + 24, 352);
    if (dO > 0.01) { c.fillStyle = `rgba(236,234,226,${(0.85 * dO).toFixed(3)})`; c.fillRect(DOORX, FLOOR - 340, DOORW, 340);
      c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(DOORX, 0, DOORX + 700, 0); g.addColorStop(0, `rgba(236,234,226,${(0.22 * dO).toFixed(3)})`); g.addColorStop(1, 'rgba(236,234,226,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(DOORX, FLOOR - 340); c.lineTo(DOORX + DOORW, FLOOR - 340); c.lineTo(DOORX + 700, FLOOR + 200); c.lineTo(DOORX - 100, FLOOR + 200); c.closePath(); c.fill(); c.restore(); }
    const dw = DOORW * (1 - 0.82 * dO); c.fillStyle = rgb(mixC([20, 20, 23], [70, 70, 76], L)); c.fillRect(DOORX, FLOOR - 340, dw, 340);
    disc(c, [DOORX + dw - 22, FLOOR - 170], 7, rgb(mixC([40, 40, 44], [150, 150, 156], L)));
    // monitor
    c.fillStyle = OUT; c.fillRect(MR[0] - 22, MR[1] - 22, MR[2] + 44, MR[3] + 44); c.fillRect(520, MR[1] + MR[3] + 20, 40, 120);
    c.fillStyle = rgb(mixC([18, 18, 20], [48, 48, 54], L)); c.fillRect(MR[0] - 14, MR[1] - 14, MR[2] + 28, MR[3] + 28);
    drawScreen(c, t);
    // a mesa de controle
    c.fillStyle = OUT; c.fillRect(150, FLOOR - 312, 800, 312);
    c.fillStyle = rgb(mixC([22, 22, 25], [84, 84, 90], L)); c.fillRect(158, FLOOR - 304, 784, 296);
    c.fillStyle = rgb(mixC([30, 30, 34], [118, 118, 124], L)); c.fillRect(158, FLOOR - 304, 784, 18);
    for (const [x, y, r] of LAMPS) { const on = P > 0.5 && Math.sin(TAU * Math.round((2 + 5 * r) * DUR / TAU) * t / DUR + r * 40) > -0.2; disc(c, [x, y], 6, OUT); disc(c, [x, y], 4, on ? 'rgba(232,232,226,0.9)' : rgb(mixC([30, 30, 34], [70, 70, 76], L))); }
    c.strokeStyle = rgb(mixC([12, 12, 14], [40, 40, 45], L)); c.lineWidth = 3; for (let x = 200; x < 940; x += 120) c.strokeRect(x, FLOOR - 250, 96, 150);
    // o fio da mesa até a tomada
    const plugIn = t < UNPLUG || t >= 13.32 || t >= RESET;
    c.fillStyle = OUT; c.fillRect(OUTX - 18, FLOOR - 130, 36, 46); c.fillStyle = rgb(mixC([40, 40, 44], [150, 150, 156], L)); c.fillRect(OUTX - 13, FLOOR - 125, 26, 36);
    let end = [OUTX - 8, FLOOR - 108]; if (!plugIn) { const S = stateOf.ego(t); end = rigW(S).hF; if (t >= 12.95 && t < 13.3) end = [OUTX - 60, FLOOR - 14]; }
    c.strokeStyle = OUT; c.lineWidth = 9; c.beginPath(); c.moveTo(942, FLOOR - 150); c.quadraticCurveTo(990, FLOOR + 20, end[0], end[1]); c.stroke();
    c.strokeStyle = rgb(mixC([28, 28, 31], [96, 96, 102], L)); c.lineWidth = 4; c.stroke();
    c.fillStyle = OUT; c.fillRect(end[0] - 10, end[1] - 8, 20, 16);
    // o chão
    const fl = c.createLinearGradient(0, FLOOR - 6, 0, FLOOR + 700); fl.addColorStop(0, rgb(mixC([18, 18, 20], [76, 76, 80], L))); fl.addColorStop(0.3, rgb(mixC([12, 12, 14], [40, 40, 44], L))); fl.addColorStop(1, '#060607');
    c.fillStyle = fl; c.fillRect(-1400, FLOOR - 6, 4400, 1400);
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; for (let x = -1400; x < 3000; x += 160) { c.beginPath(); c.moveTo(x, FLOOR); c.lineTo(x - (x - 540) * 0.6, FLOOR + 600); c.stroke(); }
  }
  function drawScreen(c, t) {   // o monitor mostra o cara levantando a barra; a alavanca manda nele
    const P = pw(t), [x0, y0, w, h] = MR;
    c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip();
    c.fillStyle = '#050506'; c.fillRect(x0, y0, w, h);
    if (P > 0.02) {
      c.globalAlpha = P;
      const g = c.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, '#2c2c31'); g.addColorStop(1, '#4a4a50'); c.fillStyle = g; c.fillRect(x0, y0, w, h);
      c.save(); c.translate(540 - MS * 520, (FLOOR - 470) - MS * FLOOR); c.scale(MS, MS);
      c.fillStyle = '#232327'; c.fillRect(100, FLOOR - 4, 900, 200);   // o chão da academia
      c.strokeStyle = '#38383e'; c.lineWidth = 14; c.beginPath(); c.moveTo(820, FLOOR); c.lineTo(820, FLOOR - 420); c.moveTo(900, FLOOR); c.lineTo(900, FLOOR - 420); c.stroke();   // um rack ao fundo
      const { st, bar } = manSt(t); drawSide(c, rigP(st), 0.78, { flat: true });
      disc(c, bar, 56, OUT); disc(c, bar, 50, '#5c5c62'); disc(c, bar, 30, '#46464c'); disc(c, bar, 10, '#88888e');   // a anilha, vista de lado
      c.restore();
      c.globalAlpha = 1;
      c.fillStyle = 'rgba(0,0,0,0.16)'; for (let y = y0; y < y0 + h; y += 6) c.fillRect(x0, y, w, 2);   // linhas da tela
      const fz = (t >= PLUG && t < PLUG + 0.45) || (t >= UNPLUG && t < UNPLUG + 0.12);
      if (fz) { const r = mulberry32(Math.floor(t * 30)); for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(220,220,220,${(0.3 * r()).toFixed(2)})`; c.fillRect(x0 + w * r(), y0 + h * r(), 6 + 30 * r(), 3); } }
      c.save(); c.globalCompositeOperation = 'lighter'; const gl = c.createRadialGradient(540, y0 + h / 2, 50, 540, y0 + h / 2, 500); gl.addColorStop(0, 'rgba(200,204,214,0.08)'); gl.addColorStop(1, 'rgba(200,204,214,0)'); c.fillStyle = gl; c.fillRect(x0, y0, w, h); c.restore();
    }
    c.restore();
  }
  function drawLever(c, t) {
    const L = amb(t), Hh = HND(uAt(t));
    // o arco com os dentes da trava (atrás da alavanca)
    c.strokeStyle = OUT; c.lineWidth = 16; c.beginPath(); c.arc(PIV[0], PIV[1], 200, -Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9); c.stroke();
    c.strokeStyle = rgb(mixC([40, 40, 44], [150, 150, 156], L)); c.lineWidth = 8; c.stroke();
    for (let k = 0; k <= 12; k++) { const b = -Math.PI / 2 - 0.85 + 1.7 * k / 12, p = [PIV[0] + 200 * Math.cos(b), PIV[1] + 200 * Math.sin(b)], q = [PIV[0] + 222 * Math.cos(b), PIV[1] + 222 * Math.sin(b)];
      strokePts(c, [p, q], 8, OUT); strokePts(c, [p, q], 4, rgb(mixC([40, 40, 44], [170, 170, 176], L))); }
    // a base
    c.fillStyle = OUT; c.beginPath(); c.moveTo(PIV[0] - 80, FLOOR); c.lineTo(PIV[0] - 46, PIV[1] - 22); c.lineTo(PIV[0] + 46, PIV[1] - 22); c.lineTo(PIV[0] + 80, FLOOR); c.closePath(); c.fill();
    c.fillStyle = rgb(mixC([30, 30, 34], [110, 110, 116], L)); c.beginPath(); c.moveTo(PIV[0] - 70, FLOOR - 4); c.lineTo(PIV[0] - 40, PIV[1] - 16); c.lineTo(PIV[0] + 40, PIV[1] - 16); c.lineTo(PIV[0] + 70, FLOOR - 4); c.closePath(); c.fill();
    // a haste e a manopla
    strokePts(c, [PIV, Hh], 24, OUT); strokePts(c, [PIV, Hh], 14, rgb(mixC([60, 60, 66], [190, 190, 196], L)));
    disc(c, PIV, 22, OUT); disc(c, PIV, 14, rgb(mixC([40, 40, 44], [140, 140, 146], L)));
    disc(c, Hh, 30, OUT); disc(c, Hh, 23, rgb(mixC([70, 70, 76], [226, 226, 230], L)));
  }
  function drawPhoto(c, t, S) {
    const { p, held } = photoAt(t, S), L = amb(t), glow = held ? 0 : span(t, PHL - 0.1, PHL, SAVE + 0.1, SAVE + 0.4);
    c.save(); c.translate(p[0], p[1]); c.rotate(p[2]); const k = held ? 1.05 : 1;
    if (glow > 0.01) { c.save(); c.globalAlpha = 0.55 * glow; c.filter = 'blur(10px)'; c.fillStyle = '#f6f4ec'; c.fillRect(-44, -50, 88, 100); c.restore(); }
    c.scale(k, k);
    c.fillStyle = OUT; c.fillRect(-34, -40, 68, 80); c.fillStyle = rgb(mixC([90, 90, 92], [236, 234, 228], clamp(0.3 + L + 0.5 * glow))); c.fillRect(-30, -36, 60, 72);
    c.fillStyle = rgb(mixC([20, 20, 22], [70, 70, 76], clamp(L + 0.5 * glow))); c.fillRect(-25, -31, 50, 46);
    // o cara criança erguendo um troféu
    const ln = (pts, w = 3) => strokePts(c, pts, w, 'rgba(236,234,228,0.95)');
    disc(c, [-4, -13], 5, 'rgba(236,234,228,0.95)'); ln([[-4, -8], [-4, 4]]); ln([[-4, 4], [-9, 13]]); ln([[-4, 4], [1, 13]]); ln([[-4, -5], [-12, -18]]); ln([[-4, -5], [5, -18]]);
    c.fillStyle = 'rgba(236,234,228,0.95)'; c.beginPath(); c.moveTo(-1, -27); c.lineTo(13, -27); c.lineTo(10, -19); c.lineTo(2, -19); c.closePath(); c.fill(); c.fillRect(4, -19, 4, 4);
    if (!held && (t < PH0 || t >= RESET)) { c.fillStyle = 'rgba(200,198,190,0.5)'; c.fillRect(-14, -46, 28, 10); }   // a fita
    c.restore();
  }
  const lightOf = (k, t) => clamp(0.3 + 0.6 * pw(t));
  function drawChar(c, k, t, st, R) {
    c.save();
    if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, lightOf(k, t), o);
    c.restore();
  }
  function dust(c, t, ti, px, py, n, spd, seed) {   // poeira/faísca quando alguém cai ou a alavanca bate
    const d = t - ti; if (d < 0 || d > 0.8) return;
    const r = mulberry32(seed), fade = 1 - d / 0.8;
    for (let i = 0; i < n; i++) { const vx = (r() - 0.5) * 2 * spd, vy = -spd * (0.3 + 0.7 * r()), x = px + vx * d, y = py + vy * d + 900 * d * d; if (y > FLOOR + 10) continue;
      c.globalAlpha = 0.8 * fade; disc(c, [x, y], 2 + 3 * r(), 'rgba(220,218,210,1)'); }
    c.globalAlpha = 1;
  }
  function drawWorld(c, t, C, M, S, R) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawBG(c, t);
    if (!(t >= SAVE && t < RESET)) drawPhoto(c, t, S);   // colada na mesa / caindo
    // atrás da alavanca: quem não está nela
    drawLever(c, t);
    for (const k of KS) drawChar(c, k, t, S[k], R[k]);
    if (t >= SAVE && t < RESET) drawPhoto(c, t, S);   // na mão dela
    if (pain(t) > 0.05) { const hp = rigW(S.obs).sh; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
    if (t < RESET) {
      const H0 = HND(0), H1 = HND(1);
      dust(c, t, 2.2, H0[0], H0[1], 14, 260, 11); dust(c, t, MHIT + 0.05, H0[0], H0[1], 14, 260, 12); dust(c, t, UNPLUG + 0.25, H0[0], H0[1], 14, 260, 13);
      dust(c, t, SHOVE + 0.3, H0[0], H0[1], 14, 260, 14); dust(c, t, BOOM + 0.3, H1[0], H1[1], 26, 420, 15);
      dust(c, t, OFALL, OSIT, FLOOR - 10, 10, 200, 16); dust(c, t, MFALL, MSIT, FLOOR - 10, 10, 200, 17); dust(c, t, DFALL, DSIT, FLOOR - 10, 10, 200, 18);
      dust(c, t, 18.75, OPR, FLOOR - 10, 12, 200, 19); dust(c, t, ELAND, 980, FLOOR - 10, 22, 360, 20);
      if (t >= UNPLUG && t < UNPLUG + 0.3) dust(c, t, UNPLUG, OUTX - 10, FLOOR - 108, 12, 260, 21);   // faísca da tomada
    }
  }
  // ---------- nomes ----------
  function label(c, k, t, x, y, font, vis) {
    const hide = Math.max(kbDark(t), 1 - smooth(seg(y, 330, 420)), 1 - vis); if (hide > 0.99 || x < -150 || x > W + 150) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (1 - hide) * (0.45 + 0.55 * pw(t)); c.font = `700 ${font}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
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
    const slow = span(t, SM0, SM0 + 0.08, SM1 - 0.05, SM1 + 0.05); if (slow > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.18 * slow).toFixed(3)})`; c.fillRect(0, 0, W, 150); c.fillRect(0, H - 150, W, 150); }   // faixas da câmera lenta
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const bo = blackout(t); if (bo > 0.005) { c.fillStyle = `rgba(0,0,0,${bo.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }

  // agenda de sons (tempo real)
  const R_ = (x) => +rt(x).toFixed(3);
  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), impacts: IMPACTS,
    slams: [[2.2, 1.0], [MHIT + 0.05, 1.1], [UNPLUG + 0.25, 1.0], [SHOVE + 0.3, 1.0], [R_(BOOM + 0.3), 1.4]], barDrops: [0.55, 2.2, MHIT + 0.05, UNPLUG + 0.25, SHOVE + 0.3],
    ratchet: [[MPUSH, MUP, 0.07], [DPUSH, DP1, 0.6], [OPUSH, SHOVE, 0.22], [R_(BOOM), R_(BOOM + 0.3), 0.04]], kick: STOMP, falls: [[OFALL, 0.9], [MFALL, 0.9], [OSLIP, 0.6], [DFALL, 0.9], [18.75, 0.9], [R_(ELAND), 1.2]],
    doors: [DOOR1, DIN], unplug: UNPLUG, plug: PLUG, photo: [PH0, PHL], save: R_(SAVE), boom: R_(BOOM), eland: R_(ELAND), slow: [SM0, SM1, SM2], quiet: [QUIET, R_(BOOM)], up0: UP0, dark: [DK0, END0],
    steps: [[MRUN, MPUSH, 0.19], [DIN, DPUSH, 0.32], [EOUT, 12.38, 0.3], [ERET, 14.85, 0.3], [ORUN, OPUSH, 0.19]], claps: [CHEER + 0.6, 31.2, 0.8], cheerHop: [[MCHEER, MHIT], [CHEER + 0.3, 31.2]],
    moans: [GO + 0.05, STOMP + 0.1, OSLIP + 0.05, 15.3, ELEAD + 0.1, SHOVE + 0.1, 20.7, R_(SAVE) + 0.02, R_(BOOM) + 0.05], egoGrunts: [GO, KICK0 + 0.1, EHOP, MPUSH + 0.1, EBACK + 0.2, UNPLUG, ELEAD, SHOVE - 0.1, EJ4, R_(BOOM + 0.15)],
    pushGrunts: [MPUSH + 0.15, DPUSH + 0.1, 10.2, 11.0], ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
