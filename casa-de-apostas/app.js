(function () {
  'use strict';
  const M = window.Motor;
  const CHAVE = 'arquiba:estado';
  const DONA = 'arquiba:aba';
  const $ = (id) => document.getElementById(id);
  const ESPORTES = { futebol: 'Futebol', basquete: 'Basquete', tenis: 'Tênis' };

  const ler = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento: segue só na memória */ } };

  let estado;
  try { estado = JSON.parse(ler(CHAVE)); } catch { /* salvo corrompido */ }
  if (!estado || estado.versao !== 1) estado = M.novoEstado();
  let cupom = [];        // [{ ev, mk, sel, valor }]
  let valorMultipla = '';
  let busca = '';
  let filtro = 'aberta';
  let parado = false;
  let anteriores = new Map(); // odds do segundo anterior, para as setas
  let setas = new Map();

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const fichas = (c) => (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtOdd = (o) => o.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // Aceita "10", "10,50" e "1.000,50"; vazio ou inválido vira 0.
  function centavos(txt) {
    let t = String(txt).trim();
    if (t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
    return /^\d+(\.\d{0,2})?$/.test(t) ? Math.round(parseFloat(t) * 100) : 0;
  }
  const chaveDe = (r) => `${r.ev}/${r.mk}/${r.sel}`;

  /* Atualiza o DOM no lugar, para não perder foco, rolagem nem cliques a cada segundo. */
  function pintar(el, html) {
    if (el._html === html) return;
    el._html = html;
    const t = document.createElement('template');
    t.innerHTML = html;
    casar(el, t.content);
  }
  function casar(velho, novo) {
    const a = [...velho.childNodes], b = [...novo.childNodes];
    b.forEach((n, i) => {
      const v = a[i];
      if (!v) return velho.appendChild(n);
      if (v.nodeType !== n.nodeType || v.nodeName !== n.nodeName || (v.dataset && v.dataset.k !== n.dataset.k)) return v.replaceWith(n);
      if (v.nodeType === 3) { if (v.data !== n.data) v.data = n.data; return; }
      if (v.nodeType !== 1) return;
      for (const { name } of [...v.attributes]) if (!n.hasAttribute(name)) v.removeAttribute(name);
      for (const { name, value } of [...n.attributes]) if (v.getAttribute(name) !== value) v.setAttribute(name, value);
      if (v.nodeName === 'INPUT' && v !== document.activeElement && v.value !== n.value) v.value = n.value;
      casar(v, n);
    });
    a.slice(b.length).forEach((n) => n.remove());
  }

  function avisar(texto, ruim) {
    const d = document.createElement('div');
    d.textContent = texto;
    if (ruim) d.className = 'ruim';
    $('avisos').append(d);
    setTimeout(() => d.remove(), 4500);
  }

  /* ---------- pedaços de tela ---------- */

  function relogio(ev) {
    if (ev.fase === 'fim') return 'Encerrado';
    if (ev.fase === 'pre') return `em ${Math.floor(ev.comecaEm / 60)}:${String(ev.comecaEm % 60).padStart(2, '0')}`;
    if (ev.esporte === 'futebol') return `${M.minuto(ev)}'`;
    if (ev.esporte === 'tenis') return `${ev.placar[0] + ev.placar[1] + 1}º set`;
    if (ev.prorroga) return 'Prorrog.';
    const q = Math.min(3, Math.floor(ev.t / 48));
    const resta = 720 - (ev.t - q * 48) * 15;
    return `${q + 1}ºQ ${Math.floor(resta / 60)}:${String(resta % 60).padStart(2, '0')}`;
  }
  const pontos = (ev, i) => ev.fase === 'pre' ? '' : ev.esporte === 'tenis'
    ? [...ev.sets, ...(ev.fase === 'fim' ? [] : [ev.games])].map((s) => s[i]).join(' ') : ev.placar[i];

  function botaoOdd(ev, mk, s, completo) {
    const r = { ev: ev.id, mk: mk.id, sel: s.id }, k = chaveDe(r);
    const marcado = cupom.some((c) => chaveDe(c) === k);
    const valor = s.odd == null ? (ev.suspenso ? 'Susp.' : '–') : fmtOdd(s.odd);
    const nome = `${s.rotulo}, ${mk.nome}, ${ev.times.join(' x ')}: ${s.odd == null ? 'indisponível' : valor}`;
    return `<button class="odd ${completo ? '' : setas.get(k) || ''}" data-acao="sel" data-ref="${k}" aria-pressed="${marcado}" aria-label="${esc(nome)}" ${s.odd == null && !marcado ? 'disabled' : ''}>${completo ? `<span>${esc(s.rotulo)}</span><span class="${setas.get(k) || ''}">${valor}</span>` : valor}</button>`;
  }

  function lista(eventos) {
    return M.LIGAS.map((liga) => {
      const jogos = eventos.filter((e) => e.liga === liga.id).sort((a, b) => (a.fase === 'pre') - (b.fase === 'pre') || a.comecaEm - b.comecaEm || a.id - b.id);
      if (!jogos.length) return '';
      const tres = liga.esporte === 'futebol';
      return `<section class="liga ${tres ? '' : 'dois'}" data-k="${liga.id}"><div class="liga-topo"><h2>${liga.nome}</h2>${(tres ? ['1', 'X', '2'] : ['1', '2']).map((c) => `<span>${c}</span>`).join('')}</div>${jogos.map((ev) => {
        const mk = M.mercados(ev)[0];
        return `<div class="jogo" data-k="${ev.id}"><a class="jogo-info" href="#/jogo/${ev.id}"><span class="relogio ${ev.fase === 'vivo' ? 'vivo' : ''}">${relogio(ev)}</span><span class="nomes"><div>${esc(ev.times[0])}</div><div>${esc(ev.times[1])}</div></span><span class="pontos"><div>${pontos(ev, 0)}</div><div>${pontos(ev, 1)}</div></span></a>${mk.sels.map((s) => botaoOdd(ev, mk, s)).join('')}</div>`;
      }).join('')}</section>`;
    }).join('');
  }

  function telaLista(titulo, eventos, vazio) {
    const q = busca.trim().toLocaleLowerCase('pt-BR');
    const achados = q ? eventos.filter((e) => (e.times.join(' ') + ' ' + M.ligaDe(e).nome).toLocaleLowerCase('pt-BR').includes(q)) : eventos;
    return `${atalhos()}<div class="cabeca"><h1>${titulo}</h1><input class="busca" type="search" data-campo="busca" aria-label="Buscar time ou liga" placeholder="Buscar time ou liga" value="${esc(busca)}"></div><div>${lista(achados) || `<p class="vazio">${q ? 'Nenhuma partida encontrada para essa busca.' : vazio}</p>`}</div>`;
  }

  function telaJogo(id) {
    const ev = estado.eventos.find((e) => e.id === id);
    if (!ev) return `<p class="vazio">Esta partida já saiu da grade. <a href="#/">Ver outras partidas</a></p>`;
    const total = { futebol: 180, basquete: 192 }[ev.esporte];
    const detalhes = ev.esporte === 'futebol' ? ev.lances.map((l) => `Gol ${esc(ev.times[l.lado])} ${l.min}'`).join(' · ')
      : ev.esporte === 'tenis' && ev.fase !== 'pre' ? [...ev.sets, ...(ev.fase === 'fim' ? [] : [ev.games])].map((s) => s.join('-')).join(' · ') + (ev.fase === 'vivo' ? ` · Saque: ${esc(ev.times[ev.saque])}` : '') : '';
    return `<a class="voltar" href="#/esporte/${ev.esporte}">‹ ${ESPORTES[ev.esporte]}</a>
      <section class="placar"><div>${M.ligaDe(ev).nome} · ${ev.fase === 'pre' ? 'Começa ' : ''}${relogio(ev)}</div><div class="linha"><h1><span>${esc(ev.times[0])}</span><span class="num">${ev.fase === 'pre' ? 'x' : ev.placar.join(' - ')}</span><span>${esc(ev.times[1])}</span></h1></div><div class="lances">${detalhes}</div>${total ? `<div class="tempo"><i style="width:${Math.min(100, (ev.t / total) * 100).toFixed(1)}%"></i></div>` : ''}</section>
      ${M.mercados(ev).map((m) => `<section class="mercado" data-k="${m.id}"><h2>${m.nome}</h2><div>${m.sels.map((s) => botaoOdd(ev, m, s, true)).join('')}</div></section>`).join('')}`;
  }

  const STATUS = { aberta: 'Em aberto', ganha: 'Ganha', perdida: 'Perdida', encerrada: 'Encerrada' };
  function telaApostas() {
    const feitas = estado.apostas.filter((a) => a.status !== 'aberta');
    const soma = (l, c) => l.reduce((t, a) => t + a[c], 0);
    const lucro = soma(feitas, 'retorno') - soma(feitas, 'valor');
    const abertas = estado.apostas.filter((a) => a.status === 'aberta');
    const mostra = filtro === 'aberta' ? abertas : feitas;
    return `<div class="cabeca"><h1>Minhas apostas</h1><div class="filtros"><button data-acao="filtro" data-v="aberta" aria-pressed="${filtro === 'aberta'}">Em aberto (${abertas.length})</button><button data-acao="filtro" data-v="feita" aria-pressed="${filtro !== 'aberta'}">Resolvidas</button></div></div>
      <div class="resumo"><div><span class="suave">Em jogo</span><strong>${fichas(soma(abertas, 'valor'))}</strong></div><div><span class="suave">Resultado das resolvidas</span><strong>${lucro > 0 ? '+' : ''}${fichas(lucro)}</strong></div><div><span class="suave">Conta</span><br><button class="link" data-acao="zerar">Recomeçar com 1.000 fichas</button></div></div>
      ${mostra.map((a) => {
        const v = M.valorCashout(estado, a);
        return `<article class="aposta ${a.status}" data-k="${a.id}"><header><span>${a.itens.length > 1 ? `Múltipla de ${a.itens.length}` : 'Simples'} a ${fmtOdd(a.odd)}</span><span class="st">${STATUS[a.status]}</span></header><ul>${a.itens.map((l) => {
          const ev = estado.eventos.find((e) => e.id === l.ev);
          const sit = l.resultado ? `<span class="st ${l.resultado}">${l.resultado === 'ganhou' ? 'Acertou' : 'Errou'} (${l.placar})</span>` : ev ? `<span class="suave">${relogio(ev)}${ev.fase === 'pre' ? '' : ' · ' + ev.placar.join('-')}</span>` : '';
          return `<li><b>${esc(l.rotulo)}</b><span>${fmtOdd(l.odd)}</span><small>${esc(l.mercado)}<br>${esc(l.jogo)}</small>${sit}</li>`;
        }).join('')}</ul><footer><span>Aposta ${fichas(a.valor)} · ${a.status === 'aberta' ? `Retorno possível ${fichas(M.ganho(a.valor, a.odd))}` : `Retorno ${fichas(a.retorno)}`}</span>${a.status === 'aberta' ? `<button class="cash" data-acao="cash" data-id="${a.id}" ${v == null ? 'disabled' : ''}>${v == null ? 'Encerramento suspenso' : `Encerrar por ${fichas(v)}`}</button>` : ''}</footer></article>`;
      }).join('') || `<p class="vazio">${filtro === 'aberta' ? 'Você não tem apostas em aberto. <a href="#/ao-vivo">Ver partidas ao vivo</a>' : 'As apostas aparecem aqui quando a partida termina.'}</p>`}`;
  }

  /* ---------- cupom ---------- */

  function contas() {
    const itens = cupom.map((c) => ({ c, s: M.selecao(estado, c) }));
    const multi = M.podeMultipla(cupom);
    const pedidos = itens.map(({ c }) => ({ refs: [{ ev: c.ev, mk: c.mk, sel: c.sel }], valor: centavos(c.valor) })).filter((p) => p.valor);
    const vm = multi ? centavos(valorMultipla) : 0;
    if (vm) pedidos.push({ refs: cupom.map(({ ev, mk, sel }) => ({ ev, mk, sel })), valor: vm });
    const suspenso = itens.some(({ s }) => s.sel.odd == null);
    const oddM = multi && !suspenso ? M.oddMultipla(itens.map(({ s }) => s.sel.odd)) : null;
    let total = 0, retorno = 0;
    for (const { c, s } of itens) { const v = centavos(c.valor); total += v; if (s.sel.odd) retorno += M.ganho(v, s.sel.odd); }
    total += vm; if (oddM) retorno += M.ganho(vm, oddM);
    return { itens, multi, pedidos, oddM, total, retorno };
  }

  function telaCupom() {
    const fechar = '<button class="so-celular" data-acao="fechar">Fechar</button>';
    if (!cupom.length) return `<div class="cupom-topo"><h2>Cupom</h2>${fechar}</div><p class="cupom-vazio">Toque em uma odd para montar sua aposta.</p>`;
    const x = contas();
    const falta = x.total > estado.saldo;
    return `<div class="cupom-topo"><h2>Cupom (${cupom.length})</h2><span><button data-acao="limpar">Limpar</button>${fechar}</span></div>
      <div>${x.itens.map(({ c, s }) => { const k = chaveDe(c); return `<div class="item ${s.sel.odd == null ? 'susp' : ''}" data-k="${k}"><button class="x" data-acao="tirar" data-ref="${k}" aria-label="Remover ${esc(s.sel.rotulo)}">×</button><b>${esc(s.sel.rotulo)}</b><b class="${setas.get(k) || ''}">${s.sel.odd == null ? 'Suspensa' : fmtOdd(s.sel.odd)}</b><small>${esc(s.mk.nome)}<br>${esc(s.ev.times.join(' x '))}</small><label class="campo"><span>Simples</span><input inputmode="decimal" autocomplete="off" placeholder="Valor" data-campo="simples" data-ref="${k}" value="${esc(c.valor)}"></label></div>`; }).join('')}${x.multi ? `<div class="item multipla" data-k="multi"><div class="campo"><b>Múltipla de ${cupom.length}</b><b>${x.oddM ? fmtOdd(x.oddM) : 'Suspensa'}</b></div><label class="campo"><span>Todas precisam acertar</span><input inputmode="decimal" autocomplete="off" placeholder="Valor" data-campo="multipla" value="${esc(valorMultipla)}"></label></div>` : cupom.length > 1 ? '<div class="item multipla" data-k="nao">Seleções da mesma partida só valem como simples.</div>' : ''}</div>
      <div class="rapidas">${[10, 50, 100].map((v) => `<button data-acao="soma" data-v="${v}" aria-label="Somar ${v} fichas">+${v}</button>`).join('')}<button data-acao="tudo">Tudo</button></div>
      <div class="totais"><div><span>Total da aposta</span><b>${fichas(x.total)}</b></div><div><span>Retorno possível</span><b>${fichas(x.retorno)}</b></div></div>
      <button class="apostar" data-acao="apostar" ${!x.total || falta ? 'disabled' : ''}>${falta ? 'Saldo insuficiente' : x.total ? `Apostar ${fichas(x.total)}` : 'Digite um valor'}</button>`;
  }

  // Botões rápidos agem na múltipla quando ela existe; senão, na última simples.
  function mudarValor(f) {
    if (M.podeMultipla(cupom)) valorMultipla = f(centavos(valorMultipla));
    else { const c = cupom[cupom.length - 1]; c.valor = f(centavos(c.valor)); }
  }
  const emTexto = (c) => String(c / 100).replace('.', ',');

  /* ---------- rotas e render ---------- */

  const rota = () => location.hash.replace(/^#\/?/, '').split('/');
  function atalhos() {
    const [a, b] = rota();
    return `<nav class="esportes" aria-label="Esportes"><a href="#/" ${!a ? 'aria-current="page"' : ''}>Todos</a>${Object.entries(ESPORTES).map(([id, n]) => `<a href="#/esporte/${id}" ${a === 'esporte' && b === id ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
  }

  function render() {
    const [a, b] = rota();
    const vivos = estado.eventos.filter((e) => e.fase === 'vivo');
    const nAbertas = estado.apostas.filter((x) => x.status === 'aberta').length;
    const aqui = (sim) => (sim ? 'aria-current="page"' : '');
    pintar($('abas'), `<a href="#/" ${aqui(a !== 'ao-vivo' && a !== 'apostas')}>Esportes</a><a href="#/ao-vivo" ${aqui(a === 'ao-vivo')}>Ao vivo</a><a href="#/apostas" ${aqui(a === 'apostas')}>Minhas apostas${nAbertas ? ` (${nAbertas})` : ''}</a>`);
    pintar($('conta'), `<small>Saldo em fichas</small><strong>${fichas(estado.saldo)}</strong>`);
    pintar($('menu'), `<h2>Esportes</h2>${Object.entries(ESPORTES).map(([id, n]) => `<a href="#/esporte/${id}" ${aqui(a === 'esporte' && b === id)}><span>${n}</span><span class="suave">${estado.eventos.filter((e) => e.esporte === id && e.fase !== 'fim').length}</span></a>`).join('')}<h2>Ligas</h2>${M.LIGAS.map((l) => `<a href="#/liga/${l.id}" ${aqui(a === 'liga' && b === l.id)}>${l.nome}</a>`).join('')}<p class="nota">As fichas não têm valor e não podem ser compradas nem sacadas. Times e partidas são simulados; cada jogo dura cerca de 3 minutos.</p>`);
    let html;
    if (a === 'jogo') html = telaJogo(Number(b));
    else if (a === 'apostas') html = telaApostas();
    else if (a === 'ao-vivo') html = telaLista('Ao vivo', vivos, 'Nenhuma partida em andamento. Novas começam em instantes.');
    else if (a === 'esporte' && ESPORTES[b]) html = telaLista(ESPORTES[b], estado.eventos.filter((e) => e.esporte === b), 'Novas partidas chegam em instantes.');
    else if (a === 'liga' && M.LIGAS.some((l) => l.id === b)) html = telaLista(M.LIGAS.find((l) => l.id === b).nome, estado.eventos.filter((e) => e.liga === b), 'Novas partidas chegam em instantes.');
    else html = telaLista('Todas as partidas', estado.eventos, 'Novas partidas chegam em instantes.');
    pintar($('centro'), html);
    pintar($('cupom'), telaCupom());
    if (!cupom.length) document.body.classList.remove('cupom-aberto');
    pintar($('barra'), cupom.length ? `<button data-acao="abrir"><span>Cupom (${cupom.length})</span><span>Ver aposta</span></button>` : '');
  }

  function atualizarSetas() {
    const agora = new Map(); setas = new Map();
    for (const ev of estado.eventos) for (const m of M.mercados(ev)) for (const s of m.sels) {
      const k = chaveDe({ ev: ev.id, mk: m.id, sel: s.id }), o = anteriores.get(k);
      agora.set(k, s.odd);
      if (o && s.odd && o !== s.odd) setas.set(k, s.odd > o ? 'sobe' : 'desce');
    }
    anteriores = agora;
  }

  const salvar = () => { if (!parado) gravar(CHAVE, JSON.stringify(estado)); };

  /* ---------- ações ---------- */

  const refDe = (txt) => { const [ev, mk, sel] = txt.split('/'); return { ev: Number(ev), mk, sel }; };
  const acoes = {
    sel(d) {
      const i = cupom.findIndex((c) => chaveDe(c) === d.ref);
      if (i >= 0) cupom.splice(i, 1);
      else if (cupom.length >= 12) avisar('O cupom aceita até 12 seleções.', true);
      else cupom.push({ ...refDe(d.ref), valor: '' });
    },
    tirar(d) { cupom = cupom.filter((c) => chaveDe(c) !== d.ref); },
    limpar() { cupom = []; valorMultipla = ''; },
    abrir() { document.body.classList.add('cupom-aberto'); },
    fechar() { document.body.classList.remove('cupom-aberto'); },
    soma(d) { mudarValor((v) => emTexto(v + d.v * 100)); },
    tudo() { mudarValor((v) => emTexto(Math.max(0, estado.saldo - (contas().total - v)))); },
    filtro(d) { filtro = d.v; },
    apostar() {
      const r = M.apostar(estado, contas().pedidos);
      if (r.erro) return avisar(r.erro, true);
      acoes.limpar();
      avisar(r.apostas.length > 1 ? `${r.apostas.length} apostas feitas. Boa sorte!` : 'Aposta feita. Boa sorte!');
    },
    cash(d) {
      const r = M.encerrar(estado, Number(d.id));
      if (r.erro) avisar(r.erro, true); else avisar(`Aposta encerrada: ${fichas(r.valor)} fichas de volta.`);
    },
    zerar() {
      if (!confirm('Apagar suas apostas e recomeçar com 1.000 fichas?')) return;
      estado = M.novoEstado(); acoes.limpar(); anteriores = new Map();
    },
    assumir() { location.reload(); },
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-acao]');
    if (!b || b.disabled || (parado && b.dataset.acao !== 'assumir')) return;
    acoes[b.dataset.acao](b.dataset);
    if (!parado) { salvar(); render(); }
  });
  document.addEventListener('input', (e) => {
    const { campo, ref } = e.target.dataset;
    if (campo === 'busca') busca = e.target.value;
    else if (campo === 'multipla') valorMultipla = e.target.value;
    else if (campo === 'simples') { const c = cupom.find((x) => chaveDe(x) === ref); if (c) c.valor = e.target.value; }
    else return;
    render();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { acoes.fechar(); } });
  window.addEventListener('hashchange', () => { acoes.fechar(); busca = ''; render(); $('centro').scrollTop = 0; $('centro').parentNode.scrollTop = 0; });

  // Só uma aba simula por vez, senão uma sobrescreveria o saldo da outra.
  window.addEventListener('storage', (e) => {
    if (e.key !== DONA || parado) return;
    parado = true;
    const d = document.createElement('div');
    d.className = 'outra-aba';
    d.innerHTML = '<p>A Arquiba está aberta em outra aba.</p><button class="apostar" data-acao="assumir">Usar nesta aba</button>';
    document.body.append(d);
  });
  gravar(DONA, String(Math.random()));

  // Em segundo plano o navegador atrasa o relógio; ao voltar, recupera até 10 minutos.
  let ultimo = Date.now();
  setInterval(() => {
    const passos = Math.floor((Date.now() - ultimo) / 1000);
    if (parado || passos < 1) return;
    ultimo += passos * 1000;
    for (let i = 0; i < Math.min(passos, 600); i++) for (const ap of M.tick(estado)) {
      avisar(ap.status === 'ganha' ? `Você ganhou ${fichas(ap.retorno)} fichas!` : `Aposta de ${fichas(ap.valor)} fichas não bateu.`, ap.status !== 'ganha');
    }
    // Sai do cupom o que terminou.
    cupom = cupom.filter((c) => { const s = M.selecao(estado, c); return s && s.ev.fase !== 'fim'; });
    atualizarSetas(); salvar(); render();
  }, 250);

  atualizarSetas(); salvar(); render();
})();
