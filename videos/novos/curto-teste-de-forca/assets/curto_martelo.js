// Formato curto (martelo): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · O MARTELO — TESTE DE FORÇA NA FEIRA ABANDONADA (35 s, papéis invertidos) =================
  // Formato novo (23/12): prova de força por tentativas, no ritmo das marteladas (bate, o disco sobe, cai, o outro bate).
  // Não é corrida de times, dia em capítulos, conflito dentro da cabeça, perseguição nem assalto. Um parque de diversões
  // abandonado à noite, com a roda-gigante apagada ao fundo; no meio, a torre do "teste de força": quem bate no pad faz o disco
  // subir pelo trilho, as lâmpadas da torre acendem até onde ele chega e, se ele chega no topo, o sino toca. Um pad só, um disco só:
  // de um lado batem os 3 com o martelo velho do parque; do outro lado o EGO, dono do sino, com o martelo dele.
  //  - 0 s (capa): a Obsessão com o martelo lá em cima, tremendo; o Ego do outro lado, com o martelo no ombro.
  //    0,28 s: ela bate (flash) e o disco sobe quase até o sino; 1,95 s: o Ego bate, o tranco do pad a derruba e o sino toca (2º golpe).
  //  - A Motivação pega o martelo, bate como louca, larga o martelo e comemora antes da hora com o disco ainda subindo: ele para
  //    embaixo do sino. O Ego bate e o sino toca. Ela tenta de novo, o martelo pesa demais e a leva de costas para o chão.
  //  - A Disciplina bate no mesmo ritmo, cada vez mais alto, e passa o Ego. Na batida que tocaria o sino, o Ego puxa o pad
  //    com o pé (trapaça): o martelo dela acerta o chão, ricocheteia e ela voa.
  //  - Obsessão × Ego: a liderança vira duas vezes (ela, ele, ela quase no sino). O Ego larga o martelo, arranca o dela
  //    (ela cai de cara), quebra o cabo no joelho e vai se exibir.
  //  - A SALVAÇÃO: a roda-gigante acende num estalo e ilumina uma marreta velha encostada nos pneus, do lado da mão dela;
  //    câmera lenta + close na mão na marreta e no rosto; ela se levanta apoiada na marreta e bate: o disco arranca o sino da torre,
  //    o tranco joga o Ego longe e o sino cai na cabeça dele. As outras comemoram. No fim escurece e volta à capa (o loop).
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
  // a pegada do martelo (coordenadas locais): g = ponta do cabo, a = ângulo (0 = para cima, π/2 = para a frente), mãos em g + h1 e g + h2
  const mixG = (A, B, u) => { if (!A || !B || A.k !== B.k) return u < 0.5 ? A : B;
    return { k: A.k, g: P2(A.g, B.g, u), a: lerp(A.a, B.a, u), h1: lerp(A.h1 || 0, B.h1 || 0, u), h2: lerp(A.h2 ?? 24, B.h2 ?? 24, u) }; };
  const mixP = (A, B, u) => ({ x: lerp(A.x, B.x, u), hipY: lerp(A.hipY, B.hipY, u), lean: lerp(A.lean, B.lean, u), head: lerp(A.head || 0, B.head || 0, u),
    legs: mixL(A.legs, B.legs, u), hands: [P2(A.hands[0], B.hands[0], u), P2(A.hands[1], B.hands[1], u)], prefF: u < 0.5 ? A.prefF : B.prefF, prefB: u < 0.5 ? A.prefB : B.prefB,
    face: u < 0.5 ? (A.face || 1) : (B.face || 1), dep: lerp(A.dep || 0, B.dep || 0, u), grip: mixG(A.grip, B.grip, u) });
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
  const GO = 0.28, E1 = 1.95, ODROP = 1.98, OSIT = 2.3;
  const MIN = 3.05, MPK = 3.55, MPICK = 3.7, MH = [4.3, 5.3], MDROP = 5.45, MSTOP = 7.0, MPK2 = 7.45, MPICK2 = 7.6, MFALL = 8.38, MSIT = 8.62;
  const E2 = 6.75, DIN = 9.6, DPK = 10.65, DPICK = 10.8, DH = [11.55, 13.85], E3 = 12.65, ESNK = 14.5, KICK0 = 15.45, DMISS = 15.65, DFLY = 15.67, DSIT = 15.95, KBACK = 16.3;
  const OWALK = 16.85, OPK = 17.35, OPICK = 17.5, OH = [18.15, 20.6], E4 = 19.35, EDROP = 21.05, GRAB = 21.7, YANK = 22.05, OLAND = 22.25, SNAP = 22.35, QUIET = 22.9;
  const LAMP = 23.15, SAVE = 23.55, MGRAB = 23.7, LIFT = 23.88, BOOM = 24.4, RINGB = 24.75, ELAND = 24.85, BONK = 26.0, CHEER = 25.4, RAISE = 25.05;
  const UP0 = 31.4, DK0 = 33.15, RESET = 33.45, END0 = 33.5;
  // câmera lenta + arrancada (tempo real -> tempo do mundo): 0,7 s a 0,3x e depois 0,7 s a 1,7x (soma zero, o resto do vídeo não muda)
  const SM0 = 23.45, SM1 = 24.15, SM2 = 24.85;
  const wt = (r) => (r < SM0 || r >= SM2 ? r : r < SM1 ? SM0 + 0.3 * (r - SM0) : SM0 + 0.3 * (SM1 - SM0) + 1.7 * (r - SM1));
  const rt = (w) => { const w1 = SM0 + 0.3 * (SM1 - SM0); return w < SM0 || w >= SM2 ? w : w < w1 ? SM0 + (w - SM0) / 0.3 : SM1 + (w - w1) / 1.7; };
  // as marteladas que mexem o disco: [tempo, força] (1 = toca o sino; > 1 arranca o sino)
  const STR = [[GO, 0.86], [E1, 1.0], [MH[0], 0.5], [MH[1], 0.93], [E2, 1.0], [DH[0], 0.62], [E3, 0.74], [DH[1], 0.9], [OH[0], 0.72], [E4, 0.82], [OH[1], 0.95], [BOOM, 1.3]];
  const trOf = (p) => (p > 1 ? 0.35 : 0.3 + 0.35 * p);
  const RINGS = STR.filter((s) => s[1] >= 1).map((s) => s[0] + trOf(s[1]));
  const IMPACTS = [[GO, 1.3], [E1, 1.1], [OSIT, 0.8], [RINGS[0], 0.5], [MH[0], 0.5], [MH[1], 0.8], [E2, 0.8], [RINGS[1], 0.5], [MSIT, 0.9],
    [DH[0], 0.5], [E3, 0.6], [DH[1], 0.7], [KICK0, 0.4], [DMISS, 1.1], [DSIT, 0.9], [OH[0], 0.6], [E4, 0.7], [OH[1], 0.8], [YANK, 0.7], [OLAND, 0.9], [SNAP, 1.0],
    [LAMP, 0.6], [rt(SAVE), 0.9], [rt(BOOM), 1.7], [rt(RINGB), 1.2], [rt(ELAND), 0.9], [BONK, 1.0]];
  const jitOf = (t, ph) => Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph);
  const pain = (t) => { if (t < GO || t >= RESET) return 0;   // branca na capa; o vermelho cresce a cada vez que o Ego ganha e chega no máximo na salvação
    const up = 0.08 * smooth(seg(t, GO, 0.9)) + 0.07 * smooth(seg(t, RINGS[0], 3.1)) + 0.15 * smooth(seg(t, 19.8, 20.4)) + 0.2 * smooth(seg(t, YANK, SNAP + 0.2)) + 0.5 * smooth(seg(t, SNAP + 0.2, SAVE));
    return clamp(up * (1 - smooth(seg(t, 26.0, 30.5)))); };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));
  const blackout = (t) => 0.95 * smooth(seg(t, DK0, DK0 + 0.28)) * (1 - smooth(seg(t, END0 + 0.1, 34.35)));
  const quietK = (t) => span(t, QUIET, QUIET + 0.4, SAVE, SAVE + 0.25);
  const parkOn = (t) => { if (t >= RESET || t < LAMP) return 0; const d = t - LAMP; return d < 0.32 ? (Math.sin(d * 80) > 0 ? 1 : 0.2) : 1; };   // a roda-gigante acende

  // ---------- a torre do teste de força ----------
  const PADX0 = 600, PADY = FLOOR - 34, TGY = PADY - 16, TX = 600, PY0 = FLOOR - 62, PY1 = FLOOR - 866, BELL0 = [TX, FLOOR - 902], NB = 14;
  const padX = (t) => (t >= RESET ? PADX0 : PADX0 + 90 * (smooth(seg(t, KICK0, KICK0 + 0.1)) - smooth(seg(t, KBACK, KBACK + 0.2))));
  function puckH(t) {
    if (t >= RESET) return 0; let s = null; for (const x of STR) if (t >= x[0]) s = x; if (!s) return 0;
    const [t0, p] = s, tr = trOf(p), pe = Math.min(1, p), d = t - t0;
    if (d < tr) { const u = d / tr; return pe * (1 - (1 - u) * (1 - u)); }
    const tf = p >= 1 ? 0.65 : tr, f = (d - tr) / tf; if (f < 1) return pe * (1 - f * f);
    const b = d - tr - tf; return b < 0.4 ? 0.025 * Math.abs(Math.sin(b * 16)) * (1 - b / 0.4) : 0;
  }
  function litLevel(t) {   // até onde as lâmpadas da torre acendem (o máximo da martelada atual) e o brilho delas
    if (t >= RESET) return [0, 0]; let s = null; for (const x of STR) if (t >= x[0]) s = x; if (!s) return [0, 0];
    const [t0, p] = s, tr = trOf(p), d = t - t0, tf = p >= 1 ? 0.65 : tr;
    const lev = d < tr ? puckH(t) : Math.min(1, p), fade = 1 - smooth(seg(d, tr + tf, tr + tf + 0.5));
    return [lev, fade];
  }
  const bellWob = (t) => { let w = 0; for (const r of RINGS.slice(0, 2)) { const d = t - r; if (d >= 0 && d < 1.5) w += 0.3 * Math.exp(-d * 3.5) * Math.sin(d * 28); } return w; };

  // ---------- os martelos ----------
  const HK = { park: { L: 210, hw: 50, hh: 30, col: [228, 226, 220] }, ego: { L: 220, hw: 56, hh: 34, col: [118, 118, 124] }, big: { L: 240, hw: 80, hh: 50, col: [196, 196, 192] },
    piece: { L: 100, hw: 50, hh: 30, col: [228, 226, 220] }, stick: { L: 110, hw: 0, hh: 0, col: [0, 0, 0] } };
  const SLEAN = 0.32, SDY = 32, AT = -0.7;
  function strikeOf(k) {   // o ângulo da batida e a distância do quadril até o ponto do pad onde a cabeça do martelo bate
    const R = 62 + HK[k].L, py = FLOOR - 160 + SDY - Math.cos(SLEAN) * 88, a = Math.acos(clamp((py - TGY) / R, -1, 1));
    return { a, d: Math.sin(SLEAN) * 88 + R * Math.sin(a) };
  }
  const SP = strikeOf('park'), SE = strikeOf('ego'), SB = strikeOf('big');
  const HX = PADX0 - 24 - SP.d, HXB = PADX0 - 24 - SB.d, EXR = PADX0 + 24 + SE.d;   // quem bate do lado esquerdo / o Ego do lado direito
  const arOf = (k) => (k === 'big' ? 2.3 : 2.5);   // descanso: a cabeça do martelo apoiada no chão na frente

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
    hands: o.hands ? o.hands(hip[1]) : [[x + 66, FLOOR - 104], [x + 34, FLOOR - 82]], face: o.face || 1, grip: o.grip || null }); };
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
  const tiredSt = (x, face, t) => standSt(x, { face, lean: 0.55, head: -0.35 + 0.05 * breathe(t), dy: 14, hands: (y) => [[x + 60, y + 52], [x + 44, y + 56]] });   // mãos nos joelhos
  const headHands = (x, face, o = {}) => standSt(x, { face, lean: o.lean ?? 0.02, head: o.head ?? -0.5, hands: (y) => [[x + 30, y - 168], [x - 10, y - 160]] });
  const benchSt = (x, face, o = {}) => { const hip = [x, FLOOR - 112]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.05, head: o.head ?? 0, legs: legsTo(hip, [x + 70, FLOOR - 12], [x + 52, FLOOR - 12]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 64, hip[1] - 6], [x + 50, hip[1] - 2]], face, prefF: 'back', prefB: 'back' }); };
  const phD = (d, stride = 240) => TAU * d / stride;
  const toWorld = (st, p) => (st.face === -1 ? [2 * st.x - p[0], p[1]] : p);
  const rigW = (st) => { const R = rigP(st), f = (p) => toWorld(st, p);
    return { hip: f(R.hip), sh: f(R.sh), head: f(R.head), hF: f(R.armF[2]), hB: f(R.armB[2]), knee: f(R.legF[1]), ank: f(R.legF[2]), ankB: f(R.legB[2]) }; };
  const shOf = (x, hipY, lean) => [x + Math.sin(lean) * 88, hipY - Math.cos(lean) * 88];   // a raiz dos braços (o ombro do rig)
  const gripHands = (G) => { const d = dirA(G.a), h1 = G.h1 || 0, h2 = G.h2 ?? 24; return [[G.g[0] + h1 * d[0], G.g[1] + h1 * d[1]], [G.g[0] + h2 * d[0], G.g[1] + h2 * d[1]]]; };

  // segurando o martelo pelo cabo com as duas mãos, o cabo no ângulo a (o swing inteiro sai daqui)
  function holdSt(x, face, a, o = {}) {
    const k = o.k || 'park', lean = o.lean ?? 0.1, hipY = FLOOR - 160 + (o.dy || 0), j = o.j || 0, aa = a + 0.025 * j;
    const P = shOf(x, hipY, lean), d = dirA(aa), G = { k, g: [P[0] + 62 * d[0] + 1.6 * j, P[1] + 62 * d[1] + 0.8 * j], a: aa, h1: 0, h2: 24 };
    return L0(x, { x, hipY, lean, head: o.head ?? -0.15, legs: legsTo([x, hipY], [x + 44, FLOOR - 12], [x - 48, FLOOR - 12]), hands: gripHands(G), face, grip: G });
  }
  function swingK(t, th, k, as, wu) {
    const ar = arOf(k), t0 = th - wu - 0.1; if (t < t0 || t > th + 0.8) return null;
    return { a: curve([[t0, ar], [th - 0.1, AT, 'o'], [th, as, 'i'], [th + 0.35, as], [th + 0.8, ar]], t),
      lean: curve([[t0, 0.1], [th - 0.1, -0.16], [th, SLEAN, 'i'], [th + 0.35, SLEAN], [th + 0.8, 0.1]], t),
      dy: curve([[t0, 0], [th - 0.1, -4], [th, SDY, 'i'], [th + 0.35, SDY], [th + 0.8, 0]], t) };
  }
  function swingSt(x, face, t, hits, k, as, o = {}) {
    const wu = o.wu ?? 0.55, j = o.j ? o.j(t) : 0;
    for (const th of hits) { const s = swingK(t, th, k, as, wu); if (s) return holdSt(x, face, s.a, { k, lean: s.lean, dy: s.dy, head: o.head ?? -0.25, j }); }
    return holdSt(x, face, arOf(k), { k, head: o.rest ? o.rest(t) : -0.5, j });
  }
  // martelo no ombro (a cabeça atrás, lá em cima)
  function carrySt(x, face, o = {}) {
    const st = o.base || standSt(x, { face, lean: o.lean ?? 0.04, head: o.head ?? -0.1, fF: o.fF, dy: o.dy }), P = shOf(st.x, st.hipY, st.lean);
    const G = { k: o.k || 'ego', g: [P[0] + 30, P[1] + 46], a: -0.85, h1: 0, h2: 22 };
    st.hands = gripHands(G); st.grip = G; st.prefF = 'down'; st.prefB = 'down'; if (o.head != null) st.head = o.head; return st;
  }
  // agachado pegando o martelo do chão: as mãos no cabo, onde ele está (Gw no mundo)
  function pickSt(x, face, Gw, aw, k, o = {}) {
    const hip = [x, FLOOR - (o.hy ?? 76)], g = loc(x, face, Gw), a = face === -1 ? -aw : aw, G = { k, g, a, h1: o.h1 || 0, h2: o.h2 ?? 24 };
    return L0(x, { x, hipY: hip[1], lean: o.lean ?? 1.1, head: o.head ?? -0.5, legs: legsTo(hip, [x + 60, FLOOR - 12], [x - 80, FLOOR - 16]), hands: gripHands(G), face, grip: G, prefF: 'back', prefB: 'back' });
  }
  const hamOfSt = (st) => (st && st.grip ? { k: st.grip.k, g: toWorld(st, st.grip.g), a: st.face === -1 ? -st.grip.a : st.grip.a } : null);

  // ---------- onde os martelos ficam no chão ----------
  const GP1 = { g: [300, FLOOR - 14], a: Math.PI / 2 };   // o martelo do parque largado (cabeça para o pad)
  const GP2 = { g: [250, FLOOR - 14], a: Math.PI / 2 };
  const GE = { g: [905, FLOOR - 14], a: Math.PI / 2 };    // o martelo do Ego largado
  const MLEAN = { g: [505, FLOOR - 14], a: -0.25 };       // a marreta velha encostada nos pneus (cabeça para cima)
  const PC1 = { g: [690, FLOOR - 14], a: Math.PI / 2 + 0.06 }, PC2 = { g: [150, FLOOR - 12], a: -Math.PI / 2 - 0.1 };   // os pedaços do cabo quebrado

  // ---------- personagens ----------
  const jO = (t) => 2.4 * jitOf(t, 1.3);
  const capaO = (t) => holdSt(HX, 1, AT, { lean: -0.16, dy: -4, head: -0.35, j: 2.6 * jitOf(t, 0.4) });
  const laugh = (t) => 0.28 + 0.08 * Math.sin(t * 14);
  const capaE = (t) => carrySt(EXR, -1, { head: 0.25 + 0.03 * breathe(t) });
  const egoSwing = (tt) => swingSt(EXR, -1, tt, [E1, E2, E3, E4], 'ego', SE.a, { rest: (q) => -0.45 });
  const kickSt = (t) => { const x = 740, fx = 2 * x - (padX(t) + 62); return carrySt(x, -1, { dy: 20, lean: -0.05, head: t > KICK0 ? laugh(t) : -0.05, fF: [fx, FLOOR - 12] }); };
  const stateOf = {
    obs: (t) => {
      if (t >= RESET) return capaO(t);
      return seqSt([
        [0, capaO],
        [0.16, (tt) => swingSt(HX, 1, tt, [GO], 'park', SP.a, { rest: (q) => -0.6, j: (q) => (q < 0.25 ? jO(q) : 0) }), 0.04],   // bate (o disco sobe quase até o sino)
        [ODROP, (tt) => stumbleBack(HX - 40, { air: 60, kick: 40 }), 0.1],   // o tranco do pad do Ego a derruba
        [OSIT, (tt) => floorSit(200, { lean: -0.8, head: 0.35 }), 0.12, easeIn],
        [3.0, (tt) => kneelSt(160, { head: -0.4 }), 0.3],
        [3.3, (tt) => { const x = curve([[0, 160], [3.3, 160], [3.85, -125, 'l'], [DUR, -125]], tt); return walkSt(x, phD(-x, 230), { face: -1 }); }, 0.15],
        [3.85, (tt) => tiredSt(-125, 1, tt), 0.3],   // espera de lado, sem fôlego
        [OWALK, (tt) => { const x = curve([[0, -125], [OWALK, -125], [OPK, 170, 'l'], [DUR, 170]], tt); return walkSt(x, phD(x, 230)); }, 0.2],
        [OPK, (tt) => pickSt(170, 1, GP2.g, GP2.a, 'park'), 0.15],   // pega o martelo do chão
        [OPICK + 0.05, (tt) => swingSt(HX, 1, tt, OH, 'park', SP.a, { rest: (q) => -0.6, j: (q) => 0.8 * jitOf(q, 0.7) }), 0.3],
        [GRAB, (tt) => holdSt(HX, 1, 1.3 + 0.08 * Math.sin(tt * 18), { lean: -0.22, head: -0.1, j: 3 * jitOf(tt, 0.9) }), 0.12],   // o Ego agarra o martelo: cabo de guerra
        [YANK, (tt) => proneSt(330, { head: 0.15 }), 0.2, easeIn],   // ele arranca: ela cai de cara
        [OLAND + 0.2, (tt) => proneSt(330, { head: 0.2 + 0.04 * breathe(tt) }), 0.4],
        [LAMP + 0.1, (tt) => proneSt(330, { head: -0.45, reach: -8 }), 0.25],   // a roda-gigante acende: ela levanta a cabeça e vê a marreta
        [SAVE - 0.08, (tt) => proneSt(330, { head: -0.55, reach: 15, lift: 18 }), 0.08],   // agarra a marreta
        [MGRAB - 0.08, (tt) => kneelSt(385, { lean: 0.4, head: -0.45, grip: { k: 'big', g: MLEAN.g, a: MLEAN.a, h1: 62, h2: 92 }, hands: () => gripHands({ g: MLEAN.g, a: MLEAN.a, h1: 62, h2: 92 }) }), 0.08],   // se levanta apoiada nela
        [LIFT, (tt) => holdSt(HXB, 1, arOf('big'), { k: 'big', head: -0.3 }), 0.1],
        [LIFT + 0.1, (tt) => swingSt(HXB, 1, tt, [BOOM], 'big', SB.a, { wu: 0.32, head: -0.2 }), 0.02],   // a martelada
        [RAISE, (tt) => holdSt(HXB, 1, -0.08 + 0.06 * Math.sin(TAU * tt / 0.5), { k: 'big', lean: -0.05, head: -0.35, dy: -8 * hop(tt) }), 0.3],   // a marreta lá em cima
        [28.4, (tt) => carrySt(HXB, 1, { k: 'big', head: -0.15 + 0.03 * breathe(tt) }), 0.5],
      ], t);
    },
    ego: (t) => {
      if (t >= RESET) return capaE(t);
      return seqSt([
        [0, capaE],
        [1.2, egoSwing, 0.2],   // bate: o sino toca
        [2.75, (tt) => carrySt(EXR, -1, { head: laugh(tt) }), 0.3],   // ri
        [5.9, egoSwing, 0.25],
        [7.55, (tt) => carrySt(EXR, -1, { head: laugh(tt) }), 0.3],
        [11.85, egoSwing, 0.3],
        [13.5, (tt) => carrySt(EXR, -1, { head: -0.35 }), 0.3],   // preocupado: ela passou
        [ESNK, (tt) => { const x = curve([[0, EXR], [ESNK, EXR], [14.95, 740, 'l'], [DUR, 740]], tt); return carrySt(x, -1, { base: walkSt(x, phD(-x, 200), { face: -1 }) }); }, 0.15],
        [14.95, kickSt, 0.25],   // o pé no pad
        [16.5, (tt) => { const x = curve([[0, 740], [16.5, 740], [16.95, EXR, 'l'], [DUR, EXR]], tt); return carrySt(x, -1, { base: walkSt(x, phD(x, 200), { face: 1 }) }); }, 0.15],
        [16.95, (tt) => carrySt(EXR, -1, { head: laugh(tt) }), 0.2],
        [18.6, egoSwing, 0.25],
        [20.3, (tt) => carrySt(EXR, -1, { head: 0.1 }), 0.3],
        [EDROP, (tt) => standSt(EXR, { face: -1, lean: 0.2, head: 0.1 }), 0.12],   // larga o martelo dele
        [21.15, (tt) => { const x = curve([[0, EXR], [21.15, EXR], [21.62, 610, 'l'], [DUR, 610]], tt); return runSt(x, phD(-x, 260), { face: -1, lean: 0.3 }); }, 0.1],
        [21.62, (tt) => { const pw = hamOfSt(stateOf.obs(tt)), d = dirA(pw.a), L = HK.park.L, x = 610;   // agarra o martelo dela perto da cabeça
          const q1 = [pw.g[0] + (L - 20) * d[0], pw.g[1] + (L - 20) * d[1]], q2 = [pw.g[0] + (L - 45) * d[0], pw.g[1] + (L - 45) * d[1]];
          return standSt(x, { face: -1, lean: 0.15, head: -0.1, dy: 12, hands: () => [loc(x, -1, q1), loc(x, -1, q2)] }); }, 0.08],
        [YANK, (tt) => { const x = 600, hip = FLOOR - 160; return L0(x, { x, hipY: hip, lean: -0.25, head: 0.1, legs: legsTo([x, hip], [x + 30, FLOOR - 12], [x - 60, FLOOR - 12]),
          grip: { k: 'park', g: [x + 200, hip - 70], a: -Math.PI / 2, h1: 170, h2: 140 }, hands: gripHands({ g: [x + 200, hip - 70], a: -Math.PI / 2, h1: 170, h2: 140 }), face: -1 }); }, 0.08],   // arranca
        [22.13, (tt) => { const x = 600, hip = FLOOR - 160, G = { k: 'park', g: [x - 50, hip - 150], a: Math.PI / 2, h1: 30, h2: 130 };   // levanta o martelo deitado e o joelho
          return L0(x, { x, hipY: hip, lean: -0.05, head: -0.25, legs: legsTo([x, hip], [x + 70, hip + 95], [x - 20, FLOOR - 12]), grip: G, hands: gripHands(G), face: -1 }); }, 0.12],
        [SNAP - 0.06, (tt) => { const x = 600, hip = FLOOR - 160, G = { k: 'park', g: [x - 50, hip - 2], a: Math.PI / 2, h1: 30, h2: 130 };   // quebra no joelho
          return L0(x, { x, hipY: hip, lean: 0.12, head: 0.1, legs: legsTo([x, hip], [x + 70, hip + 100], [x - 20, FLOOR - 12]), grip: G, hands: gripHands(G), face: -1 }); }, 0.06, easeIn],
        [SNAP + 0.04, (tt) => standSt(600, { face: -1, lean: -0.05, head: 0.3, hands: (y) => [[680, y - 160], [520, y - 150]] }), 0.12],   // joga os pedaços
        [22.55, (tt) => { const x = curve([[0, 600], [22.55, 600], [22.9, 720, 'l'], [DUR, 720]], tt); return walkSt(x, phD(x, 230)); }, 0.15],
        [22.9, (tt) => flexSt(720, -1, tt, { head: tt < LAMP ? laugh(tt) : -0.2 }), 0.2],   // se exibe
        [BOOM + 0.04, (tt) => { const u = seg(tt, BOOM + 0.04, ELAND), x = lerp(740, 930, u); return lift(stumbleBack(x, { face: -1, air: 0, kick: 50 }), -150 * Math.sin(Math.PI * u)); }, 0.06],   // o tranco o joga longe
        [ELAND, (tt) => floorSit(930, { face: -1, lean: -0.6, head: 0.3 }), 0.1, easeIn],
        [ELAND + 0.4, (tt) => floorSit(930, { face: -1, lean: -0.15, head: -0.45 }), 0.4],   // olha para cima: o sino vem
        [BONK, (tt) => floorSit(930, { face: -1, lean: -0.75, head: 0.5 }), 0.06, easeOut],   // o sino na cabeça
        [BONK + 0.4, (tt) => floorSit(930, { face: -1, lean: 0.25, head: 0.7 + 0.06 * Math.sin(tt * 3), hands: () => [[964, FLOOR - 172], [944, FLOOR - 164]] }), 0.5],   // tonto
      ], t);
    },
    mot: (t) => {
      if (t >= RESET) return runSt(-700, 0);
      return seqSt([
        [0, (tt) => runSt(-700, 0)],
        [MIN, (tt) => { const x = curve([[0, -560], [MIN, -560], [MPK, 220, 'l'], [DUR, 0]], tt); return runSt(x, phD(x, 270), { lean: 0.42 }); }, 0.05],
        [MPK, (tt) => pickSt(220, 1, GP1.g, GP1.a, 'park'), 0.15],
        [3.8, (tt) => swingSt(HX, 1, tt, MH, 'park', SP.a, { wu: 0.38, rest: (q) => -0.6, j: (q) => 1.5 * jitOf(q, 0.3) }), 0.25],   // bate como louca
        [MDROP, (tt) => armsUp(HX, 1, { dy: -18 * hop(tt), pump: 26 * Math.sin(TAU * tt / 0.4) }), 0.15],   // larga o martelo e comemora antes da hora
        [MSTOP, (tt) => headHands(HX, 1, { head: -0.6 }), 0.2],   // o sino toca para o Ego
        [MPK2, (tt) => pickSt(220, 1, GP1.g, GP1.a, 'park'), 0.15],
        [7.7, (tt) => { const a = curve([[7.7, 2.5], [7.9, 2.5], [8.32, -0.25, 'o']], tt), l = curve([[7.7, 0.1], [7.9, 0.1], [8.32, -0.35]], tt);   // tenta de novo: o martelo pesa
          return holdSt(HX, 1, a, { lean: l, head: -0.2, j: (2 + 5 * seg(tt, 7.9, 8.3)) * jitOf(tt, 0.9) }); }, 0.2],
        [MFALL, (tt) => stumbleBack(250, { air: 50, kick: 50 }), 0.1],   // e a leva de costas
        [MSIT, (tt) => floorSit(150, { lean: -0.8, head: 0.4 }), 0.12, easeIn],
        [9.2, (tt) => floorSit(150, { lean: -0.15, head: 0.55 + 0.05 * Math.sin(tt * 3), hands: (y) => [[200, y - 150], [100, FLOOR - 14]] }), 0.5],   // tonta
        [9.95, (tt) => { const x = curve([[0, 150], [9.95, 150], [10.45, 10, 'l'], [DUR, 10]], tt); return walkSt(x, phD(-x, 230), { face: -1 }); }, 0.25],
        [10.45, (tt) => benchSt(10, 1, { head: 0.2, lean: 0.25 }), 0.4],   // senta no caixote
        [20.8, (tt) => benchSt(10, 1, { head: -0.4, lean: 0.0 }), 0.4],   // olha o disco
        [CHEER, (tt) => { const x = curve([[0, 10], [CHEER, 10], [CHEER + 0.5, 165, 'l'], [DUR, 165]], tt); return runSt(x, phD(x, 260), { lean: 0.35 }); }, 0.2],
        [CHEER + 0.5, (tt) => bounceSt(165, 1, tt), 0.3],
      ], t);
    },
    dis: (t) => {
      if (t >= RESET) return walkSt(-800, 0);
      return seqSt([
        [0, (tt) => walkSt(-800, 0)],
        [DIN, (tt) => { const x = curve([[0, -650], [DIN, -650], [DPK, 220, 'l'], [DUR, 0]], tt); return walkSt(x, phD(x, 230)); }, 0.05],
        [DPK, (tt) => pickSt(220, 1, GP1.g, GP1.a, 'park', { head: -0.3 }), 0.15],
        [10.9, (tt) => swingSt(HX, 1, tt, DH, 'park', SP.a, { wu: 0.6, rest: (q) => -0.45 + 0.03 * breathe(q) }), 0.3],   // no mesmo ritmo, sem pressa
        [DMISS - 0.7, (tt) => swingSt(HX, 1, tt, [DMISS], 'park', SP.a + 0.14, { wu: 0.6 }), 0.05],   // a batida do sino... no chão
        [DFLY, (tt) => stumbleBack(250, { air: 70, kick: 50 }), 0.08],   // o martelo ricocheteia e ela voa
        [DSIT, (tt) => floorSit(150, { lean: -0.8, head: 0.35 }), 0.12, easeIn],
        [16.7, (tt) => { const x = curve([[0, 150], [16.7, 150], [17.15, 95, 'l'], [DUR, 95]], tt); return walkSt(x, phD(-x, 230), { face: -1 }); }, 0.3],
        [17.15, (tt) => crossSt(95, 1, { head: -0.2 }), 0.3],   // assiste de braços cruzados
        [20.8, (tt) => crossSt(95, 1, { head: -0.45 }), 0.4],
        [CHEER + 0.15, (tt) => clapSt(60, 1, tt), 0.5],
      ], t);
    },
  };
  const statesAt = (w) => { const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](w); R[k] = rigP(S[k]); } return { S, R }; };
  const hipW = (k, w) => { const st = stateOf[k](w); return [st.x, st.hipY]; };

  // ---------- os martelos no mundo: com quem está, no chão ou voando ----------
  const TRK = {
    park: [[0, 'held', 'obs'], [ODROP, 'fly', GP1, 0.33, 1], [MPICK, 'held', 'mot'], [MDROP, 'fly', GP1, 0.3, -1], [MPICK2, 'held', 'mot'], [MFALL, 'fly', GP1, 0.35, 1],
      [DPICK, 'held', 'dis'], [DFLY, 'fly', GP2, 0.42, 2], [OPICK, 'held', 'obs'], [YANK + 0.08, 'held', 'ego'], [SNAP, 'gone']],
    ego: [[0, 'held', 'ego'], [EDROP, 'fly', GE, 0.3, 0]],
    big: [[0, 'ground', MLEAN], [MGRAB, 'held', 'obs']],
  };
  const memo = {};
  function hamPose(name, t, S) {
    const T = TRK[name]; if (t >= RESET) t = 0;
    let i = 0; while (i < T.length - 1 && t >= T[i + 1][0]) i++;
    const s = T[i];
    if (s[1] === 'held') { const st = S ? S[s[2]] : stateOf[s[2]](t), p = hamOfSt(st); return p && p.k === name ? p : null; }
    if (s[1] === 'ground') return Object.assign({ k: name }, s[2]);
    if (s[1] === 'gone') return null;
    const key = name + i; if (!memo[key]) memo[key] = hamPose(name, s[0] - 1e-4, null);
    const A = memo[key], B = s[2], u = seg(t, s[0], s[0] + s[3]), e = easeIn(u);
    if (!A) return Object.assign({ k: name }, B);
    return { k: name, g: [lerp(A.g[0], B.g[0], u), lerp(A.g[1], B.g[1], e) - 70 * Math.sin(Math.PI * u)], a: lerp(A.a, B.a + TAU * s[4], u) };
  }
  function piecesAt(t) {   // os dois pedaços do cabo quebrado
    if (t < SNAP || t >= RESET) return [];
    if (!memo.snap) memo.snap = hamPose('park', SNAP - 1e-4, null);
    const A = memo.snap, d = dirA(A.a), u = seg(t, SNAP, SNAP + 0.45), e = easeIn(u);
    const a1 = { g: [A.g[0] + 110 * d[0], A.g[1] + 110 * d[1]], a: A.a }, a2 = { g: A.g, a: A.a };
    const fl = (P, B, sp, h) => ({ g: [lerp(P.g[0], B.g[0], u), lerp(P.g[1], B.g[1], e) - h * Math.sin(Math.PI * u)], a: lerp(P.a, B.a + TAU * sp, u) });
    return [Object.assign({ k: 'piece' }, fl(a1, PC1, 1, 120)), Object.assign({ k: 'stick' }, fl(a2, PC2, -1, 160))];
  }
  function bellAt(t) {   // o sino: balança quando toca; na salvação o disco o arranca, ele voa e cai na cabeça do Ego
    if (t >= RESET || t < RINGB) return { p: BELL0, a: bellWob(t) };
    if (!memo.bonk) { const h = rigW(stateOf.ego(BONK)).head; memo.bonk = [h[0], h[1] - 62]; }
    const B = memo.bonk, G = [1055, FLOOR - 34];
    if (t < BONK) { const u = seg(t, RINGB, BONK); return { p: [lerp(BELL0[0], B[0], u), lerp(BELL0[1], B[1], u) - 620 * Math.sin(Math.PI * u) * (1 - 0.35 * u)], a: 6 * u }; }
    const u = seg(t, BONK, BONK + 0.45); return { p: [lerp(B[0], G[0], u), lerp(B[1], G[1], easeIn(u)) - 70 * Math.sin(Math.PI * u)], a: lerp(0, 1.9, u) };
  }

  // ---------- câmera: planos de 1–2 s, transições suaves; sobe junto com o disco ----------
  const F0 = { cx: 590, cy: FLOOR - 450, s: 1.1, r: -0.02, fx: 1 };   // capa: ela com o martelo lá em cima, a torre inteira, o Ego do outro lado
  const fol = (k, o) => Object.assign({ s: 1.3, r: 0, fx: 1, fol: k, dx: 140, dy: -120 }, o);
  const C_ = (cx, cy, s, r) => ({ cx, cy: FLOOR - cy, s, r, fx: 1 });
  const SH = [
    [0.0, F0, 0],
    [0.24, C_(470, 330, 1.4, 0.04), 0.1],      // a martelada
    [0.5, C_(600, 740, 1.45, -0.02), 0.3],     // o disco sobe quase até o sino
    [1.2, C_(740, 420, 1.35, 0.03), 0.3],      // o Ego levanta o martelo
    [1.88, C_(560, 420, 1.02, -0.04), 0.1],    // bate: o tranco a derruba
    [2.3, C_(600, 820, 1.6, 0.03), 0.25],      // o sino toca
    [2.95, C_(830, 300, 1.55, -0.02), 0.3],    // ele ri
    [3.4, fol('mot', { s: 1.3, dx: 140 }), 0.3],   // a Motivação chega correndo
    [3.95, C_(430, 380, 1.45, 0.03), 0.3],
    [4.55, C_(600, 560, 1.1, -0.02), 0.3],
    [5.25, C_(420, 330, 1.55, -0.03), 0.2],    // comemora antes da hora
    [5.75, C_(600, 800, 1.7, 0.03), 0.3],      // o disco para embaixo do sino
    [6.3, C_(780, 420, 1.35, -0.02), 0.3],     // o Ego bate
    [7.05, C_(600, 820, 1.55, -0.03), 0.3],    // o sino toca
    [7.6, C_(380, 380, 1.4, 0.02), 0.3],       // ela tenta de novo
    [8.35, C_(300, 280, 1.5, -0.04), 0.15],    // o martelo a leva
    [9.0, C_(420, 460, 0.9, 0.01), 0.4],       // aberto
    [9.85, fol('dis', { s: 1.3, dx: 140 }), 0.35],   // a Disciplina chega andando
    [10.75, C_(400, 360, 1.55, -0.02), 0.3],
    [11.45, C_(600, 600, 1.15, 0.02), 0.3],
    [12.2, C_(790, 400, 1.45, 0.03), 0.3],     // o Ego
    [12.95, C_(600, 660, 1.2, -0.02), 0.3],
    [13.6, C_(420, 420, 1.7, 0.02), 0.25],     // ela firme
    [14.15, C_(600, 800, 1.65, -0.03), 0.3],   // ela passa o Ego
    [14.75, C_(660, 330, 1.2, 0.03), 0.3],     // ele vai até o pad
    [15.3, C_(640, 130, 2.0, -0.04), 0.2],     // o pé puxa o pad; o martelo acerta o chão
    [15.8, C_(400, 300, 1.35, 0.03), 0.15],    // ela voa
    [16.35, C_(720, 340, 1.5, -0.02), 0.3],    // ele devolve o pad, rindo
    [16.95, fol('obs', { s: 1.35, dx: 140 }), 0.3],   // a Obsessão vem
    [17.65, C_(600, 430, 1.0, 0.02), 0.3],     // o duelo
    [18.45, C_(600, 680, 1.3, -0.02), 0.3],
    [19.0, C_(800, 430, 1.55, 0.03), 0.3],     // ele bate
    [19.7, C_(600, 730, 1.4, 0.02), 0.3],      // ele na frente
    [20.3, C_(400, 430, 1.65, -0.03), 0.25],   // ela levanta o martelo
    [20.95, C_(600, 800, 1.6, 0.03), 0.3],     // quase no sino
    [21.4, C_(560, 420, 1.2, -0.02), 0.3],     // o Ego vem
    [21.95, C_(470, 380, 1.6, 0.04), 0.12],    // arranca o martelo
    [22.28, C_(560, 330, 1.6, -0.03), 0.12],   // quebra no joelho
    [22.75, C_(430, 200, 1.5, 0), 0.3],        // ela no chão
    [23.12, C_(640, 520, 0.88, 0.02), 0.25],   // a roda-gigante acende
    [SM0, C_(490, 70, 3.0, 0.05), 0.25],       // câmera lenta: a mão na marreta
    [23.85, C_(450, 110, 2.6, -0.03), 0.18],   // o rosto
    [rt(LIFT) - 0.05, C_(400, 420, 1.3, 0.02), 0.12],    // de pé com a marreta
    [rt(BOOM) - 0.06, C_(620, 560, 0.92, -0.05), 0.14],  // a martelada: o sino voa
    [25.15, C_(800, 640, 0.95, 0.03), 0.3],    // o sino no ar
    [25.8, C_(970, 260, 1.6, -0.02), 0.2],     // na cabeça do Ego
    [26.6, C_(360, 500, 1.35, 0.02), 0.35],    // ela com a marreta lá em cima
    [27.6, C_(220, 360, 1.25, -0.02), 0.35],   // as outras comemoram
    [28.7, C_(560, 620, 0.92, 0.01), 0.4],     // a torre acesa
    [29.9, C_(980, 200, 1.6, 0), 0.4],         // o Ego tonto com o sino
    [UP0, C_(520, -40, 0.62, 0), 0.45],        // durante o teclado: a feira inteira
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

  // ---------- cenário: a feira abandonada (céu, lua, roda-gigante, barracas, varal de lâmpadas, pneus, caixote) ----------
  const HOR = FLOOR - 130, FW = [1010, FLOOR - 770], FWR = 440;
  const STARS = (() => { const r = mulberry32(43), o = []; for (let i = 0; i < 120; i++) o.push([4200 * r() - 1500, FLOOR - 2300 + 1900 * r(), r()]); return o; })();
  const TENTS = (() => { const r = mulberry32(53), o = []; let x = -1500; while (x < 2600) { const w = 160 + 200 * r(), h = 120 + 160 * r(); o.push([x, w, h]); x += w + 30 + 80 * r(); } return o; })();
  const wheelRot = (t) => (t >= RESET || t < LAMP ? 0 : 0.12 * (t - LAMP));
  const ambK = (t) => clamp(0.82 - 0.28 * quietK(t) + 0.1 * parkOn(t));
  function drawBG(c, t, S) {
    const on = parkOn(t), A = ambK(t);
    const sky = c.createLinearGradient(0, FLOOR - 2300, 0, HOR); sky.addColorStop(0, '#08090c'); sky.addColorStop(1, rgb(mixC([30, 31, 38], [44, 40, 46], on)));
    c.fillStyle = sky; c.fillRect(-1600, FLOOR - 2500, 4800, 2500 - (FLOOR - HOR) + 4);
    for (const [x, y, r] of STARS) { c.globalAlpha = 0.25 + 0.55 * r; disc(c, [x, y], 1.4 + 1.6 * r, '#f0efe8'); } c.globalAlpha = 1;
    const mp = [130, FLOOR - 1330]; c.save(); c.globalCompositeOperation = 'lighter'; const mg = c.createRadialGradient(mp[0], mp[1], 30, mp[0], mp[1], 300); mg.addColorStop(0, 'rgba(230,230,224,0.2)'); mg.addColorStop(1, 'rgba(230,230,224,0)'); c.fillStyle = mg; c.fillRect(mp[0] - 310, mp[1] - 310, 620, 620); c.restore();
    disc(c, mp, 58, '#ecebe4'); disc(c, [mp[0] - 15, mp[1] + 9], 13, 'rgba(190,190,184,0.6)'); disc(c, [mp[0] + 18, mp[1] - 16], 8, 'rgba(190,190,184,0.6)');
    // a roda-gigante (apagada; acende na salvação e começa a girar)
    const rim = rgb(mixC([34, 34, 40], [78, 76, 82], on)), rot = wheelRot(t);
    c.lineCap = 'round';
    for (const fx of [-220, 220]) { strokePts(c, [[FW[0] + fx, HOR + 20], FW], 20, '#0b0b0d'); strokePts(c, [[FW[0] + fx, HOR + 20], FW], 12, rim); }
    for (let i = 0; i < 16; i++) { const a = rot + TAU * i / 16; strokePts(c, [FW, [FW[0] + Math.cos(a) * FWR, FW[1] + Math.sin(a) * FWR]], 5, rim); }
    c.strokeStyle = '#0b0b0d'; c.lineWidth = 22; c.beginPath(); c.arc(FW[0], FW[1], FWR, 0, TAU); c.stroke(); c.strokeStyle = rim; c.lineWidth = 12; c.stroke();
    c.lineWidth = 6; c.beginPath(); c.arc(FW[0], FW[1], FWR * 0.72, 0, TAU); c.stroke();
    for (let i = 0; i < 12; i++) { const a = rot + TAU * i / 12, p = [FW[0] + Math.cos(a) * FWR, FW[1] + Math.sin(a) * FWR];
      c.fillStyle = '#0b0b0d'; c.fillRect(p[0] - 30, p[1] + 6, 60, 52); c.fillStyle = rim; c.fillRect(p[0] - 24, p[1] + 12, 48, 40); strokePts(c, [p, [p[0], p[1] + 12]], 4, rim); }
    disc(c, FW, 26, rim);
    if (on > 0.01) { c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 40; i++) { const a = rot + TAU * i / 40, p = [FW[0] + Math.cos(a) * FWR, FW[1] + Math.sin(a) * FWR], k = on * (0.75 + 0.25 * Math.sin(t * 6 + i * 1.7));
        const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], 34); g.addColorStop(0, `rgba(255,250,236,${(0.55 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(255,250,236,0)'); c.fillStyle = g; c.fillRect(p[0] - 36, p[1] - 36, 72, 72);
        disc(c, p, 6, `rgba(255,252,240,${k.toFixed(3)})`); }
      const g = c.createRadialGradient(FW[0], FW[1], 100, FW[0], FW[1], 760); g.addColorStop(0, `rgba(250,246,232,${(0.1 * on).toFixed(3)})`); g.addColorStop(1, 'rgba(250,246,232,0)'); c.fillStyle = g; c.fillRect(FW[0] - 780, FW[1] - 780, 1560, 1560);
      c.restore(); }
    // barracas ao fundo
    c.fillStyle = rgb(mixC([14, 14, 17], [26, 26, 30], on)); for (const [x, w, h] of TENTS) { c.beginPath(); c.moveTo(x, HOR + 4); c.lineTo(x + w / 2, HOR - h); c.lineTo(x + w, HOR + 4); c.closePath(); c.fill(); c.fillRect(x + w * 0.1, HOR - h * 0.35, w * 0.8, h * 0.35 + 4); }
    // névoa baixa e o chão de terra
    const fog = c.createLinearGradient(0, HOR - 160, 0, HOR + 40); fog.addColorStop(0, 'rgba(120,120,128,0)'); fog.addColorStop(1, 'rgba(120,120,128,0.14)'); c.fillStyle = fog; c.fillRect(-1600, HOR - 160, 4800, 200);
    const back = c.createLinearGradient(0, HOR, 0, FLOOR); back.addColorStop(0, rgb(mixC([18, 18, 20], [40, 38, 38], A))); back.addColorStop(1, rgb(mixC([24, 23, 23], [62, 60, 58], A)));
    c.fillStyle = back; c.fillRect(-1600, HOR, 4800, FLOOR - HOR);
    const fl = c.createLinearGradient(0, FLOOR - 6, 0, FLOOR + 700); fl.addColorStop(0, rgb(mixC([24, 23, 22], [92, 88, 84], A))); fl.addColorStop(0.35, rgb(mixC([14, 14, 14], [56, 54, 52], A))); fl.addColorStop(1, '#060607');
    c.fillStyle = fl; c.fillRect(-1600, FLOOR - 6, 4800, 1400);
    const r = mulberry32(61); c.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 0; i < 70; i++) c.fillRect(-1200 + 3400 * r(), FLOOR + 10 + 500 * r() * r(), 8 + 20 * r(), 3);
    // o varal de lâmpadas (apagado; acende com a roda-gigante)
    const wire = (x) => FLOOR - 690 + 0.00016 * Math.pow(x - 300, 2) - 0.00002 * Math.pow(x - 300, 2) * (x > 300 ? 1 : 0);
    c.strokeStyle = '#0c0c0e'; c.lineWidth = 3; c.beginPath(); for (let x = -900; x <= 1600; x += 20) { const y = wire(x); if (x === -900) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
    for (let x = -880; x <= 1600; x += 64) { const y = wire(x) + 14, k = on * (0.7 + 0.3 * Math.sin(t * 5 + x)); disc(c, [x, y], 7, rgb(mixC([52, 52, 56], [255, 250, 236], k)));
      if (k > 0.05) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y, 0, x, y, 40); g.addColorStop(0, `rgba(255,248,230,${(0.35 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(255,248,230,0)'); c.fillStyle = g; c.fillRect(x - 40, y - 40, 80, 80); c.restore(); } }
    drawCrate(c, t); drawTires(c, t);
  }
  function drawCrate(c, t) {
    const A = ambK(t), col = rgb(mixC([30, 30, 32], [118, 114, 108], A)), dk = rgb(mixC([18, 18, 20], [80, 78, 74], A));
    c.fillStyle = OUT; c.fillRect(-58, FLOOR - 106, 120, 108); c.fillStyle = col; c.fillRect(-52, FLOOR - 100, 108, 96);
    c.fillStyle = dk; c.fillRect(-52, FLOOR - 70, 108, 6); c.fillRect(-52, FLOOR - 38, 108, 6); c.fillRect(-6, FLOOR - 100, 6, 96);
  }
  function drawTires(c, t) {   // pilha de pneus velhos (a marreta fica encostada nela)
    const A = ambK(t), L = clamp(A + 0.4 * parkOn(t));
    for (let i = 0; i < 3; i++) { const y = FLOOR - 20 - i * 36;
      c.fillStyle = OUT; c.beginPath(); c.ellipse(455, y, 62, 22, 0, 0, TAU); c.fill();
      c.fillStyle = rgb(mixC([22, 22, 24], [66, 66, 70], L)); c.beginPath(); c.ellipse(455, y, 56, 17, 0, 0, TAU); c.fill();
      c.fillStyle = rgb(mixC([10, 10, 12], [36, 36, 40], L)); c.beginPath(); c.ellipse(455, y - 3, 26, 7, 0, 0, TAU); c.fill(); }
  }
  // ---------- a torre ----------
  function drawTower(c, t) {
    const A = ambK(t), [lev, fade] = litLevel(t), boom = t >= RINGB && t < RESET, h = puckH(t);
    c.fillStyle = OUT; c.fillRect(TX - 40, FLOOR - 890, 80, 860); c.fillRect(TX - 70, FLOOR - 44, 140, 44);
    c.fillStyle = rgb(mixC([22, 22, 26], [60, 60, 66], A)); c.fillRect(TX - 33, FLOOR - 884, 66, 848);
    c.fillStyle = rgb(mixC([20, 20, 24], [72, 72, 78], A)); c.fillRect(TX - 63, FLOOR - 38, 126, 38);
    c.fillStyle = 'rgba(255,255,255,0.12)'; for (let y = PY0 - 20; y > PY1; y -= 58) c.fillRect(TX - 30, y, 14, 3);   // marcas do placar, sem números
    strokePts(c, [[TX, PY0 + 18], [TX, PY1 - 4]], 6, rgb(mixC([70, 70, 76], [200, 200, 206], A)));   // o trilho
    // o suporte do sino em cima
    c.fillStyle = OUT; c.fillRect(TX - 46, FLOOR - 900, 92, 16); c.fillStyle = rgb(mixC([30, 30, 34], [110, 110, 116], A)); c.fillRect(TX - 42, FLOOR - 897, 84, 10);
    // lâmpadas dos dois lados: acendem até onde o disco chegou; depois da salvação ficam piscando em sequência
    for (let i = 0; i < NB; i++) {
      const y = PY0 - 20 - i * (PY0 - PY1 - 40) / (NB - 1);
      let k = (i + 0.5) / NB <= lev ? fade : 0;
      if (boom) k = Math.max(k, 0.55 + 0.45 * Math.sin(t * 9 - i * 0.9));
      for (const x of [TX - 50, TX + 50]) {
        disc(c, [x, y], 11, OUT); disc(c, [x, y], 7.5, rgb(mixC([44, 44, 48], [255, 250, 236], k)));
        if (k > 0.05) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y, 0, x, y, 48); g.addColorStop(0, `rgba(255,248,230,${(0.4 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(255,248,230,0)'); c.fillStyle = g; c.fillRect(x - 48, y - 48, 96, 96); c.restore(); }
      }
    }
    // o disco no trilho (rastro quando corre)
    const py = PY0 - h * (PY0 - PY1), v = Math.abs(puckH(t) - puckH(t - 1 / 30));
    if (v > 0.01) for (let k = 1; k <= 4; k++) { const hh = puckH(t - k / 90); c.globalAlpha = 0.18 * (5 - k) / 4; c.fillStyle = '#f4f2ee'; c.fillRect(TX - 18, PY0 - hh * (PY0 - PY1) - 11, 36, 22); } c.globalAlpha = 1;
    c.fillStyle = OUT; c.fillRect(TX - 23, py - 15, 46, 30); c.fillStyle = rgb(mixC([120, 120, 124], [248, 246, 240], clamp(A + 0.3))); c.fillRect(TX - 18, py - 10, 36, 20);
  }
  function drawBell(c, t) {
    const b = bellAt(t), A = ambK(t), ring = RINGS.reduce((m, r) => Math.max(m, t >= r ? Math.exp(-(t - r) * 5) : 0), 0);
    c.save(); c.translate(b.p[0], b.p[1]); c.rotate(b.a);
    if (ring > 0.02 && t < RESET) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(0, 0, 10, 0, 0, 160); g.addColorStop(0, `rgba(255,250,236,${(0.5 * ring).toFixed(3)})`); g.addColorStop(1, 'rgba(255,250,236,0)'); c.fillStyle = g; c.fillRect(-160, -160, 320, 320); c.restore(); }
    const dome = (w) => { c.beginPath(); c.moveTo(-w - 8, 26 + w * 0.1); c.quadraticCurveTo(-w, -34, 0, -38 - w * 0.12); c.quadraticCurveTo(w, -34, w + 8, 26 + w * 0.1); c.closePath(); };
    c.fillStyle = OUT; dome(42); c.fill(); c.fillStyle = rgb(mixC([70, 70, 74], [236, 234, 226], clamp(A + 0.2 + ring))); dome(34); c.fill();
    disc(c, [0, 30], 10, OUT); disc(c, [0, 30], 6, rgb(mixC([60, 60, 64], [200, 200, 196], A)));
    c.restore();
  }
  function drawPad(c, t) {
    const A = ambK(t), x = padX(t);
    strokePts(c, [[TX - 60, FLOOR - 16], [x, FLOOR - 16]], 6, OUT);   // o cabo do pad até a torre
    c.fillStyle = OUT; c.fillRect(x - 60, PADY - 6, 120, 40); c.fillStyle = rgb(mixC([40, 40, 44], [150, 150, 154], A)); c.fillRect(x - 54, PADY, 108, 28);
    c.fillStyle = rgb(mixC([60, 60, 64], [214, 212, 206], A)); c.fillRect(x - 54, PADY, 108, 8);
  }
  function drawHammer(c, P, L) {
    if (!P) return; const K = HK[P.k], d = dirA(P.a), e = [P.g[0] - 16 * d[0], P.g[1] - 16 * d[1]], hd = [P.g[0] + K.L * d[0], P.g[1] + K.L * d[1]];
    const end = K.hw ? hd : [P.g[0] + K.L * d[0], P.g[1] + K.L * d[1]];
    strokePts(c, [e, end], 15, OUT); strokePts(c, [e, end], 7, rgb(mixC([48, 48, 52], [176, 176, 172], L)));
    if (P.k === 'big') { c.globalAlpha = 0.6; strokePts(c, [[P.g[0] + 30 * d[0], P.g[1] + 30 * d[1]], [P.g[0] + 60 * d[0], P.g[1] + 60 * d[1]]], 9, rgb(mixC([30, 30, 34], [110, 110, 112], L))); c.globalAlpha = 1; }   // fita velha no cabo
    if (K.hw) { c.save(); c.translate(hd[0], hd[1]); c.rotate(P.a); c.fillStyle = OUT; c.fillRect(-K.hw / 2 - 5, -K.hh / 2 - 5, K.hw + 10, K.hh + 10); c.fillStyle = rgb(mixC([40, 40, 44], K.col, L)); c.fillRect(-K.hw / 2, -K.hh / 2, K.hw, K.hh);
      c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(-K.hw / 2, -K.hh / 2, K.hw, 5); c.restore(); }
  }
  function drawHammers(c, t, S) {
    const L = ambK(t), mg = span(t, LAMP + 0.3, LAMP + 0.45, MGRAB, MGRAB + 0.4);
    const big = hamPose('big', t, S);
    if (mg > 0.01 && big) { const hd = [big.g[0] + 240 * dirA(big.a)[0], big.g[1] + 240 * dirA(big.a)[1]]; c.save(); c.globalAlpha = 0.5 * mg; c.filter = 'blur(16px)'; disc(c, hd, 70, '#f6f4ec'); strokePts(c, [big.g, hd], 30, '#f6f4ec'); c.restore(); }   // o brilho na marreta
    drawHammer(c, big, clamp((t >= MGRAB && t < RESET ? L : 0.3 * L) + 0.6 * mg));
    drawHammer(c, hamPose('ego', t, S), L); drawHammer(c, hamPose('park', t, S), L);
    for (const P of piecesAt(t)) drawHammer(c, P, L);
  }
  const lightOf = (k, t, st) => clamp(ambK(t) + 0.12 * litLevel(t)[1] * (1 - smooth(seg(Math.abs(st.x - TX), 200, 420))));
  function drawChar(c, k, t, st, R) {
    c.save();
    if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, lightOf(k, t, st), o);
    c.restore();
  }
  function dust(c, t, ti, px, py, n, spd, seed) {   // poeira quando alguém cai ou o martelo bate
    const d = t - ti; if (d < 0 || d > 0.8) return;
    const r = mulberry32(seed), fade = 1 - d / 0.8;
    for (let i = 0; i < n; i++) { const vx = (r() - 0.5) * 2 * spd, vy = -spd * (0.3 + 0.7 * r()), x = px + vx * d, y = py + vy * d + 900 * d * d; if (y > FLOOR + 10) continue;
      c.globalAlpha = 0.8 * fade; disc(c, [x, y], 2 + 3 * r(), 'rgba(220,218,210,1)'); }
    c.globalAlpha = 1;
  }
  function sparks(c, t, ti, px, py, n, seed) {   // faíscas do martelo no pad / no chão
    const d = t - ti; if (d < 0 || d > 0.45) return; const r = mulberry32(seed);
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) { const a = -Math.PI * r(), sp = 300 + 500 * r(), x = px + Math.cos(a) * sp * d, y = py + Math.sin(a) * sp * d + 700 * d * d;
      c.globalAlpha = (1 - d / 0.45) * (0.5 + 0.5 * r()); strokePts(c, [[x, y], [x - Math.cos(a) * 14, y - Math.sin(a) * 14 - 8]], 3, '#fffbee'); }
    c.restore(); c.globalAlpha = 1;
  }
  function drawWorld(c, t, C, M, S, R) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawBG(c, t, S);
    drawTower(c, t); drawBell(c, t); drawPad(c, t);
    drawHammers(c, t, S);
    for (const k of KS) drawChar(c, k, t, S[k], R[k]);
    if (pain(t) > 0.05) { const hp = rigW(S.obs).sh; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
    if (t < RESET) {
      for (const [ti, p] of STR) { const x = ti === E1 || ti === E2 || ti === E3 || ti === E4 ? PADX0 + 24 : PADX0 - 24; sparks(c, t, ti, x, PADY, Math.round(6 + 14 * p), Math.round(ti * 100)); dust(c, t, ti, x, FLOOR - 10, 8, 160, Math.round(ti * 10)); }
      sparks(c, t, DMISS, PADX0 - 24, FLOOR - 10, 22, 91); dust(c, t, DMISS, PADX0 - 24, FLOOR - 10, 26, 340, 92);
      sparks(c, t, BOOM, PADX0 - 24, PADY, 40, 93); dust(c, t, BOOM, PADX0, FLOOR - 10, 30, 420, 94); sparks(c, t, RINGB, BELL0[0], BELL0[1], 30, 95);
      dust(c, t, OSIT, 200, FLOOR - 10, 12, 220, 16); dust(c, t, MSIT, 150, FLOOR - 10, 12, 220, 17); dust(c, t, DSIT, 150, FLOOR - 10, 12, 220, 18);
      dust(c, t, OLAND, 400, FLOOR - 10, 14, 240, 19); dust(c, t, ELAND, 930, FLOOR - 10, 20, 320, 20); dust(c, t, SNAP, 560, FLOOR - 170, 10, 200, 21);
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
    const lz = w >= LAMP && w < LAMP + 0.35 ? 0.12 * (1 - seg(w, LAMP, LAMP + 0.35)) * (Math.sin(w * 80) > 0 ? 1 : 0.3) : 0; if (lz > 0.01) { c.fillStyle = `rgba(255,252,240,${lz.toFixed(3)})`; c.fillRect(0, 0, W, H); }   // o estalo das luzes
    const slow = span(t, SM0, SM0 + 0.08, SM1 - 0.05, SM1 + 0.05); if (slow > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.18 * slow).toFixed(3)})`; c.fillRect(0, 0, W, 150); c.fillRect(0, H - 150, W, 150); }   // faixas da câmera lenta
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const bo = blackout(t); if (bo > 0.005) { c.fillStyle = `rgba(0,0,0,${bo.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }

  // agenda de sons (tempo real)
  const R_ = (x) => +rt(x).toFixed(3);
  const EGOH = [E1, E2, E3, E4];
  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]), impacts: IMPACTS, boom: R_(BOOM), save: R_(SAVE), lift: R_(LIFT), ringBig: R_(RINGB),
    hits: STR.map(([ti, p]) => [R_(ti), p, EGOH.includes(ti) ? 1 : 0, R_(ti + trOf(p)), p >= 1 ? 0.65 : trOf(p)]), rings: RINGS.slice(0, 2),
    swings: [...[GO], ...MH, ...DH, DMISS, ...OH, ...EGOH].map((x) => +(x - 0.16).toFixed(3)).concat([R_(BOOM) - 0.12]), miss: DMISS,
    padScrape: [KICK0, KBACK], lamp: LAMP, quiet: [QUIET, R_(SAVE)], snap: SNAP, yank: YANK, bonk: BONK, bellLand: BONK + 0.45, slow: [SM0, SM1, SM2], up0: UP0, dark: [DK0, END0],
    clatters: [ODROP + 0.33, MDROP + 0.3, MFALL + 0.35, DFLY + 0.42, EDROP + 0.3, SNAP + 0.45], picks: [MPICK, MPICK2, DPICK, OPICK, R_(MGRAB)],
    falls: [[OSIT, 0.8], [MSIT, 0.9], [DSIT, 0.9], [OLAND, 1.0], [R_(ELAND), 1.2]],
    steps: [[3.3, 3.85, 0.25], [MIN, MPK, 0.19], [9.95, 10.45, 0.3], [DIN, DPK, 0.3], [ESNK, 14.95, 0.24], [16.5, 16.95, 0.24], [16.7, 17.15, 0.3], [OWALK, OPK, 0.26], [21.15, 21.62, 0.17], [22.55, 22.9, 0.22], [CHEER, CHEER + 0.5, 0.19]],
    claps: [CHEER + 0.7, 31.3, 0.8], cheerHop: [[MDROP, MSTOP], [CHEER + 0.5, 31.3]],
    moans: [GO + 0.02, ODROP + 0.05, OH[0] + 0.02, OH[1] + 0.02, GRAB + 0.1, YANK + 0.05, OLAND + 0.1, R_(SAVE) + 0.02, R_(LIFT) + 0.02, R_(BOOM) + 0.02],
    egoGrunts: [E1 - 0.05, E2 - 0.05, E3 - 0.05, E4 - 0.05, YANK - 0.05, SNAP - 0.05, R_(ELAND)], laughs: [2.8, 7.6, 15.6, 22.5],
    effort: [...MH, ...DH, DMISS, 8.1].map((x) => x - 0.05), ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
