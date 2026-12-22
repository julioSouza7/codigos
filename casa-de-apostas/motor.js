/* Motor da casa: simula partidas, calcula odds e liquida apostas. Sem DOM.
   Dinheiro sempre em centavos de ficha (inteiros). Um tick = um segundo real. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Motor = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SALDO_INICIAL = 100000;
  const APOSTA_MINIMA = 100;
  const MARGEM = 1.06;          // vantagem da casa embutida nas odds
  const DESCONTO_CASHOUT = 0.95;
  const TICKS = { futebol: 180, basquete: 192 };
  const TICKS_POR_GAME = 6;
  const TICKS_SUSPENSO = 5;
  const TICKS_ENCERRADO = 25;

  const LIGAS = [
    { id: 'nac', esporte: 'futebol', nome: 'Liga Nacional', jogos: 5, times: ['Porto Alvorada', 'Real Jacarandá', 'Atlético Serrano', 'União da Barra', 'Ferroviário do Vale', 'Estrela do Cais', 'Guarani da Mata', 'Independente Azul', 'Sport Mangueiral', 'Vila Operária', 'Náutico do Farol', 'Tupi Central'] },
    { id: 'lit', esporte: 'futebol', nome: 'Copa do Litoral', jogos: 5, times: ['Maré Alta', 'Coqueiral FC', 'Dunas EC', 'Pescadores', 'Recife de Coral', 'Ilha Grande do Sul', 'Restinga', 'Jangadeiros', 'Praia Mansa', 'Salinas', 'Ventania', 'Enseada'] },
    { id: 'qua', esporte: 'basquete', nome: 'Liga de Quadra', jogos: 4, times: ['Corujas', 'Trovões', 'Gaviões do Planalto', 'Onças', 'Cometas', 'Tubarões', 'Lobos-Guará', 'Carcarás', 'Jaguares', 'Tempestade'] },
    { id: 'ver', esporte: 'tenis', nome: 'Aberto de Verão', jogos: 4, times: ['L. Andrade', 'M. Kovač', 'R. Duarte', 'T. Lindqvist', 'P. Moretti', 'C. Valverde', 'J. Okafor', 'B. Sampaio', 'E. Novak', 'D. Brandão'] },
  ];
  const ligaDe = (ev) => LIGAS.find((l) => l.id === ev.liga);

  /* ---------- probabilidades ---------- */

  // Distribuição exata da soma de n sorteios independentes; passo[k] = P(somar k).
  function soma(n, passo) {
    let d = [1];
    for (let i = 0; i < n; i++) {
      const nd = new Array(d.length + passo.length - 1).fill(0);
      for (let a = 0; a < d.length; a++) for (let k = 0; k < passo.length; k++) nd[a + k] += d[a] * passo[k];
      while (nd.length > 1 && nd[nd.length - 1] < 1e-13) nd.pop();
      d = nd;
    }
    return d;
  }

  const passoFutebol = (gols) => [1 - gols / TICKS.futebol, gols / TICKS.futebol];
  function passoBasquete(pontos) {
    const p = pontos / TICKS.basquete / 2.25;
    return [1 - p, 0, p * 0.75, p * 0.25];
  }

  // Percorre todos os placares finais possíveis do tempo normal.
  function placares(ev, passo, visita) {
    const n = ev.fase === 'fim' || ev.prorroga ? 0 : TICKS[ev.esporte] - ev.t;
    const [h0, a0] = ev.normal || ev.placar;
    const dh = soma(n, passo(ev.forca[0]));
    const da = soma(n, passo(ev.forca[1]));
    for (let i = 0; i < dh.length; i++) {
      if (dh[i] === 0) continue;
      for (let j = 0; j < da.length; j++) if (da[j]) visita(h0 + i, a0 + j, dh[i] * da[j]);
    }
  }

  const fechouSet = (a, b) => (a >= 6 && a - b >= 2) || a === 7;
  function chanceGame(ev, g, saque) {
    const [ph, pa] = ev.forca; // chance de cada um confirmar o próprio saque
    if (g[0] === 6 && g[1] === 6) return (ph + 1 - pa) / 2;
    return saque === 0 ? ph : 1 - pa;
  }
  // Probabilidade de [2-0, 2-1, 1-2, 0-2] a partir do estado atual.
  function tenis(ev) {
    const memo = new Map();
    const rec = (sh, sa, gh, ga, saque) => {
      if (sh === 2) return sa ? [0, 1, 0, 0] : [1, 0, 0, 0];
      if (sa === 2) return sh ? [0, 0, 1, 0] : [0, 0, 0, 1];
      const k = (((sh * 2 + sa) * 8 + gh) * 8 + ga) * 2 + saque;
      if (memo.has(k)) return memo.get(k);
      const p = chanceGame(ev, [gh, ga], saque);
      const v = fechouSet(gh + 1, ga) ? rec(sh + 1, sa, 0, 0, 1 - saque) : rec(sh, sa, gh + 1, ga, 1 - saque);
      const d = fechouSet(ga + 1, gh) ? rec(sh, sa + 1, 0, 0, 1 - saque) : rec(sh, sa, gh, ga + 1, 1 - saque);
      const r = v.map((x, i) => p * x + (1 - p) * d[i]);
      memo.set(k, r);
      return r;
    };
    return rec(ev.placar[0], ev.placar[1], ev.games[0], ev.games[1], ev.saque);
  }

  const mercado = (id, nome, sels) => ({ id, nome, sels: sels.map(([sid, rotulo, p, curto]) => ({ id: sid, rotulo, p, curto: curto || rotulo })) });

  function calcularMercados(ev) {
    const [H, A] = ev.times;
    if (ev.esporte === 'futebol') {
      let casa = 0, emp = 0, fora = 0, ambos = 0;
      const mais = { 1.5: 0, 2.5: 0, 3.5: 0 };
      const linhas = [1.5, 2.5, 3.5];
      placares(ev, passoFutebol, (h, a, p) => {
        if (h > a) casa += p; else if (h < a) fora += p; else emp += p;
        if (h && a) ambos += p;
        for (const l of linhas) if (h + a > l) mais[l] += p;
      });
      return [
        mercado('res', 'Resultado final', [['1', H, casa, '1'], ['x', 'Empate', emp, 'X'], ['2', A, fora, '2']]),
        mercado('dup', 'Dupla chance', [['1x', `${H} ou empate`, casa + emp], ['12', `${H} ou ${A}`, casa + fora], ['x2', `${A} ou empate`, fora + emp]]),
        ...linhas.map((l) => { const s = String(l).replace('.', ','); return mercado('g' + l, `Total de gols ${s}`, [['m', `Mais de ${s}`, mais[l]], ['n', `Menos de ${s}`, 1 - mais[l]]]); }),
        mercado('amb', 'Ambos marcam', [['s', 'Sim', ambos], ['n', 'Não', 1 - ambos]]),
      ];
    }
    if (ev.esporte === 'basquete') {
      const [ph, pa] = ev.forca.map((f) => 1 - passoBasquete(f)[0]);
      const ouro = (ph * (1 - pa)) / (ph * (1 - pa) + pa * (1 - ph));
      let casa = 0, mais = 0, hand = 0;
      placares(ev, passoBasquete, (h, a, p) => {
        if (h > a) casa += p; else if (h === a) casa += p * ouro;
        if (h + a > ev.linha) mais += p;
        if (h - a + ev.handicap > 0) hand += p;
      });
      if (ev.fase === 'fim') casa = ev.placar[0] > ev.placar[1] ? 1 : 0;
      const n = String(ev.linha).replace('.', ',');
      const sinal = (x) => (x > 0 ? '+' : '−') + String(Math.abs(x)).replace('.', ',');
      return [
        mercado('ven', 'Vencedor (com prorrogação)', [['1', H, casa, '1'], ['2', A, 1 - casa, '2']]),
        mercado('tot', 'Total de pontos (tempo normal)', [['m', `Mais de ${n}`, mais], ['n', `Menos de ${n}`, 1 - mais]]),
        mercado('han', 'Handicap (tempo normal)', [['1', `${H} ${sinal(ev.handicap)}`, hand], ['2', `${A} ${sinal(-ev.handicap)}`, 1 - hand]]),
      ];
    }
    const [a, b, c, d] = tenis(ev);
    return [
      mercado('ven', 'Vencedor', [['1', H, a + b, '1'], ['2', A, c + d, '2']]),
      mercado('set', 'Total de sets', [['m', 'Três sets', b + c], ['n', 'Dois sets', a + d]]),
      mercado('exa', 'Placar em sets', [['20', `${H} 2-0`, a], ['21', `${H} 2-1`, b], ['12', `${A} 2-1`, c], ['02', `${A} 2-0`, d]]),
    ];
  }

  // Abaixo de 0,3% ou acima de 98% o mercado fecha (praticamente decidido).
  function odd(p) {
    if (p > 0.98 || p < 0.003) return null;
    return Math.max(1.01, Math.floor(100 / (p * MARGEM) + 1e-9) / 100);
  }

  const cache = new WeakMap();
  function mercados(ev) {
    const chave = [ev.fase, ev.t, ev.placar, ev.games, ev.saque, ev.prorroga, ev.suspenso > 0].join('|');
    const c = cache.get(ev);
    if (c && c.chave === chave) return c.lista;
    const fechado = ev.fase === 'fim' || ev.suspenso > 0;
    const lista = calcularMercados(ev);
    for (const m of lista) for (const s of m.sels) s.odd = fechado ? null : odd(s.p);
    cache.set(ev, { chave, lista });
    return lista;
  }
  function selecao(estado, ref) {
    const ev = estado.eventos.find((e) => e.id === ref.ev);
    const mk = ev && mercados(ev).find((m) => m.id === ref.mk);
    const sel = mk && mk.sels.find((s) => s.id === ref.sel);
    return sel ? { ev, mk, sel } : null;
  }

  /* ---------- partidas ---------- */

  function novoEvento(estado, liga, comecaEm, rng) {
    const ocupados = new Set(estado.eventos.filter((e) => e.liga === liga.id).flatMap((e) => e.times));
    const livres = liga.times.filter((t) => !ocupados.has(t));
    const tira = () => livres.splice(Math.floor(rng() * livres.length), 1)[0];
    const times = [tira(), tira()];
    // Força fixa por time (posição na lista), com um pouco de forma do dia.
    const nivel = (t) => 1 - (2 * liga.times.indexOf(t)) / (liga.times.length - 1);
    const dif = (nivel(times[0]) - nivel(times[1])) / 2 + (rng() - 0.5) * 0.3;
    const ev = {
      id: estado.proximoId++, liga: liga.id, esporte: liga.esporte, times,
      fase: 'pre', comecaEm, t: 0, placar: [0, 0], suspenso: 0, lances: [],
    };
    if (liga.esporte === 'futebol') ev.forca = [1.45 * Math.exp(dif * 0.55), 1.15 * Math.exp(-dif * 0.55)];
    if (liga.esporte === 'basquete') {
      ev.forca = [110 * (1 + dif * 0.05) + 1, 110 * (1 - dif * 0.05) - 1];
      ev.linha = Math.floor(ev.forca[0] + ev.forca[1]) + 0.5;
      const d = ev.forca[0] - ev.forca[1];
      ev.handicap = d >= 0 ? -(Math.floor(d) + 0.5) : Math.floor(-d) + 0.5;
      ev.normal = null;
    }
    if (liga.esporte === 'tenis') {
      ev.forca = [0.75 + dif * 0.09, 0.75 - dif * 0.09];
      ev.games = [0, 0]; ev.sets = []; ev.saque = rng() < 0.5 ? 0 : 1;
    }
    estado.eventos.push(ev);
    return ev;
  }

  const minuto = (ev) => Math.min(90, Math.floor(ev.t / 2) + 1);

  function jogar(ev, rng) {
    ev.t++;
    if (ev.suspenso) ev.suspenso--;
    if (ev.esporte === 'futebol') {
      for (const lado of [0, 1]) if (rng() < passoFutebol(ev.forca[lado])[1]) {
        ev.placar[lado]++;
        ev.lances.push({ lado, min: Math.min(90, Math.ceil(ev.t / 2)) });
        ev.suspenso = TICKS_SUSPENSO;
      }
      if (ev.t >= TICKS.futebol) ev.fase = 'fim';
    } else if (ev.esporte === 'basquete') {
      const cesta = (lado) => {
        const p = passoBasquete(ev.forca[lado]); const r = rng();
        return r < p[3] ? 3 : r < p[3] + p[2] ? 2 : 0;
      };
      const h = cesta(0), a = cesta(1);
      if (ev.prorroga) { // cesta de ouro: quem pontuar sozinho primeiro vence
        if (!h !== !a) { ev.placar[0] += h; ev.placar[1] += a; ev.fase = 'fim'; }
      } else {
        ev.placar[0] += h; ev.placar[1] += a;
        if (ev.t >= TICKS.basquete) {
          ev.normal = ev.placar.slice();
          if (ev.placar[0] === ev.placar[1]) ev.prorroga = true; else ev.fase = 'fim';
        }
      }
    } else if (ev.t % TICKS_POR_GAME === 0) {
      const v = rng() < chanceGame(ev, ev.games, ev.saque) ? 0 : 1;
      ev.games[v]++;
      ev.saque = 1 - ev.saque;
      if (fechouSet(ev.games[v], ev.games[1 - v])) {
        ev.sets.push(ev.games); ev.games = [0, 0];
        ev.placar[v]++;
        if (ev.placar[v] === 2) ev.fase = 'fim';
      }
    }
    if (ev.fase === 'fim') { ev.suspenso = 0; ev.some = TICKS_ENCERRADO; }
  }

  function novoEstado(rng = Math.random) {
    const e = { versao: 1, saldo: SALDO_INICIAL, eventos: [], apostas: [], proximoId: 1 };
    for (const liga of LIGAS) for (let i = 0; i < liga.jogos; i++) {
      const ev = novoEvento(e, liga, i < 2 ? 0 : 40 + (i - 2) * 80 + Math.floor(rng() * 50), rng);
      if (i < 2) { // já em andamento na abertura
        ev.fase = 'vivo';
        for (let n = 15 + Math.floor(rng() * 60); n > 0 && ev.fase === 'vivo'; n--) jogar(ev, rng);
        ev.suspenso = 0;
      }
    }
    return e;
  }

  // Avança um segundo e devolve as apostas liquidadas.
  function tick(estado, rng = Math.random) {
    const resolvidas = [];
    for (const ev of estado.eventos) {
      if (ev.fase === 'pre') { if (--ev.comecaEm <= 0) { ev.comecaEm = 0; ev.fase = 'vivo'; } }
      else if (ev.fase === 'vivo') { jogar(ev, rng); if (ev.fase === 'fim') resolvidas.push(...liquidar(estado, ev)); }
      else ev.some--;
    }
    estado.eventos = estado.eventos.filter((e) => !(e.fase === 'fim' && e.some <= 0));
    for (const liga of LIGAS) {
      while (estado.eventos.filter((e) => e.liga === liga.id).length < liga.jogos) novoEvento(estado, liga, 60 + Math.floor(rng() * 240), rng);
    }
    return resolvidas;
  }

  /* ---------- apostas ---------- */

  function textoPlacar(ev) {
    return ev.esporte === 'tenis' ? ev.sets.map((s) => s.join('-')).join(' ') : ev.placar.join('-');
  }

  function liquidar(estado, ev) {
    const prontas = [];
    for (const ap of estado.apostas) {
      if (ap.status !== 'aberta') continue;
      let mexeu = false;
      for (const l of ap.itens) if (l.ev === ev.id && !l.resultado) {
        l.resultado = selecao(estado, l).sel.p > 0.5 ? 'ganhou' : 'perdeu';
        l.placar = textoPlacar(ev);
        mexeu = true;
      }
      if (!mexeu) continue;
      if (ap.itens.some((l) => l.resultado === 'perdeu')) { ap.status = 'perdida'; ap.retorno = 0; }
      else if (ap.itens.every((l) => l.resultado === 'ganhou')) { ap.status = 'ganha'; ap.retorno = ganho(ap.valor, ap.odd); estado.saldo += ap.retorno; }
      else continue;
      prontas.push(ap);
    }
    return prontas;
  }

  const oddMultipla = (odds) => Math.floor(odds.reduce((a, b) => a * b, 1) * 100 + 1e-6) / 100;
  const ganho = (valor, o) => Math.round((valor * Math.round(o * 100)) / 100);
  const podeMultipla = (refs) => refs.length > 1 && new Set(refs.map((r) => r.ev)).size === refs.length;

  // pedidos: [{ refs: [{ev,mk,sel}], valor }]. Aceita tudo ou nada.
  function apostar(estado, pedidos) {
    let total = 0;
    const novas = [];
    if (!pedidos.length) return { erro: 'Digite um valor para apostar.' };
    for (const { refs, valor } of pedidos) {
      if (!Number.isInteger(valor) || valor < APOSTA_MINIMA) return { erro: 'A aposta mínima é de 1 ficha.' };
      if (!refs.length || (refs.length > 1 && !podeMultipla(refs))) return { erro: 'Seleções da mesma partida não podem ir juntas na múltipla.' };
      const itens = [];
      for (const r of refs) {
        const s = selecao(estado, r);
        if (!s || s.sel.odd == null) return { erro: 'Uma das seleções está suspensa. Espere reabrir ou remova.' };
        itens.push({ ...r, rotulo: s.sel.rotulo, mercado: s.mk.nome, jogo: s.ev.times.join(' x '), odd: s.sel.odd, resultado: null });
      }
      total += valor;
      const o = itens.length === 1 ? itens[0].odd : oddMultipla(itens.map((i) => i.odd));
      novas.push({ valor, odd: o, itens, status: 'aberta', retorno: null });
    }
    if (total > estado.saldo) return { erro: 'Saldo insuficiente para essa aposta.' };
    estado.saldo -= total;
    for (const a of novas) { a.id = estado.proximoId++; estado.apostas.unshift(a); }
    // Guarda todas as abertas e as 200 resolvidas mais recentes.
    let n = 0;
    estado.apostas = estado.apostas.filter((a) => a.status === 'aberta' || ++n <= 200);
    return { apostas: novas };
  }

  // Valor para encerrar agora, ou null se indisponível.
  function valorCashout(estado, ap) {
    if (ap.status !== 'aberta') return null;
    let p = 1;
    for (const l of ap.itens) {
      if (l.resultado) continue;
      const s = selecao(estado, l);
      if (!s || s.ev.suspenso > 0) return null;
      p *= s.sel.p;
    }
    const v = Math.floor(ganho(ap.valor, ap.odd) * p * DESCONTO_CASHOUT);
    return v >= 1 ? v : null;
  }
  function encerrar(estado, id) {
    const ap = estado.apostas.find((a) => a.id === id);
    const v = ap ? valorCashout(estado, ap) : null;
    if (v == null) return { erro: 'Encerramento indisponível neste momento.' };
    ap.status = 'encerrada'; ap.retorno = v; estado.saldo += v;
    return { valor: v };
  }

  return { LIGAS, SALDO_INICIAL, MARGEM, ligaDe, mercados, selecao, novoEstado, tick, apostar, valorCashout, encerrar, oddMultipla, ganho, podeMultipla, minuto, soma };
});
