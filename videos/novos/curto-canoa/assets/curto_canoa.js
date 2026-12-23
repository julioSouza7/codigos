// Formato curto (canoa): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · CANOA — DUPLA CONTRA DUPLA NO RIO, DE MADRUGADA (35 s, papéis invertidos) =================
  // Formato novo (23/12): time contra time. Uma corrida de canoa a dois, num rio com neblina antes do sol nascer:
  // EGO + MOTIVAÇÃO numa canoa (a raia de trás), OBSESSÃO + DISCIPLINA na outra (a raia da frente). Quem tocar o sino
  // do poste no meio do rio vence. Não é dia em capítulos, nem conflito dentro da cabeça, nem perseguição, nem assalto,
  // nem jogo de festa (os 5 anteriores). Sem música.
  //  - 0 s (capa): as duas canoas lado a lado, o remo do Ego prendendo o remo da Obsessão; os dois tremendo.
  //    0,3 s: ele solta e joga água na cara dela (flash); a canoa dele arranca. 1,9 s: ele bate o remo na proa da canoa
  //    dela e a canoa quase vira (2º golpe).
  //  - A Motivação rema como louca, a canoa deles dispara; ela fica de pé comemorando antes da hora, a canoa balança e
  //    para; a Disciplina, no mesmo ritmo de sempre, passa; a Motivação tenta voltar sem força e o Ego a joga na água.
  //  - O Ego, sozinho e leve, alcança a Disciplina, engancha o remo no dela e arranca (trapaça); ela tenta pegar e cai
  //    no rio. O remo dela fica boiando e a correnteza o leva.
  //  - Obsessão × Ego: a liderança vira (ela passa, ele empurra a canoa dela e volta à frente), ele quebra o remo dela
  //    com uma pancada, a canoa gira e prende numa pedra. Ela rema com o toco, com as mãos, e desaba. Ele provoca.
  //  - A SALVAÇÃO: o remo da Disciplina chega boiando com a correnteza e bate na canoa (câmera lenta + close no remo e no
  //    rosto); ela agarra, empurra a pedra e dispara. O Ego olha para trás, bate na pedra e capota. Ela toca o sino.
  //    As outras comemoram na margem; ele fica agarrado na canoa virada. No fim escurece e volta à capa (o loop).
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
    face: u < 0.5 ? (A.face || 1) : (B.face || 1), aim: u < 0.5 ? A.aim : B.aim, lane: u < 0.5 ? A.lane : B.lane, pad: u < 0.5 ? A.pad : B.pad, swim: u < 0.5 ? A.swim : B.swim });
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
  const nrm = (p) => { const l = Math.max(1e-6, Math.hypot(p[0], p[1])); return [p[0] / l, p[1] / l]; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const mul = (a, k) => [a[0] * k, a[1] * k];

  // ---------- o lugar: duas raias no rio; a margem do outro lado com pinheiros; o poste do sino ----------
  const YA = FLOOR - 130, YB = FLOOR, BANK = FLOOR - 330;   // raia de trás (Ego + Motivação), raia da frente (Obsessão + Disciplina), margem
  const LY = { A: YA, B: YB };
  const SST = -150, SBW = 130, PADL = 250, VC = 180;        // bancos (popa e proa), comprimento do remo, correnteza
  const ROCKA = 6372, ROCKB = 5625, BELLX = 6510, POSTX = 6440;

  // ---------- linha do tempo (tempo do mundo; a câmera lenta da salvação mexe só no relógio do mundo) ----------
  const GO1 = 0.3, HIT2 = 1.9, MFR0 = 2.9, MCELEB = 4.0, MPANIC = 5.6, MTOSS = 6.6, MSPL = 6.95;
  const DHOOK = 9.95, DYANK = 10.15, DFALL = 10.35, DSPL = 10.6, PLAND = 10.7;
  const OPASS = 12.1, ESHOVE = 13.2, CRACK = 14.6, PIECE = 15.1, ROCKHIT = 15.3, STUB0 = 15.5, HANDS0 = 16.8, ETURN = 16.0, ESIT = 17.4;
  const QUIET = 17.6, TOC = 18.9, LOOK = 18.95, GRIP = 19.3, PUSHOFF = 19.5, ELOOK = 20.6, CRASH = 21.2, EDIVE = 21.62, BELL = 21.75, OSTAND = 22.15;
  const RUN0 = 21.9, CHEER = 23.3;
  const UP0 = 31.4, DK0 = 33.15, RESET = 33.45, END0 = 33.5;
  // câmera lenta + arrancada (tempo real -> tempo do mundo): 0,7 s a 0,3x e depois 0,7 s a 1,7x (soma zero)
  const SM0 = 19.15, SM1 = 19.85, SM2 = 20.55;
  const wt = (r) => (r < SM0 || r >= SM2 ? r : r < SM1 ? SM0 + 0.3 * (r - SM0) : SM0 + 0.3 * (SM1 - SM0) + 1.7 * (r - SM1));
  const rt = (w) => { const w1 = SM0 + 0.3 * (SM1 - SM0); return w < SM0 || w >= SM2 ? w : w < w1 ? SM0 + (w - SM0) / 0.3 : SM1 + (w - w1) / 1.7; };
  const IMPACTS = [[GO1, 1.4], [0.55, 0.6], [HIT2, 1.3], [2.2, 0.6], [MCELEB, 0.6], [MTOSS, 0.9], [MSPL, 1.0], [DHOOK, 0.6], [DYANK, 1.0], [DSPL, 0.9],
    [OPASS, 1.0], [ESHOVE, 1.0], [CRACK, 1.3], [ROCKHIT, 1.1], [16.2, 0.5], [TOC, 0.7], [rt(GRIP), 1.6], [rt(PUSHOFF), 0.8], [CRASH, 1.2], [EDIVE, 0.9], [BELL, 1.5], [OSTAND, 0.5]];
  const jitOf = (t, ph) => Math.sin(TAU * 300 * t / DUR + ph) + 0.6 * Math.sin(TAU * 410 * t / DUR + 2 * ph);
  const pain = (t) => { if (t < GO1 || t >= RESET) return 0;   // branca na capa; o vermelho cresce a cada golpe e chega no máximo na salvação
    const up = 0.06 * smooth(seg(t, GO1, 0.7)) + 0.12 * smooth(seg(t, HIT2, 2.5)) + 0.08 * smooth(seg(t, 10.6, 12)) + 0.1 * smooth(seg(t, ESHOVE, ESHOVE + 0.4))
      + 0.15 * smooth(seg(t, CRACK, CRACK + 0.4)) + 0.12 * smooth(seg(t, ROCKHIT, 16.5)) + 0.37 * smooth(seg(t, QUIET, GRIP));
    return clamp(up * (1 - smooth(seg(t, 23.5, 29.5)))); };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));
  const blackout = (t) => 0.95 * smooth(seg(t, DK0, DK0 + 0.28)) * (1 - smooth(seg(t, END0 + 0.1, 34.35)));
  const capT = (t) => (t >= RESET ? t - DUR : t);   // relógio da capa (contínuo na emenda)
  const pk = (t, P) => TAU * capT(t) / P;            // fase da remada

  // ---------- as canoas ----------
  const XA = [[0.3, 709], [1.0, 960, 'o'], [HIT2, 1180], [MFR0, 1460], [MCELEB, 1900], [6.0, 2150, 'o'], [MTOSS, 2190], [7.0, 2220], [9.6, 3600], [DFALL, 3847],
    [11.5, 4200], [12.3, 4420], [13.2, 4800], [CRACK, 5250], [ETURN, 5600, 'o'], [ESIT, 5680], [ELOOK, 5950], [CRASH, 6070]];
  const XB = [[0.3, 649], [1.0, 760], [HIT2, 880], [2.5, 960], [MCELEB, 1460], [5.4, 1930], [6.0, 2130], [MTOSS, 2330], [7.0, 2460], [9.6, 3320], [DFALL, 3567], [DSPL, 3640],
    [11.5, 4050], [12.3, 4480], [ESHOVE, 4700], [CRACK, 5100], [ROCKHIT, 5300, 'o'], [PUSHOFF, 5300], [SM2, 5800, 'i'], [CRASH, 6250], [BELL, 6650], [22.5, 6880, 'o'], [24.5, 6960, 'o'], [27, 6990, 'o']];
  function boatOf(n, t) {
    const c = capT(t), bob = 3 * Math.sin(TAU * 20 * c / DUR + (n === 'A' ? 0 : 1.7));
    if (t < GO1 || t >= RESET) return { x: (n === 'A' ? 700 : 640) + 30 * c, y: LY[n] + bob, r: 0.006 * Math.sin(TAU * 20 * c / DUR + 0.5) };
    if (n === 'A') {
      let r = 0.006 * Math.sin(TAU * 20 * c / DUR + 0.5), x = curve(XA, t), y = YA + bob, flip = false;
      if (t >= MCELEB && t < 6.2) r += 0.07 * Math.sin((t - MCELEB) * 9) * (1 - smooth(seg(t, 5.4, 6.2)));   // a Motivação de pé: a canoa balança
      if (t >= MTOSS && t < 7.6) r += 0.06 * Math.exp(-(t - MTOSS) * 4) * Math.sin((t - MTOSS) * 16);
      if (t >= CRASH) {   // a proa bate na pedra: levanta, e a canoa capota
        const u = t - CRASH;
        if (t < EDIVE) { r = -0.5 * Math.sin(Math.PI * 0.5 * clamp(u / 0.25)) * (t < CRASH + 0.25 ? 1 : 1 - smooth(seg(t, CRASH + 0.25, EDIVE))); x = 6070 - 30 * smooth(seg(t, CRASH, EDIVE)); y = YA - 30 * Math.sin(Math.PI * clamp(u / (EDIVE - CRASH))); }
        else { flip = true; x = 6040 + 40 * smooth(seg(t, EDIVE, 26)); r = 0.03 * Math.sin(t * 2); y = YA + 6 + 4 * Math.sin(t * 2.3); }
      }
      return { x, y, r, flip };
    }
    let r = 0.006 * Math.sin(TAU * 20 * c / DUR + 0.5), x = curve(XB, t), y = YB + bob;
    if (t >= HIT2 && t < 3.4) { const u = t - HIT2; r += 0.13 * Math.exp(-u * 2.6) * Math.sin(u * 13); y += 26 * Math.exp(-u * 5) * Math.sin(u * 11 + 0.3); }   // quase vira
    if (t >= ESHOVE && t < 14) { const u = t - ESHOVE; r += 0.05 * Math.exp(-u * 4) * Math.sin(u * 14); }
    if (t >= CRACK && t < ROCKHIT + 1.2) { const u = t - CRACK; r += 0.05 * Math.sin(u * 7) * Math.exp(-u * 1.2); }
    if (t >= ROCKHIT && t < 17) { const u = t - ROCKHIT; r += 0.08 * Math.exp(-u * 4) * Math.sin(u * 15); }
    if (t >= TOC && t < 19.6) { const u = t - TOC; r += 0.02 * Math.exp(-u * 6) * Math.sin(u * 20); }
    return { x, y, r, flip: false };
  }
  const bw = (B, p) => { const c = Math.cos(B.r), s = Math.sin(B.r); return [B.x + p[0] * c - p[1] * s, B.y + p[0] * s + p[1] * c]; };

  // ---------- poses (coordenadas do mundo; face -1 espelha em torno de x) ----------
  const L0 = (x, o) => Object.assign({ prefF: 'down', prefB: 'down', face: 1 }, o);
  const lift = (st, dy) => { st.hipY += dy; st.hands = st.hands.map((h) => [h[0], h[1] + dy]); return st; };
  const air = (st) => { st.air = true; return st; };
  // sentado na canoa; o: { lean, head, ph (fase da remada), amp, aimT (mira o remo num ponto do mundo), hands(root local), pad }
  function seatSt(n, t, sx, o = {}) {
    const B = boatOf(n, t), ph = o.ph, a = o.amp ?? 1;
    const lean = (o.lean ?? 0.35) + (ph !== undefined ? 0.1 * Math.cos(ph) * a : 0) + (o.jit ? 0.03 * jitOf(t, o.jit) : 0);
    const hip = bw(B, [sx, -50]);
    const rootL = [sx + Math.sin(lean) * (D.torso - 12), -50 - Math.cos(lean) * (D.torso - 12)], root = bw(B, rootL);
    let hands;
    if (o.aimT) { const G = add(root, o.gOff || [0, -14]), d = nrm(sub(o.aimT, G)); hands = [add(G, mul(d, 88)), G]; }
    else if (ph !== undefined) { const l = [rootL[0] + 35 + 45 * Math.cos(ph) * a, rootL[1] + 15 + 42 * Math.sin(ph)], g = [l[0] + 2.5 - 32.5 * Math.cos(ph), l[1] - 88]; hands = [bw(B, l), bw(B, g)]; }
    else if (o.hands) hands = o.hands(rootL).map((p) => bw(B, p));
    else hands = [bw(B, [rootL[0] + 60, rootL[1] + 50]), bw(B, [rootL[0] + 45, rootL[1] + 58])];
    const st = L0(hip[0], { x: hip[0], hipY: hip[1], lean: lean + B.r, head: o.head ?? -0.1, legs: legsTo(hip, bw(B, [sx + 108, -8]), bw(B, [sx + 95, -4])), hands, lane: n, pad: o.pad === undefined ? 'full' : o.pad, aim: !!o.aimT });
    if (o.jit) st.head += 0.04 * jitOf(t, o.jit + 1);
    return st;
  }
  const paddle = (n, sx, P, o = {}) => (tt) => seatSt(n, tt, sx, Object.assign({ ph: pk(tt, P) + (o.off || 0) }, o));
  const standSt = (x, o = {}) => { const hip = [x, FLOOR - 160 + (o.dy || 0)]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.08, head: o.head ?? -0.05,
    legs: legsTo(hip, o.fF || [x + 22, FLOOR - 12], o.fB || [x - 30, FLOOR - 12]), hands: o.hands ? o.hands(hip[1]) : [[x + 22, hip[1] + 62], [x + 2, hip[1] + 64]], face: o.face || 1, pad: o.pad, lane: o.lane }); };
  // de pé dentro da canoa
  const boatStand = (n, t, sx, o = {}) => { const B = boatOf(n, t), x = bw(B, [sx, -8])[0], st = standSt(x, Object.assign({ lane: n }, o)); return lift(st, B.y - 8 - (FLOOR - 12)); };
  const onBank = (st) => { st.lane = 'bank'; return lift(st, BANK - FLOOR); };
  function swimSt(n, x, t, o = {}) {   // dentro d'água: só a cabeça e os braços aparecem
    const y = LY[n], hip = [x, y + 96 + 4 * Math.sin(t * 5 + x)], s = o.sp ?? 9;
    const hands = o.hands ? o.hands(y) : [[x + 62 + 22 * Math.sin(s * t), y - 46 + 30 * Math.cos(s * t)], [x - 48 + 20 * Math.sin(s * t + 2), y - 40 + 28 * Math.cos(s * t + 2)]];
    return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.12, head: o.head ?? -0.25, legs: legsTo(hip, [x + 40, hip[1] + 140], [x - 30, hip[1] + 132]), hands, lane: n, swim: true, face: o.face || 1 });
  }
  const stumbleBack = (x, o = {}) => { const hip = [x, FLOOR - 112]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? -0.42, head: -0.3, legs: legsTo(hip, [x + 55, FLOOR - 12 - (o.kick || 0)], [x - 62, FLOOR - 12]),
    hands: [[x + 40, hip[1] - 120], [x - 90, hip[1] - 60]], face: o.face || 1 }); };
  function flyTo(a, b, u, h, o = {}) {   // arremessado (de costas), de um ponto do quadril até outro
    const p = [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - h * Math.sin(Math.PI * u)], st = stumbleBack(p[0], { kick: 90, lean: lerp(-0.4, o.endLean ?? -1.2, u), face: o.face });
    lift(st, p[1] - st.hipY); st.lane = o.lane; return air(st);
  }
  function runSt(x, ph, o = {}) {
    const amp = o.amp ?? 1, s = Math.sin(ph), c = Math.cos(ph);
    const hipY = FLOOR - 150 - 9 * Math.abs(c) * amp;
    const fF = [x + 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, c) * amp], fB = [x - 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, -c) * amp];
    const lean0 = (o.lean ?? 0.32), ru = clamp((amp - 0.45) / 0.55);   // braços em pêndulo (19/12)
    const sw = armSwing(x, hipY, lean0, ph, { swing: 0.42 + 0.4 * ru, bend: 0.6 + 0.8 * ru, lift: 0.1 + 0.25 * ru });
    return L0(x, { prefF: 'back', prefB: 'back', x, hipY, lean: lean0, head: o.head ?? -0.15, legs: legsTo([x, hipY], fF, fB), hands: sw.hands, face: o.face || 1 });
  }
  const runX = (x, o = {}) => runSt(x, TAU * x / 260, o);
  const armsUp = (x, o = {}) => standSt(x, { face: o.face || 1, lean: o.lean ?? -0.04, head: o.head ?? -0.3, dy: o.dy || 0, pad: o.pad, hands: (y) => [[x + 34, y - 205 + (o.pump || 0)], [x - 6, y - 198 - (o.pump || 0)]] });
  const clapSt = (x, t) => { const k = Math.abs(Math.sin(TAU * t / 0.8)); return standSt(x, { lean: 0.05, head: -0.05, hands: (y) => [[x + 44, y - 62], [x + 44 - 26 * k, y - 60 + 18 * k]] }); };
  const bounceSt = (x, t) => { const b = hop(t); return standSt(x, { lean: 0.14, head: -0.08, dy: -10 * b, hands: (y) => [[x + 30, y - 200 + 8 * breathe(t)], [x + 6, y - 190]] }); };
  const toWorld = (st, p) => (st.face === -1 ? [2 * st.x - p[0], p[1]] : p);
  const rigW = (st) => { const R = rigP(st), f = (p) => toWorld(st, p);
    return { hip: f(R.hip), sh: f(R.sh), head: f(R.head), hF: f(R.armF[2]), hB: f(R.armB[2]) }; };
  const rootOf = (st) => [st.x + Math.sin(st.lean) * (D.torso - 12), st.hipY - Math.cos(st.lean) * (D.torso - 12)];
  // o remo de quem segura: da mão de trás (o cabo) passando pela da frente
  const padOf = (st) => { const r = rigW(st), d = nrm(sub(r.hF, r.hB)); return { g: r.hB, d }; };
  const shaftPt = (st, k = 0.55) => { const p = padOf(st); return add(p.g, mul(p.d, PADL * k)); };

  // ---------- personagens ----------
  const ego = (t) => {
    const capE = (tt) => { const O = obs(tt); return seatSt('A', tt, SST, { lean: 0.5, head: 0.1, aimT: shaftPt(O, 0.5), jit: 0.7, gOff: [-6, -20] }); };
    if (t >= RESET || t < GO1) return capE(t);
    return seqSt([
      [GO1, (tt) => { const O = obs(tt), a = shaftPt(O, 0.5), h = rigW(O).head, u = seg(tt, GO1, 0.55);   // solta e joga água na cara dela
        return seatSt('A', tt, SST, { lean: lerp(0.5, 0.15, u), head: -0.1, aimT: u < 0.5 ? P2(a, h, u * 2) : P2(h, add(h, [60, -260]), u * 2 - 1), gOff: [-6, -20] }); }, 0.05],
      [0.6, paddle('A', SST, 0.6, { amp: 1.15, lean: 0.45, head: -0.15 }), 0.15],   // arranca
      [1.6, (tt) => { const B = boatOf('B', tt); return seatSt('A', tt, SST, { lean: 0.05, head: -0.15, aimT: add(bw(B, [SBW + 50, -40]), [-40, -300]) }); }, 0.15],   // levanta o remo
      [HIT2 - 0.06, (tt) => { const B = boatOf('B', tt); return seatSt('A', tt, SST, { lean: 0.75, head: 0.15, aimT: bw(B, [SBW + 50, -36]) }); }, 0.06, easeIn],   // bate na proa dela
      [2.3, (tt) => seatSt('A', tt, SST, { lean: 0.2, head: -0.35 + 0.08 * Math.sin(tt * 14), hands: (r) => [[r[0] + 62, r[1] + 46], [r[0] + 44, r[1] + 54]] }), 0.2],   // ri
      [MFR0, paddle('A', SST, 0.7, { lean: 0.38 }), 0.2],
      [MCELEB, (tt) => seatSt('A', tt, SST, { lean: 0.15, head: -0.15, hands: (r) => [[r[0] + 62, r[1] + 46], [r[0] + 44, r[1] + 54]] }), 0.25],   // a canoa para
      [5.3, (tt) => seatSt('A', tt, SST, { lean: 0.3, head: 0.1, hands: (r) => [[r[0] + 62, r[1] + 46], [r[0] + 44, r[1] + 54]] }), 0.2],   // vê a outra canoa passar
      [5.7, paddle('A', SST, 0.55, { lean: 0.45 }), 0.15],
      [6.35, (tt) => { const M = mot(Math.min(tt, MTOSS - 0.01)); return seatSt('A', tt, SST, { lean: 0.7, head: -0.05, aimT: add(rootOf(M), [-10, 10]) }); }, 0.12],   // encosta o remo nas costas dela
      [MTOSS, (tt) => seatSt('A', tt, SST, { lean: 0.9, head: 0.05, aimT: add(rootOf(mot(MTOSS - 0.01)), [120, -40]) }), 0.08, easeOut],   // e empurra
      [7.0, paddle('A', SST, 0.42, { amp: 1.2, lean: 0.5, head: -0.2 }), 0.2],   // sozinho e leve, dispara
      [9.6, paddle('A', SST, 0.62, { lean: 0.4, head: -0.25 }), 0.2],
      [DHOOK - 0.12, (tt) => seatSt('A', tt, SST, { lean: 0.55, head: 0.1, aimT: shaftPt(dis(Math.min(tt, DYANK - 0.01)), 0.62) }), 0.12],   // engancha o remo no dela
      [DYANK, (tt) => { const u = seg(tt, DYANK, DYANK + 0.2), R = rootOf(seatSt('A', tt, SST)); return seatSt('A', tt, SST, { lean: lerp(0.55, -0.2, u), head: -0.3, aimT: P2(shaftPt(dis(DYANK - 0.01), 0.62), add(R, [-140, -160]), easeOut(u)) }); }, 0.04],   // arranca
      [DFALL, (tt) => seatSt('A', tt, SST, { lean: 0.1, head: -0.35 + 0.08 * Math.sin(tt * 14), hands: (r) => [[r[0] + 62, r[1] + 46], [r[0] + 44, r[1] + 54]] }), 0.2],   // ri
      [10.75, paddle('A', SST, 0.55, { amp: 1.1, lean: 0.45, head: -0.2 }), 0.2],
      [ESHOVE - 0.2, (tt) => { const B = boatOf('B', tt); return seatSt('A', tt, SST, { lean: 0.35, head: 0.1, aimT: bw(B, [SST + 110, -40]) }); }, 0.15],   // empurra a canoa dela
      [ESHOVE, (tt) => { const B = boatOf('B', tt); return seatSt('A', tt, SST, { lean: 0.75, head: 0.1, aimT: bw(B, [SST + 110, -40]) }); }, 0.1, easeOut],
      [13.5, paddle('A', SST, 0.55, { amp: 1.1, lean: 0.45, head: -0.2 }), 0.15],
      [14.25, (tt) => seatSt('A', tt, SST, { lean: -0.05, head: -0.2, aimT: add(shaftPt(obs(Math.min(tt, CRACK - 0.01)), 0.5), [-60, -330]) }), 0.2],   // levanta o remo
      [CRACK - 0.07, (tt) => seatSt('A', tt, SST, { lean: 0.7, head: 0.15, aimT: shaftPt(obs(CRACK - 0.01), 0.5) }), 0.07, easeIn],   // e quebra o dela
      [14.95, paddle('A', SST, 0.6, { lean: 0.4 }), 0.2],
      [ETURN, (tt) => { const st = boatStand('A', tt, SST, { face: -1, lean: -0.05, head: -0.3 + 0.08 * Math.sin(tt * 9), dy: -12 * hop(tt), pad: 'full',   // de pé, provoca
        hands: (y) => [[boatOf('A', tt).x + SST + 60, y - 222 - 14 * Math.sin(tt * 9)], [boatOf('A', tt).x + SST - 55, y - 212]] }); return st; }, 0.3],
      [ESIT, paddle('A', SST, 1.0, { amp: 0.7, lean: 0.25, head: -0.25 }), 0.35],   // rema devagar, se exibindo
      [ELOOK, (tt) => seatSt('A', tt, SST, { lean: -0.25, head: -0.55, hands: (r) => [[r[0] + 62, r[1] + 46], [r[0] + 44, r[1] + 54]] }), 0.15],   // olha para trás
      [20.85, paddle('A', SST, 0.35, { amp: 1.2, lean: 0.5, head: -0.45 }), 0.12],   // rema em pânico, olhando para trás
      [CRASH, (tt) => { const u = seg(tt, CRASH, EDIVE), a = seatSt('A', CRASH, SST); return flyTo([a.x, a.hipY], [6420, YA + 40], easeIn(u), 160, { lane: 'A', endLean: 1.6, face: 1 }); }, 0.04],   // voa por cima da proa
      [EDIVE, (tt) => swimSt('A', 6420, tt, { head: 0.1, sp: 12 }), 0.08],
      [22.3, (tt) => swimSt('A', 6420, tt, { head: -0.1, lean: 0.25, hands: (y) => [[6385, y - 30], [6400 + 10 * Math.sin(tt * 3), y - 34]] }), 0.4],   // agarrado na canoa virada
      [24.9, (tt) => swimSt('A', 6420, tt, { head: 0.25 + 0.1 * Math.sin(tt * 16) * span(tt, 25.0, 25.1, 25.6, 25.8), lean: 0.3, hands: (y) => [[6385, y - 30], [6378, y - 26]] }), 0.3],   // cospe água
      [27.5, (tt) => swimSt('A', 6420, tt, { head: -0.35, lean: 0.2, hands: (y) => [[6385, y - 30], [6378, y - 26]] }), 0.6],   // olha para ela
    ], t);
  };
  const obs = (t) => {
    const capO = (tt) => seatSt('B', tt, SST, { ph: 1.35, lean: 0.48, head: -0.15, jit: 1.3 });   // a capa: remo preso pelo dele, tremendo
    if (t >= RESET || t < GO1) return capO(t);
    return seqSt([
      [GO1, (tt) => seatSt('B', tt, SST, { lean: -0.15, head: -0.55 + 0.06 * Math.sin(tt * 20), hands: (r) => [[r[0] + 52, r[1] - 52], [r[0] + 40, r[1] - 38]], pad: 'full' }), 0.06, easeOut],   // a água na cara
      [0.9, paddle('B', SST, 0.7, { lean: 0.4, head: -0.15 }), 0.2],
      [HIT2, (tt) => { const k = Math.sin((tt - HIT2) * 13) * Math.exp(-(tt - HIT2) * 2.6);   // a canoa quase vira: segura nas bordas
        return seatSt('B', tt, SST, { lean: 0.2 + 0.35 * k, head: -0.3, hands: (r) => [[SST + 70, -36], [SST - 30, -34]] }); }, 0.06],
      [2.7, paddle('B', SST, 0.7, { lean: 0.4, head: -0.15 }), 0.25],
      [10.6, paddle('B', SST, 0.55, { amp: 1.1, lean: 0.46, head: -0.22, jit: 0.5 }), 0.2],   // sozinha: rema com tudo
      [ESHOVE, (tt) => seatSt('B', tt, SST, { lean: -0.1, head: -0.25, hands: (r) => [[r[0] + 62, r[1] + 46], [r[0] + 44, r[1] + 54]] }), 0.06],   // o empurrão
      [13.55, paddle('B', SST, 0.55, { amp: 1.1, lean: 0.46, head: -0.22, jit: 0.5 }), 0.15],
      [CRACK, (tt) => seatSt('B', tt, SST, { lean: -0.35, head: -0.4, pad: 'stub', hands: (r) => [[r[0] + 50, r[1] - 70], [r[0] + 30, r[1] - 20]] }), 0.05, easeOut],   // o remo quebra
      [ROCKHIT, (tt) => seatSt('B', tt, SST, { lean: 0.75, head: 0.1, pad: 'stub', hands: (r) => [[r[0] + 50, r[1] - 50], [r[0] + 30, r[1] - 10]] }), 0.06, easeOut],   // a pedra
      [STUB0, paddle('B', SST, 0.45, { amp: 0.8, lean: 0.5, head: -0.1, pad: 'stub' }), 0.2],   // rema com o toco
      [HANDS0, (tt) => { const ph = pk(tt, 0.5); return seatSt('B', tt, SST, { lean: 0.88, head: 0.2, pad: null, hands: (r) => [[SST + 95 + 32 * Math.cos(ph), -4 + 14 * Math.sin(ph)], [SST + 70 + 30 * Math.cos(ph + 0.6), 0 + 12 * Math.sin(ph + 0.6)]] }); }, 0.2],   // rema com as mãos
      [QUIET, (tt) => seatSt('B', tt, SST, { lean: 0.95, head: 0.45 + 0.04 * breathe(tt), pad: null, hands: (r) => [[SST + 62, -72], [SST + 50, -66]] }), 0.4],   // desaba
      [LOOK, (tt) => seatSt('B', tt, SST, { lean: 0.6, head: 0.55, pad: null, hands: (r) => [[SST + 62, -72], [SST + 50, -66]] }), 0.2],   // o toque na canoa: olha
      [19.15, (tt) => { const F = floatG(tt), st = seatSt('B', tt, SST, { lean: 0.85, head: 0.45, pad: null, hands: (r) => [[SST + 62, -72], [SST + 50, -66]] }); st.hands = [P2(st.hands[0], add(F.g, mul(F.d, 88)), smooth(seg(tt, 19.15, GRIP))), P2(st.hands[1], F.g, smooth(seg(tt, 19.2, GRIP)))]; return st; }, 0.12],   // estica as mãos
      [GRIP, (tt) => { const F = floatG(GRIP); return Object.assign(seatSt('B', tt, SST, { lean: 0.85, head: 0.3, pad: 'full' }), { hands: [add(F.g, mul(F.d, 88)), F.g] }); }, 0.06],   // agarra o remo da Disciplina
      [GRIP + 0.12, paddle('B', SST, 0.38, { amp: 1.2, lean: 0.5, head: -0.25 }), 0.2],   // empurra a pedra e dispara
      [21.5, (tt) => { const R = rootOf(seatSt('B', tt, SST, { lean: 0.1 })); return seatSt('B', tt, SST, { lean: 0.1, head: -0.5, gOff: [10, -20], aimT: P2(add(R, [200, 80]), [BELLX, FLOOR - 418], smooth(seg(tt, 21.5, BELL))) }); }, 0.1],   // toca o sino
      [OSTAND, (tt) => { const B = boatOf('B', tt), x = B.x + SST; return boatStand('B', tt, SST, { lean: -0.04, head: -0.3, pad: 'full', dy: 0, hands: (y) => [[x + 72, y - 214 + 10 * Math.sin(TAU * tt / 0.6) * span(tt, 22.4, 22.6, 24.5, 25)], [x - 44, y - 206]] }); }, 0.3],   // de pé, o remo no alto
      [26.0, (tt) => { const B = boatOf('B', tt), x = B.x + SST; return boatStand('B', tt, SST, { lean: 0.02, head: -0.1 + 0.03 * breathe(tt), pad: 'full', hands: (y) => [[x + 56, y - 40], [x + 40, y - 135]] }); }, 0.5],   // apoiada no remo
    ], t);
  };
  const mot = (t) => {
    const base = paddle('A', SBW, 0.85, { lean: 0.35, off: 1.1 });
    if (t >= RESET || t < MFR0) return base(t);
    return seqSt([
      [MFR0, base],
      [MFR0 + 0.01, paddle('A', SBW, 0.4, { amp: 1.2, lean: 0.5, head: -0.25 }), 0.2],   // rema como louca
      [MCELEB, (tt) => { const B = boatOf('A', tt), x = B.x + SBW; return boatStand('A', tt, SBW, { lean: -0.04, head: -0.3, pad: 'full', dy: 0,   // de pé, comemora antes da hora
        hands: (y) => [[x + 36, y - 230 + 22 * Math.sin(TAU * tt / 0.38)], [x - 20, y - 210 - 22 * Math.sin(TAU * tt / 0.38)]] }); }, 0.2],
      [MPANIC, paddle('A', SBW, 0.5, { amp: 0.55, lean: 0.65, head: 0.2 }), 0.25],   // tenta voltar, sem força
      [MTOSS, (tt) => { const a = mot(MTOSS - 0.01); return flyTo([a.x, a.hipY], [2420, YA + 40], easeOut(seg(tt, MTOSS, MSPL)), 120, { lane: 'A', endLean: 1.3 }); }, 0.04],   // o Ego a joga na água
      [MSPL, (tt) => swimSt('A', 2420 + 60 * (tt - MSPL), tt, { sp: 13 }), 0.06],
      [RUN0, (tt) => onBank(runX(curve([[RUN0, 5500], [CHEER, 6620, 'o']], tt), { lean: 0.5, amp: 1.05 })), 0.01],   // veio correndo pela margem
      [CHEER, (tt) => onBank(bounceSt(6620, tt)), 0.25],
    ], t);
  };
  const dis = (t) => {
    const base = paddle('B', SBW, 0.85, { amp: 0.9, lean: 0.3, head: -0.05, off: 2.2 });
    if (t >= RESET || t < HIT2) return base(t);
    return seqSt([
      [HIT2, base],
      [HIT2 + 0.01, (tt) => { const k = Math.sin((tt - HIT2) * 13) * Math.exp(-(tt - HIT2) * 2.6); return seatSt('B', tt, SBW, { lean: 0.25 - 0.3 * k, head: -0.1, hands: (r) => [[SBW + 70, -36], [SBW - 20, -34]] }); }, 0.06],
      [2.6, base, 0.3],   // volta ao ritmo de sempre
      [DHOOK, (tt) => seatSt('B', tt, SBW, { lean: 0.05 - 0.1 * Math.sin((tt - DHOOK) * 30), head: -0.2, hands: (r) => [[r[0] + 80, r[1] - 30], [r[0] + 40, r[1] - 110]] }), 0.12],   // segura o remo preso
      [DYANK, (tt) => seatSt('B', tt, SBW, { lean: -0.25, head: -0.5, pad: null, hands: (r) => [[r[0] - 40, r[1] - 100], [r[0] - 10, r[1] - 110]] }), 0.06],   // tenta pegar
      [DFALL, (tt) => { const a = dis(DFALL - 0.01); return flyTo([a.x, a.hipY], [3760, YB + 40], easeIn(seg(tt, DFALL, DSPL)), 50, { lane: 'B', endLean: -1.4 }); }, 0.05],   // cai no rio
      [DSPL, (tt) => swimSt('B', 3760 + 60 * (tt - DSPL), tt, { sp: 10, head: -0.3 }), 0.06],
      [RUN0, (tt) => onBank(runX(curve([[RUN0, 5380], [CHEER + 0.2, 6820, 'o']], tt), { lean: 0.35, amp: 0.85 })), 0.01],
      [CHEER + 0.2, (tt) => onBank(clapSt(6820, tt)), 0.25],
    ], t);
  };
  const stateOf = { ego, obs, mot, dis };

  // ---------- o remo da Disciplina (voa, boia, a correnteza traz) e o pedaço do remo quebrado ----------
  function floatG(t) {   // { g: ponta do cabo, d: direção } boiando
    const x = t < TOC ? 5168 - VC * (TOC - t) : 5168, bob = 3 * Math.sin(t * 5.5), a = 0.06 + 0.04 * Math.sin(t * 2.1) + (t >= TOC && t < TOC + 0.5 ? 0.12 * Math.exp(-(t - TOC) * 8) : 0);
    return { g: [x, YB - 6 + bob], d: [Math.cos(a), Math.sin(a)] };
  }
  function disPaddle(t) {   // null quando está na mão de alguém
    if (t >= RESET || t < DYANK || t >= GRIP) return null;
    if (t < PLAND) { const P = padOf(dis(DYANK - 0.01)), F = floatG(PLAND), u = seg(t, DYANK, PLAND);
      const g = [lerp(P.g[0], F.g[0], u), lerp(P.g[1], F.g[1], u) - 260 * Math.sin(Math.PI * u)], a = lerp(Math.atan2(P.d[1], P.d[0]), Math.atan2(F.d[1], F.d[0]) - TAU, u);
      return { g, d: [Math.cos(a), Math.sin(a)], fly: true }; }
    return floatG(t);
  }
  function piece(t) {   // o pedaço com a pá, depois da pancada
    if (t >= RESET || t < CRACK) return null;
    const P = padOf(obs(CRACK - 0.01)), g0 = add(P.g, mul(P.d, 110));
    if (t < PIECE) { const u = seg(t, CRACK, PIECE), a0 = Math.atan2(P.d[1], P.d[0]), a = a0 + 7 * u; const g = [g0[0] - 160 * u, lerp(g0[1], YB - 6, u) - 220 * Math.sin(Math.PI * u)]; return { g, d: [Math.cos(a), Math.sin(a)], fly: true }; }
    const x = g0[0] - 160 + VC * (t - PIECE) * 0.9; return { g: [x, YB - 6 + 3 * Math.sin(t * 5)], d: [Math.cos(0.04), Math.sin(0.04)] };
  }

  const statesAt = (w) => { const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](w); R[k] = rigP(S[k]); } return { S, R }; };

  // ---------- câmera: planos de 1–2 s, transições suaves; alguns seguem uma canoa (fol) ----------
  const F0 = { cx: 575, cy: FLOOR - 185, s: 1.65, r: -0.03, fx: 1 };   // capa: os dois remos presos, cara a cara
  const fol = (k, o) => Object.assign({ s: 1.4, r: 0, fx: 1, fol: k, dx: 0, dy: -100 }, o);
  const SH = [
    [0.0, F0, 0],
    [GO1, { cx: 590, cy: FLOOR - 200, s: 1.95, r: 0.04, fx: 1 }, 0.12],       // a água na cara
    [0.75, { cx: 880, cy: FLOOR - 170, s: 1.15, r: -0.02, fx: 1 }, 0.3],       // a canoa dele arranca
    [1.55, { cx: 1020, cy: FLOOR - 150, s: 1.45, r: 0.03, fx: 1 }, 0.25],      // a pancada na proa: quase vira
    [2.45, fol('A', { s: 1.2, dx: 60, dy: -180, r: -0.02 }), 0.35],            // a canoa do Ego na frente
    [3.0, fol('A', { s: 1.75, dx: 140, dy: -205, r: -0.03 }), 0.3],            // a Motivação rema como louca
    [3.95, fol('A', { s: 1.3, dx: 110, dy: -250, r: 0.03 }), 0.25],            // de pé, comemora antes da hora
    [4.9, { cx: 2060, cy: FLOOR - 190, s: 1.0, r: 0.0, fx: 1 }, 0.4],          // a Disciplina passa, no ritmo dela
    [5.9, fol('A', { s: 1.6, dx: 0, dy: -230, r: 0.02 }), 0.25],               // o Ego joga a Motivação na água
    [6.75, { cx: 2360, cy: FLOOR - 190, s: 1.3, r: 0.03, fx: 1 }, 0.2],        // o mergulho
    [7.3, fol('A', { s: 1.1, dx: -120, dy: -150, r: -0.02 }), 0.35],           // sozinho, alcança a outra canoa
    [8.6, fol('B', { s: 1.35, dx: 170, dy: -180, r: 0.0 }), 0.35],             // a Disciplina firme
    [9.7, fol('B', { s: 1.8, dx: 150, dy: -215, r: 0.03 }), 0.25],             // o remo enganchado
    [10.3, fol('B', { s: 1.2, dx: 120, dy: -140, r: -0.02 }), 0.2],            // ela cai; o remo voa
    [10.95, { cx: 3820, cy: FLOOR - 90, s: 1.7, r: 0.02, fx: 1 }, 0.3],        // o remo boiando, a Disciplina na água
    [11.55, fol('B', { s: 1.1, dx: 40, dy: -170, r: 0.0 }), 0.35],             // Obsessão × Ego
    [12.0, fol('B', { s: 1.7, dx: -120, dy: -200, r: -0.04 }), 0.25],          // ela passa
    [12.95, fol('B', { s: 1.45, dx: -60, dy: -215, r: 0.03 }), 0.2],           // ele empurra a canoa dela
    [14.15, fol('B', { s: 1.6, dx: 20, dy: -240, r: -0.02 }), 0.2],            // e quebra o remo
    [15.0, { cx: 5330, cy: FLOOR - 160, s: 1.2, r: -0.02, fx: 1 }, 0.25],      // a canoa gira e prende na pedra
    [15.8, { cx: 5190, cy: FLOOR - 160, s: 1.85, r: 0.03, fx: 1 }, 0.25],      // o toco, as mãos
    [16.4, { cx: 5370, cy: FLOOR - 240, s: 1.02, r: -0.02, fx: 1 }, 0.35],     // ele provoca de pé
    [17.45, { cx: 5110, cy: FLOOR - 140, s: 1.45, r: 0.02, fx: 1 }, 0.4],      // ela desaba; o remo vem boiando
    [18.45, { cx: 5180, cy: FLOOR - 110, s: 1.75, r: -0.02, fx: 1 }, 0.35],    // silêncio
    [SM0, { cx: 5250, cy: FLOOR - 40, s: 3.0, r: 0.05, fx: 1 }, 0.2],          // câmera lenta: a mão e o remo
    [19.52, { cx: 5205, cy: FLOOR - 205, s: 2.7, r: -0.03, fx: 1 }, 0.15],     // o rosto
    [SM1, fol('B', { s: 1.15, dx: 60, dy: -170, r: -0.04 }), 0.2],             // dispara
    [20.5, fol('B', { s: 0.95, dx: 330, dy: -190, r: 0.02 }), 0.3],            // o Ego olha para trás
    [21.05, { cx: 6280, cy: FLOOR - 210, s: 1.05, r: -0.02, fx: 1 }, 0.2],     // a pedra: ele capota
    [21.6, { cx: 6500, cy: FLOOR - 320, s: 1.55, r: 0.03, fx: 1 }, 0.15],      // o sino
    [22.35, { cx: 6740, cy: FLOOR - 240, s: 1.3, r: -0.02, fx: 1 }, 0.35],     // de pé com o remo no alto; as outras vêm correndo
    [23.6, { cx: 6720, cy: BANK - 110, s: 1.45, r: 0.02, fx: 1 }, 0.35],       // comemoram na margem
    [24.8, { cx: 6300, cy: FLOOR - 160, s: 1.75, r: 0.03, fx: 1 }, 0.4],       // o Ego agarrado na canoa virada
    [26.3, { cx: 6640, cy: FLOOR - 240, s: 0.85, r: 0.0, fx: 1 }, 0.45],       // aberto: todo mundo
    [28.2, { cx: 6790, cy: FLOOR - 240, s: 1.75, r: -0.02, fx: 1 }, 0.45],     // ela, apoiada no remo
    [29.8, { cx: 6600, cy: FLOOR - 220, s: 1.2, r: 0.02, fx: 1 }, 0.45],
    [UP0, { cx: 6640, cy: FLOOR + 30, s: 0.8, r: 0, fx: 1 }, 0.45],            // durante o teclado: a cena inteira
    [END0, F0, 0.75],
  ];
  const lerpCam = (A, B, e) => ({ cx: lerp(A.cx, B.cx, e), cy: lerp(A.cy, B.cy, e), s: Math.exp(lerp(Math.log(A.s), Math.log(B.s), e)), r: lerp(A.r, B.r, e), fx: 1 });
  function heldCam(i, t) {
    const [t0, F] = SH[i], t1 = i < SH.length - 1 ? SH[i + 1][0] : DUR, last = i === SH.length - 1, u = last ? 0 : (t - t0) / (t1 - t0);
    let cx = F.cx, cy = F.cy; if (F.fol) { const B = boatOf(F.fol, wt(t)); cx = B.x + F.dx; cy = LY[F.fol] + F.dy; }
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

  // ---------- cenário: o rio de madrugada, a neblina, os pinheiros na margem ----------
  const HILLS = (() => { const r = mulberry32(5150), P = []; for (let x = -3000; x < 6000; x += 140) P.push([x, 260 + 220 * r() + 120 * Math.sin(x / 900)]); return P; })();
  const PINES = (() => { const r = mulberry32(808), P = []; let x = -1500; while (x < 9500) { P.push([x, 160 + 230 * r(), 0.6 + 0.4 * r()]); x += 70 + 120 * r(); } return P; })();
  const STONES = (() => { const r = mulberry32(31), P = []; for (let x = -1400; x < 9500; x += 160 + 260 * r()) P.push([x, 18 + 26 * r(), r()]); return P; })();
  const STARS = (() => { const r = mulberry32(99), S = []; for (let i = 0; i < 50; i++) S.push([r() * 1080, r() * 700, r()]); return S; })();
  function drawSky(c, t, C) {   // céu antes do sol, morros ao fundo (paralaxe)
    c.setTransform(1, 0, 0, 1, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b0c10'); g.addColorStop(0.45, '#23252c'); g.addColorStop(0.75, '#3b3d44'); g.addColorStop(1, '#2a2c32'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (const [x, y, k] of STARS) { c.fillStyle = `rgba(230,230,225,${(0.12 + 0.3 * k * (0.7 + 0.3 * Math.sin(t * 3 + k * 9))).toFixed(3)})`; c.fillRect(x, y, 2, 2); }
    const P = { cx: C.cx * 0.25 + 1500, cy: FLOOR - 250 + (C.cy - (FLOOR - 250)) * 0.35, s: 1 + (C.s - 1) * 0.3, r: C.r * 0.5, fx: 1, ox: C.ox * 0.3, oy: C.oy * 0.3, sy: C.sy };
    const M = matOf(P); c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    const base = BANK + 40;
    c.save(); c.globalAlpha = 0.5; c.filter = 'blur(50px)'; disc(c, [2400, base - 160], 260, '#c9c8c2'); c.restore();   // o céu clareando atrás dos morros
    c.fillStyle = '#1e2026'; c.beginPath(); c.moveTo(HILLS[0][0], base + 400); for (const [x, h] of HILLS) c.lineTo(x, base - h); c.lineTo(HILLS[HILLS.length - 1][0], base + 400); c.closePath(); c.fill();
    c.fillStyle = 'rgba(150,152,158,0.12)'; c.fillRect(-4000, base - 140, 14000, 180);   // névoa
  }
  function drawBank(c, t) {   // a margem do outro lado (no mundo)
    for (const [x, h, k] of PINES) {   // pinheiros
      c.fillStyle = k > 0.8 ? '#16171b' : '#1a1b20'; c.beginPath(); c.moveTo(x, BANK - h); c.lineTo(x + 34 * k + 18, BANK + 6); c.lineTo(x - 34 * k - 18, BANK + 6); c.closePath(); c.fill();
    }
    c.fillStyle = 'rgba(160,162,168,0.10)'; c.fillRect(-2000, BANK - 120, 12000, 90);   // névoa entre as árvores
    c.fillStyle = OUT; c.fillRect(-2000, BANK - 8, 12000, 14); c.fillStyle = '#34353b'; c.fillRect(-2000, BANK - 4, 12000, 16);   // a beira
    c.fillStyle = '#26272c'; c.fillRect(-2000, BANK + 12, 12000, 20);
    for (const [x, h] of STONES) { c.fillStyle = OUT; c.beginPath(); c.ellipse(x, BANK + 10, h + 6, h * 0.6 + 5, 0, Math.PI, 0); c.fill(); c.fillStyle = '#3d3e45'; c.beginPath(); c.ellipse(x, BANK + 10, h, h * 0.6, 0, Math.PI, 0); c.fill(); }
  }
  const CT = (t) => capT(t);
  function drawFarWater(c, t) {   // o rio entre a margem e a raia de trás
    const g = c.createLinearGradient(0, BANK + 30, 0, YA); g.addColorStop(0, '#3a3d45'); g.addColorStop(1, '#2c3037'); c.fillStyle = g; c.fillRect(-2000, BANK + 30, 12000, YA - BANK + 10);
    const off = (VC * 0.7 * CT(t)) % 300;
    c.fillStyle = 'rgba(200,204,210,0.09)'; for (let y = BANK + 50; y < YA - 10; y += 26) for (let x = -2000 + off + ((y * 37) % 300); x < 10000; x += 300) c.fillRect(x, y, 70 + (y % 50), 3);
  }
  function drawStrip(c, n, t) {   // a água por cima de tudo o que está abaixo da superfície da raia
    const y0 = LY[n] + 2, g = c.createLinearGradient(0, y0, 0, y0 + 260);
    g.addColorStop(0, n === 'A' ? 'rgba(40,44,51,0.86)' : 'rgba(44,48,56,0.88)'); g.addColorStop(1, n === 'A' ? 'rgba(30,33,39,0.96)' : 'rgba(20,22,27,0.97)');
    c.fillStyle = g; c.fillRect(-2000, y0, 12000, 3000);
    const off = (VC * CT(t)) % 360;
    c.fillStyle = 'rgba(210,214,220,0.22)'; for (let x = -2000 + off; x < 10000; x += 360) c.fillRect(x, y0, 120, 3);   // a correnteza
    c.fillStyle = 'rgba(210,214,220,0.08)'; for (let y = y0 + 30; y < y0 + (n === 'A' ? 120 : 600); y += 34) for (let x = -2000 + off * (1 + (y % 3) * 0.1) + ((y * 53) % 360); x < 10000; x += 360) c.fillRect(x, y, 60 + (y % 40), 3);
  }
  const s2 = (c, pts, w, col) => { strokePts(c, pts, w + 8, OUT); strokePts(c, pts, w, col); };
  function hullPath(c, B) {   // casco da canoa em coordenadas da canoa
    c.beginPath(); c.moveTo(-292, -62); c.quadraticCurveTo(0, -30, 292, -62); c.quadraticCurveTo(250, 30, 0, 30); c.quadraticCurveTo(-250, 30, -292, -62); c.closePath();
  }
  function drawHull(c, n, t) {
    const B = boatOf(n, t), col = n === 'A' ? '#45464d' : '#5c5d64';
    c.save(); c.translate(B.x, B.y); c.rotate(B.r); if (B.flip) { c.translate(0, -18); c.scale(1, -1); }
    hullPath(c, B); c.lineWidth = 10; c.strokeStyle = OUT; c.stroke(); c.fillStyle = col; c.fill();
    c.strokeStyle = n === 'A' ? '#6a6b72' : '#83848b'; c.lineWidth = 7; c.beginPath(); c.moveTo(-286, -56); c.quadraticCurveTo(0, -24, 286, -56); c.stroke();   // a borda
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.moveTo(-250, -4); c.quadraticCurveTo(0, 12, 250, -4); c.lineTo(230, 20); c.quadraticCurveTo(0, 34, -230, 20); c.closePath(); c.fill();
    c.restore();
  }
  function drawPaddleAt(c, g, d, len, light, o = {}) {   // remo: cabo em g, direção d
    const col = rgb(mixC([60, 58, 54], [150, 142, 128], light)), e = add(g, mul(d, len));
    s2(c, [add(g, mul(d, -14)), e], 7, col);
    if (!o.stub) { const n = [-d[1], d[0]], a = add(g, mul(d, len - 86)), b = e;
      c.fillStyle = OUT; c.beginPath(); for (const [p, k] of [[a, 9], [add(a, mul(d, 20)), 19], [add(b, mul(d, -6)), 19], [b, 12]]) c.lineTo(p[0] + n[0] * (k + 4), p[1] + n[1] * (k + 4));
      for (const [p, k] of [[b, 12], [add(b, mul(d, -6)), 19], [add(a, mul(d, 20)), 19], [a, 9]]) c.lineTo(p[0] - n[0] * (k + 4), p[1] - n[1] * (k + 4)); c.closePath(); c.fill();
      c.fillStyle = col; c.beginPath(); for (const [p, k] of [[a, 9], [add(a, mul(d, 20)), 19], [add(b, mul(d, -6)), 19], [b, 12]]) c.lineTo(p[0] + n[0] * k, p[1] + n[1] * k);
      for (const [p, k] of [[b, 12], [add(b, mul(d, -6)), 19], [add(a, mul(d, 20)), 19], [a, 9]]) c.lineTo(p[0] - n[0] * k, p[1] - n[1] * k); c.closePath(); c.fill(); }
    else { const n = [-d[1], d[0]]; s2(c, [e, add(add(e, mul(d, 14)), mul(n, 6))], 4, col); s2(c, [e, add(add(e, mul(d, 10)), mul(n, -7))], 4, col); }   // a ponta lascada
  }
  const BSC = 0.68;
  const bankP = (st, p) => (st.lane === 'bank' ? [st.x + (p[0] - st.x) * BSC, BANK + (p[1] - BANK) * BSC] : p);
  const LIGHT = { A: 0.5, B: 0.62, bank: 0.42 };
  function drawPaddleOf(c, k, st) { if (!st.pad) return; const P = padOf(st); drawPaddleAt(c, P.g, P.d, st.pad === 'stub' ? 110 : PADL, LIGHT[st.lane] ?? 0.6, { stub: st.pad === 'stub' }); }
  function drawRock(c, x, y, w, h) {
    c.fillStyle = OUT; c.beginPath(); c.moveTo(x - w - 6, y + 30); c.lineTo(x - w * 0.6, y - h * 0.7 - 6); c.lineTo(x - w * 0.1, y - h - 6); c.lineTo(x + w * 0.6, y - h * 0.8 - 6); c.lineTo(x + w + 6, y + 30); c.closePath(); c.fill();
    c.fillStyle = '#33343a'; c.beginPath(); c.moveTo(x - w, y + 30); c.lineTo(x - w * 0.6, y - h * 0.7); c.lineTo(x - w * 0.1, y - h); c.lineTo(x + w * 0.6, y - h * 0.8); c.lineTo(x + w, y + 30); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.07)'; c.beginPath(); c.moveTo(x - w * 0.6, y - h * 0.7); c.lineTo(x - w * 0.1, y - h); c.lineTo(x, y - h * 0.4); c.closePath(); c.fill();
  }
  function drawFoam(c, x, y, w, t) { c.fillStyle = 'rgba(225,228,232,0.35)'; for (let i = 0; i < 5; i++) { const k = (t * 1.7 + i * 0.2) % 1; c.fillRect(x - w - 30 + k * 60 + i * 9, y + 2 - 4 * i % 9, 34 - 20 * k, 4); } }
  function bellAng(t) { return t >= BELL && t < RESET ? 0.6 * Math.exp(-(t - BELL) * 0.9) * Math.sin((t - BELL) * 7) : 0.02 * Math.sin(t * 1.3); }
  function drawPost(c, t) {   // o poste do sino, entre as raias
    s2(c, [[POSTX, FLOOR - 66], [POSTX, FLOOR - 492]], 16, '#4c4b4f'); s2(c, [[POSTX - 6, FLOOR - 470], [BELLX + 26, FLOOR - 470]], 10, '#4c4b4f');
    const a = bellAng(t); c.save(); c.translate(BELLX, FLOOR - 466); c.rotate(a);
    s2(c, [[0, 0], [0, 18]], 4, '#77777c');
    c.fillStyle = OUT; c.beginPath(); c.moveTo(-22, 18); c.lineTo(22, 18); c.lineTo(34, 66); c.lineTo(-34, 66); c.closePath(); c.fill();
    c.fillStyle = '#bdbbb2'; c.beginPath(); c.moveTo(-17, 22); c.lineTo(17, 22); c.lineTo(28, 61); c.lineTo(-28, 61); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(-10, 26, 6, 32);
    c.restore();
    const g = span(t, BELL - 0.02, BELL + 0.05, BELL + 0.4, BELL + 1.4); if (g > 0.01) { c.save(); c.globalAlpha = 0.55 * g; c.filter = 'blur(18px)'; disc(c, [BELLX, FLOOR - 420], 80, '#fffbe8'); c.restore(); }
    c.fillStyle = 'rgba(225,228,232,0.35)'; c.fillRect(POSTX - 30, FLOOR - 70, 60, 4);
  }
  // respingos: [t, x, y, n, força]
  const SPL = [[HIT2, 0, 0, 22, 1.0, 'hitB'], [MSPL, 2420, YA, 26, 1.0], [DSPL, 3760, YB, 26, 1.0], [PLAND, 3700, YB, 10, 0.5], [PIECE, 0, 0, 10, 0.5, 'piece'],
    [ROCKHIT, ROCKB - 30, YB, 14, 0.7], [CRASH, ROCKA - 10, YA, 18, 0.8], [EDIVE, 6420, YA, 30, 1.1], [GRIP, 5260, YB, 12, 0.6], [PUSHOFF, ROCKB - 30, YB, 14, 0.8], [TOC, 5300, YB, 8, 0.4]];
  function splashes(c, t, lane) {
    for (const [t0, x0, y0, n, f, kind] of SPL) { const u = t - t0; if (u < 0 || u > 1.1) continue; let x = x0, y = y0;
      if (kind === 'hitB') { const p = bw(boatOf('B', HIT2), [SBW + 50, -30]); x = p[0]; y = YB; } if (kind === 'piece') { const p = piece(PIECE); x = p.g[0] + 120; y = YB; }
      if ((y === YA ? 'A' : 'B') !== lane) continue;
      const r = mulberry32(Math.round(t0 * 100) + 7);
      for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.0, v = 700 * f * (0.5 + r()); const px = x + (r() - 0.5) * 90 + Math.cos(a) * v * u * 0.6, py = y - 4 + Math.sin(a) * v * u + 0.5 * 2600 * u * u;
        if (py > y + 6) continue; c.fillStyle = `rgba(214,220,228,${(0.8 * (1 - u)).toFixed(3)})`; c.beginPath(); c.arc(px, py, 6 * (0.6 + r()), 0, TAU); c.fill(); }
      if (u < 0.6) { c.fillStyle = `rgba(225,228,232,${(0.5 * (1 - u / 0.6)).toFixed(3)})`; c.fillRect(x - 70 - 80 * u, y - 2, 140 + 160 * u, 5); }
    }
  }
  function spray(c, t) {   // 0,3 s: a água que o Ego joga na cara dela
    const u = t - GO1; if (u < 0 || u > 0.6 || t >= RESET) return;
    const E = padOf(ego(GO1 + 0.08)), a = add(E.g, mul(E.d, PADL)), h = rigW(obs(GO1)).head, r = mulberry32(42);
    for (let i = 0; i < 34; i++) { const k = clamp(u * 3.2 - r() * 0.5), p = [lerp(a[0], h[0] + (r() - 0.5) * 90, k), lerp(a[1], h[1] + (r() - 0.5) * 70, k) - 40 * Math.sin(Math.PI * k) + 300 * Math.max(0, u - 0.3) ** 2];
      c.fillStyle = `rgba(220,226,232,${(0.85 * (1 - u / 0.6)).toFixed(3)})`; c.beginPath(); c.arc(p[0], p[1], 5 + 5 * r(), 0, TAU); c.fill(); }
  }
  function wakes(c, n, t) {   // espuma atrás da canoa quando ela anda rápido
    const B = boatOf(n, t), P = boatOf(n, t - 0.06); if (B.flip) return; const v = clamp((B.x - P.x) / 0.06 / 600);
    if (v < 0.08) return; c.fillStyle = `rgba(225,228,232,${(0.4 * v).toFixed(3)})`;
    for (let i = 0; i < 6; i++) { const k = ((t * 3 + i / 6) % 1); c.fillRect(B.x - 300 - 220 * k * v, B.y - 2 + (i % 2) * 3, 60 * (1 - k) + 10, 4); }
    c.fillRect(B.x + 260, B.y - 4, 40 * v + 8, 4);
  }
  function drawChar(c, k, t, st, R) {
    c.save();
    if (st.lane === 'bank') { c.translate(st.x, BANK); c.scale(BSC, BSC); c.translate(-st.x, -BANK); }   // na margem, mais longe: menores
    if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, LIGHT[st.lane] ?? 0.6, o);
    c.restore();
  }
  function drawWorld(c, t, C, M, S, R) {
    drawSky(c, t, C);
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawBank(c, t);
    for (const k of KS) if (S[k].lane === 'bank') drawChar(c, k, t, S[k], R[k]);
    drawFarWater(c, t);
    // raia de trás: Ego + Motivação
    drawRock(c, ROCKA, YA, 70, 64);
    for (const k of KS) if (S[k].lane === 'A') drawChar(c, k, t, S[k], R[k]);
    drawHull(c, 'A', t);
    for (const k of KS) if (S[k].lane === 'A' && !S[k].aim) drawPaddleOf(c, k, S[k]);
    drawStrip(c, 'A', t); wakes(c, 'A', t); drawFoam(c, ROCKA, YA, 70, t); splashes(c, t, 'A');
    for (const k of KS) if (S[k].lane === 'A' && S[k].aim) drawPaddleOf(c, k, S[k]);   // o remo do Ego mirando a outra canoa fica por cima da água de trás
    drawPost(c, t);
    // raia da frente: Obsessão + Disciplina
    drawRock(c, ROCKB, YB, 80, 58);
    for (const k of KS) if (S[k].lane === 'B' && !S[k].swim) drawChar(c, k, t, S[k], R[k]);
    drawHull(c, 'B', t);
    for (const k of KS) if (S[k].lane === 'B') drawPaddleOf(c, k, S[k]);
    for (const k of KS) if (S[k].lane === 'B' && S[k].swim) drawChar(c, k, t, S[k], R[k]);
    const DP = disPaddle(t); if (DP && DP.fly) drawPaddleAt(c, DP.g, DP.d, PADL, 0.62);
    const PC = piece(t); if (PC && PC.fly) drawPaddleAt(c, add(PC.g, mul(PC.d, -110)), PC.d, PADL, 0.62);
    drawStrip(c, 'B', t); wakes(c, 'B', t); drawFoam(c, ROCKB, YB, 80, t);
    if (DP && !DP.fly) drawPaddleAt(c, DP.g, DP.d, PADL, 0.62);
    if (PC && !PC.fly) { const al = 1 - smooth(seg(t, 16.4, 17.2)); if (al > 0.01) { c.save(); c.globalAlpha = al; drawPaddleAt(c, add(PC.g, mul(PC.d, -110)), PC.d, PADL, 0.55); c.restore(); } }   // o pedaço afunda
    const gl = span(t, LOOK - 0.1, LOOK + 0.05, GRIP, GRIP + 0.3); if (gl > 0.01 && DP) { const p = add(DP.g, mul(DP.d, 150)); c.save(); c.globalAlpha = 0.5 * gl; c.filter = 'blur(14px)'; disc(c, p, 70, '#fffbe8'); c.restore(); }   // um brilho no remo quando ela vê
    splashes(c, t, 'B'); spray(c, t);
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
    const L = KS.map((k) => { const pts = [R[k].head, R[k].armF[2], R[k].armB[2]].map((p) => bankP(S[k], toWorld(S[k], p))), hd = pts[0];
      const top = Math.min(hd[1] - 50, ...pts.slice(1).map((p) => p[1] - 18));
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
    let fl = 0; for (const [ti, a] of IMPACTS) if (a >= 1 && t >= ti) fl = Math.max(fl, (Math.abs(ti - rt(GRIP)) < 0.01 ? 0.55 : 0.16 * a) * Math.exp(-(t - ti) * 7));
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${Math.min(0.6, fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const slow = span(t, SM0, SM0 + 0.08, SM1 - 0.05, SM1 + 0.05); if (slow > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.18 * slow).toFixed(3)})`; c.fillRect(0, 0, W, 150); c.fillRect(0, H - 150, W, 150); }   // faixas da câmera lenta
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const bo = blackout(t); if (bo > 0.005) { c.fillStyle = `rgba(0,0,0,${bo.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }

  // agenda de sons (tempo real). strokes: [início, fim, período, ganho] (cada remada entra na água)
  const R_ = (x) => +rt(x).toFixed(3);
  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), impacts: IMPACTS,
    strokes: [[0.0, MFR0, 0.85, 0.05], [MFR0, MCELEB, 0.4, 0.07], [MPANIC, MTOSS, 0.5, 0.04], [0.0, DHOOK, 0.85, 0.05], [0.6, 1.6, 0.6, 0.07], [MFR0, MCELEB, 0.7, 0.05], [5.7, 6.35, 0.55, 0.05],
      [7.0, 9.6, 0.42, 0.07], [9.6, 9.83, 0.62, 0.05], [10.75, 13.0, 0.55, 0.07], [13.5, 14.25, 0.55, 0.07], [14.95, ETURN, 0.6, 0.05], [ESIT, ELOOK, 1.0, 0.04], [20.85, CRASH, 0.35, 0.07],
      [0.9, HIT2, 0.7, 0.05], [2.7, 10.6, 0.7, 0.05], [10.6, ESHOVE, 0.55, 0.07], [13.55, CRACK, 0.55, 0.07], [STUB0, HANDS0, 0.45, 0.03], [HANDS0, QUIET, 0.5, 0.03], [R_(GRIP + 0.12), 21.5, 0.38 / 1.0, 0.09]],
    flick: GO1, slam: HIT2, wobble: [MCELEB, 5.6], toss: MTOSS, hook: DHOOK, yank: DYANK, shove: ESHOVE, crack: CRACK, rockB: ROCKHIT, toc: TOC, crash: CRASH, bell: BELL,
    splashes: SPL.map((s) => [R_(s[0]), s[4]]), quiet: [QUIET, R_(GRIP)], grip: R_(GRIP), slow: [SM0, SM1, SM2], run: [RUN0, CHEER + 0.2], up0: UP0, dark: [DK0, END0],
    claps: [CHEER + 0.2, 31.2, 0.8], cheerHop: [[MCELEB, MPANIC], [CHEER, 31.2]],
    moans: [GO1 + 0.05, HIT2 + 0.1, ESHOVE + 0.05, CRACK + 0.05, ROCKHIT + 0.05, 16.9, QUIET + 0.1, 18.4, R_(GRIP) + 0.02],
    egoGrunts: [GO1, HIT2 - 0.05, MTOSS, DYANK, ESHOVE, CRACK - 0.03, 20.65, CRASH + 0.02], laughs: [2.35, DFALL + 0.05, 16.2, 16.9], spit: [25.05, 25.4],
    motYell: MCELEB + 0.05, ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
