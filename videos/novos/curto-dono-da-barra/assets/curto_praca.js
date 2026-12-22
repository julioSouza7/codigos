// Formato curto (praca): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · O DONO DA BARRA — UM DIA INTEIRO NA PRAÇA (35 s, papéis invertidos) =================
  // Formato novo (22/12): passagem do tempo de UM dia, em capítulos (amanhecer, manhã, tarde, noite), num lugar só.
  // Não é jogo de festa, assalto, perseguição, conflito interno nem cooperação. O sol atravessa o céu, as sombras giram no chão
  // e as nuvens correm nos saltos de tempo. O EGO é o dono da barra fixa da praça e não deixa ninguém treinar nela;
  // a OBSESSÃO passa o dia inteiro treinando sozinha no canto (flexões sem parar). Sem frase no começo; o único texto é o teclado no fim.
  //  - 0 s (capa, amanhecer): a Obsessão pendurada na barra, no meio da subida, tremendo; o Ego sentado na barra em cima dela.
  //    0,3 s: ele pisa na mão dela (flash) e ela cai; 1,95 s: ela pula de volta, ele quica na barra e a barra a arremessa (2º golpe).
  //  - salto de tempo (manhã). Motivação × Ego, quem faz mais barras: ela dispara, vai na frente, solta e comemora antes da hora;
  //    o Ego continua devagar; ela tenta voltar, as mãos não aguentam e ela cai de costas;
  //  - salto de tempo (tarde). Disciplina × Ego, quem fica mais tempo pendurado: ela passa magnésio, pendura e não se mexe;
  //    o Ego treme e solta primeiro, pega a garrafa e joga água nas mãos dela (trapaça): ela escorrega e cai; o saquinho de magnésio voa para o chão;
  //  - salto de tempo (noite; o poste da praça está queimado). Obsessão × Ego: a liderança vira, ele chuta as pernas dela,
  //    ela fica por uma mão na barra molhada, ele senta na barra rindo (como na capa) e ela cai.
  //  - A SALVAÇÃO: o poste pisca e acende em cima do saquinho de magnésio no chão; câmera lenta + close no saquinho e no rosto;
  //    ela passa o magnésio (nuvem branca), pula e sobe de uma vez por cima da barra (muscle-up); a barra chicoteia e o Ego despenca.
  //    Ela fica sentada na barra debaixo da lua. No fim escurece e amanhece: o fim emenda no 1º quadro.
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
  const GO = 0.3, OLAND0 = 0.62, OUP0 = 1.1, OJ = 1.45, OGRAB = 1.62, BOUNCE = 1.95, OTHROW = 2.08, OLAND = 2.4;
  const TL1 = [2.6, 3.4], TL2 = [9.6, 10.4], TL3 = [16.4, 17.4];   // os saltos de tempo
  const MIN = 3.3, MGRAB = 4.15, EGRAB = 4.2, REP0 = 4.35, MCH = 6.3, MREG = 7.45, MSLIP = 7.8, MFALL = 8.0, EDROP = 8.3;
  const DIN = 10.4, DCH = 11.3, DGRAB = 12.0, EGRAB2 = 12.15, EDROP2 = 13.65, EBOT = 13.9, SQ0 = 14.15, SQ1 = 14.6, DSLIP = 14.45, DFALL = 14.85, EPER = 16.0;
  const OIN = 17.4, OGRAB2 = 18.1, EGRAB3 = 18.25, KICK = 19.6, ONE = 19.8, EOFF = 20.15, EPER2 = 20.5, ODROP = 21.0, QUIET = 21.3;
  const LAMP = 21.6, SAVE = 22.05, CHALK = 22.3, JUMP = 22.5, PULL = 22.72, MUP = 22.95, BOOM = 23.0, ELAND = 23.55, CHEER = 23.8, OOVER = 26.6;
  const UP0 = 31.4, DK0 = 33.15, RESET = 33.45, END0 = 33.5;
  // câmera lenta + arrancada (tempo real -> tempo do mundo): 0,7 s a 0,3x e depois 0,7 s a 1,7x (soma zero, o resto do vídeo não muda)
  const SM0 = 21.9, SM1 = 22.6, SM2 = 23.3;
  const wt = (r) => (r < SM0 || r >= SM2 ? r : r < SM1 ? SM0 + 0.3 * (r - SM0) : SM0 + 0.3 * (SM1 - SM0) + 1.7 * (r - SM1));
  const rt = (w) => { const w1 = SM0 + 0.3 * (SM1 - SM0); return w < SM0 || w >= SM2 ? w : w < w1 ? SM0 + (w - SM0) / 0.3 : SM1 + (w - w1) / 1.7; };
  const IMPACTS = [[GO, 1.4], [OLAND0, 0.7], [OGRAB, 0.5], [BOUNCE, 1.3], [OLAND, 0.9], [MGRAB, 0.5], [MCH + 0.25, 0.5], [MFALL + 0.25, 1.0], [EDROP, 0.5],
    [EDROP2, 0.6], [SQ0, 0.5], [DSLIP, 0.7], [DFALL + 0.25, 1.0], [EPER, 0.5], [OGRAB2, 0.5], [KICK, 1.1], [ONE, 0.8], [EPER2, 0.6], [ODROP + 0.22, 1.0],
    [LAMP, 0.5], [rt(SAVE), 0.9], [rt(CHALK), 1.0], [rt(BOOM), 1.7], [ELAND, 1.0]];
  const jitOf = (t, ph) => Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph);
  const pain = (t) => { if (t < GO || t >= RESET) return 0;   // branca na capa; o vermelho cresce a cada vez que o Ego ganha e chega no máximo na salvação
    const up = 0.1 * smooth(seg(t, GO, 0.9)) + 0.08 * smooth(seg(t, OTHROW, 2.7)) + 0.14 * smooth(seg(t, 18.4, 19.5)) + 0.2 * smooth(seg(t, KICK, ONE + 0.3)) + 0.48 * smooth(seg(t, ODROP - 0.4, SAVE));
    return clamp(up * (1 - smooth(seg(t, 25.5, 30.5)))); };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));
  const blackout = (t) => 0.95 * smooth(seg(t, DK0, DK0 + 0.28)) * (1 - smooth(seg(t, END0 + 0.1, 34.35)));

  // ---------- a hora do dia: 0 = amanhecer, 0,3 = manhã, 0,65 = tarde, 0,82 = pôr do sol, 1 = noite ----------
  const DK = [[0, 0.02], [GO, 0.02], [TL1[0], 0.05], [TL1[1], 0.28], [TL2[0], 0.34], [TL2[1], 0.62], [TL3[0], 0.69], [TL3[1], 1.0], [DUR, 1.0]];
  const dayK = (t) => (t >= RESET ? 0.02 : curve(DK, t));
  const inTL = (t) => Math.max(span(t, TL1[0], TL1[0] + 0.15, TL1[1] - 0.15, TL1[1]), span(t, TL2[0], TL2[0] + 0.15, TL2[1] - 0.15, TL2[1]), span(t, TL3[0], TL3[0] + 0.15, TL3[1] - 0.15, TL3[1]));
  const keyed = (K, d) => { let i = 0; while (i < K.length - 2 && d >= K[i + 1][0]) i++; const [a, A] = K[i], [b, B] = K[i + 1], u = smooth(clamp((d - a) / (b - a))); return Array.isArray(A) ? mixC(A, B, u) : lerp(A, B, u); };
  const SKYT = [[0, [40, 43, 52]], [0.3, [92, 98, 108]], [0.65, [80, 82, 88]], [0.82, [36, 36, 42]], [1, [8, 9, 12]]];
  const SKYB = [[0, [150, 148, 144]], [0.3, [184, 188, 192]], [0.65, [180, 176, 170]], [0.82, [130, 124, 120]], [1, [22, 23, 28]]];
  const AMB = [[0, 0.72], [0.3, 1], [0.65, 0.96], [0.82, 0.7], [1, 0.36]];
  const ambOf = (t) => keyed(AMB, dayK(t));
  const nightOf = (t) => smooth(seg(dayK(t), 0.8, 0.97));
  const sunOf = (t) => { const d = dayK(t), u = d / 0.82, el = Math.PI * clamp(u); return { x: lerp(-200, 1300, u), y: FLOOR - 200 - 950 * Math.sin(el), el, up: d < 0.82 ? clamp(Math.sin(el) * 3) : 0 }; };
  // o poste da praça: queimado (pisca e morre no pôr do sol); na salvação pisca e acende em cima do saquinho
  const LAMPP = [880, FLOOR - 690];
  const lampOn = (t) => { if (t >= RESET) return 0;
    if (t >= 16.9 && t < 17.3) return (Math.sin((t - 16.9) * 60) > 0.3 ? 0.7 : 0) * (1 - seg(t, 16.9, 17.3));
    if (t < LAMP) return 0; const d = t - LAMP; return d < 0.3 ? (Math.sin(d * 75) > 0 ? 1 : 0.15) : 1; };
  const coneK = (x) => 1 - smooth(seg(Math.abs(x - LAMPP[0]), 170, 320));

  // ---------- a barra fixa (canos) que balança quando alguém bate nela ----------
  const BARY = FLOOR - 410, BX0 = 320, BX1 = 760, BMID = 540, BHALF = 220, PA = 430, PB = 650;
  const SAGS = [[GO, 6], [OLAND0 - 0.3, 3], [OGRAB, 6], [BOUNCE, 26], [MGRAB, 6], [EGRAB, 6], [MREG + 0.2, 5], [DGRAB, 5], [EGRAB2, 6], [EDROP2, 7], [DFALL, 6], [EPER, 9],
    [OGRAB2, 6], [EGRAB3, 6], [KICK, 10], [EOFF, 6], [EPER2, 9], [PULL, 8], [BOOM, 30]];
  const sagAt = (t) => { if (t >= RESET) return 0; let s = 0; for (const [ti, a] of SAGS) { const d = t - ti; if (d >= 0 && d < 1.6) s += a * Math.exp(-d * 4.5) * Math.sin(d * 26); } return s; };
  const barY = (x, t) => BARY + sagAt(t) * clamp(1 - Math.pow((x - BMID) / BHALF, 2));

  // ---------- poses (coordenadas locais; face -1 espelha em torno de x) ----------
  const L0 = (x, o) => Object.assign({ prefF: 'down', prefB: 'down', face: 1 }, o);
  const lift = (st, dy) => { st.hipY += dy; st.hands = st.hands.map((h) => [h[0], h[1] + dy]); return st; };
  const loc = (x, face, p) => (face === -1 ? [2 * x - p[0], p[1]] : p);   // alvo do mundo -> coordenada local
  function runSt(x, ph, o = {}) {
    const amp = o.amp ?? 1, s = Math.sin(ph), c = Math.cos(ph);
    const hipY = FLOOR - 150 - 9 * Math.abs(c) * amp;
    const fF = [x + 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, c) * amp], fB = [x - 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, -c) * amp];
    const lean0 = (o.lean ?? 0.32), ru = clamp((amp - 0.45) / 0.55);   // braços em pêndulo (19/12): andando solto, correndo dobrado
    const sw = armSwing(x, hipY, lean0, ph, { swing: 0.42 + 0.4 * ru, bend: 0.6 + 0.8 * ru, lift: 0.1 + 0.25 * ru });
    return L0(x, { prefF: 'back', prefB: 'back', x, hipY, lean: lean0, head: o.head ?? -0.15, legs: legsTo([x, hipY], fF, fB), hands: sw.hands, face: o.face || 1, dep: o.dep || 0 });
  }
  const walkSt = (x, ph, o = {}) => runSt(x, ph, Object.assign({ amp: 0.45, lean: 0.08, head: -0.05 }, o));
  const standSt = (x, o = {}) => { const hip = [x, FLOOR - 160 + (o.dy || 0)]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.08, head: o.head ?? -0.05,
    legs: legsTo(hip, o.fF || [x + 22, FLOOR - 12], o.fB || [x - 30, FLOOR - 12]), hands: o.hands ? o.hands(hip[1]) : [[x + 22, hip[1] + 62], [x + 2, hip[1] + 64]], face: o.face || 1, dep: o.dep || 0,
    prefF: o.prefF || 'down', prefB: o.prefB || 'down' }); };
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
  const flexSt = (x, face, t, o = {}) => { const k = 6 * Math.sin(TAU * t / 0.5); return standSt(x, { face, lean: -0.1, head: o.head ?? -0.2, prefF: 'back', prefB: 'back',
    hands: (y) => [[x + 52, y - 150 + k], [x - 44, y - 150 - k]] }); };   // pose de bíceps, se exibindo
  const benchSt = (x, face, o = {}) => { const hip = [x, FLOOR - 112]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.05, head: o.head ?? 0, legs: legsTo(hip, [x + 70, FLOOR - 12], [x + 52, FLOOR - 12]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 64, hip[1] - 6], [x + 50, hip[1] - 2]], face, prefF: 'back', prefB: 'back' }); };
  const phD = (d, stride = 240) => TAU * d / stride;
  const toWorld = (st, p) => (st.face === -1 ? [2 * st.x - p[0], p[1]] : p);
  const rigW = (st) => { const R = rigP(st), f = (p) => toWorld(st, p);
    return { hip: f(R.hip), sh: f(R.sh), head: f(R.head), hF: f(R.armF[2]), hB: f(R.armB[2]), knee: f(R.legF[1]), ank: f(R.legF[2]), ankB: f(R.legB[2]) }; };

  // pendurado na barra: p = 0 (braço esticado) ... 1 (queixo em cima da barra); one = só uma mão; sw = balanço do corpo; kick = pernas chutando
  function hangSt(x, t, o = {}) {
    const face = o.face || 1, p = clamp(o.p || 0), j = o.j || 0, sw = o.sw || 0, by = barY(x, t);
    const hipY = by + 201 - 98 * p + (o.drop || 0), hx = x + face * 34 * sw, lean = -0.22 * sw + (o.lean || 0), kb = o.kb ?? 0.35, kk = o.kick || 0;
    const H1 = loc(hx, face, [x + face * (7 + j), by - 2]), H2 = loc(hx, face, [x - face * (5 + 0.5 * j), by - 2]);
    const hands = [H1, o.one ? [hx - 6 + 8 * Math.sin(t * 9), hipY - 92 + 106] : H2];
    const legs = legsTo([hx, hipY], [hx + 26 * kb + 40 * sw + 40 * kk, hipY + 156 - 12 * kb - 40 * kk], [hx - 12 + 30 * sw - 30 * kk, hipY + 152 - 16 * kb + 10 * kk]);
    return L0(hx, { x: hx, hipY, lean, head: o.head ?? -0.3, legs, hands, face, prefF: 'fwd', prefB: o.one ? 'back' : 'fwd' });
  }
  // em cima da barra, braços esticados (o fim do muscle-up)
  function topSt(x, t, o = {}) {
    const face = o.face || 1, by = barY(x, t), hipY = by - 22, lean = 0.14;
    return L0(x, { x, hipY, lean, head: o.head ?? -0.2, legs: legsTo([x, hipY], [x + 44, hipY + 150], [x + 14, hipY + 156]), hands: [loc(x, face, [x + face * 16, by - 3]), loc(x, face, [x + face * 4, by - 3])], face, prefF: 'back', prefB: 'back' });
  }
  // sentado na barra (pernas penduradas); o.cross = braços cruzados; o.up = braços para cima (pump); o.foot = alvo do mundo para o pé da frente
  function sitBar(x, t, o = {}) {
    const face = o.face || 1, by = barY(x, t), hipY = by - 24 - (o.dy || 0);
    const fF = o.foot ? loc(x, face, o.foot) : [x + 50, hipY + 140], legs = legsTo([x, hipY], fF, [x + 24, hipY + 150]);
    let hands = [[x + 24, by - 3], [x - 20, by - 3]], pf = 'back';
    if (o.cross) { hands = [[x + 30, hipY - 70], [x + 12, hipY - 76]]; pf = 'down'; }
    if (o.up) { const pm = 22 * Math.sin(TAU * t / 0.45); hands = [[x + 34, hipY - 205 + pm], [x - 6, hipY - 198 - pm]]; pf = 'down'; }
    return L0(x, { x, hipY, lean: o.lean ?? -0.05, head: o.head ?? -0.1, legs, hands, face, prefF: pf, prefB: pf });
  }
  // flexões no chão (a Obsessão treinando sozinha o dia inteiro): k = 0 (embaixo) ... 1 (braço esticado)
  function pushupSt(x, k, o = {}) {
    const hipY = FLOOR - 52 - 40 * k, lean = 1.42 - 0.04 * k;
    return L0(x, { x, hipY, lean, head: o.head ?? -0.75, legs: legsTo([x, hipY], [x - 150, FLOOR - 14], [x - 156, FLOOR - 18]), hands: [[x + 98, FLOOR - 14], [x + 90, FLOOR - 14]], prefF: 'back', prefB: 'back', face: o.face || 1 });
  }
  const jumpTo = (t, t0, t1, A, B, face, h, o = {}) => { const u = seg(t, t0, t1), x = lerp(A[0], B[0], u), y = lerp(A[1], B[1], u) - h * Math.sin(Math.PI * u);
    return lift(armsUp(x, face, { lean: o.lean ?? 0.12 }), y - FLOOR); };
  const rep = (t, t0, per) => 0.5 - 0.5 * Math.cos(TAU * (t - t0) / per);
  // fase das flexões: devagar nos capítulos, muito rápido nos saltos de tempo
  const tlOver = (t, a, b) => clamp(t, a, b) - a;
  const pushPh = (t) => t / 0.9 + (1 / 0.2 - 1 / 0.9) * (tlOver(t, TL1[0], TL1[1]) + tlOver(t, TL2[0], TL2[1]) + tlOver(t, TL3[0], TL3[0] + 0.6));
  const OX = 110;
  const pushO = (t) => pushupSt(OX, 0.5 + 0.5 * Math.cos(TAU * pushPh(t)), { head: -0.75 + 0.05 * Math.sin(t * 2) });

  // ---------- personagens ----------
  const MSIT = 760, DSIT = 740, MB = 945, DBX = 1060;
  const capaO = (t) => hangSt(PA, t, { p: 0.52 + 0.03 * jitOf(t, 0.4), j: 2.5 * jitOf(t, 1.3), kb: 0.5, head: -0.35 });
  const capaE = (t) => sitBar(545, t, { face: -1, cross: true, head: 0.32 + 0.03 * breathe(t) });
  const stateOf = {
    obs: (t) => {
      if (t >= RESET) return capaO(t);
      return seqSt([
        [0, capaO],
        [GO + 0.04, (tt) => stumbleBack(420, { air: 150, kick: 30 }), 0.14],   // pisaram na mão: ela solta
        [OLAND0, (tt) => floorSit(390, { lean: -0.75, head: 0.3 }), 0.14, easeIn],
        [0.85, (tt) => floorSit(390, { lean: -0.15, head: 0.3, hands: (y) => [[455, y - 120], [340, FLOOR - 14]] }), 0.25],   // segura a mão
        [OUP0, (tt) => kneelSt(400, { lean: 0.3, head: -0.5 }), 0.2],
        [1.3, (tt) => standSt(420, { lean: 0.05, head: -0.55, dy: 10 }), 0.15],
        [OJ, (tt) => jumpTo(tt, OJ, OGRAB, [420, FLOOR], [PA, FLOOR - 20], 1, 70), 0.06],
        [OGRAB, (tt) => hangSt(PA, tt, { p: 0.15, j: 3 * jitOf(tt, 1.1), kb: 0.6 }), 0.1],   // agarra de novo
        [BOUNCE, (tt) => hangSt(PA, tt, { p: 0.0, sw: -0.8, j: 4, kb: 0.2, head: 0.1 }), 0.08],   // a barra chicoteia
        [OTHROW, (tt) => stumbleBack(330, { air: 110, kick: 50 }), 0.12],   // arremessada
        [OLAND, (tt) => floorSit(250, { lean: -0.85, head: 0.35 }), 0.12, easeIn],
        [2.75, pushO, 0.55],   // ...e vai treinar sozinha no canto, o dia inteiro
        [OIN, (tt) => { const x = curve([[0, OX + 40], [OIN, OX + 40], [17.95, PB - 30, 'l'], [DUR, 0]], tt); return runSt(x, phD(x, 250), { lean: 0.3 }); }, 0.25],
        [17.95, (tt) => jumpTo(tt, 17.95, OGRAB2, [PB - 30, FLOOR], [PB, FLOOR - 20], 1, 70), 0.06],
        [OGRAB2, (tt) => hangSt(PB, tt, { p: 0.1, j: 2 * jitOf(tt, 1.1) }), 0.1],
        [18.35, (tt) => hangSt(PB, tt, { p: curve([[18.35, 0.1], [18.75, 1], [19.1, 0.05], [19.45, 0.95], [19.6, 0.9]], tt), j: 3 * jitOf(tt, 1.3), kb: 0.5, head: -0.45 }), 0.1],   // barras: vira na frente
        [KICK + 0.02, (tt) => hangSt(PB, tt, { p: 0.4, sw: 0.9 * Math.exp(-(tt - KICK) * 3) * Math.cos((tt - KICK) * 9), j: 5 * jitOf(tt, 1.1), kb: 0.15, head: 0.0 }), 0.08],   // o chute nas pernas
        [ONE, (tt) => hangSt(PB, tt, { one: true, p: 0.05, drop: 6, sw: 0.25 * Math.sin(tt * 5), j: 6 * jitOf(tt, 1.7), kb: 0.5, head: -0.5 }), 0.12],   // por uma mão, a barra molhada
        [ODROP, (tt) => kneelSt(690, { lean: 0.8, head: 0.3 }), 0.22, easeIn],   // cai
        [ODROP + 0.45, (tt) => proneSt(640, { head: 0.2 + 0.04 * breathe(tt) }), 0.4],
        [LAMP + 0.1, (tt) => proneSt(640, { head: -0.5, reach: -10 }), 0.25],   // o poste acende: ela levanta a cabeça e vê o saquinho
        [21.95, (tt) => proneSt(640, { head: -0.6, reach: 8 }), 0.12],
        [SAVE, (tt) => kneelSt(720, { lean: 0.65, head: -0.4, hands: () => [[BAGG[0] - 6, FLOOR - 22], [BAGG[0] - 16, FLOOR - 16]] }), 0.12],   // agarra o saquinho
        [CHALK, (tt) => standSt(700, { lean: 0.02, head: -0.15, hands: (y) => [[750, y - 72], [742, y - 66]] }), 0.1],   // bate as mãos: nuvem de magnésio
        [JUMP, (tt) => jumpTo(tt, JUMP, PULL, [700, FLOOR], [PB, FLOOR - 20], 1, 80), 0.06],
        [PULL, (tt) => hangSt(PB, tt, { p: easeIn(seg(tt, PULL, MUP)), sw: -0.3, kb: 0.8, head: -0.4 }), 0.05],   // sobe de uma vez
        [MUP, (tt) => topSt(PB, tt), 0.1],   // por cima da barra
        [23.45, (tt) => sitBar(PB, tt, { up: true, head: -0.35 }), 0.3],   // senta na barra e comemora
        [OOVER, (tt) => sitBar(PB, tt, { head: -0.45 + 0.03 * breathe(tt), lean: -0.08 }), 0.6],   // olhando a lua
      ], t);
    },
    ego: (t) => {
      if (t >= RESET) return capaE(t);
      return seqSt([
        [0, capaE],
        [GO - 0.14, (tt) => sitBar(545, tt, { face: -1, head: 0.4, foot: [452, barY(PA, tt) - 14] }), 0.12, easeOut],   // pisa na mão dela
        [GO + 0.2, (tt) => sitBar(545, tt, { face: -1, cross: true, head: 0.25 + 0.08 * Math.sin(tt * 14) }), 0.2],   // ri
        [1.75, (tt) => sitBar(545, tt, { face: -1, dy: 40 * bump(tt, 1.75, BOUNCE), head: 0.2 }), 0.1],   // quica na barra
        [BOUNCE + 0.1, (tt) => sitBar(545, tt, { face: -1, cross: true, head: 0.25 + 0.08 * Math.sin(tt * 14) }), 0.15],
        [2.7, (tt) => jumpTo(tt, 2.7, 3.0, [545, BARY + 140], [470, FLOOR], 1, 40), 0.08],   // desce (salto de tempo)
        [3.0, (tt) => crossSt(470, 1, { head: -0.1 }), 0.15],
        [4.0, (tt) => jumpTo(tt, 4.0, EGRAB, [470, FLOOR], [PA, FLOOR - 20], 1, 60), 0.06],
        [EGRAB, (tt) => hangSt(PA, tt, { p: 0.1 }), 0.1],
        [REP0, (tt) => hangSt(PA, tt, { p: rep(tt, REP0, 0.75), head: -0.2, kb: 0.3 }), 0.1],   // barras devagar, sem pressa
        [EDROP, (tt) => standSt(PA + 10, { head: -0.1 }), 0.15, easeIn],
        [8.5, (tt) => flexSt(PA + 40, 1, tt), 0.25],   // se exibe para a Motivação caída
        [TL2[0] + 0.1, (tt) => standSt(400, { head: -0.15, hands: (y) => [[434, y - 128], [402, y + 64]] }), 0.4],   // bebe água (tarde)
        [DGRAB - 0.2, (tt) => standSt(PA - 10, { lean: 0.5, head: -0.2, hands: (y) => [[BOT0[0] + 8, BOT0[1] - 6], [PA, y + 40]] }), 0.15],   // deixa a garrafa no chão
        [12.0, (tt) => jumpTo(tt, 12.0, EGRAB2, [PA - 10, FLOOR], [PA, FLOOR - 20], 1, 50), 0.06],
        [EGRAB2, (tt) => { const k = seg(tt, EGRAB2, EDROP2); return hangSt(PA, tt, { p: 0.05, j: (1 + 9 * k) * jitOf(tt, 2.2), kb: 0.3, kick: k > 0.6 ? 0.6 * Math.sin(tt * 16) * (k - 0.6) / 0.4 : 0, head: -0.1 - 0.3 * k }); }, 0.1],   // treme e solta primeiro
        [EDROP2, (tt) => standSt(PA + 5, { lean: 0.3, head: 0.2 }), 0.15, easeIn],
        [EBOT - 0.1, (tt) => standSt(PA - 10, { lean: 0.55, head: -0.2, hands: () => [[BOT0[0] + 8, BOT0[1] - 6], [PA - 10, FLOOR - 120]] }), 0.15],   // pega a garrafa
        [SQ0 - 0.05, (tt) => { const x = 470, hip = FLOOR - 160, ap = [x + Math.sin(-0.1) * 88, hip - Math.cos(-0.1) * 88], tg = [PB, BARY + 4], dd = Math.hypot(tg[0] - ap[0], tg[1] - ap[1]);
          return standSt(x, { lean: -0.1, head: -0.45, prefF: 'back', hands: () => [[ap[0] + (tg[0] - ap[0]) / dd * 108, ap[1] + (tg[1] - ap[1]) / dd * 108], [x + 30, hip - 20]] }); }, 0.1],   // água nas mãos dela
        [SQ1 + 0.15, (tt) => crossSt(480, 1, { head: -0.3 + 0.08 * Math.sin(tt * 14) }), 0.2],   // ri
        [15.3, (tt) => flexSt(520, 1, tt), 0.25],
        [15.75, (tt) => jumpTo(tt, 15.75, EPER, [520, FLOOR], [540, BARY + 140], 1, 60), 0.06],
        [EPER, (tt) => sitBar(540, tt, { face: -1, cross: true, head: 0.0 + 0.03 * breathe(tt) }), 0.1],   // dono da barra até a noite
        [17.3, (tt) => jumpTo(tt, 17.3, 17.6, [540, BARY + 140], [380, FLOOR], 1, 30), 0.08],
        [17.6, (tt) => crossSt(380, 1, { head: -0.1 }), 0.12],
        [18.0, (tt) => jumpTo(tt, 18.0, EGRAB3, [380, FLOOR], [PA, FLOOR - 20], 1, 60), 0.06],
        [EGRAB3, (tt) => hangSt(PA, tt, { p: curve([[EGRAB3, 0.1], [18.65, 0.95], [18.95, 0.1], [19.3, 1], [19.5, 0.6]], tt), sw: 0.3 * Math.sin(tt * 7), head: -0.3 }), 0.1],   // balança para roubar
        [KICK - 0.12, (tt) => hangSt(PA, tt, { p: 0.3, sw: 0.7, kick: 1, head: -0.1 }), 0.1, easeOut],   // o chute
        [KICK + 0.2, (tt) => hangSt(PA, tt, { p: 0.2, sw: 0.2 * Math.sin(tt * 6), head: -0.2 }), 0.15],
        [EOFF, (tt) => standSt(PA + 30, { head: -0.2 }), 0.15, easeIn],
        [EOFF + 0.15, (tt) => jumpTo(tt, EOFF + 0.15, EPER2, [PA + 30, FLOOR], [575, BARY + 140], 1, 60), 0.06],
        [EPER2, (tt) => sitBar(575, tt, { head: 0.3 + 0.08 * Math.sin(tt * 14), cross: true }), 0.1],   // senta do lado da mão dela, rindo (como na capa)
        [QUIET, (tt) => sitBar(575, tt, { head: 0.2 + 0.03 * breathe(tt), cross: true }), 0.4],
        [BOOM + 0.02, (tt) => { const u = seg(tt, BOOM + 0.02, ELAND), x = lerp(575, 470, u), y = lerp(BARY - 26, FLOOR - 26, easeIn(u)) - 140 * Math.sin(Math.PI * u);   // a barra chicoteia: despenca
          return lift(floorSit(x, { lean: -1.3 + 1.0 * u, head: 0.4, hands: (yy) => [[x + 60, yy - 170], [x - 40, yy - 160]] }), y - (FLOOR - 26)); }, 0.05],
        [ELAND, (tt) => floorSit(470, { lean: -0.7, head: 0.35 }), 0.1, easeIn],
        [CHEER, (tt) => floorSit(470, { lean: 0.3, head: 0.75 + 0.05 * Math.sin(tt * 3), hands: () => [[502, FLOOR - 170], [480, FLOOR - 162]] }), 0.5],   // mãos na cabeça, tonto
      ], t);
    },
    mot: (t) => {
      if (t >= RESET) return runSt(-640, 0);
      return seqSt([
        [0, (tt) => runSt(-640, 0)],
        [MIN, (tt) => { const x = curve([[0, -560], [MIN, -560], [3.95, PB - 30, 'l'], [DUR, 0]], tt); return runSt(x, phD(x, 270), { lean: 0.42 }); }, 0.05],
        [3.95, (tt) => jumpTo(tt, 3.95, MGRAB, [PB - 30, FLOOR], [PB, FLOOR - 20], 1, 70), 0.06],
        [MGRAB, (tt) => hangSt(PB, tt, { p: 0.2 }), 0.1],
        [REP0, (tt) => { const k = seg(tt, REP0, MCH); return hangSt(PB, tt, { p: rep(tt, REP0, 0.32), j: 4 * k * jitOf(tt, 0.3), kb: 0.6, head: -0.4 }); }, 0.1],   // explode: muito rápido
        [MCH, (tt) => armsUp(PB + 40, -1, { dy: -16 * hop(tt), pump: 24 * Math.sin(TAU * tt / 0.4) }), 0.22],   // solta e comemora antes da hora
        [MREG, (tt) => jumpTo(tt, MREG, MREG + 0.2, [PB + 40, FLOOR], [PB, FLOOR - 20], 1, 60), 0.06],
        [MREG + 0.2, (tt) => hangSt(PB, tt, { p: 0.0, drop: 10 * seg(tt, MREG + 0.2, MSLIP), j: 7 * jitOf(tt, 0.9), kb: 0.7, head: 0.1 }), 0.1],   // as mãos não aguentam
        [MSLIP, (tt) => hangSt(PB, tt, { one: true, p: 0, drop: 14, j: 8 * jitOf(tt, 0.9), head: 0.2 }), 0.08],
        [MFALL, (tt) => stumbleBack(700, { air: 70, kick: 40 }), 0.1],
        [MFALL + 0.25, (tt) => floorSit(MSIT, { lean: -0.8, head: 0.4 }), 0.15, easeIn],
        [8.8, (tt) => floorSit(MSIT, { lean: -0.15, head: 0.55 + 0.05 * Math.sin(tt * 3), hands: (y) => [[MSIT + 50, y - 150], [MSIT - 50, FLOOR - 14]] }), 0.5],   // tonta
        [TL2[0] + 0.1, (tt) => benchSt(MB, 1, { head: 0.3, lean: 0.25 }), 0.6],   // vai para o banco
        [CHEER, (tt) => bounceSt(900, 1, tt), 0.4],
      ], t);
    },
    dis: (t) => {
      if (t >= RESET) return walkSt(1600, 0, { face: -1 });
      return seqSt([
        [0, (tt) => walkSt(1600, 0, { face: -1 })],
        [DIN, (tt) => { const x = curve([[0, 1480], [DIN, 1480], [DCH, PB + 30, 'l'], [DUR, 0]], tt); return walkSt(x, phD(-x, 230), { face: -1 }); }, 0.05],
        [DCH, (tt) => { const r = 10 * Math.sin(TAU * tt / 0.25); return standSt(PB + 30, { face: -1, lean: 0.12, head: 0.1, hands: (y) => [[PB + 30 + 46 + r, y - 70], [PB + 30 + 40 - r, y - 64]] }); }, 0.2],   // passa magnésio
        [11.8, (tt) => jumpTo(tt, 11.8, DGRAB, [PB + 30, FLOOR], [PB, FLOOR - 20], -1, 60), 0.06],
        [DGRAB, (tt) => hangSt(PB, tt, { face: -1, p: 0.02, kb: 0.15, head: -0.15 + 0.03 * breathe(tt), j: 0.3 * jitOf(tt, 2.0) }), 0.15],   // imóvel, calma
        [DSLIP, (tt) => hangSt(PB, tt, { face: -1, one: true, p: 0, drop: 8, j: 5 * jitOf(tt, 1.2), head: 0.15 }), 0.08],   // a água: escorrega
        [DFALL, (tt) => stumbleBack(PB + 40, { face: -1, air: 70, kick: 40 }), 0.1],
        [DFALL + 0.25, (tt) => floorSit(DSIT, { face: -1, lean: -0.7, head: 0.25 }), 0.15, easeIn],
        [15.6, (tt) => floorSit(DSIT, { face: -1, lean: 0.1, head: 0.5, hands: (y) => [[DSIT + 55, y - 120], [DSIT - 50, FLOOR - 14]] }), 0.5],
        [TL3[0] + 0.1, (tt) => benchSt(DBX, -1, { head: 0.25, lean: 0.2 }), 0.6],   // vai para o banco
        [CHEER + 0.2, (tt) => clapSt(1010, -1, tt), 0.5],
      ], t);
    },
  };
  const statesAt = (w) => { const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](w); R[k] = rigP(S[k]); } return { S, R }; };
  const hipW = (k, w) => { const st = stateOf[k](w); return [st.x, st.hipY]; };

  // ---------- objetos: a garrafa do Ego e o saquinho de magnésio da Disciplina ----------
  const BOT0 = [372, FLOOR - 16], BOT1 = [300, FLOOR - 12], BAGG = [800, FLOOR - 12];
  function bottleAt(t, S) {   // {p, a, held}
    if (t >= RESET || t < TL2[0] + 0.3) return { p: BOT0, a: 0 };
    if (t < DGRAB - 0.05) { const h = rigW(S.ego).hF; return { p: [h[0], h[1] - 6], a: -2.2, held: true }; }
    if (t < EBOT) return { p: BOT0, a: 0 };
    if (t < SQ1 + 0.15) { const h = rigW(S.ego).hF; return { p: h, a: t >= SQ0 ? Math.atan2(PB - h[0], -(BARY - h[1])) : 0.3, held: true }; }
    const u = seg(t, SQ1 + 0.15, SQ1 + 0.55), h0 = [520, FLOOR - 200];
    return { p: [lerp(h0[0], BOT1[0], u), lerp(h0[1], BOT1[1], easeIn(u)) - 90 * Math.sin(Math.PI * u)], a: u >= 1 ? 1.57 : u * 8 };
  }
  function bagAt(t, S) {
    if (t >= RESET || t < DIN) return null;
    if (t < DFALL) { const h = rigW(S.dis).hip; return [h[0] + 22, h[1] + 6]; }   // preso no short dela
    if (t < SAVE) { const u = seg(t, DFALL, DFALL + 0.45), A = [PB + 40, BARY + 210]; return [lerp(A[0], BAGG[0], u), lerp(A[1], BAGG[1], easeIn(u)) - 60 * Math.sin(Math.PI * u)]; }
    if (t < CHALK + 0.15) { const h = rigW(S.obs).hF; return [h[0], h[1] + 8]; }
    const u = seg(t, CHALK + 0.15, CHALK + 0.45), A = [748, FLOOR - 220]; return [lerp(A[0], 760, u), lerp(A[1], FLOOR - 12, easeIn(u))];
  }

  // ---------- câmera: planos de 1–2 s, transições suaves; alguns seguem alguém (fol); os saltos de tempo são planos abertos ----------
  const F0 = { cx: 480, cy: FLOOR - 420, s: 1.45, r: -0.02, fx: 1 };   // capa: ela pendurada, o Ego sentado em cima
  const WIDE = (o) => Object.assign({ cx: 560, cy: FLOOR - 520, s: 0.72, r: 0, fx: 1 }, o);
  const fol = (k, o) => Object.assign({ s: 1.6, r: 0, fx: 1, fol: k, dx: 40, dy: -60 }, o);
  const SH = [
    [0.0, F0, 0],
    [GO, { cx: 455, cy: FLOOR - 450, s: 2.05, r: 0.04, fx: 1 }, 0.12],            // o pé na mão
    [0.72, { cx: 410, cy: FLOOR - 230, s: 1.55, r: -0.03, fx: 1 }, 0.22],          // ela no chão
    [1.4, { cx: 480, cy: FLOOR - 370, s: 1.15, r: 0.02, fx: 1 }, 0.2],             // pula de volta
    [1.9, { cx: 450, cy: FLOOR - 340, s: 1.75, r: -0.05, fx: 1 }, 0.1],            // ele quica: a barra chicoteia
    [2.25, { cx: 300, cy: FLOOR - 200, s: 1.5, r: 0.03, fx: 1 }, 0.2],             // ela cai longe
    [2.65, WIDE({ r: 0.01 }), 0.45],                                                // salto de tempo: o sol sobe
    [3.55, fol('mot', { s: 1.3, r: 0.02, dx: 150, dy: -120 }), 0.35],               // a Motivação chega correndo
    [4.2, { cx: 540, cy: FLOOR - 410, s: 1.2, r: 0.02, fx: 1 }, 0.3],              // os dois na barra
    [5.0, { cx: 650, cy: FLOOR - 470, s: 1.95, r: -0.03, fx: 1 }, 0.3],            // ela dispara
    [5.7, { cx: 430, cy: FLOOR - 470, s: 1.95, r: 0.03, fx: 1 }, 0.3],             // ele devagar
    [6.3, { cx: 660, cy: FLOOR - 280, s: 1.4, r: -0.02, fx: 1 }, 0.22],            // ela comemora antes da hora
    [7.2, { cx: 560, cy: FLOOR - 400, s: 1.2, r: 0.02, fx: 1 }, 0.3],              // ele continua; ela tenta voltar
    [7.9, { cx: 690, cy: FLOOR - 300, s: 1.65, r: 0.04, fx: 1 }, 0.2],             // as mãos não aguentam
    [8.55, { cx: 600, cy: FLOOR - 260, s: 1.35, r: -0.02, fx: 1 }, 0.35],          // ele se exibe
    [9.15, { cx: 150, cy: FLOOR - 140, s: 1.75, r: 0.03, fx: 1 }, 0.35],           // ela no canto, sem parar
    [9.65, WIDE({ r: -0.01 }), 0.4],                                                // salto de tempo: tarde
    [10.5, fol('dis', { s: 1.3, r: -0.02, dx: -150, dy: -120 }), 0.35],             // a Disciplina chega andando
    [11.25, { cx: 690, cy: FLOOR - 250, s: 1.95, r: 0.03, fx: 1 }, 0.3],           // magnésio
    [12.0, { cx: 540, cy: FLOOR - 410, s: 1.2, r: -0.02, fx: 1 }, 0.3],            // os dois pendurados
    [12.75, { cx: 430, cy: FLOOR - 450, s: 2.0, r: 0.04, fx: 1 }, 0.3],            // ele treme
    [13.3, { cx: 650, cy: FLOOR - 450, s: 1.85, r: -0.03, fx: 1 }, 0.3],           // ela nem se mexe
    [13.8, { cx: 520, cy: FLOOR - 330, s: 1.15, r: 0.02, fx: 1 }, 0.25],           // ele solta e pega a garrafa
    [14.2, { cx: 580, cy: FLOOR - 540, s: 1.75, r: -0.04, fx: 1 }, 0.2],           // água nas mãos dela
    [14.85, { cx: 700, cy: FLOOR - 270, s: 1.45, r: 0.03, fx: 1 }, 0.2],           // ela cai; o saquinho voa
    [15.55, { cx: 540, cy: FLOOR - 340, s: 1.25, r: -0.02, fx: 1 }, 0.35],         // ele sobe na barra
    [16.45, WIDE({ cy: FLOOR - 560 }), 0.45],                                       // salto de tempo: pôr do sol, noite
    [17.45, fol('obs', { s: 1.35, r: 0.02, dx: 150, dy: -130 }), 0.35],             // ela vem
    [18.2, { cx: 540, cy: FLOOR - 410, s: 1.3, r: 0.02, fx: 1 }, 0.3],             // o duelo
    [18.85, { cx: 650, cy: FLOOR - 460, s: 2.0, r: -0.03, fx: 1 }, 0.25],          // ela na frente
    [19.45, { cx: 540, cy: FLOOR - 360, s: 1.4, r: 0.04, fx: 1 }, 0.14],           // o chute
    [19.95, { cx: 650, cy: FLOOR - 470, s: 1.9, r: -0.04, fx: 1 }, 0.25],          // por uma mão
    [20.5, { cx: 610, cy: FLOOR - 470, s: 1.5, r: 0.02, fx: 1 }, 0.3],             // ele senta do lado, rindo
    [21.05, { cx: 680, cy: FLOOR - 220, s: 1.45, r: 0, fx: 1 }, 0.3],              // ela no chão, escuro
    [21.55, { cx: 760, cy: FLOOR - 300, s: 1.25, r: 0.02, fx: 1 }, 0.25],          // o poste pisca e acende
    [SM0, { cx: 790, cy: FLOOR - 40, s: 3.0, r: 0.05, fx: 1 }, 0.25],              // câmera lenta: o saquinho e a mão
    [22.3, { cx: 690, cy: FLOOR - 190, s: 2.6, r: -0.03, fx: 1 }, 0.18],           // o rosto
    [rt(CHALK) - 0.04, { cx: 700, cy: FLOOR - 300, s: 1.6, r: 0.02, fx: 1 }, 0.12],   // a nuvem de magnésio
    [rt(BOOM) - 0.06, { cx: 600, cy: FLOOR - 470, s: 1.05, r: -0.05, fx: 1 }, 0.14],  // por cima da barra; o Ego despenca
    [23.95, { cx: 480, cy: FLOOR - 160, s: 1.7, r: 0.03, fx: 1 }, 0.3],            // o Ego no chão
    [24.6, { cx: 640, cy: FLOOR - 560, s: 1.5, r: -0.02, fx: 1 }, 0.35],           // ela na barra, braços para cima
    [25.6, { cx: 980, cy: FLOOR - 240, s: 1.4, r: 0.02, fx: 1 }, 0.35],            // as outras comemoram
    [26.7, { cx: 600, cy: FLOOR - 640, s: 1.2, r: 0.02, fx: 1 }, 0.4],             // ela e a lua
    [28.0, { cx: 480, cy: FLOOR - 160, s: 1.7, r: 0, fx: 1 }, 0.45],               // o Ego tonto
    [29.2, { cx: 620, cy: FLOOR - 450, s: 0.95, r: 0, fx: 1 }, 0.45],
    [UP0, { cx: 620, cy: FLOOR + 20, s: 0.7, r: 0, fx: 1 }, 0.45],                 // durante o teclado: a praça inteira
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

  // ---------- cenário: a praça (céu do dia correndo, prédios ao fundo, árvores, a barra, o banco, o poste) ----------
  const HOR = FLOOR - 150;
  const BLDG = (() => { const r = mulberry32(31), o = []; let x = -1500; while (x < 2800) { const w = 140 + 220 * r(), h = 180 + 420 * r(); o.push([x, w, h, r()]); x += w + 10 + 30 * r(); } return o; })();
  const WINS = (() => { const r = mulberry32(37), o = []; for (const [x, w, h] of BLDG) for (let yy = HOR - h + 30; yy < HOR - 30; yy += 46) for (let xx = x + 18; xx < x + w - 24; xx += 38) if (r() < 0.35) o.push([xx, yy, r()]); return o; })();
  const CLOUDS = (() => { const r = mulberry32(41), o = []; for (let i = 0; i < 9; i++) o.push([3400 * r() - 1200, FLOOR - 900 - 500 * r(), 120 + 160 * r(), r()]); return o; })();
  const STARS = (() => { const r = mulberry32(43), o = []; for (let i = 0; i < 110; i++) o.push([4200 * r() - 1500, FLOOR - 2100 + 1700 * r(), r()]); return o; })();
  const TREES = [[-260, 230], [180, 170], [1350, 250]];
  function drawBG(c, t, S) {
    const d = dayK(t), A = ambOf(t), nt = nightOf(t), sun = sunOf(t), tl = inTL(t);
    const sky = c.createLinearGradient(0, FLOOR - 2200, 0, HOR); sky.addColorStop(0, rgb(keyed(SKYT, d))); sky.addColorStop(1, rgb(keyed(SKYB, d)));
    c.fillStyle = sky; c.fillRect(-1600, FLOOR - 2400, 4800, 2400 - (FLOOR - HOR) + 4);
    // estrelas e lua (noite)
    if (nt > 0.01) { for (const [x, y, r] of STARS) { c.globalAlpha = nt * (0.25 + 0.6 * r); disc(c, [x, y], 1.5 + 1.8 * r, '#f0efe8'); } c.globalAlpha = 1;
      const mp = [420, FLOOR - 1150]; c.save(); c.globalAlpha = nt; c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(mp[0], mp[1], 30, mp[0], mp[1], 320); g.addColorStop(0, 'rgba(230,230,224,0.22)'); g.addColorStop(1, 'rgba(230,230,224,0)'); c.fillStyle = g; c.fillRect(mp[0] - 330, mp[1] - 330, 660, 660); c.restore();
      c.globalAlpha = nt; disc(c, mp, 64, '#ecebe4'); disc(c, [mp[0] - 16, mp[1] + 10], 14, 'rgba(190,190,184,0.6)'); disc(c, [mp[0] + 20, mp[1] - 18], 9, 'rgba(190,190,184,0.6)'); c.globalAlpha = 1; }
    // o sol (com brilho; risca o céu nos saltos de tempo)
    if (sun.up > 0.01) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(sun.x, sun.y, 20, sun.x, sun.y, 520); g.addColorStop(0, `rgba(255,252,240,${(0.35 * sun.up).toFixed(3)})`); g.addColorStop(1, 'rgba(255,252,240,0)');
      c.fillStyle = g; c.fillRect(sun.x - 530, sun.y - 530, 1060, 1060); c.restore(); c.globalAlpha = sun.up; disc(c, [sun.x, sun.y], 70, '#fbfaf4'); c.globalAlpha = 1; }
    // nuvens: andam com a hora do dia (correm nos saltos de tempo)
    const cOff = -2600 * d, cK = mixC(keyed(SKYB, d), [250, 250, 248], 0.5 * (1 - nt));
    for (const [x0, y, r, k] of CLOUDS) { let x = ((x0 + cOff * (0.6 + 0.6 * k)) % 3400 + 3400) % 3400 - 1200;
      c.save(); c.globalAlpha = (0.55 - 0.35 * nt) * (0.6 + 0.4 * k); if (tl > 0.05) c.filter = `blur(${(6 * tl).toFixed(1)}px)`; c.fillStyle = rgb(cK);
      for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(x + (i - 2) * r * 0.55, y - Math.sin(i * 1.3) * r * 0.18, r * 0.5, r * 0.26, 0, 0, TAU); c.fill(); } c.restore(); }
    // prédios ao fundo e janelas acesas de noite
    const bk = mixC(mixC(keyed(SKYB, d), [30, 30, 34], 0.62), [10, 10, 12], nt * 0.6);
    c.fillStyle = rgb(bk); for (const [x, w, h] of BLDG) c.fillRect(x, HOR - h, w, h + 4);
    if (nt > 0.02) for (const [x, y, r] of WINS) { c.globalAlpha = nt * (r < 0.5 ? 0.8 : 0.3); c.fillStyle = '#d8d6cc'; c.fillRect(x, y, 16, 22); } c.globalAlpha = 1;
    // o chão da praça (lá atrás) e as árvores
    const back = c.createLinearGradient(0, HOR, 0, FLOOR); back.addColorStop(0, rgb(mixC([30, 30, 34], [92, 92, 96], A * (1 - 0.6 * nt)))); back.addColorStop(1, rgb(mixC([24, 24, 27], [104, 104, 106], A * (1 - 0.6 * nt))));
    c.fillStyle = back; c.fillRect(-1600, HOR, 4800, FLOOR - HOR);
    for (const [x, r] of TREES) { c.fillStyle = rgb(mixC([12, 12, 14], [54, 56, 58], A * (1 - 0.6 * nt))); c.fillRect(x - 14, HOR - 60, 28, 120); c.beginPath(); c.arc(x, HOR - 60 - r * 0.6, r, 0, TAU); c.fill(); c.beginPath(); c.arc(x - r * 0.6, HOR - 40 - r * 0.3, r * 0.7, 0, TAU); c.fill(); }
    // o chão da frente
    const fl = c.createLinearGradient(0, FLOOR - 6, 0, FLOOR + 700); fl.addColorStop(0, rgb(mixC([22, 22, 25], [124, 124, 124], A * (1 - 0.55 * nt)))); fl.addColorStop(0.35, rgb(mixC([14, 14, 16], [86, 86, 88], A * (1 - 0.55 * nt)))); fl.addColorStop(1, '#060607');
    c.fillStyle = fl; c.fillRect(-1600, FLOOR - 6, 4800, 1400);
    c.strokeStyle = 'rgba(0,0,0,0.16)'; c.lineWidth = 3; for (let x = -1600; x < 3200; x += 170) { c.beginPath(); c.moveTo(x, FLOOR); c.lineTo(x - (x - 540) * 0.6, FLOOR + 600); c.stroke(); }
    // sombras do sol no chão: giram com a hora do dia
    if (sun.up > 0.01) {
      const dir = Math.cos(sun.el) >= 0 ? 1 : -1, len = clamp(300 * Math.abs(Math.cos(sun.el)) / Math.max(0.18, Math.sin(sun.el)), 30, 1100);
      c.fillStyle = `rgba(0,0,0,${(0.22 * sun.up).toFixed(3)})`;
      const shadow = (x, h, w) => { const L = len * h / 300; c.beginPath(); c.moveTo(x - w, FLOOR + 4); c.lineTo(x + w, FLOOR + 4); c.lineTo(x + w + dir * L, FLOOR + 26); c.lineTo(x - w + dir * L, FLOOR + 26); c.closePath(); c.fill(); };
      shadow(BX0, 430, 8); shadow(BX1, 430, 8); shadow(1160, 700, 9);
      for (const k of KS) { const st = S[k]; if (st.x < -400 || st.x > 1500) continue; shadow(st.x, Math.max(80, FLOOR - st.hipY + 120), 18); }
    }
    drawBench(c, t); drawLampPost(c, t);
  }
  function drawBench(c, t) {
    const A = ambOf(t), L = clamp(A + 0.5 * lampOn(t)), col = rgb(mixC([22, 22, 25], [110, 108, 104], L)), dk = rgb(mixC([12, 12, 14], [70, 70, 70], L));
    c.fillStyle = OUT; c.fillRect(872, FLOOR - 108, 236, 22); c.fillRect(890, FLOOR - 100, 16, 100); c.fillRect(1074, FLOOR - 100, 16, 100); c.fillRect(1090, FLOOR - 200, 18, 110);
    c.fillStyle = col; c.fillRect(876, FLOOR - 104, 228, 14); c.fillStyle = dk; c.fillRect(893, FLOOR - 92, 10, 88); c.fillRect(1077, FLOOR - 92, 10, 88); c.fillStyle = col; c.fillRect(1093, FLOOR - 196, 12, 104);
  }
  function drawLampPost(c, t) {
    const A = ambOf(t), on = lampOn(t);
    c.strokeStyle = OUT; c.lineWidth = 22; c.beginPath(); c.moveTo(1160, FLOOR); c.lineTo(1160, FLOOR - 690); c.quadraticCurveTo(1160, FLOOR - 740, 1100, FLOOR - 740); c.lineTo(LAMPP[0] + 50, FLOOR - 740); c.stroke();
    c.strokeStyle = rgb(mixC([26, 26, 30], [120, 120, 124], A)); c.lineWidth = 12; c.stroke();
    c.fillStyle = OUT; c.beginPath(); c.moveTo(LAMPP[0] - 52, LAMPP[1]); c.lineTo(LAMPP[0] + 52, LAMPP[1]); c.lineTo(LAMPP[0] + 30, LAMPP[1] - 52); c.lineTo(LAMPP[0] - 30, LAMPP[1] - 52); c.closePath(); c.fill();
    c.fillStyle = rgb(mixC([40, 40, 44], [250, 248, 236], on)); c.fillRect(LAMPP[0] - 40, LAMPP[1] - 8, 80, 10);
  }
  function drawLampLight(c, t) {   // o cone de luz do poste (por cima de tudo, aditivo)
    const on = lampOn(t); if (on < 0.01) return;
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createLinearGradient(0, LAMPP[1], 0, FLOOR + 40); g.addColorStop(0, `rgba(246,244,232,${(0.3 * on).toFixed(3)})`); g.addColorStop(1, `rgba(246,244,232,${(0.1 * on).toFixed(3)})`);
    c.fillStyle = g; c.beginPath(); c.moveTo(LAMPP[0] - 40, LAMPP[1]); c.lineTo(LAMPP[0] + 40, LAMPP[1]); c.lineTo(LAMPP[0] + 300, FLOOR + 30); c.lineTo(LAMPP[0] - 300, FLOOR + 30); c.closePath(); c.fill();
    const p = c.createRadialGradient(LAMPP[0], FLOOR, 10, LAMPP[0], FLOOR, 330); p.addColorStop(0, `rgba(246,244,232,${(0.2 * on).toFixed(3)})`); p.addColorStop(1, 'rgba(246,244,232,0)'); c.fillStyle = p; c.fillRect(LAMPP[0] - 340, FLOOR - 340, 680, 420);
    c.restore();
  }
  function drawBar(c, t) {
    const A = ambOf(t), L = clamp(A + 0.4 * lampOn(t) * 0.5), s = sagAt(t), col = rgb(mixC([40, 40, 44], [176, 176, 180], L));
    for (const x of [BX0, BX1]) { strokePts(c, [[x, FLOOR], [x, BARY - 26]], 20, OUT); strokePts(c, [[x, FLOOR], [x, BARY - 26]], 11, col); }
    const P = [[BX0, BARY], [BMID, BARY + 2 * s], [BX1, BARY]];
    c.lineCap = 'round'; c.strokeStyle = OUT; c.lineWidth = 15; c.beginPath(); c.moveTo(P[0][0], P[0][1]); c.quadraticCurveTo(P[1][0], P[1][1], P[2][0], P[2][1]); c.stroke();
    c.strokeStyle = rgb(mixC([60, 60, 66], [226, 226, 230], L)); c.lineWidth = 7; c.stroke();
    if (t >= SQ0 + 0.1 && t < RESET) { const wet = 1 - 0.5 * nightOf(t); c.strokeStyle = `rgba(240,244,250,${(0.35 * wet).toFixed(3)})`; c.lineWidth = 3; c.beginPath(); c.moveTo(PB - 40, barY(PB - 40, t) - 3); c.lineTo(PB + 40, barY(PB + 40, t) - 3); c.stroke(); }   // a barra molhada
  }
  function drawBottle(c, t, S) {
    const { p, a } = bottleAt(t, S), L = ambOf(t);
    c.save(); c.translate(p[0], p[1]); c.rotate(a); c.fillStyle = OUT; c.fillRect(-11, -38, 22, 44); c.fillRect(-6, -48, 12, 12);
    c.fillStyle = rgb(mixC([40, 40, 44], [210, 214, 218], L)); c.fillRect(-7, -34, 14, 36); c.fillStyle = rgb(mixC([30, 30, 34], [150, 150, 156], L)); c.fillRect(-4, -45, 8, 9); c.restore();
  }
  function drawWater(c, t, S) {   // o jato de água da garrafa até as mãos dela, e as gotas
    if (t >= SQ0 && t < SQ1) { const h = rigW(S.ego).hF, tg = [PB, barY(PB, t) + 2], k = span(t, SQ0, SQ0 + 0.08, SQ1 - 0.1, SQ1);
      c.save(); c.globalAlpha = 0.85 * k; c.strokeStyle = 'rgba(236,240,246,1)'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(h[0], h[1]); c.quadraticCurveTo((h[0] + tg[0]) / 2, Math.min(h[1], tg[1]) - 90, tg[0], tg[1]); c.stroke(); c.restore();
      const r = mulberry32(Math.floor(t * 30)); for (let i = 0; i < 10; i++) disc(c, [tg[0] + 50 * (r() - 0.5), tg[1] + 60 * r()], 2 + 2 * r(), 'rgba(236,240,246,0.8)'); }
    if (t >= SQ0 + 0.1 && t < DFALL + 0.6) for (let i = 0; i < 6; i++) { const ph = ((t * 1.6 + i / 6) % 1), x = PB - 20 + 7 * i; disc(c, [x, barY(PB, t) + 10 + 200 * ph * ph], 3, `rgba(236,240,246,${(0.7 * (1 - ph)).toFixed(2)})`); }
  }
  function drawBag(c, t, S) {
    const p = bagAt(t, S); if (!p) return; const L = clamp(ambOf(t) + 0.6 * lampOn(t) * coneK(p[0])), glow = span(t, LAMP + 0.25, LAMP + 0.4, SAVE, SAVE + 0.3);
    if (glow > 0.01) { c.save(); c.globalAlpha = 0.5 * glow; c.filter = 'blur(12px)'; disc(c, p, 40, '#f6f4ec'); c.restore(); }
    c.fillStyle = OUT; c.beginPath(); c.ellipse(p[0], p[1] - 4, 21, 18, 0, 0, TAU); c.fill(); c.fillRect(p[0] - 13, p[1] - 30, 26, 12);
    c.fillStyle = rgb(mixC([60, 60, 64], [236, 234, 226], clamp(L + 0.4 * glow))); c.beginPath(); c.ellipse(p[0], p[1] - 4, 16, 13, 0, 0, TAU); c.fill(); c.fillRect(p[0] - 9, p[1] - 27, 18, 8);
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(p[0] - 8, p[1] - 21, 16, 4);   // o pó branco na boca do saquinho
  }
  function puff(c, t, ti, px, py, n, r0, seed, big) {   // nuvem de magnésio
    const d = t - ti; if (d < 0 || d > 1.3) return; const r = mulberry32(seed), fade = 1 - d / 1.3;
    c.save(); c.filter = 'blur(6px)';
    for (let i = 0; i < n; i++) { const a = TAU * r(), sp = (big ? 220 : 110) * (0.4 + 0.6 * r()), x = px + Math.cos(a) * sp * (1 - Math.exp(-d * 4)) / 2, y = py + Math.sin(a) * sp * 0.6 * (1 - Math.exp(-d * 4)) / 2 - 40 * d;
      c.globalAlpha = (big ? 0.55 : 0.4) * fade * (0.5 + 0.5 * r()); disc(c, [x, y], r0 * (0.5 + r()) * (1 + 1.4 * d), '#f6f5f0'); }
    c.restore();
  }
  const lightOf = (k, t, st) => clamp(0.18 + 0.82 * ambOf(t) + 0.5 * lampOn(t) * coneK(st.x));
  function drawChar(c, k, t, st, R) {
    c.save();
    if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, lightOf(k, t, st), o);
    c.restore();
  }
  function dust(c, t, ti, px, py, n, spd, seed) {   // poeira quando alguém cai
    const d = t - ti; if (d < 0 || d > 0.8) return;
    const r = mulberry32(seed), fade = 1 - d / 0.8;
    for (let i = 0; i < n; i++) { const vx = (r() - 0.5) * 2 * spd, vy = -spd * (0.3 + 0.7 * r()), x = px + vx * d, y = py + vy * d + 900 * d * d; if (y > FLOOR + 10) continue;
      c.globalAlpha = 0.8 * fade; disc(c, [x, y], 2 + 3 * r(), 'rgba(220,218,210,1)'); }
    c.globalAlpha = 1;
  }
  function drawWorld(c, t, C, M, S, R) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawBG(c, t, S);
    drawBottle(c, t, S);
    if (!(t >= SAVE && t < CHALK + 0.15)) drawBag(c, t, S);
    drawBar(c, t);
    for (const k of KS) drawChar(c, k, t, S[k], R[k]);
    if (t >= SAVE && t < CHALK + 0.15) drawBag(c, t, S);
    drawWater(c, t, S);
    puff(c, t, DCH + 0.15, PB + 74, FLOOR - 230, 16, 12, 51, false); puff(c, t, DCH + 0.45, PB + 74, FLOOR - 230, 12, 10, 52, false);
    puff(c, t, CHALK + 0.03, 746, FLOOR - 232, 34, 18, 53, true);
    if (pain(t) > 0.05) { const hp = rigW(S.obs).sh; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
    drawLampLight(c, t);
    if (t < RESET) {
      dust(c, t, OLAND0, 390, FLOOR - 10, 10, 200, 16); dust(c, t, OLAND, 250, FLOOR - 10, 12, 220, 17); dust(c, t, MFALL + 0.25, MSIT, FLOOR - 10, 10, 200, 18);
      dust(c, t, DFALL + 0.25, DSIT, FLOOR - 10, 10, 200, 19); dust(c, t, ODROP + 0.22, 690, FLOOR - 10, 12, 200, 20); dust(c, t, ELAND, 470, FLOOR - 10, 24, 380, 21);
      dust(c, t, BOOM, PB, BARY, 18, 320, 22);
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
    const tl = inTL(w); if (tl > 0.01) { c.fillStyle = `rgba(255,255,255,${(0.05 * tl).toFixed(3)})`; c.fillRect(0, 0, W, H); }   // salto de tempo: leve brilho
    const slow = span(t, SM0, SM0 + 0.08, SM1 - 0.05, SM1 + 0.05); if (slow > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.18 * slow).toFixed(3)})`; c.fillRect(0, 0, W, 150); c.fillRect(0, H - 150, W, 150); }   // faixas da câmera lenta
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const bo = blackout(t); if (bo > 0.005) { c.fillStyle = `rgba(0,0,0,${bo.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }

  // agenda de sons (tempo real)
  const R_ = (x) => +rt(x).toFixed(3);
  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), impacts: IMPACTS, boom: R_(BOOM), save: R_(SAVE), chalk: R_(CHALK),
    timelapse: [TL1, TL2, TL3], sunset: TL3, lamp: LAMP, lampFail: 16.9, rattles: SAGS.map(([t0, a]) => [t0 < SM0 ? t0 : R_(t0), a]),
    falls: [[OLAND0, 0.8], [OLAND, 1.0], [MFALL + 0.25, 0.9], [DFALL + 0.25, 0.9], [ODROP + 0.22, 0.9], [ELAND, 1.2]], stomp: GO, kick: KICK,
    grabs: [OGRAB, MGRAB, EGRAB, MREG + 0.2, DGRAB, EGRAB2, OGRAB2, EGRAB3, R_(PULL)], drops: [EDROP, EDROP2, EOFF, MCH], squirt: [SQ0, SQ1], bottle: [DGRAB - 0.15, EBOT, SQ1 + 0.5],
    chalkDis: [DCH + 0.15, DCH + 0.45], bagFall: DFALL + 0.4, slow: [SM0, SM1, SM2], quiet: [QUIET, R_(CHALK)], up0: UP0, dark: [DK0, END0],
    steps: [[MIN, 3.95, 0.19], [DIN, DCH, 0.32], [OIN, 17.95, 0.2]], claps: [CHEER + 0.6, 31.2, 0.8], cheerHop: [[MCH, MREG], [CHEER + 0.3, 31.2]],
    reps: [[REP0, MCH, 0.32, 0.6], [REP0, EDROP, 0.75, -0.3]],
    moans: [GO + 0.05, OTHROW + 0.05, 18.8, KICK + 0.1, ONE + 0.1, 20.6, ODROP + 0.1, R_(SAVE) + 0.02, R_(PULL) + 0.05], egoGrunts: [GO - 0.1, BOUNCE - 0.1, 13.2, SQ0, KICK - 0.1, EPER2],
    laughs: [GO + 0.3, BOUNCE + 0.2, SQ1 + 0.2, EPER2 + 0.15], ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
