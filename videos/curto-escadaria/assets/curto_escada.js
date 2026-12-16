// Formato curto (escada): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  const KC0 = 21.6, KUP = KC0 + 0.1, KUPD = 0.38, KEY0 = 22.3, KDT = KBW.length <= 3 ? 0.27 : 0.23;
  const KEYS = Array.from(KBW, (_, i) => +(KEY0 + i * KDT).toFixed(3)), KSEND = +(KEYS[KEYS.length - 1] + 0.33).toFixed(3);
  const KFLY = KSEND + 0.05, KFLYD = 0.45, KDN = KSEND + 0.12, KDND = 0.36, KOUT = 24.45, KOUTD = 0.37;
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
  // ================= CURTO · ESCADARIA SEM FIM — "ELES PARARAM. ELE NÃO.", DE MADRUGADA =================
  // Capa no 1º quadro (título forte), pedido de comentário no fim (COMENTA "SUBO"), loop de 25 s sem cortes secos.
  // Os quatro sobem uma escadaria sem fim acima da cidade. Motivação, Disciplina e Obsessão vão na frente e param um por um
  // (as duas primeiras sentam de frente para a descida; a Obsessão desaba nos degraus); o Ego passa por cada um. Ele desaba,
  // os postes apagam; ele levanta, os postes acendem morro acima e ele dispara. A escada se repete: o fim emenda no começo.
  const DUR = 25.0, TAU = 2 * Math.PI, TEASE = 1.4, END0 = 23.4;
  const ACCB = [168, 62, 52];
  const KS = ['motiv', 'disc', 'obs', 'ego'];
  const NAMES = { motiv: 'MOTIVAÇÃO', ego: 'EGO', disc: 'DISCIPLINA', obs: 'OBSESSÃO' };
  const HERO = 'ego';   // o mais forte: pernas vermelhas de dor, desaba, volta e não para
  const RN = 64, SR = 36, LD = 210, UL = 9 * RN + LD, HPU = 12, UNITS = 4;   // degrau, espelho, patamar; 12 apoios por lance
  function holdPt(h) { const u = Math.floor(h / HPU), i = h - u * HPU; return i < 9 ? [u * UL + i * RN + RN / 2, FLOOR - (10 * u + i + 1) * SR] : [u * UL + 9 * RN + 35 + 70 * (i - 9), FLOOR - (10 * u + 10) * SR]; }
  const Hq = (q) => { const n = Math.floor(q), f = q - n, a = holdPt(n), b = holdPt(n + 1); return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; };

  // ---------- boneco de lado ----------
  function drawSide(c, R, light, o = {}) {
    const f = rgb(mixC(DARK, WHITE, light)), b = rgb(mixC(DARKB, BACK, light)), ra = o.red || 0;
    const fR = ra > 0.001 ? rgb(mixC(mixC(DARK, WHITE, light), mixC(DARK, ACC, light), ra)) : f;
    const bR = ra > 0.001 ? rgb(mixC(mixC(DARKB, BACK, light), mixC(DARKB, ACCB, light), ra)) : b;
    const legsRed = o.part === 'legs', fA = legsRed ? f : fR, bA = legsRed ? b : bR, fL = legsRed ? fR : f, bL = legsRed ? bR : b;
    if (light > 0.5) { c.save(); c.globalAlpha = 0.5 * (light - 0.5) * 2; c.filter = 'blur(8px)'; for (const L of [R.legB, R.armB, R.legF, R.armF, [R.hip, R.sh]]) strokePts(c, L, D.limb + 14, 'rgb(214,212,206)'); disc(c, R.head, D.headR + 9, 'rgb(214,212,206)'); c.restore(); }
    if (ra > 0.3) { c.save(); c.globalAlpha = 0.45 * ra; c.filter = 'blur(10px)'; for (const L of (legsRed ? [R.legB, R.legF] : [R.armB, R.armF])) strokePts(c, L, D.limb + 20, rgb(ACC)); c.restore(); }
    limb(c, R.legB, D.limb, bL); limb(c, R.armB, D.limb, bA);
    strokePts(c, [R.hip, R.sh], D.torsoW + 2 * D.ol, OUT); strokePts(c, R.legF, D.limb + 2 * D.ol, OUT);
    strokePts(c, [R.hip, R.sh], D.torsoW, f); strokePts(c, R.legF, D.limb, fL);
    disc(c, R.head, D.headR + D.ol, OUT); disc(c, R.head, D.headR, f);
    if (o.mid) o.mid();
    limb(c, R.armF, D.limb, fA);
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
    prop: A.prop && B.prop ? A.prop.map((v, i) => lerp(v, B.prop[i], u)) : (u < 0.5 ? A.prop : B.prop) });
  function seqSt(keys, t) {
    let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const cur = keys[i][1](t); if (i === 0) return cur;
    const t1 = keys[i][0], dur = keys[i][2] || 0.3, ease = keys[i][3] || easeInOut, u = ease(seg(t, t1, t1 + dur));
    return u >= 1 ? cur : mixP(keys[i - 1][1](t1), cur, u);
  }
  const phOf = (t, t0, P) => (((t - t0) / P) % 1 + 1) % 1;
  const vel = (f, t) => (f(t + 0.04) - f(t - 0.04)) / 0.08;
  const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)));


  // ---------- tempos: a subida do Ego (velocidade em apoios por segundo; o total fecha 4 lances inteiros) ----------
  const PAIN0 = 12.6, STRUG0 = 16.8, COLL = 18.2, REGRAB = 18.85, PUSH1 = END0 + 0.15;
  const QE = (() => {
    const vk = [[0, 1.0], [TEASE, 1.0], [2.0, 2.4], [PAIN0, 2.4], [STRUG0, 1.7], [17.6, 1.2], [COLL, 0.4], [COLL + 0.05, 0], [REGRAB + 0.1, 0], [19.4, 3.0], [22.4, 3.0], [END0, 1.0], [DUR, 1.0]];
    const vAt = (t) => { let i = 0; while (i < vk.length - 2 && t > vk[i + 1][0]) i++; const [a, va] = vk[i], [b, vb] = vk[i + 1]; return lerp(va, vb, clamp((t - a) / (b - a))); };
    const dt = 0.002, n = Math.round(DUR / dt), q = new Float64Array(n + 1); for (let i = 1; i <= n; i++) q[i] = q[i - 1] + 0.5 * (vAt((i - 1) * dt) + vAt(i * dt)) * dt;
    const k = (UNITS * HPU) / q[n]; for (let i = 0; i <= n; i++) q[i] *= k;
    return { q, dt, k };
  })();
  const Q0 = 3.3;   // apoio onde o Ego está no 1º quadro
  const qE = (t) => { const x = clamp(t, 0, DUR) / QE.dt, i = Math.min(QE.q.length - 2, Math.floor(x)); return Q0 + lerp(QE.q[i], QE.q[i + 1], x - i); };
  const vE = (t) => (qE(t + 0.02) - qE(t - 0.02)) / 0.04;
  const pain = (t) => (t < TEASE || t > END0 ? 1 : Math.max(1 - smooth(seg(t, TEASE, TEASE + 0.7)), smooth(seg(t, PAIN0, PAIN0 + 1.5))));
  const tired = (t) => (t < TEASE ? 1 : t > END0 ? smooth(seg(t, END0, END0 + 0.6)) : t > REGRAB ? 0.1 : Math.max(1 - smooth(seg(t, TEASE, TEASE + 0.6)), 0.6 * smooth(seg(t, PAIN0, STRUG0)), smooth(seg(t, STRUG0, 17.8))));
  // os três vão na frente e param: apoio onde param (onde o Ego passa por eles) e quando
  const PASS = { motiv: 8.4, disc: 12.8, obs: 15.4 }, STOP = { motiv: 6.2, disc: 11.0, obs: 14.2 }, AHEAD = { motiv: 8.5, disc: 11.5, obs: 14.5 }, DEC = 1.2;
  const SQ = {}, VO = {}; for (const k of ['motiv', 'disc', 'obs']) { SQ[k] = Math.round(qE(PASS[k])) + 0.0; VO[k] = (SQ[k] - (Q0 + AHEAD[k])) / (STOP[k] - DEC / 2); }
  const qO = (k, t) => { const x = STOP[k] - t; return x <= 0 ? SQ[k] : SQ[k] - VO[k] * (x >= DEC ? x - DEC / 2 : (x * x) / (2 * DEC)); };

  // ---------- poses (de frente para a subida, +x) ----------
  function climbSt(q, o = {}) {
    const n = Math.floor(q), f = q - n, w = o.w ?? 0, even = ((n % 2) + 2) % 2 === 0;
    const hip = add(Hq(q - 0.5), [0, -140 + 12 * w + (o.dy || 0) - 5 * Math.sin(Math.PI * f)]);
    const st = add(holdPt(n), [0, -12]), a0 = add(holdPt(n - 1), [0, -12]), a1 = add(holdPt(n + 1), [0, -12]), lift = 55 * Math.sin(Math.PI * f);
    const sw = [lerp(a0[0], a1[0], f), lerp(a0[1], a1[1], f) - lift], fF = even ? st : sw, fB = even ? sw : st, legs = legsTo(hip, fF, fB);
    const lean = (o.lean ?? 0.3) + 0.22 * w + (o.jit || 0), arm = [hip[0] + Math.sin(lean) * 88, hip[1] - Math.cos(lean) * 88];
    const aF = (even ? 1 : -1) * 0.75 * (2 * f - 1) * (o.amp ?? 1), hS = (a) => [arm[0] + Math.sin(a + 0.15) * 92, arm[1] + Math.cos(a + 0.15) * 92];
    const kF = [hip[0] + Math.sin(legs.fT) * D.thigh, hip[1] + Math.cos(legs.fT) * D.thigh], kB = [hip[0] + Math.sin(legs.bT) * D.thigh, hip[1] + Math.cos(legs.bT) * D.thigh];
    const kneeH = even ? kF : kB;   // mão no joelho da perna de apoio (cansado)
    const hands = [P2(hS(aF), [kneeH[0] + 6, kneeH[1] - 14], w), P2(hS(-aF), [kneeH[0] - 6, kneeH[1] - 10], w)];
    return { x: hip[0], hipY: hip[1], lean, head: o.head ?? 0.05 + 0.3 * w, legs, hands, prefF: 'down', prefB: 'down' };
  }
  function handsKnees(q) { const s = climbSt(Math.floor(q) + 0.02, { w: 1 }); s.lean = 0.95; s.hipY += 8; s.head = 0.25; return s; }
  function fallSt(q, o = {}) {   // desabou nos degraus: joelhos num degrau, mãos dois acima
    const n = Math.round(q), H0 = holdPt(n), H1 = holdPt(n + 1), H2 = holdPt(n + 2), Hm = holdPt(n - 1), hip = [H0[0] - 6, H0[1] - 82 + (o.dy || 0)];
    return { x: hip[0], hipY: hip[1], lean: 1.0, head: o.head ?? 0.65, legs: legsTo(hip, [Hm[0] - 40, Hm[1] - 12], [Hm[0] - 28, Hm[1] - 10]), hands: [[H2[0] - 10, H2[1] - 12], [H1[0] + 18, H1[1] - 12]], prefF: 'down', prefB: 'down' };
  }
  function sitLocal(q, o = {}) {   // sentado no degrau de frente para a descida (desenhado espelhado no quadril)
    const n = Math.round(q), Hn = holdPt(n), Hd = holdPt(n - 2), hip = [Hn[0] + 6, Hn[1] - 22], m = (p) => [2 * hip[0] - p[0], p[1]];
    const legs = legsTo(hip, m([Hd[0] + 4, Hd[1] - 12]), m([Hd[0] + 18, Hd[1] - 12])), kF = [hip[0] + Math.sin(legs.fT) * D.thigh, hip[1] + Math.cos(legs.fT) * D.thigh];
    const hands = o.headInHands ? [[kF[0] + 14, kF[1] - 52], [kF[0] + 4, kF[1] - 46]] : [[kF[0] + 30, kF[1] + 16], [kF[0] + 18, kF[1] + 20]];
    return { x: hip[0], hipY: hip[1], lean: o.lean ?? 0.55, head: o.head ?? 0.75 + 0.04 * Math.sin((o.t || 0) * 2.5), legs, hands, prefF: 'down', prefB: 'down', flip: 1 };
  }
  // estado = pose + giro (sx: 1 de frente para a subida, -1 virado para a descida; no meio ele "gira" achatando)
  const turnOf = (u) => Math.cos(Math.PI * clamp(u));
  const egoClimb = (t) => { const w = tired(t), a = pain(t); return climbSt(qE(t), { w, amp: 1 - 0.6 * w, dy: 1.8 * a * w * Math.sin(t * 61), jit: 0.025 * a * w * Math.sin(t * 47) }); };
  const stateOf = {
    motiv: (t) => (t < STOP.motiv ? [climbSt(qO('motiv', t), { w: 0.4 * smooth(seg(t, STOP.motiv - 1.5, STOP.motiv)) }), 1]
      : t < STOP.motiv + 0.9 ? [handsKnees(SQ.motiv), 1] : t < STOP.motiv + 1.3 ? (seg(t, STOP.motiv + 0.9, STOP.motiv + 1.3) < 0.5 ? [handsKnees(SQ.motiv), turnOf(seg(t, STOP.motiv + 0.9, STOP.motiv + 1.3))] : [sitLocal(SQ.motiv, { t }), turnOf(seg(t, STOP.motiv + 0.9, STOP.motiv + 1.3))])
      : [sitLocal(SQ.motiv, { t }), -1]),
    disc: (t) => (t < STOP.disc ? [climbSt(qO('disc', t), { w: 0.5 * smooth(seg(t, STOP.disc - 1.5, STOP.disc)) }), 1]
      : t < STOP.disc + 0.9 ? [handsKnees(SQ.disc), 1] : t < STOP.disc + 1.3 ? (seg(t, STOP.disc + 0.9, STOP.disc + 1.3) < 0.5 ? [handsKnees(SQ.disc), turnOf(seg(t, STOP.disc + 0.9, STOP.disc + 1.3))] : [sitLocal(SQ.disc, { t, headInHands: true, head: 0.9, lean: 0.7 }), turnOf(seg(t, STOP.disc + 0.9, STOP.disc + 1.3))])
      : [sitLocal(SQ.disc, { t, headInHands: true, head: 0.9, lean: 0.7 }), -1]),
    obs: (t) => [seqSt([[0, (tt) => climbSt(qO('obs', tt), { w: 0.7 * smooth(seg(tt, STOP.obs - 1.6, STOP.obs)), dy: 2 * smooth(seg(tt, STOP.obs - 1.6, STOP.obs)) * Math.sin(tt * 55) })], [STOP.obs, () => fallSt(SQ.obs), 0.3, easeIn]], t), 1],
    [HERO]: (t) => [seqSt([
      [0, egoClimb],
      [COLL, () => fallSt(qE(COLL)), 0.28, easeIn],
      [REGRAB, egoClimb, 0.4, easeOut],
    ], t), 1],
  };
  const outAmt = (k, t) => (k === HERO ? 0 : smooth(seg(t, STOP[k], STOP[k] + 0.8)));
  const IMPACTS = [[STOP.obs + 0.3, 0.8], [COLL + 0.28, 1.0], [REGRAB + 0.05, 1.6]];
  const PUSHES = [];

  // ---------- câmera: segue o Ego subindo (planos que andam com ele), transições suaves, sem trocar de lado ----------
  const EH = (t) => Hq(qE(t) - 0.5), OH = (k, t) => Hq(qO(k, t) - 0.5);
  const cam = (p, dx, dy, s, r) => ({ cx: p[0] + dx, cy: p[1] + dy, s, r, fx: 1 });
  const F0 = (t) => cam(EH(t), 70, -160, 1.35, -0.04);   // capa: o Ego subindo com dor, a escada sumindo para cima
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const SH = [
    [0.0, F0, 0],
    [TEASE, (t) => cam(EH(t), 420, -380, 0.6, 0), 0.8],
    [2.9, (t) => cam(EH(t), 40, -20, 2.2, 0.07), 0.6],
    [4.3, (t) => cam(OH('motiv', t), 30, -150, 1.7, -0.05), 0.6],
    [6.0, (t) => cam(OH('motiv', t), 20, -120, 2.1, 0.05), 0.5],
    [7.4, (t) => cam(mid(EH(t), OH('motiv', t)), 0, -150, 1.3, 0), 0.6],
    [9.2, (t) => cam(EH(t), 60, -170, 1.6, 0.04), 0.6],
    [10.2, (t) => cam(OH('disc', t), 20, -150, 1.8, -0.04), 0.6],
    [12.0, (t) => cam(mid(EH(t), OH('disc', t)), 0, -150, 1.3, 0.02), 0.6],
    [13.0, (t) => cam(EH(t), 40, -180, 2.2, -0.06), 0.5],
    [13.8, (t) => cam(OH('obs', t), 20, -150, 1.8, 0.05), 0.45],
    [15.0, (t) => cam(mid(EH(t), OH('obs', t)), 0, -140, 1.25, -0.03), 0.6],
    [16.5, (t) => cam(EH(t), 40, -170, 2.4, 0.06), 0.5],
    [COLL, (t) => cam(EH(t), 60, -60, 2.7, 0.08), 0.22],
    [REGRAB, (t) => cam(EH(t), 160, -300, 1.25, -0.03), 0.38],
    [19.7, (t) => cam(EH(t), -420, -60, 0.5, 0), 0.7],
    [21.0, (t) => cam(EH(t), 70, -170, 1.9, 0.05), 0.6],
    [21.6, (t) => cam(EH(t), 120, 145, 1.05, -0.04), 0.6],   // durante o teclado: o Ego no meio, entre o texto e o teclado
    [END0, F0, DUR - END0],
  ];
  const lerpCam = (A, B, e) => ({ cx: lerp(A.cx, B.cx, e), cy: lerp(A.cy, B.cy, e), s: Math.exp(lerp(Math.log(A.s), Math.log(B.s), e)), r: lerp(A.r, B.r, e), fx: 1 });
  function heldCam(i, t) {
    const [t0, F] = SH[i], t1 = i < SH.length - 1 ? SH[i + 1][0] : DUR, last = i === SH.length - 1, u = last ? 0 : clamp((t - t0) / (t1 - t0)), G = F(last ? t : t);
    return { cx: G.cx, cy: G.cy, s: G.s * (1 + 0.04 * u), r: G.r * (1 - 0.25 * u), fx: 1 };
  }
  function camBase(t) {
    let i = 0; while (i < SH.length - 1 && t >= SH[i + 1][0]) i++;
    const [t0, , d] = SH[i], G = heldCam(i, t);
    if (i > 0 && d > 0) { const u = seg(t, t0, t0 + d); if (u < 1) { const A = heldCam(i - 1, t), [p0] = SH[i - 1], p1 = t0; A.s = SH[i - 1][1](t).s * (1 + 0.04 * (i - 1 === SH.length - 1 ? 0 : 1)); A.r = SH[i - 1][1](t).r * 0.75; return lerpCam(A, G, easeInOut(u)); } }
    return G;
  }
  function camAt(t) {
    const C = camBase(t); let ox = 0, oy = 0;
    for (const [ti, a] of IMPACTS) { const dd = t - ti; if (dd >= 0 && dd < 0.5) { const k = a * Math.exp(-dd * 9); ox += 15 * k * Math.sin(dd * 70); oy += 12 * k * Math.cos(dd * 83); } }
    return Object.assign(C, { ox, oy, sy: 1010 });
  }
  const matOf = (C, k = 1) => { const s = C.s * k, a = s * Math.cos(C.r), b = s * Math.sin(C.r), m11 = a * C.fx, m12 = b * C.fx, m21 = -b, m22 = a; return [m11, m12, m21, m22, 540 + C.ox - (m11 * C.cx + m21 * C.cy), C.sy + C.oy - (m12 * C.cx + m22 * C.cy)]; };
  const proj = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];

  // ---------- cenário: escadaria suspensa sobre a cidade de madrugada; postes nos patamares (apagam e acendem morro acima) ----------
  const DEPTH = 18, LS = 0.94;   // profundidade da face de cima do degrau; escala de quem está atrás
  const uOf = (h) => Math.floor(h / HPU);
  const uReg = uOf(qE(REGRAB));
  const lampOn = (u, t) => { if (t < COLL + 0.05) return 1; if (t < REGRAB) return 0; const d = REGRAB + 0.14 * Math.abs(u - uReg); return t < d ? 0 : 1 + 0.8 * Math.exp(-(t - d) * 8); };
  const BLD = (() => { const r = mulberry32(6061), o = []; let x = 0; while (x < 786) { const w = 36 + r() * 70; o.push([x, w, 60 + r() * 220, r()]); x += w; } const k = 786 / x; return o.map(([a, w, h, s]) => [a * k, w * k, h, s]); })();
  const HILL = (() => { const r = mulberry32(919), o = []; for (let i = 0; i <= 24; i++) o.push(70 + 60 * Math.sin((i / 24) * TAU * 2 + 1) + r() * 30); o[24] = o[0]; return o; })();
  const STARS = (() => { const r = mulberry32(31), o = []; for (let i = 0; i < 90; i++) o.push([r() * 1080, r() * 1000, 0.7 + r() * 1.3, 3 * Math.floor(1 + r() * 4), r()]); return o; })();
  function drawBG(c, C, t) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#06070b'); sky.addColorStop(0.5, '#10131b'); sky.addColorStop(0.72, '#2b2d36'); sky.addColorStop(0.8, '#3d3c42'); sky.addColorStop(1, '#17171b'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    c.fillStyle = '#e4e6ee'; for (const [x, y, r, k, ph] of STARS) { c.globalAlpha = 0.25 + 0.4 * (0.5 + 0.5 * Math.sin(TAU * (k * t / DUR + ph))); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } c.globalAlpha = 1;
    c.save(); c.translate(540, 960); c.rotate(-C.r * 0.6); c.translate(-540, -960);
    const o1 = (((-0.5 * C.cx) % 786) + 786) % 786, o2 = (((-0.25 * C.cx) % 786) + 786) % 786;
    c.fillStyle = '#1b1c21'; for (let k = -2; k < 3; k++) { const x0 = o1 + k * 786; c.beginPath(); c.moveTo(x0, 1700); for (let i = 0; i <= 24; i++) c.lineTo(x0 + (i / 24) * 786, 1420 - HILL[i]); c.lineTo(x0 + 786, 1700); c.closePath(); c.fill(); }   // morros
    c.fillStyle = '#1b1c21'; c.fillRect(-200, 1690, 1480, 400);
    for (let k = -2; k < 3; k++) for (const [bx, bw, bh, s] of BLD) {   // cidade lá embaixo, janelas acesas
      const x0 = o2 + k * 786 + bx; if (x0 > 1200 || x0 + bw < -120) continue; const top = 1560 - bh * 0.55;
      c.fillStyle = '#121317'; c.fillRect(x0, top, bw - 3, 2000 - top);
      const rr = mulberry32(Math.floor(s * 1e6)); c.fillStyle = 'rgba(236,232,214,0.75)'; for (let y = top + 10; y < 1900; y += 16) for (let x = x0 + 6; x < x0 + bw - 9; x += 12) if (rr() < 0.22) c.fillRect(x, y, 4, 6);
    }
    const fog = c.createLinearGradient(0, 1380, 0, 1900); fog.addColorStop(0, 'rgba(150,150,158,0)'); fog.addColorStop(0.4, 'rgba(150,150,158,0.16)'); fog.addColorStop(1, 'rgba(150,150,158,0.05)'); c.fillStyle = fog; c.fillRect(-200, 1380, 1480, 600);
    c.restore();
  }
  function drawStairs(c, C, t) {
    const span = 1100 / C.s, u0 = Math.floor((C.cx - span) / UL) - 1, u1 = Math.ceil((C.cx + span) / UL) + 1;
    // pilares sob os patamares
    for (let u = u0; u <= u1; u++) { const x = u * UL + 9 * RN + LD / 2, y = FLOOR - (10 * u + 10) * SR; c.fillStyle = '#16171b'; c.fillRect(x - 26, y + 120, 52, 2600); c.fillStyle = 'rgba(255,255,255,0.04)'; c.fillRect(x - 26, y + 120, 8, 2600); }
    // corrimão do lado de lá
    c.save(); c.translate(0, -DEPTH); const hs = Math.floor(u0 * HPU), he = Math.ceil((u1 + 1) * HPU), pts = []; for (let h = hs; h <= he; h++) { const p = holdPt(h); pts.push([p[0], p[1] - 128]); }
    for (let h = hs; h <= he; h += 3) { const p = holdPt(h); strokePts(c, [[p[0], p[1]], [p[0], p[1] - 128]], 5, '#34353c'); }
    strokePts(c, pts, 7, '#3a3b43'); c.restore();
    // laje da escada (perfil em dente de serra) com a face de cima dos degraus (faixa de trás, onde pisam os três)
    const prof = () => { c.beginPath(); let x = u0 * UL, y = FLOOR - 10 * u0 * SR; const sx = x, sy = y, e = [[x, y]]; c.moveTo(x, y);
      for (let u = u0; u <= u1; u++) { for (let i = 0; i < 9; i++) { y -= SR; c.lineTo(x, y); e.push([x, y]); x += RN; c.lineTo(x, y); e.push([x, y]); } y -= SR; c.lineTo(x, y); e.push([x, y]); x += LD; c.lineTo(x, y); e.push([x, y]); }
      c.lineTo(x, y + 190); c.lineTo(sx, sy + 190); c.closePath(); return e; };
    for (let u = u0; u <= u1; u++) {   // pés dos postes (atrás da laje)
      const lx = u * UL + 9 * RN + LD / 2 + 60, ly = FLOOR - (10 * u + 10) * SR - DEPTH;
      strokePts(c, [[lx, ly], [lx, ly - 380], [lx - 44, ly - 394]], 9, '#2c2d33');
    }
    c.save(); c.translate(0, -DEPTH); prof(); c.fillStyle = '#4a4b52'; c.fill(); c.restore();
    const edge = prof();
    const g = c.createLinearGradient(0, C.cy - 300, 0, C.cy + 500); g.addColorStop(0, '#34363d'); g.addColorStop(1, '#202126'); c.fillStyle = g; c.fill();
    c.lineJoin = 'miter'; strokePts(c, edge, 4, 'rgba(232,232,236,0.35)');
    // luz dos postes (por cima: ilumina os degraus)
    for (let u = u0; u <= u1; u++) {
      const lx = u * UL + 9 * RN + LD / 2 + 60, ly = FLOOR - (10 * u + 10) * SR - DEPTH, on = lampOn(u, t), hx = lx - 48, hy = ly - 420;
      disc(c, [hx, hy + 4], 9, on > 0.05 ? `rgba(255,252,240,${Math.min(1, 0.5 + 0.5 * on).toFixed(3)})` : '#3b3c42');
      if (on > 0.05) { c.save(); c.globalCompositeOperation = 'lighter'; const a = Math.min(1.6, on); c.filter = 'blur(12px)'; c.fillStyle = `rgba(246,244,236,${(0.55 * a).toFixed(3)})`; c.beginPath(); c.arc(hx, hy + 4, 22, 0, TAU); c.fill(); c.filter = 'none';
        const cg = c.createLinearGradient(0, hy, 0, ly + 60); cg.addColorStop(0, `rgba(244,242,232,${(0.16 * a).toFixed(3)})`); cg.addColorStop(1, 'rgba(244,242,232,0)'); c.fillStyle = cg; c.beginPath(); c.moveTo(hx - 12, hy + 8); c.lineTo(hx + 12, hy + 8); c.lineTo(hx + 230, ly + 80); c.lineTo(hx - 230, ly + 80); c.closePath(); c.fill(); c.restore(); }
    }
  }
  function breath(c, t, R) {   // respiração no frio (período de 1,25 s)
    const ph = (t % 1.25) / 1.25; if (ph > 0.7) return; const m = [R.head[0] + 30, R.head[1] + 10]; c.save(); c.filter = 'blur(6px)'; c.fillStyle = 'rgb(226,228,234)'; c.globalAlpha = 0.28 * (1 - ph / 0.7);
    c.beginPath(); c.arc(m[0] + 10 - 50 * ph, m[1] - 30 * ph, 8 + 26 * ph, 0, TAU); c.fill(); c.restore();
  }
  function puff(c, p, a) { if (a < 0 || a > 0.8) return; c.save(); c.globalAlpha = 0.32 * (1 - a / 0.8); const g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], 40 + 150 * a); g.addColorStop(0, 'rgba(214,214,220,0.85)'); g.addColorStop(1, 'rgba(214,214,220,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(p[0], p[1], 40 + 150 * a, 18 + 40 * a, 0, 0, TAU); c.fill(); c.restore(); }
  const textOn = () => 0;
  const LANE = { motiv: 1, disc: 1, obs: 1, ego: 0 };   // os três na faixa de trás da escada (mais longe, um pouco menores)
  const groundY = (x) => { const u = Math.floor(x / UL), l = x - u * UL; return l < 9 * RN ? FLOOR - (10 * u + Math.floor(l / RN) + 1) * SR : FLOOR - (10 * u + 10) * SR; };
  function xf(k, st, sx, p) { let x = st.x + (p[0] - st.x) * sx, y = p[1]; if (LANE[k]) { const gy = groundY(st.x); x = st.x + (x - st.x) * LS; y = gy + (y - gy) * LS - DEPTH; } return [x, y]; }
  function label(c, k, t, M, C, st, sx, R, eg) {
    const out = outAmt(k, t), red = k === HERO && (t < TEASE || t > REGRAB) ? 1 : 0, hp = xf(k, st, sx, [R.head[0], R.head[1] - 92]), p = proj(M, hp);
    let near = 0; if (k !== HERO) for (const q of eg) near = Math.max(near, 1 - smooth(seg(Math.hypot(p[0] - q[0], p[1] - q[1]), 55 * C.s, 110 * C.s)));
    const hide = Math.max(textOn(t), near, 1 - smooth(seg(p[1], 330, 420))); if (hide > 0.99) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (1 - 0.6 * out) * (1 - hide); c.font = `700 ${Math.round(clamp(14 * C.s, 20, 34))}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], p[0], p[1]); c.fillStyle = red ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], p[0], p[1]); c.restore();
  }
  function drawChar(c, k, t, st, sx, R) {
    c.save();
    if (LANE[k]) { const gy = groundY(st.x); c.translate(st.x, gy - DEPTH); c.scale(LS, LS); c.translate(-st.x, -gy); }
    if (sx !== 1) { c.translate(st.x, 0); c.scale(sx, 1); c.translate(-st.x, 0); }
    let light = k === HERO ? 1 : 1 - 0.45 * outAmt(k, t); if (k === HERO && t >= COLL + 0.05 && t < REGRAB) light = 0.5;
    if (LANE[k]) light *= 0.9;
    const o = { part: 'legs' }; if (k === HERO) o.red = pain(t);
    drawSide(c, R, light, o);
    if (k === HERO && o.red > 0.4) {   // tracinhos de dor nos joelhos
      const evs = [0.3, PAIN0 + 0.6, 15.0, STRUG0 + 0.5, 17.6, COLL, REGRAB + 0.2, 20.3, 21.6, DUR - 0.6]; let sd = 9; for (const e of evs) if (t >= e) sd = t - e;
      if (sd < 0.34) { const u = sd / 0.34; c.save(); c.strokeStyle = rgb(ACC, 1, 1 - u); c.lineWidth = 6; c.lineCap = 'round';
        for (const [E, a0] of [[R.legF[1], -1.6], [R.legB[1], -2.2]]) for (let i = -1; i <= 1; i++) { const an = a0 + i * 0.45, r0 = 30 + 16 * easeOut(u), r1 = r0 + 18; c.beginPath(); c.moveTo(E[0] + Math.cos(an) * r0, E[1] + Math.sin(an) * r0); c.lineTo(E[0] + Math.cos(an) * r1, E[1] + Math.sin(an) * r1); c.stroke(); }
        c.restore(); }
    }
    if (k === HERO && !(t >= COLL && t < REGRAB + 0.3)) breath(c, t, R);
    c.restore();
  }
  function drawWorld(c, t, C, M) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawStairs(c, C, t);
    const S = {}, X = {}, R = {}; for (const k of KS) { const [st, sx] = stateOf[k](t); S[k] = st; X[k] = sx; R[k] = rigP(st); }
    if (t > REGRAB || t < TEASE + 0.6) { const e = EH(t), al = t < TEASE + 0.6 ? 1 - smooth(seg(t, TEASE, TEASE + 0.6)) : 1; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = al; const g = c.createRadialGradient(e[0], e[1] - 150, 0, e[0], e[1] - 150, 380); g.addColorStop(0, 'rgba(214,80,66,0.2)'); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(e[0] - 400, e[1] - 550, 800, 800); c.restore(); }
    for (const k of ['motiv', 'disc', 'obs']) drawChar(c, k, t, S[k], X[k], R[k]);
    drawChar(c, HERO, t, S[HERO], X[HERO], R[HERO]);
    puff(c, holdPt(Math.round(SQ.obs)), t - STOP.obs - 0.3); const ec = holdPt(Math.round(qE(COLL))); puff(c, ec, t - COLL - 0.28); puff(c, ec, t - REGRAB);
    return { S, X, R };
  }

  // ---------- textos (HTML): título na capa e pedido de comentário no fim ----------
  const $ = (id) => document.getElementById(id);
  const pop = (t, t0) => (t < t0 ? 0 : 1 + 0.3 * Math.exp(-(t - t0) * 12) * Math.cos((t - t0) * 26));
  function setT(id, vis, sc) { const el = $(id); if (!el) return; el.style.opacity = String(clamp(vis)); el.style.transform = `translateX(-50%) scale(${sc.toFixed(3)})`; }
  function renderText(t) { kbRender(t); }   // fim com teclado (teclado.js)


  function renderAt(t) {
    t = clamp(t, 0, DUR - 1e-4);
    const C = camAt(t), M = matOf(C), P = camAt(Math.max(0, t - 1 / 30)), MP = matOf(P);
    const e = EH(t), d1 = proj(M, e), d0 = proj(MP, e), sp = Math.hypot(d1[0] - d0[0], d1[1] - d0[1]) + 900 * Math.abs(Math.log(C.s / P.s));
    const blur = t < 0.04 ? 0 : clamp((sp - 24) * 0.045, 0, 4.5);
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H);
    drawBG(lc, C, t);
    const { S, X, R } = drawWorld(lc, t, C, M);
    const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
    if (blur > 0.6) { c.save(); c.filter = `blur(${blur.toFixed(1)}px)`; c.drawImage(layer, 0, 0); c.restore(); } else c.drawImage(layer, 0, 0);
    const eg = [proj(M, R[HERO].head), proj(M, [R[HERO].head[0], R[HERO].head[1] - 92]), proj(M, R[HERO].hip)];
    for (const k of KS) label(c, k, t, M, C, S[k], X[k], R[k], eg);
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (t >= COLL + 0.05 && t < REGRAB) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, 0, W, H); }
    const fl = t >= REGRAB ? Math.exp(-(t - REGRAB) * 7) : 0;
    if (fl > 0.01) { c.fillStyle = `rgba(255,252,240,${(0.4 * fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 820); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 820); }
    renderText(t);
  }

  const stepsOf = (f, t0, t1) => { const o = []; let last = Math.floor(f(t0)); for (let t = t0; t < t1; t += 0.004) { const n = Math.floor(f(t)); if (n !== last) { o.push(+t.toFixed(3)); last = n; } } return o; };
  window.__schedule = { dur: DUR, trans: SH.slice(1).map((s) => [s[0], s[2]]),
    egoSteps: [...stepsOf(qE, 0, COLL), ...stepsOf(qE, REGRAB, DUR)], otherSteps: { motiv: stepsOf((t) => qO('motiv', t), 0, STOP.motiv), disc: stepsOf((t) => qO('disc', t), 0, STOP.disc), obs: stepsOf((t) => qO('obs', t), 0, STOP.obs) },
    stops: STOP, sits: { motiv: STOP.motiv + 1.3, disc: STOP.disc + 1.3 }, obFall: STOP.obs + 0.3, coll: COLL + 0.28, regrab: REGRAB, lampsOff: COLL + 0.05,
    lamps: Array.from({ length: 7 }, (_, i) => +(REGRAB + 0.14 * i).toFixed(3)), tease: TEASE, end0: END0, pain0: PAIN0, strug: STRUG0, ...kbSched(),
    moans: [13.2, 15.6, STRUG0 + 0.35, COLL + 0.15, 20.2, 22.8] };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
