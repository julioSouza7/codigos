// Formato curto (origem): loop de 25 s, sem cortes secos. Sem números; gancho no 1º segundo.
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
  // ================= CURTO · A ORIGEM — FLASHBACK DA INFÂNCIA DA OBSESSÃO (35 s, papéis invertidos) =================
  // Formato novo (19/12): história de origem com flashback e passagem do tempo (não é corrida, nem tela dividida, nem conflito no quarto).
  // Um terreno baldio com uma árvore velha; num galho, um saco de pancada. No tronco, marcas de altura riscadas desde criança.
  //  - 0 s (capa): de noite, a Obsessão (adulta, branca) armando o soco no saco. 0,3 s: o soco (flash); 1,05 s: outro soco;
  //    1,9 s (2º golpe): o Ego sai do escuro e empurra o saco de volta na cara dela; ela cai e tudo fica branco:
  //  - FLASHBACK (dia claro, granulado): ela criança (escala 0,62) batendo num saquinho; o saco volta e a derruba, o Ego criança ri.
  //    A Motivação criança chega correndo, solta uma rajada de socos, comemora antes da hora e o Ego joga o saco nela. A Obsessão
  //    acerta o saco no Ego; ele a derruba de novo empurrando o saco. Ela levanta, vai até o tronco e risca a 1ª marca na altura da cabeça.
  //  - PASSAGEM DO TEMPO: dias e noites correndo, as estações (folhas caindo, neve, flor, verão); ela cresce batendo no saco,
  //    a Disciplina segura o saco todo dia, novas marcas aparecem mais altas; o Ego cresce encostado no poste.
  //  - Já jovens, o Ego desafia; a Disciplina luta no seu ritmo de sempre, ele lê o ritmo, desvia e a derruba com um gancho.
  //  - AGORA (noite): Ego × Obsessão de verdade. Ele bate, ela vira, ele a joga no tronco com um uppercut. Ela escorrega até o chão,
  //    toda vermelha; o Ego comemora de costas. Silêncio. Um farol de carro varre o tronco e mostra as marcas.
  //  - A SALVAÇÃO: câmera lenta + close na marca mais baixa (a da criança) e no rosto; o fantasma dela criança aparece riscando;
  //    ela agarra o tronco na marca, se puxa e explode: jab, direto, uppercut, o Ego voa. Ela volta para o saco (o loop).
  const DUR = 35.0, TAU = 2 * Math.PI;
  const ACCB = [168, 62, 52];
  const KS = ['mot', 'dis', 'ego', 'obs'];
  const NAMES = { ego: 'EGO', obs: 'OBSESSÃO', mot: 'MOTIVAÇÃO', dis: 'DISCIPLINA' };
  const HERO = 'obs';   // papéis invertidos (16/12): a Obsessão sempre sai por cima; o vermelho de dor é só dela
  const SK = 0.62;      // escala das crianças
  const TX = 760;       // tronco
  const BX = 1150, PIVY = FLOOR - 640;   // saco de pancada pendurado no galho
  const LX = 1590;      // poste
  const NOTCH = [[FLOOR - 176, 10.45], [FLOOR - 206, 11.3], [FLOOR - 238, 12.1], [FLOOR - 270, 12.9]];   // marcas de altura: [y, quando aparece]
  const trunkL = (y) => TX - 52 + 20 * clamp((FLOOR - y) / 560);   // borda esquerda do tronco

  // ---------- boneco de lado ----------
  function drawSide(c, R, light, o = {}) {
    const f = rgb(mixC(DARK, WHITE, light)), b = rgb(mixC(DARKB, BACK, light)), ra = o.red || 0;
    const fR = ra > 0.001 ? rgb(mixC(mixC(DARK, WHITE, light), mixC(DARK, ACC, light), ra)) : f;
    const bR = ra > 0.001 ? rgb(mixC(mixC(DARKB, BACK, light), mixC(DARKB, ACCB, light), ra)) : b;
    if (light > 0.5 && !o.noGlow) { c.save(); c.globalAlpha *= 0.5 * (light - 0.5) * 2; c.filter = 'blur(8px)'; for (const L of [R.legB, R.armB, R.legF, R.armF, [R.hip, R.sh]]) strokePts(c, L, D.limb + 14, 'rgb(214,212,206)'); disc(c, R.head, D.headR + 9, 'rgb(214,212,206)'); c.restore(); }
    if (ra > 0.3) { c.save(); c.globalAlpha *= 0.45 * ra; c.filter = 'blur(10px)'; for (const L of [R.armB, R.armF, R.legB, R.legF]) strokePts(c, L, D.limb + 20, rgb(ACC)); c.restore(); }
    limb(c, R.legB, D.limb, bR); limb(c, R.armB, D.limb, bR);
    strokePts(c, [R.hip, R.sh], D.torsoW + 2 * D.ol, OUT); strokePts(c, R.legF, D.limb + 2 * D.ol, OUT);
    strokePts(c, [R.hip, R.sh], D.torsoW, f); strokePts(c, R.legF, D.limb, fR);
    disc(c, R.head, D.headR + D.ol, OUT); disc(c, R.head, D.headR, f);
    limb(c, R.armF, D.limb, fR);
    if (o.gloves) for (const p of [R.armB[2], R.armF[2]]) { disc(c, p, 19 + D.ol, OUT); disc(c, p, 19, p === R.armB[2] ? bR : fR); }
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
    face: u < 0.5 ? (A.face || 1) : (B.face || 1), dep: lerp(A.dep || 0, B.dep || 0, u), sc: lerp(A.sc || 1, B.sc || 1, u), gl: u < 0.5 ? A.gl : B.gl });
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
  // agora (1): capa, socos, o Ego empurra o saco
  const GO = 0.3, P2T = 1.05, EIN = 1.3, SHOVE = 1.9, OHIT = 2.2, OFALL = 2.45, FB0 = 2.75;
  // flashback: infância
  const K1 = 3.05, KBACK = 4.1, KFALL = 4.3, KSTAND = 4.95, MIN = 4.3, MARR = 5.15, MFL0 = 5.35, MCHEER = 6.35, EGRAB = 6.5, ETHROW = 6.8, MHIT = 7.12, MLAND = 7.45;
  const O2 = 7.85, EHIT = 8.2, ELAND0 = 8.45, EUP = 8.8, ESHOVE = 9.05, KHIT2 = 9.38, KF2 = 9.55, MARK0 = 10.15, MARK1 = 10.5;
  // passagem do tempo (estações) e o sparring Disciplina × Ego
  const TL0 = 10.6, TLP = 10.95, GROW1 = 13.3, TL1 = 13.5, SP0 = 13.5, DJ = [14.2, 14.6, 15.0], ECTR = 15.15, DFALL = 15.4, FB1 = 16.4;
  // agora (2): a luta
  const E1 = 16.65, E2 = 17.05, OJ1 = 17.6, OJ2 = 18.0, EUPC = 18.55, TRUNK = 18.8, OSIT = 19.25, QUIET = 20.3, LOOK = 22.0, LIT3 = 22.2;
  const SAVE = 22.86, GHOST0 = 22.76, BOOM = 23.3, ETURN = 23.55, ORUN = 23.7, CJ = 24.1, CC = 24.35, CU = 24.65, ELAND = 25.2, OWALK = 27.0, OBAG = 28.2;
  const UP0 = 31.4, DK0 = 33.15, RESET = 33.45, END0 = 33.5;
  // câmera lenta + arrancada (tempo real -> tempo do mundo): 0,6 s a 0,3x e depois 0,6 s a 1,7x (soma zero, o resto do vídeo não muda)
  const SM0 = 22.75, SM1 = 23.35, SM2 = 23.95;
  const wt = (r) => (r < SM0 || r >= SM2 ? r : r < SM1 ? SM0 + 0.3 * (r - SM0) : SM0 + 0.3 * (SM1 - SM0) + 1.7 * (r - SM1));
  const rt = (w) => { const w1 = SM0 + 0.3 * (SM1 - SM0); return w < SM0 || w >= SM2 ? w : w < w1 ? SM0 + (w - SM0) / 0.3 : SM1 + (w - w1) / 1.7; };
  const era = (t) => (t < FB0 || t >= FB1 ? 'now' : 'past');
  const MFL = Array.from({ length: 6 }, (_, i) => +(MFL0 + i * 0.17).toFixed(3));
  const TLHITS = []; for (let x = TLP + 0.2; x < TL1 - 0.1; x += 0.4) TLHITS.push(+x.toFixed(3));
  const BAGP = []; for (let x = 28.6; x < 31.1; x += 0.45) BAGP.push(+x.toFixed(3));
  const IMPACTS = [[GO, 1.5], [P2T, 0.7], [SHOVE, 0.9], [OHIT, 1.3], [OFALL, 0.6], [K1, 0.5], [KBACK, 0.8], [KFALL, 0.6], [MHIT, 1.1], [MLAND, 0.7], [O2, 0.6], [EHIT, 1.1], [ELAND0, 0.6], [KHIT2, 0.9], [KF2, 0.6],
    [DJ[0], 0.5], [ECTR, 1.1], [DFALL, 0.8], [E1, 0.9], [E2, 1.0], [OJ1, 1.0], [OJ2, 0.8], [EUPC, 1.2], [TRUNK, 1.5], [OSIT, 0.6], [rt(SAVE), 0.9], [rt(BOOM), 1.7], [CJ, 0.9], [CC, 1.0], [CU, 1.5], [ELAND, 1.1]];
  const FLASH = [[FB0, 1], [FB1, 1]];   // as trocas de época: tela branca
  const jitOf = (t, ph) => Math.sin(W1 * t + ph) + 0.6 * Math.sin(W3 * t + 2 * ph);
  const pain = (t) => { if (t < OHIT || t >= RESET) return 0;   // branca na capa; cresce a cada queda e chega ao máximo na salvação
    const up = 0.08 * smooth(seg(t, OHIT, OFALL + 0.3)) + 0.06 * smooth(seg(t, KBACK, KFALL + 0.3)) + 0.06 * smooth(seg(t, KHIT2, KF2 + 0.3)) + 0.06 * smooth(seg(t, ECTR, FB1))
      + 0.06 * smooth(seg(t, E1, E2 + 0.3)) + 0.18 * smooth(seg(t, EUPC, OSIT)) + 0.5 * smooth(seg(t, QUIET, SAVE));
    return clamp(up * (1 - smooth(seg(t, 25.5, 30.5)))); };
  const breathe = (t) => Math.sin(TAU * 39 * t / DUR);
  const hop = (t) => Math.abs(Math.sin(TAU * 39 * t / DUR));
  const sweep = (t) => span(t, LIT3, LIT3 + 0.15, LIT3 + 0.55, LIT3 + 0.95);   // farol do carro passando
  const blackout = (t) => 0.95 * smooth(seg(t, DK0, DK0 + 0.28)) * (1 - smooth(seg(t, END0 + 0.1, 34.35)));
  // passagem do tempo: dia e noite correndo e as estações
  const tlU = (t) => seg(t, TL0, TL1);
  const dayNight = (t) => (t < TL0 + 0.15 || t >= TL1 - 0.1 ? 1 : 0.5 + 0.5 * Math.cos(TAU * (t - TL0 - 0.15) / 0.8));
  const season = (t) => { if (t < TL0 + 0.1 || t >= TL1) return { fol: 1, fall: 0, snow: 0, bloom: 0 };
    const u = (t - TL0 - 0.1) / (TL1 - TL0 - 0.1);   // outono -> inverno -> primavera -> verão
    return { fol: u < 0.25 ? 1 - 0.9 * smooth(u / 0.25) : u < 0.5 ? 0.1 : u < 0.75 ? 0.1 + 0.6 * smooth((u - 0.5) / 0.25) : 0.7 + 0.3 * smooth((u - 0.75) / 0.25),
      fall: span(u, 0, 0.05, 0.25, 0.35), snow: span(u, 0.25, 0.32, 0.5, 0.58), bloom: span(u, 0.5, 0.58, 0.75, 0.85) }; };
  const growU = (t) => (era(t) === 'now' || t >= GROW1 ? 1 : t < TLP ? 0 : smooth(seg(t, TLP, GROW1)));
  const scOf = (t) => lerp(SK, 1, growU(t));

  // ---------- o saco de pancada: pêndulo com impulsos ----------
  const BW_ = (t) => lerp(70, 96, growU(t)), BH_ = (t) => lerp(120, 230, growU(t)), RL_ = (t) => lerp(440, 300, growU(t));
  const BAGHITS = [[GO, 0.35], [P2T, 0.2], [SHOVE, -0.75], [K1, 0.4], ...MFL.map((x, i) => [x, i % 2 ? 0.08 : 0.11]), [ETHROW, -0.75], [O2, 0.5], [ESHOVE, -0.6],
    ...TLHITS.map((x) => [x, 0.05]), [TRUNK, 0.06], ...BAGP.map((x) => [x, 0.12])];
  const OM = TAU / 1.4;
  const theta = (t) => { let a = 0.02 * Math.sin(TAU * 2 * t / DUR); if (t >= RESET) return a;
    const e0 = t < FB0 ? 0 : t < FB1 ? FB0 : FB1;   // cada época começa com o saco parado
    for (const [ti, amp] of BAGHITS) { if (ti < e0 || ti > t) continue; const d = t - ti; if (d < 6) a += amp * Math.exp(-d * (t >= TLP && t < TL1 ? 3 : 1.2)) * Math.sin(OM * d); }
    return a; };
  function bagGeo(t) {
    const th = theta(t), dir = [Math.sin(th), Math.cos(th)], perp = [Math.cos(th), -Math.sin(th)], RL = RL_(t), BH = BH_(t), BW = BW_(t);
    const at = (d, s) => [BX + dir[0] * d + perp[0] * s, PIVY + dir[1] * d + perp[1] * s];
    return { th, RL, BH, BW, top: at(RL, 0), c: at(RL + BH / 2, 0), L: at(RL + BH * 0.42, -BW / 2), R: at(RL + BH * 0.42, BW / 2) };
  }

  // ---------- poses (coordenadas locais, tamanho adulto; face -1 espelha em torno de x; sc encolhe em torno do pé) ----------
  const L0 = (x, o) => Object.assign({ prefF: 'down', prefB: 'down', face: 1, sc: 1 }, o);
  const lift = (st, dy) => { st.hipY += dy; st.hands = st.hands.map((h) => [h[0], h[1] + dy]); return st; };
  const toL = (x, face, s, p) => { const q = [x + (p[0] - x) / s, FLOOR + (p[1] - FLOOR) / s]; return face === -1 ? [2 * x - q[0], q[1]] : q; };   // mundo -> local
  const toW = (st, p) => { const q = st.face === -1 ? [2 * st.x - p[0], p[1]] : p, s = st.sc || 1; return [st.x + (q[0] - st.x) * s, FLOOR + (q[1] - FLOOR) * s]; };
  function runSt(x, ph, o = {}) {
    const amp = o.amp ?? 1, s = Math.sin(ph), c = Math.cos(ph);
    const hipY = FLOOR - 150 - 9 * Math.abs(c) * amp;
    const fF = [x + 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, c) * amp], fB = [x - 62 * s * amp + 10, FLOOR - 12 - 38 * Math.max(0, -c) * amp];
    let hands = [[x + 22 - 50 * s * amp, hipY - 46 - 34 * Math.max(0, -s) * amp], [x + 22 + 50 * s * amp, hipY - 46 - 34 * Math.max(0, s) * amp]];
    if (o.hands) hands = o.hands(hipY, hands);
    return L0(x, { x, hipY, lean: o.lean ?? 0.32, head: o.head ?? -0.15, legs: legsTo([x, hipY], fF, fB), hands, face: o.face || 1, dep: o.dep || 0, sc: o.sc || 1 });
  }
  const walkSt = (x, ph, o = {}) => runSt(x, ph, Object.assign({ amp: 0.45, lean: 0.08, head: -0.05 }, o));
  const standSt = (x, o = {}) => { const hip = [x, FLOOR - 160 + (o.dy || 0)]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.08, head: o.head ?? -0.05,
    legs: legsTo(hip, o.fF || [x + 22, FLOOR - 12], o.fB || [x - 30, FLOOR - 12]), hands: o.hands ? o.hands(hip[1]) : [[x + 22, hip[1] + 62], [x + 2, hip[1] + 64]], face: o.face || 1, dep: o.dep || 0, sc: o.sc || 1 }); };
  const stumbleBack = (x, o = {}) => { const hip = [x, FLOOR - 112]; return L0(x, { x, hipY: hip[1], lean: -0.42, head: -0.3, legs: legsTo(hip, [x + 55, FLOOR - 12 - (o.kick || 0)], [x - 62, FLOOR - 12]),
    hands: [[x + 40, hip[1] - 120], [x - 90, hip[1] - 60]], face: o.face || 1, sc: o.sc || 1 }); };
  const floorSit = (x, o = {}) => { const hip = [x, FLOOR - 26]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? -0.28, head: o.head ?? 0.15, legs: legsTo(hip, [x + 128, FLOOR - 14], [x + 78, FLOOR - 14]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 52, FLOOR - 80], [x - 55, FLOOR - 14]], prefB: 'back', face: o.face || 1, sc: o.sc || 1 }); };
  const kneelSt = (x, o = {}) => { const hip = [x, FLOOR - 92]; return L0(x, { x, hipY: hip[1], lean: o.lean ?? 0.35, head: o.head ?? -0.25, legs: legsTo(hip, [x + 72, FLOOR - 12], [x - 92, FLOOR - 16]),
    hands: o.hands ? o.hands(hip[1]) : [[x + 66, FLOOR - 104], [x + 34, FLOOR - 82]], face: o.face || 1, sc: o.sc || 1 }); };
  const armsUp = (x, face, o = {}) => standSt(x, { face, lean: o.lean ?? -0.04, head: -0.3, dy: o.dy || 0, sc: o.sc, hands: (y) => [[x + 34, y - 205 + (o.pump || 0)], [x - 6, y - 198 - (o.pump || 0)]], dep: o.dep });
  const clapSt = (x, face, t, o = {}) => { const k = Math.abs(Math.sin(TAU * t / 0.8)); return standSt(x, { face, sc: o.sc, lean: 0.05, head: -0.05, hands: (y) => [[x + 44, y - 62], [x + 44 - 26 * k, y - 60 + 18 * k]] }); };
  const bounceSt = (x, face, t, o = {}) => { const b = hop(t); return standSt(x, { face, sc: o.sc, lean: 0.14, head: -0.08, dy: -10 * b, hands: (y) => [[x + 30, y - 200 + 8 * breathe(t)], [x + 6, y - 190]] }); };
  const laughSt = (x, face, t, o = {}) => { const k = Math.sin(t * 26); return standSt(x, { face, sc: o.sc, lean: -0.22 + 0.06 * k, head: -0.35 + 0.08 * k, dy: 3 * k, hands: (y) => [[x + 28, y - 30], [x + 10, y - 24]] }); };
  const crossSt = (x, face, t, o = {}) => standSt(x, { face, sc: o.sc, lean: o.lean ?? -0.08, head: -0.1 + 0.03 * breathe(t), fF: [x + 30, FLOOR - 12], fB: [x - 34, FLOOR - 12], hands: (y) => [[x + 46, y - 74], [x + 30, y - 80]] });
  const headHold = (x, face, o = {}) => standSt(x, { face, sc: o.sc, lean: 0.12, head: 0.35, hands: (y) => [[x + 34, y - 168], [x + 8, y - 170]] });
  const phD = (d, stride = 240) => TAU * d / stride;
  // guarda de boxe com socos: pf/pb = [[t0, alvo do mundo], ...] para a mão da frente e a de trás; snaps = levou soco
  const pEnv = (t, t0) => (t < t0 - 0.1 || t > t0 + 0.3 ? 0 : t < t0 ? easeOut(seg(t, t0 - 0.1, t0)) : t < t0 + 0.06 ? 1 : 1 - smooth(seg(t, t0 + 0.06, t0 + 0.3)));
  const pick = (L, t) => { let k = 0, T = null; for (const [t0, P] of L || []) { const e = pEnv(t, t0); if (e > k) { k = e; T = typeof P === 'function' ? P(t) : P; } } return { k, T }; };
  const snapK = (L, t) => { let k = 0; for (const t0 of L || []) if (t >= t0 && t < t0 + 0.8) k = Math.max(k, Math.exp(-(t - t0) * 6)); return k; };
  function boxSt(x, face, t, o = {}) {
    const s = o.sc || 1, j = o.jit || 0, hip = [x, FLOOR - 150 + (o.dy || 0)];
    const F = pick(o.pf, t), B = pick(o.pb, t), sn = snapK(o.snaps, t), cock = o.cock || 0;
    const gF = [x + 52 + j, hip[1] - 118], gB = P2([x + 30, hip[1] - 104], [x - 18 + j, hip[1] - 126], cock);
    const hF = F.T ? P2(gF, toL(x, face, s, F.T), F.k) : gF, hB = B.T ? P2(gB, toL(x, face, s, B.T), B.k) : gB;
    return L0(x, { x, hipY: hip[1], lean: (o.lean ?? 0.14) + 0.3 * Math.max(F.k, B.k) - 0.42 * sn - 0.12 * cock, head: (o.head ?? -0.12) - 0.5 * sn,
      legs: legsTo(hip, [x + 44, FLOOR - 12], [x - 50, FLOOR - 12]), hands: [hF, hB], face, sc: s, gl: o.gl, dep: o.dep || 0 });
  }

  // ---------- rig auxiliar ----------
  const rigW = (st) => { const R = rigP(st), f = (p) => toW(st, p);
    return { hip: f(R.hip), sh: f(R.sh), head: f(R.head), hF: f(R.armF[2]), hB: f(R.armB[2]), knee: f(R.legF[1]), ank: f(R.legF[2]), ankB: f(R.legB[2]) }; };
  const OFF = (face = 1) => standSt(-900, { face, dep: 1 });   // fora de cena

  // alvos fixos (cabeças e queixos nas posições de luta)
  const EGO_X = 405, OBS_X = 615;
  const egoHead = [EGO_X + 22, FLOOR - 292], obsHead = [OBS_X - 22, FLOOR - 292], egoChin = [EGO_X + 30, FLOOR - 262], obsChin = [OBS_X - 24, FLOOR - 262];
  const bagL = (t) => bagGeo(t).L, bagR = (t) => bagGeo(t).R;

  // ---------- Obsessão ----------
  const capaO = (t) => boxSt(1000, 1, t, { cock: 1, jit: 2.4 * jitOf(t, 1.3), lean: 0.1, head: -0.2, gl: 1, pb: [[GO, bagL]], pf: [[P2T, bagL]] });
  const tlX = (t) => curve([[0, 690, 's'], [MARK1, 690, 's'], [TLP, 1050, 'l'], [GROW1, 1000, 's'], [DUR, 1000, 's']], t);
  const now2O = (t) => seqSt([
    [FB1, (tt) => boxSt(OBS_X, -1, tt, { gl: 1, snaps: [E1, E2], pf: [[OJ1, egoHead]], pb: [[OJ2, egoHead]], dy: 4 * breathe(tt) }), 0.01],
    [E2 + 0.05, (tt) => boxSt(OBS_X + 40 * smooth(seg(tt, E2, E2 + 0.3)), -1, tt, { gl: 1, snaps: [E2], pf: [[OJ1, [egoHead[0] - 30, egoHead[1]]]], pb: [[OJ2, [egoHead[0] - 30, egoHead[1] + 20]]] }), 0.05],
    [EUPC, (tt) => { const u = seg(tt, EUPC, TRUNK), x = lerp(650, 690, u); return lift(stumbleBack(x, { face: -1, kick: 40 }), -70 * Math.sin(Math.PI * u)); }, 0.08, easeOut],
    [TRUNK, (tt) => stumbleBack(700, { face: -1 }), 0.05],
    [TRUNK + 0.08, (tt) => floorSit(640, { face: -1, lean: -0.3, head: 0.45, hands: () => toL(640, -1, 1, [600, FLOOR - 14]) && [toL(640, -1, 1, [560, FLOOR - 16]), toL(640, -1, 1, [690, FLOOR - 16])] }), OSIT - TRUNK - 0.08, easeIn],
    [QUIET, (tt) => floorSit(640, { face: -1, lean: -0.3, head: 0.6 + 0.04 * breathe(tt), hands: () => [toL(640, -1, 1, [575, FLOOR - 14]), toL(640, -1, 1, [690, FLOOR - 16])] }), 0.8],
    [LOOK, (tt) => floorSit(640, { face: -1, lean: -0.36, head: 0.15, hands: () => [toL(640, -1, 1, [575, FLOOR - 14]), toL(640, -1, 1, [700, FLOOR - 120])] }), 0.5],
    [SAVE - 0.06, (tt) => floorSit(640, { face: -1, lean: -0.42, head: -0.1, hands: () => [toL(640, -1, 1, [575, FLOOR - 14]), toL(640, -1, 1, [trunkL(NOTCH[0][0]) + 4, NOTCH[0][0] + 2])] }), 0.06],   // agarra a marca
    [BOOM, (tt) => standSt(655, { face: -1, lean: 0.0, head: -0.35, hands: (y) => [toL(655, -1, 1, [700, FLOOR - 330]), toL(655, -1, 1, [trunkL(NOTCH[0][0]), NOTCH[0][0] - 60])] }), 0.16],
    [ORUN, (tt) => { const x = curve([[0, 655, 's'], [ORUN, 655, 's'], [CJ - 0.12, 610, 'o'], [DUR, 610, 's']], tt); return boxSt(x, -1, tt, { gl: 1, lean: 0.3, pf: [[CJ, egoHead]], pb: [[CC, egoHead], [CU, [EGO_X + 20, FLOOR - 330]]] }); }, 0.2],
    [CU + 0.35, (tt) => armsUp(600, -1, { pump: 22 * Math.sin(TAU * tt / 0.45) }), 0.3],
    [OWALK, (tt) => { const x = curve([[0, 600, 's'], [OWALK, 600, 's'], [OBAG, 1000, 'l'], [DUR, 1000, 's']], tt); return walkSt(x, phD(x, 230), { amp: 0.55, lean: 0.12 }); }, 0.35],
    [OBAG, (tt) => boxSt(1000, 1, tt, { gl: 1, dy: 3 * breathe(tt), pf: BAGP.filter((_, i) => i % 2 === 0).map((x) => [x, bagL]), pb: BAGP.filter((_, i) => i % 2).map((x) => [x, bagL]) }), 0.35],
    [31.3, (tt) => boxSt(1000, 1, tt, { gl: 1, lean: 0.1, head: -0.2, dy: 4 * breathe(tt) }), 0.5],
  ], t);
  const stateOf = {
    obs: (t) => {
      if (t >= RESET) return capaO(t);
      if (t < FB0) return seqSt([
        [0, capaO],
        [SHOVE + 0.05, (tt) => boxSt(1000, 1, tt, { gl: 1, lean: 0.05, head: -0.25 }), 0.2],
        [OHIT - 0.04, (tt) => stumbleBack(975, {}), 0.08],
        [OFALL, (tt) => floorSit(900, { lean: -0.7, head: 0.3 }), 0.12, easeIn],
      ], t);
      if (t >= FB1) return now2O(t);
      const s = scOf(t);
      return seqSt([
        [FB0, (tt) => boxSt(1050, 1, tt, { sc: SK, lean: 0.2, pb: [[K1, bagL]] }), 0.01],
        [KBACK - 0.04, (tt) => stumbleBack(1035, { sc: SK }), 0.06],
        [KFALL, (tt) => floorSit(960, { sc: SK, lean: -0.6, head: 0.3 }), 0.12, easeIn],
        [4.65, (tt) => kneelSt(950, { sc: SK, lean: 0.4 }), 0.3],
        [KSTAND, (tt) => standSt(930, { sc: SK, lean: 0.1, head: -0.15 }), 0.3],
        [MHIT, (tt) => standSt(930, { sc: SK, lean: -0.15, head: -0.2, hands: (y) => [[960, y - 175], [940, y - 170]] }), 0.15],   // susto
        [7.5, (tt) => { const x = curve([[0, 930, 's'], [7.5, 930, 's'], [7.7, 1050, 'o'], [DUR, 1050, 's']], tt); return boxSt(x, 1, tt, { sc: SK, lean: 0.2, pb: [[O2, bagL]] }); }, 0.2],
        [8.35, (tt) => armsUp(1050, 1, { sc: SK, pump: 16 * Math.sin(TAU * tt / 0.4) }), 0.2],
        [ESHOVE + 0.1, (tt) => standSt(1050, { sc: SK, lean: -0.05, head: -0.2 }), 0.15],
        [KHIT2 - 0.04, (tt) => stumbleBack(1035, { sc: SK }), 0.06],
        [KF2, (tt) => floorSit(960, { sc: SK, lean: -0.6, head: 0.35 }), 0.12, easeIn],
        [9.8, (tt) => kneelSt(950, { sc: SK, lean: 0.3, head: -0.3 }), 0.25],
        [9.95, (tt) => { const x = curve([[0, 940, 's'], [9.95, 940, 's'], [MARK0, 690, 'o'], [DUR, 690, 's']], tt); return walkSt(x, phD(x, 150), { sc: SK, amp: 0.6 }); }, 0.15],
        [MARK0, (tt) => { const k = Math.sin(tt * 40); return standSt(690, { sc: SK, lean: 0.06, head: -0.1, hands: (y) => [toL(690, 1, SK, [trunkL(NOTCH[0][0]) - 4 + 6 * k, NOTCH[0][0]]), toL(690, 1, SK, [700, FLOOR - 205])] }); }, 0.2],   // risca a marca
        [TL0, (tt) => { const x = tlX(tt); return walkSt(x, phD(x, 150), { sc: scOf(tt), amp: 0.6 }); }, 0.15],
        [TLP, (tt) => boxSt(tlX(tt), 1, tt, { sc: scOf(tt), lean: 0.2, gl: growU(tt) > 0.5 ? 1 : 0, pf: TLHITS.filter((_, i) => i % 2 === 0).map((x) => [x, bagL]), pb: TLHITS.filter((_, i) => i % 2).map((x) => [x, bagL]) }), 0.2],
        [SP0 + 0.1, (tt) => boxSt(1000, 1, tt, { gl: 1, lean: 0.0, head: -0.05, dy: 3 * breathe(tt) }), 0.4],
        [ECTR + 0.2, (tt) => boxSt(990, 1, tt, { gl: 1, lean: 0.35, head: -0.25, jit: 3 * Math.sin(tt * 30) }), 0.3],   // os punhos fecham de raiva
      ], t);
    },
    ego: (t) => {
      if (t >= RESET) return standSt(1560, { face: -1, dep: 1 });
      if (t < FB0) return seqSt([
        [0, (tt) => standSt(1520, { face: -1 })],
        [EIN, (tt) => { const x = curve([[0, 1520, 's'], [EIN, 1520, 's'], [SHOVE - 0.15, 1290, 'o'], [DUR, 1290, 's']], tt); return runSt(x, phD(x, 260), { face: -1, lean: 0.35 }); }, 0.15],
        [SHOVE - 0.15, (tt) => standSt(1290, { face: -1, lean: 0.5, head: -0.1,
          hands: () => [toL(1290, -1, 1, bagR(tt)), toL(1290, -1, 1, [bagR(tt)[0] + 6, bagR(tt)[1] + 30])] }), 0.1],
        [SHOVE + 0.1, (tt) => standSt(1270, { face: -1, lean: 0.45, hands: (y) => [toL(1270, -1, 1, [1160, y - 110]), toL(1270, -1, 1, [1170, y - 80])] }), 0.1],
        [OHIT, (tt) => laughSt(1280, -1, tt), 0.25],
      ], t);
      if (t >= FB1) return seqSt([
        [FB1, (tt) => boxSt(EGO_X, 1, tt, { gl: 1, pf: [[E1, obsHead]], pb: [[E2, obsHead]], snaps: [OJ1, OJ2], dy: 3 * breathe(tt) }), 0.01],
        [OJ1 + 0.1, (tt) => boxSt(EGO_X - 35 * smooth(seg(tt, OJ1, OJ1 + 0.3)), 1, tt, { gl: 1, snaps: [OJ1, OJ2] }), 0.1],
        [OJ2 + 0.1, (tt) => boxSt(375, 1, tt, { gl: 1, lean: 0.55, head: 0.3, dy: 25 }), 0.15],   // dobrado
        [EUPC - 0.2, (tt) => boxSt(470, 1, tt, { gl: 1, lean: 0.35, dy: 30, pb: [[EUPC, [640, FLOOR - 300]]] }), 0.15],   // uppercut
        [EUPC + 0.25, (tt) => boxSt(450, 1, tt, { gl: 1, lean: 0.0, head: -0.2 }), 0.2],
        [19.4, (tt) => { const x = curve([[0, 450, 's'], [19.4, 450, 's'], [19.9, 520, 'l'], [DUR, 520, 's']], tt); return walkSt(x, phD(x, 220), { amp: 0.5 }); }, 0.2],
        [19.9, (tt) => armsUp(520, 1, { pump: 18 * Math.sin(TAU * tt / 0.5) }), 0.3],   // comemora em cima dela
        [20.8, (tt) => { const x = curve([[0, 520, 's'], [20.8, 520, 's'], [21.3, 420, 'l'], [DUR, 420, 's']], tt); return walkSt(x, phD(x, 220), { face: -1, amp: 0.5 }); }, 0.2],
        [21.3, (tt) => armsUp(420, -1, { pump: 10 * Math.sin(TAU * tt / 0.7) }), 0.3],   // de costas para ela
        [ETURN, (tt) => standSt(410, { face: 1, lean: -0.25, head: -0.3, hands: (y) => [[470, y - 120], [450, y - 100]] }), 0.15],
        [CJ - 0.15, (tt) => boxSt(EGO_X, 1, tt, { gl: 1, snaps: [CJ, CC], lean: 0.0 }), 0.1],
        [CU, (tt) => { const u = seg(tt, CU, ELAND), x = lerp(410, 330, u); return lift(stumbleBack(x, { kick: 80 }), -150 * Math.sin(Math.PI * u)); }, 0.06, easeOut],
        [ELAND, (tt) => floorSit(330, { lean: -0.9, head: 0.3 }), 0.12, easeIn],
        [ELAND + 0.6, (tt) => floorSit(330, { lean: 0.35, head: 0.75 + 0.04 * breathe(tt), hands: (y) => [[392, y - 30], [380, y - 20]] }), 0.6],   // sentado, cabeça baixa
      ], t);
      const s = scOf(t);
      return seqSt([
        [FB0, (tt) => crossSt(1330, -1, tt, { sc: SK }), 0.01],
        [KBACK, (tt) => laughSt(1330, -1, tt, { sc: SK }), 0.2],
        [MARR - 0.1, (tt) => crossSt(1330, -1, tt, { sc: SK }), 0.3],
        [EGRAB, (tt) => standSt(1300, { face: -1, sc: SK, lean: 0.3, hands: () => [toL(1300, -1, SK, bagR(tt)), toL(1300, -1, SK, [bagR(tt)[0] + 4, bagR(tt)[1] + 16])] }), 0.12],
        [ETHROW + 0.08, (tt) => standSt(1290, { face: -1, sc: SK, lean: 0.55, hands: (y) => [toL(1290, -1, SK, [1170, FLOOR - 150]), toL(1290, -1, SK, [1180, FLOOR - 130])] }), 0.1],
        [MHIT, (tt) => laughSt(1310, -1, tt, { sc: SK }), 0.2],
        [EHIT - 0.03, (tt) => stumbleBack(1340, { face: -1, sc: SK }), 0.06],
        [ELAND0, (tt) => floorSit(1420, { face: -1, sc: SK, lean: -0.7 }), 0.12, easeIn],
        [EUP, (tt) => standSt(1330, { face: -1, sc: SK, lean: 0.25, head: 0.1 }), 0.25],
        [ESHOVE - 0.12, (tt) => standSt(1300, { face: -1, sc: SK, lean: 0.55, hands: () => [toL(1300, -1, SK, bagR(tt)), toL(1300, -1, SK, [bagR(tt)[0] + 4, bagR(tt)[1] + 16])] }), 0.1],
        [ESHOVE + 0.15, (tt) => laughSt(1310, -1, tt, { sc: SK }), 0.2],
        [9.9, (tt) => { const x = curve([[0, 1310, 's'], [9.9, 1310, 's'], [10.55, 1560, 'l'], [DUR, 1560, 's']], tt); return walkSt(x, phD(x, 150), { sc: SK, amp: 0.6 }); }, 0.2],
        [10.55, (tt) => crossSt(1555, -1, tt, { sc: scOf(tt), lean: -0.15 }), 0.2],   // encostado no poste, crescendo
        [SP0, (tt) => { const x = curve([[0, 1555, 's'], [SP0, 1555, 's'], [13.95, 1420, 'l'], [DUR, 1420, 's']], tt); return walkSt(x, phD(x, 220), { face: -1, amp: 0.5 }); }, 0.2],
        [13.95, (tt) => boxSt(1420, -1, tt, { gl: 1, snaps: [DJ[0]], lean: 0.1 - 0.4 * span(tt, DJ[1] - 0.15, DJ[1] - 0.05, DJ[1] + 0.1, DJ[1] + 0.25), dy: 40 * span(tt, DJ[2] - 0.15, DJ[2] - 0.05, DJ[2] + 0.1, ECTR + 0.1),
          pb: [[ECTR, [1238, FLOOR - 290]]] }), 0.2],   // lê o ritmo: desvia, abaixa e contra-ataca
        [ECTR + 0.4, (tt) => armsUp(1420, -1, { pump: 18 * Math.sin(TAU * tt / 0.5) }), 0.25],
      ], t);
    },
    mot: (t) => {
      if (t < FB0 || t >= RESET) return OFF();
      if (t >= FB1) return seqSt([
        [FB1, (tt) => standSt(1280, { face: -1, lean: 0.1 }), 0.01],
        [OJ1 + 0.1, (tt) => bounceSt(1280, -1, tt), 0.15],
        [TRUNK, (tt) => headHold(1280, -1), 0.2],
        [BOOM, (tt) => bounceSt(1280, -1, tt), 0.15],
        [ELAND + 0.2, (tt) => armsUp(1280, -1, { dy: -14 * hop(tt), pump: 20 * Math.sin(TAU * tt / 0.4) }), 0.2],
        [28.0, (tt) => standSt(1330, { face: -1, lean: 0.05 }), 0.5],
      ], t);
      const run = (tt) => { const x = curve([[0, 300, 's'], [MIN, 300, 's'], [MARR, 1060, 'l'], [DUR, 1060, 's']], tt); return runSt(x, phD(x, 180), { sc: SK, lean: 0.4 }); };
      return seqSt([
        [FB0, (tt) => standSt(-600, { dep: 1, sc: SK })],
        [MIN, run, 0.01],
        [MARR, (tt) => boxSt(1060, 1, tt, { sc: SK, lean: 0.3, pf: MFL.filter((_, i) => i % 2 === 0).map((x) => [x, bagL]), pb: MFL.filter((_, i) => i % 2).map((x) => [x, bagL]), jit: 4 * Math.sin(tt * 37) }), 0.15],
        [MCHEER, (tt) => armsUp(1060, -1, { sc: SK, dy: -12 * hop(tt), pump: 20 * Math.sin(TAU * tt / 0.35) }), 0.15],   // comemora antes da hora, de costas para o saco
        [MHIT, (tt) => { const u = seg(tt, MHIT, MLAND), x = lerp(1060, 840, u); return lift(stumbleBack(x, { face: -1, sc: SK, kick: 60 }), -110 * Math.sin(Math.PI * u)); }, 0.05, easeOut],
        [MLAND, (tt) => floorSit(840, { face: -1, sc: SK, lean: -0.8, head: 0.3 }), 0.1, easeIn],
        [7.8, (tt) => floorSit(840, { face: -1, sc: SK, lean: 0.1, head: 0.35 + 0.12 * Math.sin(tt * 7) }), 0.4],   // tonta
        [EHIT + 0.05, (tt) => floorSit(840, { face: -1, sc: SK, lean: 0.0, head: -0.2, hands: (y) => [[860, y - 190], [830, y - 180]] }), 0.2],
        [9.2, (tt) => floorSit(840, { face: -1, sc: SK, lean: 0.1, head: 0.2 }), 0.3],
        [TL0, (tt) => floorSit(650, { face: 1, sc: scOf(tt), lean: -0.2, head: 0.1 + 0.08 * Math.sin(tt * 9), dep: span(tt, TL0, TL0 + 0.05, TL0 + 0.9, TL0 + 0.95) * 0 + (tt < TL0 + 0.35 ? 1 - smooth(seg(tt, TL0 + 0.05, TL0 + 0.35)) : 0) }), 0.01],
        [SP0, (tt) => standSt(600, { face: 1, lean: 0.05 }), 0.4],
        [DFALL, (tt) => headHold(600, 1), 0.2],
      ], t);
    },
    dis: (t) => {
      if (t < TL0 || t >= RESET) return OFF(-1);
      if (t >= FB1) return seqSt([
        [FB1, (tt) => standSt(1430, { face: -1, lean: 0.02 }), 0.01],
        [TRUNK + 0.2, (tt) => { const x = curve([[0, 1430, 's'], [TRUNK + 0.2, 1430, 's'], [TRUNK + 0.8, 1370, 'l'], [DUR, 1370, 's']], tt); return walkSt(x, phD(x, 220), { face: -1 }); }, 0.2],
        [TRUNK + 0.8, (tt) => standSt(1370, { face: -1, lean: 0.12, hands: (y) => [[1400, y - 80], [1385, y - 70]] }), 0.3],
        [ELAND + 0.3, (tt) => clapSt(1370, -1, tt), 0.3],
        [28.4, (tt) => standSt(1460, { face: -1, lean: 0.02 }), 0.5],
      ], t);
      if (t < FB1) {
        const hold = (tt) => { const s = scOf(tt), x = lerp(1215, 1235, growU(tt)), B = bagR(tt);
          return standSt(x, { face: -1, sc: s, lean: 0.3, head: -0.1, dep: 1 - smooth(seg(tt, TLP - 0.2, TLP + 0.15)), hands: () => [toL(x, -1, s, B), toL(x, -1, s, [B[0] + 2, B[1] + 30 * s])] }); };
        return seqSt([
          [TL0, hold],
          [SP0 + 0.1, (tt) => boxSt(1215, 1, tt, { gl: 1, lean: 0.12, pf: DJ.map((x, i) => [x, i ? [1400, FLOOR - 296] : [1398, FLOOR - 292]]) }), 0.35],
          [ECTR + 0.02, (tt) => stumbleBack(1200, {}), 0.06],
          [DFALL, (tt) => floorSit(1180, { lean: -0.6, head: 0.3 }), 0.12, easeIn],
          [DFALL + 0.4, (tt) => floorSit(1180, { lean: 0.05, head: 0.3, hands: (y) => [[1220, y - 110], [1205, y - 100]] }), 0.4],
        ], t);
      }
    },
  };
  const statesAt = (w) => { const S = {}, R = {}; for (const k of KS) { S[k] = stateOf[k](w); R[k] = rigP(S[k]); } return { S, R }; };
  const hipW = (k, w) => { const st = stateOf[k](w); return toW(st, [st.x, st.hipY]); };

  // ---------- câmera: planos de 1–2 s, transições suaves; alguns seguem alguém (fol) ----------
  const F0 = { cx: 1080, cy: FLOOR - 225, s: 1.95, r: -0.04, fx: 1 };   // capa: ela armando o soco no saco, de noite
  const fol = (k, o) => Object.assign({ s: 1.6, r: 0, fx: 1, fol: k, dx: 40, dy: -60 }, o);
  const SH = [
    [0.0, F0, 0],
    [GO, { cx: 1105, cy: FLOOR - 240, s: 2.45, r: 0.05, fx: 1 }, 0.15],             // o soco
    [0.8, { cx: 1100, cy: FLOOR - 250, s: 1.7, r: -0.02, fx: 1 }, 0.3],             // o saco voa e volta
    [1.4, { cx: 1210, cy: FLOOR - 230, s: 1.5, r: 0.03, fx: 1 }, 0.3],              // o Ego sai do escuro
    [2.05, { cx: 1010, cy: FLOOR - 180, s: 1.95, r: -0.05, fx: 1 }, 0.18],          // o saco na cara dela
    [FB0, { cx: 1120, cy: FLOOR - 160, s: 1.85, r: 0.02, fx: 1 }, 0],               // FLASHBACK: ela criança
    [3.6, { cx: 1090, cy: FLOOR - 140, s: 2.3, r: -0.03, fx: 1 }, 0.3],             // o saco volta e a derruba
    [4.3, { cx: 1180, cy: FLOOR - 170, s: 1.55, r: 0.03, fx: 1 }, 0.3],             // o Ego criança ri; a Motivação chega
    [5.25, { cx: 1185, cy: FLOOR - 150, s: 2.0, r: 0.04, fx: 1 }, 0.25],            // a rajada de socos
    [6.25, { cx: 1170, cy: FLOOR - 180, s: 1.6, r: -0.03, fx: 1 }, 0.25],           // comemora antes da hora; o Ego pega o saco
    [7.0, { cx: 990, cy: FLOOR - 170, s: 1.5, r: 0.02, fx: 1 }, 0.2],               // a Motivação voa
    [7.6, { cx: 1140, cy: FLOOR - 150, s: 2.0, r: -0.04, fx: 1 }, 0.3],             // a Obsessão acerta o saco
    [8.05, { cx: 1320, cy: FLOOR - 150, s: 2.2, r: 0.04, fx: 1 }, 0.2],             // ...na cara do Ego
    [8.65, { cx: 1110, cy: FLOOR - 180, s: 1.5, r: -0.02, fx: 1 }, 0.35],           // ele a derruba de novo
    [9.75, { cx: 800, cy: FLOOR - 190, s: 1.9, r: 0.03, fx: 1 }, 0.35],             // vai até o tronco
    [MARK0 - 0.05, { cx: 725, cy: FLOOR - 180, s: 2.9, r: -0.02, fx: 1 }, 0.3],     // risca a 1ª marca
    [TL0 + 0.15, { cx: 1110, cy: FLOOR - 360, s: 0.92, r: 0, fx: 1 }, 0.45],        // o tempo passa
    [11.9, { cx: 1110, cy: FLOOR - 270, s: 1.3, r: 0.02, fx: 1 }, 0.9],             // ela cresce
    [SP0, { cx: 1300, cy: FLOOR - 220, s: 1.5, r: -0.03, fx: 1 }, 0.4],             // o Ego desafia; a Disciplina entra
    [14.05, { cx: 1330, cy: FLOOR - 250, s: 2.0, r: 0.03, fx: 1 }, 0.25],           // o ritmo dela
    [14.8, { cx: 1310, cy: FLOOR - 230, s: 2.4, r: -0.05, fx: 1 }, 0.2],            // ele lê o ritmo e contra-ataca
    [15.4, { cx: 1180, cy: FLOOR - 220, s: 1.35, r: 0.02, fx: 1 }, 0.3],            // ela cai; a Obsessão fecha os punhos
    [FB1, { cx: 530, cy: FLOOR - 245, s: 2.0, r: 0.03, fx: 1 }, 0],                 // AGORA: a luta
    [16.95, { cx: 540, cy: FLOOR - 250, s: 2.4, r: -0.04, fx: 1 }, 0.2],
    [17.45, { cx: 500, cy: FLOOR - 245, s: 1.85, r: 0.04, fx: 1 }, 0.25],           // ela vira
    [18.3, { cx: 560, cy: FLOOR - 230, s: 2.2, r: -0.03, fx: 1 }, 0.2],             // uppercut
    [18.7, { cx: 690, cy: FLOOR - 250, s: 1.55, r: 0.03, fx: 1 }, 0.18],            // no tronco
    [19.4, { cx: 900, cy: FLOOR - 270, s: 1.0, r: -0.01, fx: 1 }, 0.4],             // as outras reagem; o Ego vai até ela
    [20.25, { cx: 570, cy: FLOOR - 210, s: 1.75, r: 0.03, fx: 1 }, 0.5],            // ele comemora em cima dela
    [21.3, { cx: 640, cy: FLOOR - 150, s: 2.3, r: -0.03, fx: 1 }, 0.6],             // silêncio
    [LIT3 - 0.05, { cx: 690, cy: FLOOR - 190, s: 1.75, r: 0, fx: 1 }, 0.2],         // o farol mostra as marcas
    [22.62, { cx: 708, cy: FLOOR - 178, s: 3.7, r: 0.04, fx: 1 }, 0.28],            // câmera lenta: a marca da criança
    [23.12, { cx: 650, cy: FLOOR - 165, s: 3.3, r: -0.03, fx: 1 }, 0.2],            // o rosto
    [rt(BOOM) - 0.02, { cx: 610, cy: FLOOR - 260, s: 1.6, r: -0.05, fx: 1 }, 0.18], // ela explode
    [24.0, { cx: 520, cy: FLOOR - 255, s: 2.05, r: 0.04, fx: 1 }, 0.22],            // jab, direto
    [24.55, { cx: 450, cy: FLOOR - 270, s: 1.45, r: -0.03, fx: 1 }, 0.2],           // uppercut: o Ego voa
    [25.35, { cx: 880, cy: FLOOR - 270, s: 0.9, r: 0.0, fx: 1 }, 0.4],             // as outras comemoram
    [26.4, { cx: 600, cy: FLOOR - 230, s: 1.8, r: 0.03, fx: 1 }, 0.4],
    [OWALK + 0.1, fol('obs', { s: 1.5, r: -0.02, dx: 40, dy: -100 }), 0.4],          // volta para o saco
    [OBAG + 0.1, { cx: 1080, cy: FLOOR - 240, s: 1.8, r: 0.03, fx: 1 }, 0.4],        // bate no saco de novo
    [29.5, { cx: 360, cy: FLOOR - 140, s: 1.9, r: -0.03, fx: 1 }, 0.4],             // o Ego sozinho no chão
    [30.4, { cx: 1330, cy: FLOOR - 230, s: 1.6, r: 0.02, fx: 1 }, 0.4],             // as duas olhando
    [UP0, { cx: 900, cy: FLOOR + 20, s: 0.86, r: 0, fx: 1 }, 0.45],                  // durante o teclado: o terreno inteiro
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

  // ---------- luz: noite (agora), dia claro (passado), dias e noites correndo (passagem do tempo), fim de tarde (sparring) ----------
  const dayL = (t) => (era(t) === 'now' ? 0 : t < TL0 ? 1 : t < TL1 ? 0.25 + 0.75 * dayNight(t) : 0.62);   // 0 = noite, 1 = dia
  const lampOn = (t) => (era(t) === 'now' ? 1 : t >= TL0 && t < TL1 ? 1 - dayNight(t) : t >= SP0 ? 0.4 : 0);
  const lightOf = (k, t, st) => { const d = dayL(t); if (d > 0.01) return clamp(0.55 + 0.42 * d);
    const x = st ? st.x : 1000; return clamp(0.6 + 0.2 * (1 - smooth(seg(Math.abs(x - LX), 250, 900))) + 0.45 * sweep(t) * (1 - smooth(seg(Math.abs(x - 700), 150, 500)))); };

  // ---------- cenário: terreno baldio, prédios ao fundo, a árvore com o saco, o poste ----------
  const CITY = (() => { const r = mulberry32(19), o = []; let x = -700; while (x < 2700) { const w = 90 + 160 * r(), h = 160 + 420 * r(); o.push([x, w, h, r()]); x += w + 10 + 40 * r(); } return o; })();
  const CROWN = (() => { const r = mulberry32(23), o = []; for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()); o.push([TX + 150 + Math.cos(a) * 330 * d, FLOOR - 880 + Math.sin(a) * 190 * d, 90 + 70 * r()]); } return o; })();
  const LEAVES = (() => { const r = mulberry32(31), o = []; for (let i = 0; i < 60; i++) o.push([r(), r(), r(), r()]); return o; })();
  function drawBG(c, t) {
    const d = dayL(t), isNow = era(t) === 'now';
    const top = isNow ? [8, 8, 11] : mixC([14, 14, 18], [206, 207, 210], d), bot = isNow ? [22, 22, 27] : mixC([24, 24, 30], [168, 169, 174], d);
    const g = c.createLinearGradient(0, FLOOR - 1500, 0, FLOOR); g.addColorStop(0, rgb(top)); g.addColorStop(1, rgb(bot)); c.fillStyle = g; c.fillRect(-1000, FLOOR - 1700, 3800, 1700);
    // sol e lua correndo na passagem do tempo
    if (t >= TL0 && t < TL1) { const ph = ((t - TL0 - 0.15) / 0.8 + 10) % 1, a = Math.PI * (1 - (ph * 2) % 1), up = ph < 0.5;
      const p = [1100 + Math.cos(a) * 900, FLOOR - 400 - Math.sin(a) * 800]; disc(c, p, up ? 60 : 44, up ? 'rgba(250,250,246,0.95)' : 'rgba(225,225,230,0.85)'); }
    if (isNow) { disc(c, [380, FLOOR - 1150], 46, 'rgba(225,225,230,0.5)'); }   // lua
    // prédios
    for (const [x, w, h, k] of CITY) { const col = isNow ? [12 + 8 * k, 12 + 8 * k, 15 + 8 * k] : mixC([16, 16, 20], [140 + 20 * k, 141 + 20 * k, 146 + 20 * k], d); c.fillStyle = rgb(col); c.fillRect(x, FLOOR - 60 - h, w, h);
      if (isNow || d < 0.5) { const r = mulberry32(Math.floor(x * 7)); c.fillStyle = 'rgba(220,218,210,0.25)'; for (let yy = FLOOR - 60 - h + 20; yy < FLOOR - 90; yy += 34) for (let xx = x + 12; xx < x + w - 16; xx += 28) if (r() < 0.18) c.fillRect(xx, yy, 10, 14); } }
    // muro do terreno
    c.fillStyle = isNow ? '#141418' : rgb(mixC([20, 20, 24], [128, 128, 132], d)); c.fillRect(-1000, FLOOR - 120, 3800, 120);
    c.fillStyle = isNow ? '#1b1b20' : rgb(mixC([26, 26, 30], [146, 146, 150], d)); for (let x = -1000; x < 2800; x += 160) c.fillRect(x, FLOOR - 130, 12, 130);
    // chão de terra
    const se = season(t), snow = se.snow;
    const gcol = isNow ? [24, 24, 27] : mixC([26, 26, 30], [112, 112, 116], d), fl = c.createLinearGradient(0, FLOOR, 0, FLOOR + 700);
    fl.addColorStop(0, rgb(mixC(gcol, [230, 230, 234], snow * 0.8))); fl.addColorStop(1, '#060607'); c.fillStyle = fl; c.fillRect(-1000, FLOOR, 3800, 1400);
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 3; const r = mulberry32(5);
    for (let i = 0; i < 60; i++) { const x = -800 + r() * 3400, y = FLOOR + 6 + r() * 200; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 4, y - 10 - 8 * r()); c.moveTo(x + 6, y); c.lineTo(x + 12, y - 8 - 8 * r()); c.stroke(); }   // mato
  }
  function drawLamp(c, t) {
    const on = lampOn(t), isNow = era(t) === 'now';
    c.fillStyle = OUT; c.fillRect(LX - 10, FLOOR - 640, 20, 640); c.fillRect(LX - 70, FLOOR - 650, 80, 14);
    c.fillStyle = on > 0.3 ? `rgba(255,250,236,${(0.4 + 0.6 * on).toFixed(3)})` : '#3a3a40'; c.fillRect(LX - 78, FLOOR - 636, 40, 10);
    if (on > 0.05) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (isNow ? 0.5 : 0.3) * on;
      const g = c.createLinearGradient(0, FLOOR - 630, 0, FLOOR + 40); g.addColorStop(0, 'rgba(240,236,224,0.35)'); g.addColorStop(1, 'rgba(240,236,224,0.05)'); c.fillStyle = g;
      c.beginPath(); c.moveTo(LX - 70, FLOOR - 626); c.lineTo(LX - 46, FLOOR - 626); c.lineTo(LX + 260, FLOOR + 30); c.lineTo(LX - 380, FLOOR + 30); c.closePath(); c.fill(); c.restore(); }
  }
  function drawTree(c, t) {
    const d = dayL(t), isNow = era(t) === 'now', se = season(t);
    const bark = isNow ? rgb(mixC([30, 30, 34], [120, 120, 126], 0.6 * sweep(t))) : rgb(mixC([26, 26, 30], [92, 92, 98], d));
    // tronco e galho
    c.fillStyle = OUT; c.beginPath(); c.moveTo(TX - 62, FLOOR + 6); c.lineTo(TX - 40, FLOOR - 600); c.lineTo(TX + 44, FLOOR - 600); c.lineTo(TX + 66, FLOOR + 6); c.closePath(); c.fill();
    c.fillStyle = bark; c.beginPath(); c.moveTo(TX - 52, FLOOR + 2); c.lineTo(TX - 32, FLOOR - 596); c.lineTo(TX + 36, FLOOR - 596); c.lineTo(TX + 56, FLOOR + 2); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 3; for (const [a, b] of [[-20, 200], [10, 330], [-6, 460], [22, 120]]) { c.beginPath(); c.moveTo(TX + a, FLOOR - b); c.lineTo(TX + a + 4, FLOOR - b - 90); c.stroke(); }
    const br = [[TX - 10, FLOOR - 560], [TX + 200, PIVY - 60], [BX, PIVY - 8], [BX + 170, PIVY - 30]];
    strokePts(c, br, 44, OUT); strokePts(c, br, 32, bark);
    if (se.snow > 0.01) { c.save(); c.globalAlpha = se.snow; strokePts(c, br.map((p) => [p[0], p[1] - 16]), 10, '#eeeef0'); c.restore(); }
    // copa (folhagem varia com a estação)
    if (se.fol > 0.02) { const leaf = isNow ? [24, 24, 28] : mixC([22, 22, 26], [108, 110, 112], d);
      c.save(); c.globalAlpha = se.fol; for (const [x, y, r] of CROWN) disc(c, [x, y], r + 8, OUT); for (const [x, y, r] of CROWN) disc(c, [x, y], r, rgb(leaf));
      for (const [x, y, r] of CROWN) disc(c, [x - r * 0.2, y - r * 0.3], r * 0.55, rgb(mixC(leaf, [255, 255, 255], 0.06))); c.restore(); }
    if (se.bloom > 0.01) { c.save(); c.globalAlpha = se.bloom; const r = mulberry32(41); c.fillStyle = '#f4f4f2'; for (let i = 0; i < 90; i++) { const [x, y, rr] = CROWN[i % CROWN.length]; disc(c, [x + (r() - 0.5) * rr * 1.6, y + (r() - 0.5) * rr * 1.4], 6 + 4 * r(), '#f2f2f0'); } c.restore(); }
    strokePts(c, [[TX + 20, FLOOR - 590], [TX + 60, FLOOR - 760], [TX + 30, FLOOR - 900]], 22, OUT); strokePts(c, [[TX - 10, FLOOR - 590], [TX - 120, FLOOR - 780]], 20, OUT);
    // marcas de altura no tronco (a mais baixa é a da criança)
    for (let i = 0; i < NOTCH.length; i++) { const [y, t0] = NOTCH[i], on = isNow ? 1 : smooth(seg(t, t0, t0 + 0.12)); if (on < 0.01) continue;
      const x0 = trunkL(y), gl = i === 0 ? glowN(t) : 0, lit = isNow ? 0.35 + 0.65 * sweep(t) : 0.8;
      if (gl > 0.01) { c.save(); c.globalAlpha = gl; c.filter = 'blur(10px)'; strokePts(c, [[x0 + 2, y], [x0 + 34, y + 2]], 22, '#fffaf0'); c.restore(); }
      c.save(); c.globalAlpha = on; strokePts(c, [[x0 + 3, y], [x0 + 32, y + 2]], 6, rgb(mixC([70, 70, 74], [236, 234, 228], clamp(lit + gl)))); c.restore(); }
  }
  const glowN = (t) => span(t, LIT3 + 0.2, LIT3 + 0.4, BOOM, BOOM + 0.6);
  function drawBag(c, t) {
    const G = bagGeo(t), kid = 1 - growU(t), isNow = era(t) === 'now', d = dayL(t), l = isNow ? 0.35 : 0.4 + 0.5 * d;
    strokePts(c, [[BX, PIVY], G.top], 8, OUT); strokePts(c, [[BX, PIVY], G.top], 4, rgb(mixC([60, 60, 64], [170, 168, 160], l)));
    c.save(); c.translate(G.top[0], G.top[1]); c.rotate(-G.th);
    const w = G.BW, h = G.BH, col = rgb(mixC(mixC([40, 40, 44], [150, 150, 154], l), mixC([56, 56, 60], [196, 194, 186], l), kid));
    c.fillStyle = OUT; c.beginPath(); c.roundRect(-w / 2 - 6, -6, w + 12, h + 12, 18 + 14 * kid); c.fill();
    c.fillStyle = col; c.beginPath(); c.roundRect(-w / 2, 0, w, h, 14 + 14 * kid); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(-w / 2, h * 0.18, w, 8); c.fillRect(-w / 2, h * 0.8, w, 8);
    if (kid > 0.3) { c.globalAlpha = kid; strokePts(c, [[-14, 4], [0, -14], [14, 4]], 6, OUT); }   // o nó do saquinho
    c.restore();
  }
  function burst(c, t, ti, px, py, n, spd, seed, a = 1) {   // poeira
    const d = t - ti; if (d < 0 || d > 0.9) return;
    c.save(); c.globalAlpha = 0.4 * a * (1 - d / 0.9); const g = c.createRadialGradient(px, py, 0, px, py, 30 + 150 * d); g.addColorStop(0, 'rgba(200,200,204,0.9)'); g.addColorStop(1, 'rgba(200,200,204,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(px, py, 30 + 160 * d, 14 + 60 * d, 0, 0, TAU); c.fill(); c.restore();
    const r = mulberry32(seed); c.fillStyle = '#d8d8dc';
    for (let i = 0; i < n; i++) { const vx = (r() - 0.5) * spd * 2, vy = -spd * (0.6 + r()), x = px + vx * d, y = py + vy * d + 900 * d * d; c.globalAlpha = 0.9 * (1 - d / 0.9); c.beginPath(); c.arc(x, y, 2 + 2.5 * r(), 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  }
  function leavesFall(c, t, t0, dur, n, a, seed) {   // folhas caindo da copa
    const d = t - t0; if (d < 0 || d > dur) return; const isNow = era(t) === 'now', col = isNow ? 'rgba(150,150,156,' : 'rgba(80,80,86,';
    for (let i = 0; i < n; i++) { const [p, q, s, w] = LEAVES[(i + seed) % LEAVES.length], k = (d / dur + s) % 1, x = TX - 150 + p * 650 + 50 * Math.sin(TAU * (k * 2 + w)), y = FLOOR - 950 + q * 200 + k * 1050;
      c.save(); c.globalAlpha = a * Math.sin(Math.PI * k); c.translate(x, y); c.rotate(TAU * (k * 3 + w)); c.fillStyle = col + '0.9)'; c.beginPath(); c.ellipse(0, 0, 11, 5, 0, 0, TAU); c.fill(); c.restore(); }
  }
  function snowFall(c, t, a) { if (a < 0.01) return; c.save(); c.globalAlpha = a; c.fillStyle = '#f2f2f4';
    for (let i = 0; i < 120; i++) { const [p, q, s] = LEAVES[i % 60], x = -200 + ((p + i * 0.137) % 1) * 2600 + 30 * Math.sin(t * 3 + i), y = FLOOR - 1500 + (((q + i * 0.071) + t * (0.5 + 0.4 * s)) % 1) * 1650; disc(c, [x, y], 3 + 3 * s, '#f2f2f4'); } c.restore(); }
  function drawChar(c, k, t, st, R, extra = {}) {
    const vis = (1 - clamp(st.dep || 0)) * (extra.alpha ?? 1); if (vis < 0.01) return;
    c.save(); c.globalAlpha = vis;
    const s = st.sc || 1; if (s !== 1) { c.translate(st.x, FLOOR); c.scale(s, s); c.translate(-st.x, -FLOOR); }
    if (st.face === -1) { c.translate(2 * st.x, 0); c.scale(-1, 1); }
    const o = { gloves: !!st.gl }; if (k === HERO && !extra.ghost) o.red = pain(t);
    drawSide(c, R, extra.light ?? lightOf(k, t, st), o);
    c.restore();
  }
  function drawWorld(c, t, C, M, S, R) {
    c.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
    drawBG(c, t); drawLamp(c, t); drawTree(c, t);
    const se = season(t);
    leavesFall(c, t, TL0 + 0.1, 0.8, Math.round(40 * se.fall + 0.5), 0.9 * se.fall, 0);
    leavesFall(c, t, TRUNK, 1.6, 14, 0.9, 7); leavesFall(c, t, GO, 1.4, 6, 0.6, 21); leavesFall(c, t, BOOM, 1.4, 12, 0.7, 33);
    drawBag(c, t);
    // o fantasma dela criança riscando a marca (na salvação)
    const gh = span(t, GHOST0, GHOST0 + 0.08, BOOM - 0.15, BOOM + 0.05);
    if (gh > 0.01) { const k = Math.sin(t * 40), gs = standSt(690, { sc: SK, lean: 0.06, head: -0.1, hands: (y) => [toL(690, 1, SK, [trunkL(NOTCH[0][0]) - 4 + 6 * k, NOTCH[0][0]]), toL(690, 1, SK, [700, FLOOR - 205])] });
      c.save(); c.filter = 'blur(2px)'; drawChar(c, 'obs', t, gs, rigP(gs), { alpha: 0.5 * gh, ghost: 1, light: 1 }); c.restore(); }
    for (const k of KS) drawChar(c, k, t, S[k], R[k]);
    if (pain(t) > 0.05) { const hp = rigW(S.obs).sh; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 220);
      g.addColorStop(0, `rgba(214,80,66,${(0.14 * pain(t)).toFixed(3)})`); g.addColorStop(1, 'rgba(214,80,66,0)'); c.fillStyle = g; c.fillRect(hp[0] - 240, hp[1] - 240, 480, 480); c.restore(); }
    snowFall(c, t, se.snow);
    burst(c, t, OFALL, 900, FLOOR - 10, 10, 240, 11, 0.7);
    burst(c, t, KFALL, 960, FLOOR - 10, 8, 200, 12, 0.6); burst(c, t, KF2, 960, FLOOR - 10, 8, 200, 13, 0.6);
    burst(c, t, MLAND, 840, FLOOR - 10, 8, 200, 14, 0.6); burst(c, t, ELAND0, 1420, FLOOR - 10, 8, 200, 15, 0.6);
    burst(c, t, DFALL, 1180, FLOOR - 10, 10, 240, 16, 0.7); burst(c, t, OSIT, 640, FLOOR - 10, 10, 240, 17, 0.8);
    burst(c, t, ELAND, 330, FLOOR - 10, 14, 300, 18, 1.0); burst(c, t, TRUNK, 700, FLOOR - 250, 10, 220, 19, 0.6);
    if (t > SAVE - 0.05 && t < SAVE + 1) burst(c, t, SAVE, trunkL(NOTCH[0][0]) + 10, NOTCH[0][0], 8, 140, 20, 0.5);
    // farol do carro varrendo o terreno
    const sw = sweep(t); if (sw > 0.01) { const x = lerp(-200, 1700, seg(t, LIT3, LIT3 + 0.95)); c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, FLOOR - 200, 0, x, FLOOR - 200, 520);
      g.addColorStop(0, `rgba(250,248,236,${(0.32 * sw).toFixed(3)})`); g.addColorStop(1, 'rgba(250,248,236,0)'); c.fillStyle = g; c.fillRect(x - 560, FLOOR - 760, 1120, 1000); c.restore(); }
  }

  // ---------- nomes ----------
  function label(c, k, t, x, y, font, vis) {
    const hide = Math.max(kbDark(t), 1 - smooth(seg(y, 330, 420)), 1 - vis); if (hide > 0.99 || x < -150 || x > W + 150) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = (1 - hide) * (0.35 + 0.65 * lightOf(k, t)); c.font = `700 ${font}px "Space Mono", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText(NAMES[k], x, y); c.fillStyle = k === HERO ? '#e0564a' : '#f4f2ee'; c.fillText(NAMES[k], x, y); c.restore();
  }
  function labels(c, t, M, C, S, R) {   // nomes em cima de cada um; se dois se encostam, o de cima sobe uma linha
    const font = Math.round(clamp(14 * C.s, 20, 36)); c.save(); c.font = `700 ${font}px "Space Mono", monospace`;
    const L = KS.filter((k) => 1 - clamp(S[k].dep || 0) > 0.3).map((k) => { const pts = [R[k].head, R[k].armF[2], R[k].armB[2]].map((p) => toW(S[k], p)), hd = pts[0];
      const top = Math.min(hd[1] - 50 * (S[k].sc || 1), ...pts.slice(1).map((p) => p[1] - 24)), p = proj(M, [hd[0], top - 12]); return { k, x: p[0], y: p[1], w: c.measureText(NAMES[k]).width + 16, vis: 1 - clamp(S[k].dep || 0) }; });
    c.restore(); L.sort((a, b) => b.y - a.y);
    for (let i = 1; i < L.length; i++) for (let pass = 0; pass < 4; pass++) { let hit = false;
      for (let j = 0; j < i; j++) { const A = L[i], B = L[j]; if (Math.abs(A.x - B.x) < (A.w + B.w) / 2 && Math.abs(A.y - B.y) < font * 1.25) { A.y = B.y - font * 1.3; hit = true; } }
      if (!hit) break; }
    for (const o of L) if (o.y > -100 && o.y < H + 100) label(c, o.k, t, o.x, o.y, font, o.vis);
  }
  function renderText(t) { kbRender(t); }   // fim com teclado (teclado.js)

  function renderAt(t) {
    t = ((t % DUR) + DUR) % DUR; t = clamp(t, 0, DUR - 1e-4);
    const w = wt(t), C = camAt(t), M = matOf(C), P = camAt(Math.max(0, t - 1 / 30)), MP = matOf(P);
    const q = [C.cx, C.cy], d1 = proj(M, q), d0 = proj(MP, q), sp = Math.hypot(d1[0] - d0[0], d1[1] - d0[1]) + 900 * Math.abs(Math.log(C.s / P.s));
    const cut = SH.some(([t0, , d]) => d === 0 && t0 > 0 && t >= t0 && t < t0 + 0.05);
    const blur = t < 0.04 || cut ? 0 : clamp((sp - 24) * 0.035, 0, 5);
    const { S, R } = statesAt(w);
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H);
    drawWorld(lc, w, C, M, S, R);
    const c = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
    if (blur > 0.6) { c.save(); c.filter = `blur(${blur.toFixed(1)}px)`; c.drawImage(layer, 0, 0); c.restore(); } else c.drawImage(layer, 0, 0);
    labels(c, w, M, C, S, R);
    c.setTransform(1, 0, 0, 1, 0, 0);
    // lembrança: granulado e bordas claras no passado
    if (era(w) === 'past') { const r = mulberry32(Math.floor(t * 30) + 3); c.fillStyle = 'rgba(255,255,255,0.10)'; for (let i = 0; i < 260; i++) c.fillRect(r() * W, r() * H, 2 + 2 * r(), 2 + 2 * r());
      c.fillStyle = 'rgba(0,0,0,0.08)'; for (let i = 0; i < 160; i++) c.fillRect(r() * W, r() * H, 2 + 2 * r(), 2 + 2 * r());
      const vg = c.createRadialGradient(540, 960, 520, 540, 960, 1200); vg.addColorStop(0, 'rgba(240,240,238,0)'); vg.addColorStop(1, 'rgba(240,240,238,0.28)'); c.fillStyle = vg; c.fillRect(0, 0, W, H); }
    let fl = 0; for (const [ti, a] of IMPACTS) if (a >= 1 && t >= ti) fl = Math.max(fl, (Math.abs(ti - rt(BOOM)) < 0.01 ? 0.5 : 0.16 * a) * Math.exp(-(t - ti) * 7));
    for (const [ti, a] of FLASH) { const d = t - ti; if (d > -0.12 && d < 0.6) fl = Math.max(fl, a * (d < 0 ? smooth((d + 0.12) / 0.12) : Math.exp(-d * 6))); }
    if (fl > 0.01) { c.fillStyle = `rgba(255,253,246,${Math.min(0.97, fl).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const slow = span(t, SM0, SM0 + 0.08, SM1 - 0.05, SM1 + 0.05); if (slow > 0.01) { c.fillStyle = `rgba(0,0,0,${(0.18 * slow).toFixed(3)})`; c.fillRect(0, 0, W, 150); c.fillRect(0, H - 150, W, 150); }   // faixas da câmera lenta
    const vg = c.createRadialGradient(540, 960, 480, 540, 960, 1250); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const bo = blackout(t); if (bo > 0.005) { c.fillStyle = `rgba(0,0,0,${bo.toFixed(3)})`; c.fillRect(0, 0, W, H); }
    const dk = kbDark(t); if (dk > 0.01) { const g = c.createLinearGradient(0, 120, 0, 760); g.addColorStop(0, `rgba(0,0,0,${(0.6 * dk).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 760); }
    renderText(t);
  }

  // agenda de sons (tempo real)
  const R_ = (x) => +rt(x).toFixed(3);
  window.__schedule = { dur: DUR, trans: SH.slice(1).filter((s) => s[2] > 0).map((s) => [s[0], s[2]]), impacts: IMPACTS, eras: [FB0, FB1], tl: [TL0, TL1], lit: LIT3,
    bagHits: [GO, P2T, K1, ...MFL, O2, ...TLHITS, ...BAGP], bagHeavy: [GO, P2T, ...BAGP], faceHits: [OHIT, KBACK, MHIT, EHIT, KHIT2, DJ[0], ECTR, E1, E2, OJ1, OJ2, EUPC, CJ, CC, CU],
    whiffs: [DJ[1], DJ[2]], shoves: [SHOVE, ETHROW, ESHOVE], falls: [OFALL, KFALL, MLAND, ELAND0, KF2, DFALL, OSIT, ELAND], trunk: TRUNK, mark: [MARK0, MARK1], notches: NOTCH.slice(1).map((n) => n[1]),
    quiet: [QUIET, R_(BOOM)], save: R_(SAVE), boom: R_(BOOM), slow: [SM0, SM1, SM2], ghost: R_(GHOST0), up0: UP0, dark: [DK0, END0],
    walks: { ego: [[EIN, SHOVE - 0.15, 0.17], [9.9, 10.55, 0.2], [SP0, 13.95, 0.28], [19.4, 19.9, 0.28], [20.8, 21.3, 0.28]], mot: [[MIN, MARR, 0.14]], obs: [[9.95, MARK0, 0.18], [TL0, TLP, 0.18], [ORUN, CJ - 0.12, 0.13], [OWALK, OBAG, 0.3]], dis: [[TRUNK + 0.2, TRUNK + 0.8, 0.3]] },
    claps: [ELAND + 0.3, 28.4, 0.8], hops: [[OJ1 + 0.1, TRUNK], [R_(BOOM), ELAND], [ELAND + 0.2, 28.0]],
    moans: [OHIT + 0.03, KFALL + 0.02, KF2 + 0.02, E2 + 0.05, TRUNK + 0.05, 20.9, R_(SAVE) + 0.02, R_(BOOM) + 0.05], egoGrunts: [SHOVE, ETHROW, ECTR, E1, EUPC, 19.95, CU + 0.05], ...kbSched() };
  window.__renderAt = renderAt;
  window.addEventListener('hf-seek', (e) => renderAt(e.detail.time));
  renderAt(0);
})();
