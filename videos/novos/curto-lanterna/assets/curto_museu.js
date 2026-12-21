// Formato curto (museu): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · MUSEU — ASSALTO FURTIVO: A TAÇA E A LANTERNA (35 s, papéis invertidos) =================
  // Formato novo (21/12): assalto furtivo, um de cada vez, contra um guarda com lanterna. Não é corrida, nem luta de força,
  // nem tela dividida, nem flashback, nem prova de fôlego, nem cooperação, nem jogo de festa. Um museu à noite, com janelões
  // e luar no piso encerado. O Ego é o guarda sentado num banquinho; a taça fica num pedestal no meio do salão.
  // A regra é o facho da lanterna: quem cai na luz é pego. Sem música (só o som do lugar). O único texto é o teclado no fim.
  //  - 0 s (capa): a Obsessão na ponta dos pés, a mão a um palmo da taça; o facho do Ego passeia pelas janelas.
  //    0,3 s: o facho cai em cima dela (clique + flash); ela tenta pegar a taça mesmo assim;
  //    1,85 s: o Ego chega correndo e dá uma ombrada: ela voa, derruba o busto e desliza até o canto escuro (2º golpe).
  //  - A Motivação: o Ego boceja, o facho sobe; ela dispara do banco, pega a taça e comemora antes da hora pulando com ela.
  //    O facho desce nela; o Ego toma a taça das mãos dela e com um chute ela desliza de bunda até o banco.
  //  - A Disciplina: anda só quando o facho está longe e congela quando ele passa; vira estátua no pedestal vazio do busto.
  //    O Ego deixa a lanterna no banquinho apontada para a "estátua" e se esconde atrás do pedestal da taça (trapaça):
  //    quando ela pega a taça, ele toca no ombro dela, toma a taça e passa uma rasteira.
  //  - A final: a Obsessão sai do escuro e corre direto pela luz. Os dois agarram a taça: cabo de guerra, a liderança vira duas
  //    vezes; ele põe a lanterna nos olhos dela e a chuta longe. Ele se exibe girando a lanterna e joga para cima; ela cai e rola.
  //  - A SALVAÇÃO: a lanterna para do lado da mão dela e ilumina o rosto; câmera lenta + close na mão e no rosto; ela aponta o
  //    facho nos olhos dele: ele fica cego, cambaleia, solta a taça, e ela pega no ar. As outras comemoram no banco.
  //    No fim tudo escurece e é o começo de novo: o fim emenda no 1º quadro.
  const DUR = 35.0, TAU = 2 * Math.PI;
  const ACCB = [168, 62, 52];
  const KS = ['mot', 'dis', 'obs', 'ego'];
  const NAMES = { ego: 'EGO', obs: 'OBSESSÃO', mot: 'MOTIVAÇÃO', dis: 'DISCIPLINA' };
  const HERO = 'obs';   // papéis invertidos (16/12): a Obsessão sempre sai por cima; o vermelho de dor é só dela
  function drawSide(c, R, light, o = {}) {
    const f = rgb(mixC(DARK, WHITE, light)), b = rgb(mixC(DARKB, BACK, light)), ra = o.red || 0;
    const fR = ra > 0.001 ? rgb(mixC(mixC(DARK, WHITE, light), mixC(DARK, ACC, light), ra)) : f;
    const bR = ra > 0.001 ? rgb(mixC(mixC(DARKB, BACK, light), mixC(DARKB, ACCB, light), ra)) : b;
    if (light > 0.5) { c.save(); c.globalAlpha *= 0.5 * clamp((light - 0.5) * 2); c.filter = 'blur(8px)'; for (const L of [R.legB, R.armB, R.legF, R.armF, [R.hip, R.sh]]) strokePts(c, L, D.limb + 14, 'rgb(214,212,206)'); disc(c, R.head, D.headR + 9, 'rgb(214,212,206)'); c.restore(); }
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
  const angD = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
  const angTo = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);

  // ---------- o lugar ----------
  const TX = 560, PEDTOP = FLOOR - 262;            // pedestal da taça
  const PED = [TX, PEDTOP];
  const BX = 830, BTOP = FLOOR - 200;              // pedestal do busto (o busto cai no 2º segundo; depois a Disciplina vira estátua ali)
  const SX = 230, SEATY = FLOOR - 118;             // banquinho do guarda
  const BENCHY = FLOOR - 104, MB = 1260, DB = 1360; // banco do fundo (quem espera a vez)
  const OCX = 1010;                                // canto escuro onde a Obsessão cai
  const FLREST = [768, FLOOR - 12];                // onde a lanterna para, do lado da mão dela

  // ---------- linha do tempo (tempo do mundo; a câmera lenta da salvação mexe só no relógio do mundo) ----------
  const GO1 = 0.3, ESTAND = 0.7, ERUN0 = 0.85, OLUNGE = 0.8, HIT1 = 1.85, BHIT = 2.0, OFALL1 = 2.45, EBACK0 = 2.9, ESIT1 = 3.55;
  const MUP = 3.7, YAWN = 4.15, MRUN0 = 4.3, MGRAB = 4.85, MCELEB = 5.05, MCAUGHT = 5.45, ERUN1 = 5.55, ESNATCH = 6.1, EKICK = 6.3, MSLIDE1 = 7.2, EPUT = 6.85, EBACK1 = 6.95, ESIT2 = 7.6;
  const DUP = 7.8, DMOV1 = 8.1, DFRZ1 = 8.6, DMOV2 = 9.1, DCLIMB = 9.5, DSTAT = 9.8, ELEAVE = 10.5, EHIDE = 10.75, DDOWN = 10.7, DMOV3 = 10.85, DGRAB = 11.45, DTURN = 11.95;
  const EPOP = 11.85, ETAP = 12.15, EGRAB2 = 12.35, ESWEEP = 12.5, DFALL = 12.7, EPUT2 = 13.05, EPICK = 13.75, ESIT3 = 13.85;
  const ORISE = 13.9, ORUN = 14.25, ECATCH2 = 14.3, ERUN2 = 14.45, TUG0 = 15.15, TUGB = 15.8, BLIND = 16.45, OLET = 16.6, KICK2 = 16.8, OLAND = 17.25, OPRONE = 17.6;
  const SHOW = 17.45, TOSSF = 18.55, FDROP = 18.95, FLAND = 19.1, FSTOP = 19.85, QUIET = 19.0;
  const GRIP = 20.28, AIM = 20.48, BOOM = 20.56, ESTAG = 20.62, TOSS = 21.3, ELAND = 21.6, OCATCH = 21.9, ORAISE = 22.2, CHEER = 22.35, ORELAX = 25.2;
  const UP0 = 31.4, DK0 = 33.15, RESET = 33.45, END0 = 33.5;
  // câmera lenta + arrancada (tempo real -> tempo do mundo): 0,7 s a 0,3x e depois 0,7 s a 1,7x (soma zero, o resto do vídeo não muda)
  const SM0 = 20.2, SM1 = 20.9, SM2 = 21.6;
  const wt = (r) => (r < SM0 || r >= SM2 ? r : r < SM1 ? SM0 + 0.3 * (r - SM0) : SM0 + 0.3 * (SM1 - SM0) + 1.7 * (r - SM1));
  const rt = (w) => { const w1 = SM0 + 0.3 * (SM1 - SM0); return w < SM0 || w >= SM2 ? w : w < w1 ? SM0 + (w - SM0) / 0.3 : SM1 + (w - w1) / 1.7; };
  const IMPACTS = [[GO1, 1.4], [HIT1, 1.2], [BHIT, 0.9], [OFALL1, 0.7], [MGRAB, 0.5], [MCAUGHT, 0.9], [ESNATCH, 0.6], [EKICK, 1.0], [MSLIDE1, 0.8], [EPUT, 0.4],
    [8.75, 0.5], [9.95, 0.7], [ETAP, 0.6], [ESWEEP, 0.8], [DFALL, 1.0], [ECATCH2, 1.1], [TUG0, 1.0], [TUGB, 0.7], [BLIND, 1.0], [KICK2, 1.1], [OLAND, 1.0],
    [FLAND, 0.6], [rt(GRIP), 0.9], [rt(BOOM), 1.7], [rt(ELAND), 1.0], [rt(OCATCH), 0.8]];
  const jitOf = (t, ph) => Math.sin(TAU * 300 * t / DUR + ph) + 0.6 * Math.sin(TAU * 410 * t / DUR + 2 * ph);
  const pain = (t) => { if (t < HIT1 || t >= RESET) return 0;   // branca na capa; o vermelho cresce a cada golpe e chega no máximo na salvação
    const up = 0.12 * smooth(seg(t, HIT1, OFALL1)) + 0.08 * smooth(seg(t, 4, 13)) + 0.1 * smooth(seg(t, ORISE, ORUN)) + 0.15 * smooth(seg(t, BLIND, KICK2)) + 0.2 * smooth(seg(t, OLAND, OLAND + 0.6)) + 0.35 * smooth(seg(t, QUIET, GRIP));
    return clamp(up * (1 - smooth(seg(t, 24.5, 30.0)))); };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));
  const blackout = (t) => 0.95 * smooth(seg(t, DK0, DK0 + 0.28)) * (1 - smooth(seg(t, END0 + 0.1, 34.35)));
  const capT = (t) => (t >= RESET ? t - DUR : t);   // relógio da capa (contínuo na emenda)

  // ---------- poses (coordenadas locais; face -1 espelha em torno de x) ----------
  const L0 = (x, o) => Object.assign({ prefF: 'down', prefB: 'down', face: 1 }, o);
  const lift = (st, dy) => { st.hipY += dy; st.hands = st.hands.map((h) => [h[0], h[1] + dy]); return st; };
  const inLane = (st, ly) => { lift(st, ly * 0); st.ly = ly; return st; };
  const loc = (x, face, p) => (face === -1 ? [2 * x - p[0], p[1]] : p);   // alvo do mundo -> coordenada local
  const setHand = (st, i, P) => { st.hands[i] = loc(st.x, st.face || 1, P); return st; };
  const rootW = (st) => { const lx = st.x + Math.sin(st.lean) * (D.torso - 12), ly = st.hipY - Math.cos(st.lean) * (D.torso - 12); return [(st.face || 1) === -1 ? 2 * st.x - lx : lx, ly]; };
  const aimHand = (st, i, T, reach = 92) => { const R = rootW(st), a = angTo(R, T); return setHand(st, i, [R[0] + Math.cos(a) * reach, R[1] + Math.sin(a) * reach]); };
  function runSt(x, ph, o = {}) {
    const amp = o.amp ?? 1, s = Math.sin(ph), c = Math.cos(ph);
    const hipY = FLOOR - 150 - 9 * Math.abs(c) * amp;
    const fF = [x + 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, c) * amp], fB = [x - 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, -c) * amp];
    const lean0 = (o.lean ?? 0.32), ru = clamp((amp - 0.45) / 0.55);   // braços em pêndulo (19/12): andando solto, correndo dobrado
    const sw = armSwing(x, hipY, lean0, ph, { swing: 0.42 + 0.4 * ru, bend: 0.6 + 0.8 * ru, lift: 0.1 + 0.25 * ru });
    return L0(x, { prefF: 'back', prefB: 'back', x, hipY, lean: lean0, head: o.head ?? -0.15, legs: legsTo([x, hipY], fF, fB), hands: sw.hands, face: o.face || 1 });
  }
  const walkSt = (x, ph, o = {}) => runSt(x, ph, Object.assign({ amp: 0.45, lean: 0.08, head: -0.05 }, o));
  function sneakSt(x, ph, o = {}) {   // agachado, na ponta dos pés
    const s = Math.sin(ph), c = Math.cos(ph), hipY = FLOOR - 124 - 5 * Math.abs(c), lean = o.lean ?? 0.42;
    const fF = [x + 40 * s + 12, FLOOR - 16 - 24 * Math.max(0, c)], fB = [x - 40 * s + 12, FLOOR - 16 - 24 * Math.max(0, -c)];
    const sw = armSwing(x, hipY, lean, ph, { swing: 0.25, bend: 1.3, lift: 0.2 });
    return L0(x, { prefF: 'back', prefB: 'back', x, hipY, lean, head: o.head ?? -0.3, legs: legsTo([x, hipY], fF, fB), hands: sw.hands, face: o.face || 1 });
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
  const armsUp = (x, face, o = {}) => standSt(x, { face, lean: o.lean ?? -0.04, head: -0.3, dy: o.dy || 0, hands: (y) => [[x + 34, y - 205 + (o.pump || 0)], [x - 6, y - 198 - (o.pump || 0)]] });
  const clapSt = (x, face, t) => { const k = Math.abs(Math.sin(TAU * t / 0.8)); return standSt(x, { face, lean: 0.05, head: -0.05, hands: (y) => [[x + 44, y - 62], [x + 44 - 26 * k, y - 60 + 18 * k]] }); };
  const bounceSt = (x, face, t) => { const b = hop(t); return standSt(x, { face, lean: 0.14, head: -0.08, dy: -10 * b, hands: (y) => [[x + 30, y - 200 + 8 * breathe(t)], [x + 6, y - 190]] }); };
  function sitEdge(x, y, o = {}) {   // sentado (banquinho ou banco), pés no chão
    const hip = [x, y - 24];
    return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.12, head: o.head ?? -0.1, legs: legsTo(hip, o.fF || [x + 86, FLOOR - 12], o.fB || [x + 64, FLOOR - 12]),
      hands: o.hands ? o.hands(hip) : [[x + 70, y - 40], [x + 50, y - 36]], face: o.face || 1 });
  }
  const phD = (d, stride = 220) => TAU * d / stride;
  const toWorld = (st, p) => (st.face === -1 ? [2 * st.x - p[0], p[1]] : p);
  const rigW = (st) => { const R = rigP(st), f = (p) => toWorld(st, p);
    return { hip: f(R.hip), sh: f(R.sh), head: f(R.head), hF: f(R.armF[2]), hB: f(R.armB[2]), knee: f(R.legF[1]), ank: f(R.legF[2]), ankB: f(R.legB[2]) }; };
  // andar/correr de um ponto a outro
  const goSeg = (t, t0, t1, xa, xb, o = {}) => { const u = (o.ease || ((q) => q))(seg(t, t0, t1)), x = lerp(xa, xb, u), face = o.face || (xb >= xa ? 1 : -1);
    const f = o.mode === 'run' ? runSt : o.mode === 'sneak' ? sneakSt : walkSt;
    const st = f(x, phD(Math.abs(x - xa) + 30 * u, o.mode === 'run' ? 260 : o.mode === 'sneak' ? 150 : 210), Object.assign({ face }, o.mode === 'run' ? { lean: o.lean ?? 0.4 } : o.mode === 'sneak' ? {} : { lean: 0.1 }));
    if (o.ly) st.ly = o.ly; return st; };
  const tense = (st, t, ph, a = 0.04) => { st.head = (st.head || 0) + a * jitOf(t, ph); return st; };

  // ---------- para onde o Ego aponta a lanterna (pontos do mundo; nunca lê o estado dos outros) ----------
  const tugX = (t) => curve([[TUG0, TX], [TUGB, 470], [BLIND, 620], [OLET, 600, 'o']], t);
  const egoXT = (t) => tugX(t) - 100;
  const sweepD = (t) => [curve([[7.6, 520], [8.1, 540], [8.6, 760], [8.75, 1060, 'o'], [9.0, 1060], [9.2, 620], [9.6, 450], [9.82, 600], [9.95, 830, 'o'], [10.5, 830]], t),
    curve([[7.6, FLOOR - 40], [8.6, FLOOR - 120], [8.75, FLOOR - 240], [9.0, FLOOR - 240], [9.6, FLOOR - 20], [9.95, FLOOR - 380], [10.5, FLOOR - 380]], t)];
  const AIMK = [
    [0, (t) => { const c = capT(t); return [800 + 160 * Math.sin(1.1 * c + 0.4), FLOOR - 760 + 60 * Math.sin(0.7 * c)]; }],
    [GO1, () => [650, FLOOR - 250], 0.06],
    [1.0, () => [650, FLOOR - 230], 0.2],
    [2.15, () => [OCX, FLOOR - 70], 0.35],
    [EBACK0, () => [-200, FLOOR + 40], 0.3],
    [ESIT1 - 0.1, () => [OCX - 20, FLOOR - 90], 0.35],
    [YAWN, (t) => [900 + 80 * Math.sin(2 * t), FLOOR - 950], 0.6],
    [MCAUGHT, () => [640, FLOOR - 330], 0.08],
    [ESNATCH - 0.2, () => [700, FLOOR - 300], 0.2],
    [EKICK + 0.1, () => [MB - 40, FLOOR - 60], 0.4],
    [EBACK1, () => [-200, FLOOR + 40], 0.3],
    [ESIT2 - 0.1, (t) => sweepD(t), 0.3],
    [EPICK, () => [OCX, FLOOR - 90], 0.25],
    [ECATCH2, () => [880, FLOOR - 250], 0.06],
    [ECATCH2 + 0.3, (t) => [lerp(880, 690, seg(t, ECATCH2 + 0.3, TUG0)), FLOOR - 250], 0.15],
    [TUG0, (t) => [tugX(t) + 100, FLOOR - 250], 0.1],
    [BLIND, (t) => [tugX(t) + 90, FLOOR - 330], 0.06],
    [KICK2, () => [900, FLOOR - 150], 0.25],
    [SHOW, (t) => { const a = -1.4 + 9.5 * (t - SHOW); return [470 + 600 * Math.cos(a), FLOOR - 330 + 600 * Math.sin(a)]; }, 0.25],   // gira a lanterna (farol)
  ];
  function aimT(t) {
    if (t >= RESET) return AIMK[0][1](t);
    let i = 0; while (i < AIMK.length - 1 && t >= AIMK[i + 1][0]) i++;
    const cur = AIMK[i][1](t); if (i === 0) return cur;
    const [t1, , d] = AIMK[i], u = easeInOut(seg(t, t1, t1 + (d || 0.3)));
    return u >= 1 ? cur : P2(AIMK[i - 1][1](t1), cur, u);
  }

  // ---------- personagens ----------
  const ego = (t) => {
    if (t >= RESET || t < GO1) { const c = capT(t); return aimHand(sitEdge(SX, SEATY, { lean: -0.12, head: -0.15 + 0.04 * Math.sin(1.3 * c), hands: (h) => [[h[0] + 66, h[1] + 10], [h[0] + 40, h[1] - 40]] }), 1, aimT(t)); }
    const S = seqSt([
      [GO1, (tt) => sitEdge(SX, SEATY, { lean: 0.3, head: -0.25, hands: (h) => [[h[0] + 70, h[1] - 10], [h[0] + 40, h[1] - 40]] }), 0.08],   // vê ela
      [ESTAND, (tt) => standSt(SX + 30, { lean: 0.25 }), 0.15],
      [ERUN0, (tt) => goSeg(tt, ERUN0, HIT1, SX + 30, 600, { mode: 'run', ease: (q) => q }), 0.12],
      [HIT1 - 0.06, (tt) => { const x = lerp(600, 640, seg(tt, HIT1 - 0.06, HIT1 + 0.2)); return setHand(setHand(runSt(x, 1.2, { lean: 0.8 }), 0, [x + 95, FLOOR - 250]), 1, [x + 70, FLOOR - 230]); }, 0.06],   // a ombrada
      [2.15, (tt) => standSt(640, { lean: -0.12, head: -0.35 + 0.08 * Math.sin(tt * 14), hands: (y) => [[680, y - 40], [640, y - 30]] }), 0.25],   // ri
      [EBACK0, (tt) => goSeg(tt, EBACK0, ESIT1 - 0.1, 640, SX + 20), 0.25],
      [ESIT1 - 0.1, (tt) => sitEdge(SX, SEATY, { lean: 0.05 }), 0.2],
      [YAWN, (tt) => sitEdge(SX, SEATY, { lean: -0.3, head: -0.45, hands: (h) => [[h[0] + 30, h[1] - 210], [h[0] + 40, h[1] - 40]] }), 0.4],   // boceja e se espreguiça
      [MCAUGHT, (tt) => sitEdge(SX, SEATY, { lean: 0.35, head: -0.2 }), 0.08],
      [ERUN1, (tt) => goSeg(tt, ERUN1, ESNATCH - 0.12, SX + 20, 570, { mode: 'run' }), 0.1],
      [ESNATCH - 0.12, (tt) => { const st = standSt(590, { lean: 0.05, head: -0.35 }); const m = rigW(mot(Math.min(tt, ESNATCH))).hF; return setHand(st, 0, tt < ESNATCH ? m : P2(m, [620, FLOOR - 340], smooth(seg(tt, ESNATCH, ESNATCH + 0.2)))); }, 0.1],   // toma a taça
      [EKICK - 0.05, (tt) => setHand(standSt(590, { lean: -0.3, fF: [710, FLOOR - 150], fB: [560, FLOOR - 12] }), 0, [620, FLOOR - 340]), 0.08, easeOut],   // o chute
      [EKICK + 0.25, (tt) => { const x = lerp(590, 470, smooth(seg(tt, EKICK + 0.25, EPUT - 0.15))); return setHand(standSt(x, { lean: 0.1 }), 0, P2([x + 40, FLOOR - 330], [TX, PEDTOP - 22], smooth(seg(tt, EPUT - 0.3, EPUT)))); }, 0.15],   // devolve a taça
      [EBACK1, (tt) => goSeg(tt, EBACK1, ESIT2 - 0.1, 470, SX + 20), 0.2],
      [ESIT2 - 0.1, (tt) => sitEdge(SX, SEATY, { lean: 0.1 }), 0.2],
      [9.9, (tt) => sitEdge(SX, SEATY, { lean: 0.4, head: -0.1 }), 0.3],   // aperta os olhos para a "estátua"
      [ELEAVE, (tt) => setHand(standSt(SX + 40, { lean: 0.35, head: 0.1 }), 1, [SX + 12, SEATY - 30]), 0.2],   // deixa a lanterna no banquinho
      [EHIDE, (tt) => goSeg(tt, EHIDE, 11.45, SX + 40, 500, { mode: 'sneak', ly: -30 }), 0.15],   // vai para trás do pedestal no escuro
      [11.45, (tt) => { const st = kneelSt(505, { lean: 0.2, head: -0.1 }); st.ly = -30; return st; }, 0.2],
      [EPOP, (tt) => { const st = standSt(520, { lean: 0.0, head: -0.2 }); st.ly = -30; return st; }, 0.2],   // levanta atrás do pedestal
      [12.0, (tt) => { const u = smooth(seg(tt, 12.0, ETAP)), st = standSt(lerp(520, 615, u), { lean: 0.1 }); st.ly = lerp(-30, 0, u); return st; }, 0.1],
      [ETAP, (tt) => setHand(standSt(615, { lean: 0.15, head: -0.3 }), 0, [700, FLOOR - 255]), 0.08],   // toca no ombro dela
      [EGRAB2 - 0.08, (tt) => { const d = rigW(dis(Math.min(tt, EGRAB2))).hF; return setHand(standSt(615, { lean: 0.1 }), 0, tt < EGRAB2 ? d : P2(d, [640, FLOOR - 345], smooth(seg(tt, EGRAB2, EGRAB2 + 0.15)))); }, 0.08],
      [ESWEEP, (tt) => setHand(standSt(615, { lean: -0.25, fF: [720, FLOOR - 30], fB: [590, FLOOR - 12] }), 0, [640, FLOOR - 345]), 0.08, easeOut],   // a rasteira
      [12.75, (tt) => setHand(standSt(650, { face: -1, lean: 0.12 }), 0, P2([610, FLOOR - 330], [TX, PEDTOP - 22], smooth(seg(tt, 12.8, EPUT2)))), 0.2],   // devolve a taça
      [13.15, (tt) => goSeg(tt, 13.15, EPICK - 0.05, 650, SX + 40), 0.2],
      [EPICK - 0.05, (tt) => setHand(standSt(SX + 40, { face: -1, lean: 0.35 }), 1, [SX + 12, SEATY - 30]), 0.1],   // pega a lanterna
      [ESIT3, (tt) => sitEdge(SX, SEATY, { lean: 0.05 }), 0.2],
      [ECATCH2, (tt) => sitEdge(SX, SEATY, { lean: 0.35, head: -0.2 }), 0.08],
      [ERUN2, (tt) => goSeg(tt, ERUN2, TUG0 - 0.05, SX + 20, TX - 100, { mode: 'run' }), 0.1],
      [TUG0 - 0.05, (tt) => { const x = egoXT(tt), pull = tt < TUGB ? 1 : tt < BLIND ? -0.6 : 0.3; return setHand(standSt(x, { lean: -0.3 * pull + 0.05, head: -0.2, fF: [x + 40, FLOOR - 12], fB: [x - 45, FLOOR - 12] }), 0, tt < TUG0 ? [TX, PEDTOP - 22] : [tugX(tt), FLOOR - 296]); }, 0.08],   // cabo de guerra pela taça
      [KICK2 - 0.05, (tt) => { const x = egoXT(KICK2); return setHand(standSt(x, { lean: -0.32, fF: [x + 140, FLOOR - 170], fB: [x - 30, FLOOR - 12] }), 0, [x + 70, FLOOR - 330]); }, 0.08, easeOut],   // o chute
      [SHOW, (tt) => { const x = egoXT(KICK2); return setHand(standSt(x, { lean: -0.08, head: -0.45 + 0.05 * Math.sin(tt * 9) }), 0, [x + 30, FLOOR - 470 + 10 * Math.sin(TAU * tt / 0.5)]); }, 0.3],   // se exibe: taça no alto, lanterna girando
      [TOSSF - 0.1, (tt) => { const x = egoXT(KICK2); return setHand(setHand(standSt(x, { lean: 0.0, head: 0.25 }), 0, [x + 50, FLOOR - 360]), 1, [x + 20, FLOOR - 440]); }, 0.12],   // joga a lanterna para cima e beija a taça
      [19.15, (tt) => { const x = egoXT(KICK2); return setHand(standSt(x, { lean: -0.12, head: -0.5 + 0.04 * Math.sin(tt * 3) }), 0, [x + 25, FLOOR - 470]); }, 0.4],   // admira a taça, não vê nada
      [ESTAG, (tt) => { const u = seg(tt, ESTAG, ELAND), x = lerp(egoXT(KICK2), 300, easeOut(u)), w = Math.sin(TAU * u * 1.5);
        const st = stumbleBack(x, { kick: 40 * Math.max(0, w) }); setHand(st, 1, add(rootW(st), [10, -60])); return setHand(st, 0, tt < TOSS ? [x + 40, FLOOR - 460] : [x - 30, FLOOR - 400]); }, 0.06],   // cego: cambaleia para trás e solta a taça
      [ELAND, (tt) => floorSit(300, { lean: -0.85, head: 0.4, kneeUp: 50, hands: (y) => [[330, y - 150], [250, FLOOR - 14]] }), 0.1, easeIn],
      [22.3, (tt) => floorSit(300, { lean: 0.25, head: 0.55, hands: (y) => [[316 + 8 * Math.sin(tt * 18), y - 150], [296, y - 156]] }), 0.4],   // esfrega os olhos
      [26.6, (tt) => floorSit(300, { lean: -0.12, head: -0.3, hands: (y) => [[360, y - 40], [240, FLOOR - 14]] }), 0.6],   // olha para ela
    ], t);
    // a mão de trás segura a lanterna enquanto ela é dele
    if ((t < ELEAVE || (t >= EPICK && t < TOSSF))) aimHand(S, 1, aimT(t));
    return S;
  };
  const obs = (t) => {
    if (t >= RESET || t < GO1) {   // a capa: na ponta dos pés, a mão a um palmo da taça, tremendo
      const c = capT(t), x = 655 - 4 * c, st = standSt(x, { face: -1, lean: 0.26, head: -0.2, fF: [x - 30, FLOOR - 26], fB: [x + 52, FLOOR - 36] });
      setHand(st, 0, [TX + 46 + 3 * jitOf(t, 0.4), PEDTOP - 40 + 3 * jitOf(t, 1.1)]); setHand(st, 1, [x + 60, FLOOR - 200]);
      return tense(st, t, 1.3, 0.05);
    }
    return seqSt([
      [GO1, (tt) => { const st = standSt(665, { face: -1, lean: -0.22, head: -0.35 }); setHand(st, 0, [620, FLOOR - 340]); return setHand(st, 1, [650, FLOOR - 320]); }, 0.08],   // a luz na cara
      [OLUNGE, (tt) => { const st = standSt(640, { face: -1, lean: 0.45, head: -0.25, fF: [600, FLOOR - 12], fB: [700, FLOOR - 20] }); setHand(st, 0, [TX + 22 + 6 * Math.sin(tt * 30), PEDTOP - 30]); return setHand(st, 1, [700, FLOOR - 180]); }, 0.4],   // vai na taça mesmo assim
      [HIT1, (tt) => { const u = seg(tt, HIT1, OFALL1), x = lerp(650, 900, easeOut(u)), y = -120 * Math.sin(Math.PI * clamp(u * 1.4)); return lift(stumbleBack(x, { face: -1, kick: 60 }), y); }, 0.05],   // voa
      [OFALL1 - 0.1, (tt) => floorSit(lerp(900, OCX, easeOut(seg(tt, OFALL1 - 0.1, 2.9))), { face: -1, lean: -0.8, head: 0.3, kneeUp: 30 }), 0.12, easeIn],   // desliza até o canto escuro
      [3.1, (tt) => floorSit(OCX, { face: -1, lean: 0.1, head: 0.35 + 0.04 * breathe(tt), hands: (y) => [[OCX - 60, y - 50], [OCX + 50, FLOOR - 14]] }), 0.5],
      [6.2, (tt) => floorSit(OCX, { face: -1, lean: 0.25, head: -0.1 + 0.03 * breathe(tt), hands: (y) => [[OCX - 70, y - 40], [OCX + 50, FLOOR - 14]] }), 0.5],   // olha a taça
      [ORISE, (tt) => kneelSt(OCX - 10, { face: -1, lean: 0.45, head: -0.3 }), 0.25],
      [ORUN, (tt) => tense(goSeg(tt, ORUN, TUG0 - 0.05, OCX - 10, TX + 100, { mode: 'run', lean: 0.5 }), tt, 1.3), 0.15],   // corre direto pela luz
      [TUG0 - 0.05, (tt) => { const x = tugX(tt) + 100, pull = tt < TUGB ? -0.5 : 1; const st = standSt(x, { face: -1, lean: -0.32 * pull + 0.05, head: -0.15, fF: [x - 40, FLOOR - 12], fB: [x + 45, FLOOR - 12] });
        const cp = cupAt(Math.max(tt, TUG0)); setHand(st, 0, [cp[0] + 30, cp[1] - 58]); return setHand(st, 1, [cp[0] + 36, cp[1] - 40]); }, 0.08],   // cabo de guerra pela taça
      [OLET, (tt) => { const x = tugX(OLET) + 100, st = standSt(x, { face: -1, lean: -0.3, head: -0.4 }); setHand(st, 0, add(rootW(st), [-20, -70])); return setHand(st, 1, add(rootW(st), [-5, -80])); }, 0.08],   // a luz nos olhos
      [KICK2, (tt) => { const u = seg(tt, KICK2, OLAND), x = lerp(tugX(OLET) + 100, 925, easeOut(u)), y = -110 * Math.sin(Math.PI * u); return lift(stumbleBack(x, { face: -1, kick: 70 }), y); }, 0.05],   // voa
      [OLAND, (tt) => floorSit(925, { face: -1, lean: -0.85, head: 0.35, kneeUp: 40 }), 0.1, easeIn],
      [OPRONE, (tt) => proneSt(935, { face: -1, head: -0.3 }), 0.35],   // vira de bruços
      [17.95, (tt) => proneSt(lerp(935, 925, seg(tt, 17.95, 18.8)), { face: -1, head: -0.35 + 0.05 * Math.sin(tt * 7), reach: 20 + 20 * Math.sin(tt * 7), lift: 6 }), 0.3],   // tenta se arrastar
      [18.85, (tt) => proneSt(925, { face: -1, head: 0.15 + 0.03 * breathe(tt) }), 0.4],   // desaba
      [FSTOP - 0.1, (tt) => proneSt(925, { face: -1, head: -0.45 }), 0.35],   // a luz no rosto: levanta a cabeça
      [GRIP - 0.12, (tt) => setHand(proneSt(925, { face: -1, head: -0.5 }), 0, [FLREST[0] + 8, FLREST[1] - 8]), 0.12],   // a mão fecha na lanterna
      [AIM, (tt) => { const st = kneelSt(905, { face: -1, lean: 0.15, head: -0.2 }); aimHand(st, 0, [egoXT(KICK2) + 20, FLOOR - 330], 100); return setHand(st, 1, [960, FLOOR - 60]); }, 0.1],   // aponta nos olhos dele
      [21.1, (tt) => { const st = standSt(880, { face: -1, lean: -0.05, head: -0.3 }); aimHand(st, 0, [330, FLOOR - 250], 95); return setHand(st, 1, [840, FLOOR - 380]); }, 0.25],   // de pé, a outra mão no alto
      [OCATCH, (tt) => { const st = standSt(880, { face: -1, lean: 0.05, head: -0.2 }); aimHand(st, 0, [330, FLOOR - 120], 95); return setHand(st, 1, [845, FLOOR - 350]); }, 0.12],   // pega a taça no ar
      [ORAISE, (tt) => { const p = 18 * Math.sin(TAU * tt / 0.5), st = standSt(880, { face: -1, lean: -0.05, head: -0.35 }); setHand(st, 1, [850, FLOOR - 430 + p]); return aimHand(st, 0, [850, FLOOR - 700], 80); }, 0.3],   // taça no alto, a lanterna iluminando
      [ORELAX, (tt) => { const st = standSt(880, { face: -1, lean: 0.02, head: -0.05 + 0.03 * breathe(tt) }); setHand(st, 1, [835, FLOOR - 300]); return aimHand(st, 0, [600, FLOOR + 20], 80); }, 0.6],   // a dona da taça
    ], t);
  };
  const mot = (t) => {
    const benchSit = (tt) => sitEdge(MB, BENCHY, { face: -1, lean: 0.2, head: -0.1 + 0.08 * Math.sin(tt * 5), hands: (h) => [[h[0] + 70, h[1] - 10 - 10 * hop(tt)], [h[0] + 50, h[1] - 8]] });
    if (t >= RESET || t < MUP) return benchSit(t);
    return seqSt([
      [MUP, benchSit],
      [MUP + 0.01, (tt) => bounceSt(MB - 30, -1, tt), 0.25],   // se anima
      [MRUN0, (tt) => goSeg(tt, MRUN0, MGRAB - 0.1, MB - 30, 650, { mode: 'run', lean: 0.55 }), 0.1],   // dispara
      [MGRAB - 0.1, (tt) => setHand(standSt(650, { face: -1, lean: 0.3 }), 0, [TX, PEDTOP - 22]), 0.1],
      [MCELEB, (tt) => armsUp(650, -1, { dy: -16 * hop(tt), pump: 26 * Math.sin(TAU * tt / 0.38) }), 0.15],   // comemora antes da hora
      [ESNATCH, (tt) => armsUp(650, -1, { head: 0.2 }), 0.1],
      [EKICK, (tt) => floorSit(lerp(660, MB - 40, easeOut(seg(tt, EKICK, MSLIDE1))), { face: -1, lean: -0.6, head: 0.3, kneeUp: 30, hands: (y) => [[680, y - 120], [640, y - 130]].map((p) => [p[0] - 660 + lerp(660, MB - 40, easeOut(seg(tt, EKICK, MSLIDE1))), p[1]]) }), 0.1, easeIn],   // desliza de bunda
      [MSLIDE1, (tt) => floorSit(MB - 40, { face: -1, lean: -0.85, head: 0.4, kneeUp: 50 }), 0.1],   // bate no banco
      [7.6, (tt) => sitEdge(MB, BENCHY, { face: -1, lean: -0.15, head: 0.1, hands: (h) => [[h[0] + 26, h[1] - 72], [h[0] + 10, h[1] - 66]] }), 0.35],   // emburrada
      [DFALL, (tt) => sitEdge(MB, BENCHY, { face: -1, lean: 0.2, head: 0.4, hands: (h) => [[h[0] + 20, h[1] - 150], [h[0] + 2, h[1] - 156]] }), 0.25],   // a trapaça do Ego
      [14.4, (tt) => sitEdge(MB, BENCHY, { face: -1, lean: 0.35, head: -0.1, hands: (h) => [[h[0] + 70, h[1] - 30], [h[0] + 50, h[1] - 28]] }), 0.4],   // torce
      [CHEER, (tt) => bounceSt(MB - 30, -1, tt), 0.35],
    ], t);
  };
  const dis = (t) => {
    const benchSit = (tt) => sitEdge(DB, BENCHY, { face: -1, lean: 0.08, head: -0.05 });
    if (t >= RESET || t < DUP) return benchSit(t);
    return seqSt([
      [DUP, benchSit],
      [DUP + 0.01, (tt) => standSt(DB - 20, { face: -1, lean: 0.15, head: -0.1 }), 0.25],
      [DMOV1, (tt) => goSeg(tt, DMOV1, DFRZ1, DB - 20, 1060, { mode: 'sneak' }), 0.1],
      [DFRZ1, (tt) => standSt(1060, { face: -1, lean: 0.02, head: -0.05, fF: [1045, FLOOR - 12], fB: [1100, FLOOR - 70], hands: (y) => [[1060 + 70, y - 190], [1060 - 30, y - 40]] }), 0.08],   // congela
      [DMOV2, (tt) => goSeg(tt, DMOV2, DCLIMB, 1060, BX + 40, { mode: 'sneak' }), 0.1],
      [DCLIMB, (tt) => { const u = smooth(seg(tt, DCLIMB, DSTAT)); return lift(standSt(lerp(BX + 40, BX, u), { face: -1, lean: 0.3 * (1 - u) }), -(FLOOR - BTOP) * u); }, 0.1],   // sobe no pedestal do busto
      [DSTAT, (tt) => { const st = lift(standSt(BX, { face: -1, lean: 0.12, head: 0.25, fF: [BX - 12, FLOOR - 12], fB: [BX + 30, FLOOR - 12] }), -(FLOOR - BTOP)); setHand(st, 0, [BX - 8, BTOP - 268]); return setHand(st, 1, [BX + 30, BTOP - 150]); }, 0.12],   // vira estátua (o pensador)
      [DDOWN, (tt) => standSt(BX + 30, { face: -1, lean: 0.2 }), 0.15],
      [DMOV3, (tt) => goSeg(tt, DMOV3, DGRAB - 0.1, BX + 30, 660, { mode: 'sneak' }), 0.1],
      [DGRAB - 0.1, (tt) => setHand(standSt(660, { face: -1, lean: 0.2 }), 0, [TX, PEDTOP - 22]), 0.1],
      [DGRAB + 0.1, (tt) => setHand(standSt(665, { face: -1, lean: 0.0, head: 0.15 }), 0, [625, FLOOR - 290]), 0.3],   // segura com cuidado
      [DTURN, (tt) => setHand(standSt(680, { face: 1, lean: 0.1 }), 0, [705, FLOOR - 290]), 0.15],   // vira para sair
      [ETAP + 0.08, (tt) => setHand(standSt(690, { face: -1, lean: -0.2, head: -0.25 }), 0, [650, FLOOR - 300]), 0.1],   // o toque no ombro
      [EGRAB2, (tt) => standSt(690, { face: -1, lean: -0.15, head: -0.1, hands: (y) => [[740, y - 110], [720, y - 100]] }), 0.1],
      [ESWEEP + 0.03, (tt) => { const u = seg(tt, ESWEEP + 0.03, DFALL); return lift(stumbleBack(lerp(700, 740, u), { face: -1, kick: 90 }), -60 * Math.sin(Math.PI * u)); }, 0.05],   // a rasteira
      [DFALL, (tt) => floorSit(745, { face: -1, lean: -0.85, head: 0.3, kneeUp: 40 }), 0.1, easeIn],
      [13.2, (tt) => standSt(745, { face: -1, lean: 0.05, head: 0.2 + 0.15 * Math.sin(tt * 6) }), 0.35],   // balança a cabeça
      [13.55, (tt) => goSeg(tt, 13.55, 14.45, 745, DB - 10), 0.25],
      [14.45, (tt) => sitEdge(DB, BENCHY, { face: -1, lean: 0.1, head: 0.05 }), 0.3],
      [CHEER + 0.2, (tt) => clapSt(DB - 20, -1, tt), 0.45],
    ], t);
  };
  const stateOf = { ego, obs, mot, dis };

  // ---------- a taça e a lanterna ----------
  const handOf = (k, t, which) => { const r = rigW(stateOf[k](t)); return which === 'B' ? r.hB : r.hF; };
  const cupFrom = (k, t, which) => add(handOf(k, t, which), [0, 22]);
  function cupAt(t) {   // ponto de baixo da taça
    if (t >= RESET || t < MGRAB) return PED;
    if (t < ESNATCH) return cupFrom('mot', t);
    if (t < EPUT) return cupFrom('ego', t);
    if (t < DGRAB) return PED;
    if (t < EGRAB2) return cupFrom('dis', t);
    if (t < EPUT2) return cupFrom('ego', t);
    if (t < TUG0) return PED;
    if (t < TOSS) return cupFrom('ego', t);
    if (t < OCATCH) { const a = cupFrom('ego', TOSS), b = cupFrom('obs', OCATCH, 'B'), u = seg(t, TOSS, OCATCH); return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - 230 * Math.sin(Math.PI * u)]; }
    return cupFrom('obs', t, 'B');
  }
  const cupRot = (t) => (t >= TOSS && t < OCATCH ? TAU * 1.0 * seg(t, TOSS, OCATCH) : 0);
  function flashAt(t) {   // { p: ponta da lanterna, a: ângulo do facho }
    if (t >= RESET || t < ELEAVE || (t >= EPICK && t < TOSSF)) { const p = handOf('ego', t, 'B'); return { p, a: angTo(p, aimT(t)) }; }
    if (t < EPICK) { const p = [SX + 14, SEATY - 18]; return { p, a: angTo(p, [BX, FLOOR - 380]) }; }   // largada no banquinho, apontada para a "estátua"
    const aRest = angTo(FLREST, [FLREST[0] + 40, FLOOR - 62]);
    if (t < FLAND) { const p0 = handOf('ego', TOSSF, 'B'), u = seg(t, TOSSF, FLAND), p1 = [575, FLOOR - 14];
      return { p: [lerp(p0[0], p1[0], u), lerp(p0[1], p1[1], u) - 260 * Math.sin(Math.PI * Math.min(1, u * 1.15))], a: -1.2 + 16 * (t - TOSSF) }; }
    if (t < GRIP) { const u = easeOut(seg(t, FLAND, FSTOP)); return { p: [lerp(575, FLREST[0], u), FLOOR - 12 - 14 * Math.abs(Math.sin(9 * u)) * (1 - u)], a: aRest + 5 * TAU * (1 - u) * (1 - u) }; }
    const p = handOf('obs', t, 'F'), o = stateOf.obs(t), eh = rigW(stateOf.ego(t)).head, me = rigW(o).head;
    if (t < AIM) return { p, a: angTo(p, me) + 0.1 };
    if (t < ORAISE) return { p, a: lerp(angTo(p, me), angTo(p, eh), smooth(seg(t, AIM, AIM + 0.06))) };
    const cp = cupAt(t);
    if (t < ORELAX) return { p, a: angTo(p, [cp[0], cp[1] - 40]) };
    return { p, a: angTo(p, [600, FLOOR + 20]) };
  }
  const beamHit = (F, q) => { const v = [q[0] - F.p[0], q[1] - F.p[1]], d = Math.hypot(v[0], v[1]); if (d < 30) return 0.5;
    const da = Math.abs(angD(Math.atan2(v[1], v[0]), F.a)); return (1 - smooth(seg(da, 0.1, 0.2))) * clamp(1.25 - d / 1700); };
  const bustAt = (t) => { if (t >= RESET || t < BHIT) return { x: BX, y: BTOP, r: 0 };
    const u = seg(t, BHIT, BHIT + 0.45); return { x: lerp(BX, 935, u), y: lerp(BTOP, FLOOR - 4, easeIn(u)), r: 1.7 * u }; };

  const statesAt = (w) => { const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](w); R[k] = rigP(S[k]); } return { S, R }; };
  const hipW = (k, w) => { const st = stateOf[k](w); return [st.x, st.hipY]; };

  // ---------- câmera: planos de 1–2 s, transições suaves; alguns seguem alguém (fol) ----------
  const F0 = { cx: 450, cy: FLOOR - 240, s: 1.38, r: -0.02, fx: 1 };   // capa: o guarda distraído, ela a um palmo da taça
  const fol = (k, o) => Object.assign({ s: 1.6, r: 0, fx: 1, fol: k, dx: 0, dy: -60 }, o);
  const SH = [
    [0.0, F0, 0],
    [GO1, { cx: 520, cy: FLOOR - 250, s: 1.55, r: 0.04, fx: 1 }, 0.14],        // a luz cai nela
    [0.95, { cx: 470, cy: FLOOR - 240, s: 1.25, r: -0.02, fx: 1 }, 0.3],       // o Ego corre
    [1.7, { cx: 720, cy: FLOOR - 240, s: 1.5, r: 0.05, fx: 1 }, 0.15],         // a ombrada: ela voa e derruba o busto
    [2.35, { cx: 930, cy: FLOOR - 170, s: 1.55, r: -0.02, fx: 1 }, 0.3],       // no canto escuro, do lado do banco
    [3.1, { cx: 450, cy: FLOOR - 270, s: 1.1, r: 0, fx: 1 }, 0.4],             // o Ego volta para o banquinho
    [4.05, { cx: 900, cy: FLOOR - 240, s: 1.35, r: 0.03, fx: 1 }, 0.35],       // a Motivação dispara
    [4.75, { cx: 640, cy: FLOOR - 280, s: 1.6, r: -0.03, fx: 1 }, 0.25],       // pega a taça e comemora
    [5.4, { cx: 440, cy: FLOOR - 270, s: 1.15, r: 0.03, fx: 1 }, 0.18],        // o facho desce nela; ele corre
    [6.0, { cx: 600, cy: FLOOR - 260, s: 1.7, r: -0.04, fx: 1 }, 0.15],        // toma a taça + chute
    [6.45, { cx: 860, cy: FLOOR - 220, s: 1.1, r: 0.02, fx: 1 }, 0.25],        // desliza até o banco
    [7.25, { cx: 1200, cy: FLOOR - 210, s: 1.65, r: -0.03, fx: 1 }, 0.3],      // bate no banco; a Disciplina levanta
    [8.0, { cx: 820, cy: FLOOR - 280, s: 0.98, r: 0, fx: 1 }, 0.4],            // anda quando o facho está longe
    [8.65, { cx: 1060, cy: FLOOR - 250, s: 1.75, r: 0.04, fx: 1 }, 0.2],       // congela no facho
    [9.15, { cx: 700, cy: FLOOR - 300, s: 1.15, r: -0.02, fx: 1 }, 0.35],      // sobe no pedestal do busto
    [9.9, { cx: 820, cy: FLOOR - 400, s: 1.9, r: 0.03, fx: 1 }, 0.25],         // estátua dentro do facho
    [10.45, { cx: 420, cy: FLOOR - 260, s: 1.35, r: -0.03, fx: 1 }, 0.3],      // ele larga a lanterna e some no escuro
    [11.2, { cx: 610, cy: FLOOR - 280, s: 1.65, r: 0.03, fx: 1 }, 0.3],        // ela pega a taça; ele levanta atrás do pedestal
    [12.1, { cx: 660, cy: FLOOR - 250, s: 1.85, r: -0.04, fx: 1 }, 0.15],      // toque no ombro, rasteira
    [12.8, { cx: 520, cy: FLOOR - 270, s: 1.12, r: 0.02, fx: 1 }, 0.35],       // devolve a taça; volta para o banquinho
    [13.75, { cx: 880, cy: FLOOR - 230, s: 1.4, r: -0.03, fx: 1 }, 0.3],       // a Obsessão levanta do escuro, vermelha
    [14.25, fol('obs', { s: 1.45, r: 0.04, dx: -90, dy: -100 }), 0.2],         // corre pela luz
    [15.05, { cx: 560, cy: FLOOR - 270, s: 1.7, r: -0.03, fx: 1 }, 0.15],      // os dois agarram a taça
    [15.8, { cx: 545, cy: FLOOR - 260, s: 1.95, r: 0.04, fx: 1 }, 0.2],        // ela puxa de volta
    [16.4, { cx: 650, cy: FLOOR - 300, s: 2.2, r: -0.03, fx: 1 }, 0.12],       // a lanterna nos olhos dela
    [16.75, { cx: 720, cy: FLOOR - 260, s: 1.2, r: 0.03, fx: 1 }, 0.14],       // o chute: ela voa
    [17.45, { cx: 500, cy: FLOOR - 340, s: 1.45, r: -0.02, fx: 1 }, 0.3],      // ele se exibe; o facho gira
    [18.45, { cx: 620, cy: FLOOR - 300, s: 1.1, r: 0.02, fx: 1 }, 0.3],        // joga a lanterna; ela cai e rola
    [19.3, { cx: 830, cy: FLOOR - 90, s: 1.75, r: 0.02, fx: 1 }, 0.4],         // silêncio: a lanterna para do lado dela
    [SM0, { cx: 790, cy: FLOOR - 25, s: 3.0, r: 0.05, fx: 1 }, 0.22],          // câmera lenta: a mão na lanterna
    [20.6, { cx: 810, cy: FLOOR - 60, s: 2.8, r: -0.03, fx: 1 }, 0.16],        // o rosto
    [20.95, { cx: 600, cy: FLOOR - 260, s: 1.15, r: -0.05, fx: 1 }, 0.14],     // o facho nos olhos dele
    [21.75, { cx: 760, cy: FLOOR - 320, s: 1.45, r: 0.03, fx: 1 }, 0.25],      // pega a taça no ar
    [23.1, { cx: 1190, cy: FLOOR - 250, s: 1.4, r: -0.02, fx: 1 }, 0.35],      // a Motivação pula, a Disciplina aplaude
    [24.4, { cx: 600, cy: FLOOR - 270, s: 1.2, r: 0.02, fx: 1 }, 0.4],         // o Ego no chão esfregando os olhos
    [26.1, { cx: 780, cy: FLOOR - 400, s: 0.92, r: 0.02, fx: 1 }, 0.45],       // aberto, com o luar
    [28.0, { cx: 340, cy: FLOOR - 140, s: 1.85, r: 0.03, fx: 1 }, 0.45],       // o Ego olha para ela
    [29.6, { cx: 860, cy: FLOOR - 330, s: 1.65, r: -0.02, fx: 1 }, 0.45],      // ela com a taça
    [UP0, { cx: 770, cy: FLOOR + 40, s: 0.9, r: 0, fx: 1 }, 0.45],             // durante o teclado: a cena inteira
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

  // ---------- cenário: salão do museu à noite, janelões com luar, piso encerado ----------
  const WINS = [-420, 160, 740, 1320];   // x da esquerda de cada janelão (260 de largura)
  const lit = (F, q) => beamHit(F, q);
  function drawBG(c, t, F) {
    const wall = c.createLinearGradient(0, FLOOR - 1500, 0, FLOOR); wall.addColorStop(0, '#0b0b0e'); wall.addColorStop(1, '#1c1c21');
    c.fillStyle = wall; c.fillRect(-1400, FLOOR - 2400, 4400, 2410);
    c.fillStyle = 'rgba(255,255,255,0.025)'; for (let x = -1400; x < 3000; x += 300) c.fillRect(x, FLOOR - 1500, 40, 1500);   // colunas
    for (const x of WINS) {   // janelões em arco com luar
      const top = FLOOR - 1180, bot = FLOOR - 430, w = 260;
      c.fillStyle = OUT; c.beginPath(); c.moveTo(x - 12, bot + 12); c.lineTo(x - 12, top + w / 2); c.arc(x + w / 2, top + w / 2, w / 2 + 12, Math.PI, 0); c.lineTo(x + w + 12, bot + 12); c.closePath(); c.fill();
      const g = c.createLinearGradient(0, top, 0, bot); g.addColorStop(0, '#5d6068'); g.addColorStop(1, '#2c2e35');
      c.fillStyle = g; c.beginPath(); c.moveTo(x, bot); c.lineTo(x, top + w / 2); c.arc(x + w / 2, top + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, bot); c.closePath(); c.fill();
      c.strokeStyle = OUT; c.lineWidth = 8; c.beginPath(); c.moveTo(x + w / 2, top); c.lineTo(x + w / 2, bot); for (const y of [top + 260, top + 470]) { c.moveTo(x, y); c.lineTo(x + w, y); } c.stroke();
      c.fillStyle = '#1a1a1f'; c.fillRect(x - 24, bot + 8, w + 48, 18);
    }
    c.save(); c.globalAlpha = 0.5; c.filter = 'blur(40px)'; disc(c, [WINS[2] + 180, FLOOR - 1040], 70, '#e9e8e2'); c.restore();   // a lua atrás do vidro
    disc(c, [WINS[2] + 180, FLOOR - 1040], 34, '#cfcfca');
    for (const [x, y, w, h] of [[-160, FLOOR - 820, 200, 260], [1040, FLOOR - 860, 180, 300]]) {   // quadros na parede
      c.fillStyle = OUT; c.fillRect(x - 14, y - 14, w + 28, h + 28); c.fillStyle = '#3a3a40'; c.fillRect(x - 8, y - 8, w + 16, h + 16); c.fillStyle = '#1e1f24'; c.fillRect(x, y, w, h);
    }
    c.fillStyle = '#121216'; c.fillRect(-1400, FLOOR - 60, 4400, 54); c.fillStyle = '#26262c'; c.fillRect(-1400, FLOOR - 64, 4400, 6);   // rodapé
    const fl = c.createLinearGradient(0, FLOOR - 6, 0, FLOOR + 700); fl.addColorStop(0, '#2b2b30'); fl.addColorStop(0.35, '#17171b'); fl.addColorStop(1, '#070708');
    c.fillStyle = fl; c.fillRect(-1400, FLOOR - 6, 4400, 1400);   // piso encerado
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; for (const y of [FLOOR + 50, FLOOR + 140, FLOOR + 270]) { c.beginPath(); c.moveTo(-1400, y); c.lineTo(3000, y); c.stroke(); }
    for (const x of WINS) {   // o luar no piso
      c.fillStyle = 'rgba(200,204,214,0.07)'; c.beginPath(); c.moveTo(x + 60, FLOOR - 2); c.lineTo(x + 330, FLOOR - 2); c.lineTo(x + 560, FLOOR + 260); c.lineTo(x + 200, FLOOR + 260); c.closePath(); c.fill();
    }
    // o canto escuro da direita (onde a Obsessão cai)
    const dk = c.createLinearGradient(880, 0, 1180, 0); dk.addColorStop(0, 'rgba(0,0,0,0)'); dk.addColorStop(1, 'rgba(0,0,0,0.35)'); c.fillStyle = dk; c.fillRect(880, FLOOR - 1500, 2000, 2200);
  }
  function drawBench(c, t, F) {
    const col = rgb(mixC([40, 40, 44], [150, 150, 156], 0.35 + 0.6 * lit(F, [1300, BENCHY])));
    for (const x of [1200, 1420]) { strokePts(c, [[x, BENCHY], [x, FLOOR - 6]], 18, OUT); strokePts(c, [[x, BENCHY], [x, FLOOR - 6]], 10, col); }
    c.fillStyle = OUT; c.fillRect(1160, BENCHY - 12, 300, 26); c.fillStyle = col; c.fillRect(1166, BENCHY - 7, 288, 16);
  }
  function drawStool(c, t, F) {
    const col = rgb(mixC([50, 50, 54], [180, 180, 186], 0.35 + 0.6 * lit(F, [SX, SEATY]))), s2 = (pts, w) => { strokePts(c, pts, w + 8, OUT); strokePts(c, pts, w, col); };
    s2([[SX - 30, SEATY], [SX - 40, FLOOR - 6]], 8); s2([[SX + 30, SEATY], [SX + 40, FLOOR - 6]], 8); s2([[SX - 34, FLOOR - 50], [SX + 34, FLOOR - 50]], 6); s2([[SX - 44, SEATY], [SX + 44, SEATY]], 14);
  }
  function drawPedestal(c, x, top, w, t, F) {
    const L = 0.3 + 0.7 * lit(F, [x, top + 60]), col = rgb(mixC([44, 44, 48], [190, 190, 194], L)), cap = rgb(mixC([56, 56, 60], [214, 214, 218], L));
    c.fillStyle = OUT; c.fillRect(x - w / 2 - 6, top - 6, w + 12, FLOOR - top + 6); c.fillRect(x - w / 2 - 20, top - 22, w + 40, 30); c.fillRect(x - w / 2 - 16, FLOOR - 34, w + 32, 34);
    c.fillStyle = col; c.fillRect(x - w / 2, top, w, FLOOR - top - 6); c.fillStyle = cap; c.fillRect(x - w / 2 - 14, top - 17, w + 28, 20); c.fillRect(x - w / 2 - 10, FLOOR - 29, w + 20, 24);
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x + w / 2 - 22, top, 22, FLOOR - top - 6);
  }
  function drawBust(c, t, F) {
    const b = bustAt(t), L = 0.3 + 0.7 * lit(F, [b.x, b.y - 60]), col = rgb(mixC([60, 60, 64], [206, 204, 198], L));
    c.save(); c.translate(b.x, b.y); c.rotate(b.r);
    c.fillStyle = OUT; c.beginPath(); c.moveTo(-52, 4); c.quadraticCurveTo(-50, -60, 0, -64); c.quadraticCurveTo(50, -60, 52, 4); c.closePath(); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(-46, 0); c.quadraticCurveTo(-44, -54, 0, -58); c.quadraticCurveTo(44, -54, 46, 0); c.closePath(); c.fill();
    disc(c, [0, -100], 38, OUT); disc(c, [0, -100], 32, col); c.restore();
  }
  function drawCup(c, t, F) {
    const p = cupAt(t), r = cupRot(t), L = 0.4 + 0.6 * lit(F, [p[0], p[1] - 50]), col = rgb(mixC([90, 90, 92], [246, 244, 236], L));
    c.save(); c.translate(p[0], p[1] - 45); c.rotate(r); c.translate(0, 45);
    if (L > 0.6) { c.save(); c.globalAlpha = 0.5 * (L - 0.6) / 0.4; c.filter = 'blur(14px)'; disc(c, [0, -55], 60, '#fffbea'); c.restore(); }
    const s2 = (pts, w) => { strokePts(c, pts, w + 8, OUT); strokePts(c, pts, w, col); };
    s2([[-26, -64], [-40, -70], [-38, -50], [-22, -44]], 6); s2([[26, -64], [40, -70], [38, -50], [22, -44]], 6);   // alças
    c.fillStyle = OUT; c.fillRect(-26, -8, 52, 12); c.fillRect(-7, -40, 14, 36);
    c.beginPath(); c.moveTo(-34, -84); c.lineTo(34, -84); c.quadraticCurveTo(32, -36, 0, -34); c.quadraticCurveTo(-32, -36, -34, -84); c.closePath(); c.fill();
    c.fillStyle = col; c.fillRect(-21, -4, 42, 6); c.fillRect(-3, -38, 6, 34);
    c.beginPath(); c.moveTo(-29, -80); c.lineTo(29, -80); c.quadraticCurveTo(27, -40, 0, -38); c.quadraticCurveTo(-27, -40, -29, -80); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(-18, -74, 6, 26);
    c.restore();
  }
  function drawTorch(c, t, F) {   // a lanterna
    c.save(); c.translate(F.p[0], F.p[1]); c.rotate(F.a);
    c.fillStyle = OUT; c.fillRect(-30, -11, 52, 22); c.fillRect(16, -15, 16, 30);
    c.fillStyle = '#9a9aa0'; c.fillRect(-26, -7, 44, 14); c.fillStyle = '#c8c8cc'; c.fillRect(19, -11, 10, 22);
    c.fillStyle = '#fffdf0'; c.fillRect(28, -10, 4, 20); c.restore();
  }
  function drawBeam(c, t, F) {
    const L = 2200, h = 0.17, d0 = [Math.cos(F.a - h), Math.sin(F.a - h)], d1 = [Math.cos(F.a + h), Math.sin(F.a + h)], o = [F.p[0] + Math.cos(F.a) * 28, F.p[1] + Math.sin(F.a) * 28];
    c.save(); c.beginPath(); c.rect(-3000, FLOOR - 4000, 9000, 4030); c.clip();
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(o[0], o[1], 0, o[0], o[1], L); g.addColorStop(0, 'rgba(255,250,228,0.34)'); g.addColorStop(0.25, 'rgba(255,250,228,0.16)'); g.addColorStop(1, 'rgba(255,250,228,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(o[0], o[1]); c.lineTo(o[0] + d0[0] * L, o[1] + d0[1] * L); c.lineTo(o[0] + d1[0] * L, o[1] + d1[1] * L); c.closePath(); c.fill();
    c.restore();
    c.save(); c.globalCompositeOperation = 'lighter';
    const sa = Math.sin(F.a);   // a mancha de luz onde o facho bate no chão
    if (sa > 0.06) { const dd = (FLOOR - o[1]) / sa, hx = o[0] + Math.cos(F.a) * dd; if (dd > 0 && dd < 2200) { c.filter = 'blur(14px)'; c.fillStyle = 'rgba(255,250,230,0.22)'; c.beginPath(); c.ellipse(hx, FLOOR + 10, 60 + dd * 0.18 / Math.max(0.3, sa), 22, 0, 0, TAU); c.fill(); } }
    c.filter = 'blur(10px)'; disc(c, o, 26, 'rgba(255,252,236,0.55)'); c.restore();
  }
  const lightOf = (k, t, st, F) => { const p = [st.x, st.hipY - 80];
    return clamp(0.5 - 0.14 * smooth(seg(st.x, 930, 1100)) - 0.25 * clamp(-(st.ly || 0) / 30) + 0.6 * beamHit(F, p)); };
  function drawChar(c, k, t, st, R, F) {
    c.save();
    if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = {}; if (k === HERO) o.red = pain(t);
    drawSide(c, R, lightOf(k, t, st, F), o);
    c.restore();
  }
  function drawWorld(c, t, C, M, S, R, F) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawBG(c, t, F); drawBench(c, t, F); drawStool(c, t, F);
    const order = KS.slice().sort((a, b) => (S[a].ly || 0) - (S[b].ly || 0));
    for (const k of order) if ((S[k].ly || 0) < -6) drawChar(c, k, t, S[k], R[k], F);
    drawPedestal(c, TX, PEDTOP, 110, t, F); drawPedestal(c, BX, BTOP, 92, t, F); drawBust(c, t, F);
    for (const k of order) if ((S[k].ly || 0) >= -6) drawChar(c, k, t, S[k], R[k], F);
    drawCup(c, t, F); drawTorch(c, t, F); drawBeam(c, t, F);
    if (pain(t) > 0.05) { const hp = rigW(S.obs).sh; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
  }
  // ---------- nomes ----------
  function label(c, k, t, x, y, font, vis, st, F) {
    const hide = Math.max(kbDark(t), 1 - smooth(seg(y, 330, 420)), 1 - vis); if (hide > 0.99 || x < -150 || x > W + 150) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (1 - hide) * (0.45 + 0.55 * clamp(lightOf(k, t, st, F) * 1.4)); c.font = `700 ${font}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], x, y); c.fillStyle = k === HERO ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], x, y); c.restore();
  }
  function labels(c, t, M, C, S, R, F) {   // nomes em cima de cada um; se dois se encostam, o de cima sobe uma linha
    const font = Math.round(clamp(14 * C.s, 20, 36)); c.save(); c.font = `700 ${font}px "Space Mono", monospace`;
    const cp = cupAt(t);
    const L = KS.map((k) => { const pts = [R[k].head, R[k].armF[2], R[k].armB[2]].map((p) => toWorld(S[k], p)), hd = pts[0];
      let top = Math.min(hd[1] - 50, ...pts.slice(1).map((p) => p[1] - 18));
      if (pts.slice(1).some((p) => Math.hypot(p[0] - cp[0], p[1] + 22 - cp[1]) < 50)) top = Math.min(top, cp[1] - 110);   // quem segura a taça: o nome vai acima dela
      const p = proj(M, [hd[0], top - 12]); return { k, x: p[0], y: p[1], w: c.measureText(NAMES[k]).width + 16, vis: 1 - 0.85 * clamp(-(S[k].ly || 0) / 30) }; });
    c.restore(); L.sort((a, b) => b.y - a.y);
    for (let i = 1; i < L.length; i++) for (let pass = 0; pass < 4; pass++) { let hit = false;
      for (let j = 0; j < i; j++) { const A = L[i], B = L[j]; if (Math.abs(A.x - B.x) < (A.w + B.w) / 2 && Math.abs(A.y - B.y) < font * 1.25) { A.y = B.y - font * 1.3; hit = true; } }
      if (!hit) break; }
    for (const o of L) if (o.y > -100 && o.y < H + 100) label(c, o.k, t, o.x, o.y, font, o.vis, S[o.k], F);
  }
  function renderText(t) { kbRender(t); }   // fim com teclado (teclado.js)

  function renderAt(t) {
    t = ((t % DUR) + DUR) % DUR; t = clamp(t, 0, DUR - 1e-4);
    const w = wt(t), C = camAt(t), M = matOf(C), P = camAt(Math.max(0, t - 1 / 30)), MP = matOf(P);
    const q = [C.cx, C.cy], d1 = proj(M, q), d0 = proj(MP, q), sp = Math.hypot(d1[0] - d0[0], d1[1] - d0[1]) + 900 * Math.abs(Math.log(C.s / P.s));
    const blur = t < 0.04 ? 0 : clamp((sp - 24) * 0.035, 0, 5);
    const { S, R } = statesAt(w), F = flashAt(w);
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H);
    drawWorld(lc, w, C, M, S, R, F);
    const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
    if (blur > 0.6) { c.save(); c.filter = `blur(${blur.toFixed(1)}px)`; c.drawImage(layer, 0, 0); c.restore(); } else c.drawImage(layer, 0, 0);
    labels(c, w, M, C, S, R, F);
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
    clicks: [GO1, MCAUGHT, 8.75, 9.95, ECATCH2, BLIND, R_(AIM)], bust: BHIT + 0.45, cupClinks: [MGRAB, ESNATCH, EPUT, DGRAB, EGRAB2, EPUT2, TUG0, R_(OCATCH)],
    falls: [[OFALL1, 0.8], [MSLIDE1, 1.0], [DFALL, 1.0], [OLAND, 1.1], [R_(ELAND), 1.2]], slides: [[OFALL1 - 0.1, 2.9], [EKICK, MSLIDE1]],
    torchToss: TOSSF, torchLand: FLAND, torchRoll: [FLAND, FSTOP], grip: R_(GRIP), boom: R_(BOOM), slow: [SM0, SM1, SM2], quiet: [QUIET, R_(AIM)], up0: UP0, dark: [DK0, END0],
    runs: [[ERUN0, HIT1, 0.2], [MRUN0, MGRAB, 0.17], [ERUN1, ESNATCH, 0.18], [ORUN, TUG0, 0.19], [ERUN2, TUG0, 0.18]], walks: [[EBACK0, ESIT1, 0.32], [EBACK1, ESIT2, 0.32], [13.15, EPICK, 0.32], [13.55, 14.45, 0.34]],
    sneaks: [[DMOV1, DFRZ1, 0.24], [DMOV2, DCLIMB, 0.24], [EHIDE, 11.45, 0.26], [DMOV3, DGRAB, 0.24]], whooshes: [HIT1, EKICK, ESWEEP, KICK2, TOSSF, R_(TOSS)], yawn: YAWN,
    claps: [CHEER + 0.6, 31.2, 0.8], cheerHop: [[MCELEB, ESNATCH], [CHEER + 0.3, 31.2]],
    moans: [GO1 + 0.05, HIT1 + 0.05, OFALL1 + 0.05, ORISE, BLIND + 0.05, OLAND + 0.05, 18.9, R_(GRIP) + 0.02], egoGrunts: [HIT1, ESNATCH, EKICK, ESWEEP, TUG0 + 0.3, KICK2, R_(ESTAG), R_(ELAND) + 0.05],
    laughs: [2.2, 6.6, 12.9, 17.6], ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
