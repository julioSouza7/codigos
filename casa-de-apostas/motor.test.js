// Rode com: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('./motor.js');

function semente(a) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const aberta = (e, esporte) => {
  for (const ev of e.eventos) if (!esporte || ev.esporte === esporte)
    for (const m of M.mercados(ev)) for (const s of m.sels) if (s.odd) return { ev: ev.id, mk: m.id, sel: s.id };
};

test('probabilidades somam 1 e nenhuma odd dá vantagem ao apostador', () => {
  const rng = semente(1); const e = M.novoEstado(rng);
  for (let i = 0; i < 500; i++) {
    M.tick(e, rng);
    for (const ev of e.eventos) for (const m of M.mercados(ev)) {
      const total = m.sels.reduce((a, s) => a + s.p, 0);
      assert.ok(Math.abs(total - (m.id === 'dup' ? 2 : 1)) < 1e-6, `${ev.esporte} ${m.id} ${total}`);
      for (const s of m.sels) if (s.odd) assert.ok(s.odd * s.p < 1);
    }
  }
});

test('as odds correspondem ao que a simulação produz', () => {
  const rng = semente(7); const e = M.novoEstado(rng); const g = {};
  const vistos = new Map();
  for (let i = 0; i < 120000; i++) {
    for (const ev of e.eventos) if (ev.fase === 'pre' && !vistos.has(ev.id)) vistos.set(ev.id, M.mercados(ev).map((m) => m.sels.map((s) => s.p)));
    M.tick(e, rng);
    for (const ev of e.eventos) if (ev.fase === 'fim' && vistos.has(ev.id)) {
      M.mercados(ev).forEach((m, a) => m.sels.forEach((s, b) => {
        const k = `${ev.esporte}/${m.id}/${s.id}`; const x = (g[k] ||= { n: 0, p: 0, v: 0 });
        x.n++; x.p += vistos.get(ev.id)[a][b]; x.v += s.p > 0.5 ? 1 : 0;
      }));
      vistos.delete(ev.id);
    }
  }
  for (const [k, x] of Object.entries(g)) {
    const p = x.p / x.n; const erro = Math.abs(p - x.v / x.n);
    assert.ok(x.n > 500 && erro < 4 * Math.sqrt((p * (1 - p)) / x.n), `${k}: previsto ${p}, saiu ${x.v / x.n} (n=${x.n})`);
  }
});

test('aposta debita, liquida e paga o valor certo', () => {
  const rng = semente(3); const e = M.novoEstado(rng); const status = new Set();
  for (let i = 0; i < 4000; i++) {
    const r = aberta(e);
    if (i % 100 === 0 && r) M.apostar(e, [{ refs: [r], valor: 1000 }]);
    M.tick(e, rng);
  }
  let esperado = M.SALDO_INICIAL;
  for (const a of e.apostas) {
    status.add(a.status); esperado -= a.valor;
    if (a.status === 'ganha') { assert.equal(a.retorno, M.ganho(a.valor, a.odd)); esperado += a.retorno; }
  }
  assert.equal(e.saldo, esperado);
  assert.ok(status.has('ganha') && status.has('perdida'));
});

test('múltipla exige partidas diferentes', () => {
  const e = M.novoEstado(semente(4));
  const f = aberta(e, 'futebol'), b = aberta(e, 'basquete');
  assert.ok(M.apostar(e, [{ refs: [f, f], valor: 1000 }]).erro);
  const { apostas: [ap] } = M.apostar(e, [{ refs: [f, b], valor: 1000 }]);
  assert.equal(ap.odd, M.oddMultipla(ap.itens.map((i) => i.odd)));
});

test('recusa valores inválidos e saldo insuficiente sem debitar', () => {
  const e = M.novoEstado(semente(5)); const r = aberta(e);
  for (const valor of [0, -500, 99, 10.5, NaN, M.SALDO_INICIAL + 1]) assert.ok(M.apostar(e, [{ refs: [r], valor }]).erro);
  assert.ok(M.apostar(e, [{ refs: [r], valor: 60000 }, { refs: [r], valor: 60000 }]).erro);
  assert.equal(e.saldo, M.SALDO_INICIAL); assert.equal(e.apostas.length, 0);
});

test('cash out credita uma vez e nunca dá lucro imediato', () => {
  const e = M.novoEstado(semente(6));
  const { apostas: [ap] } = M.apostar(e, [{ refs: [aberta(e)], valor: 10000 }]);
  const v = M.valorCashout(e, ap);
  assert.ok(v > 0 && v < 10000);
  M.encerrar(e, ap.id);
  assert.equal(e.saldo, M.SALDO_INICIAL - 10000 + v);
  assert.ok(M.encerrar(e, ap.id).erro);
});

test('estado sobrevive a salvar e carregar', () => {
  const rng = semente(8); let e = M.novoEstado(rng);
  M.apostar(e, [{ refs: [aberta(e)], valor: 1000 }]);
  e = JSON.parse(JSON.stringify(e));
  for (let i = 0; i < 700; i++) M.tick(e, rng);
  assert.notEqual(e.apostas[0].status, 'aberta');
});
