"""Som do curto 'sumô na neve' (sem música): vento nos pinheiros em loop, os trancos de corpo, a neve espirrando e rangendo sob os pés,
a fita rebobinando, a neve jogada na cara, o calcanhar batendo no tronco (a salvação), quedas na neve, passos, pulinhos da Motivação,
palmas da Disciplina, coração no escuro e gemidos pequenos só da Obsessão (nunca encavalados). Tudo baixo."""
import json, sys, wave, os
import numpy as np
SR = 48000
S = json.load(open(sys.argv[1])); DUR = S['dur']; N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N); rng = np.random.default_rng(91)
SONS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sons')
def tt(d): return np.arange(int(SR * d)) / SR
def add(sig, t0, g=1.0, pan=0.0, wrap=True):
    i = int(round(t0 * SR)); s = sig * g; idx = np.arange(len(s)) + i
    if wrap: idx %= N
    m = (idx >= 0) & (idx < N); idx = idx[m]; s = s[m]
    np.add.at(L, idx, s * min(1, 1 - pan)); np.add.at(R, idx, s * min(1, 1 + pan))
def band(x, lo, hi):   # filtro circular (o loop fecha sem emenda)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / np.sqrt(1 + (f / hi) ** 4); X *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4); return np.fft.irfft(X, len(x))
def thump(f0, f1, d, dec):
    t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 25); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * dec)
def noise(d): return rng.standard_normal(int(SR * d))
def whoosh(d=0.3):
    t = tt(d); n = noise(d); env = np.sin(np.pi * t / d) ** 2
    return (band(n, 300, 900) * (1 - t / d) + band(n, 1500, 6000) * (t / d)) * env
def exhale(d=0.22):
    t = tt(d); return band(noise(d), 200, 2400) * np.minimum(1, t / 0.02) * np.exp(-t * 11)
def wood(d=0.35, k=1.0):   # mão batendo no caixote: grave + estalo de madeira
    t = tt(d); return 0.9 * thump(140, 60, d, 14) + 0.5 * k * band(noise(d), 350, 2600) * np.exp(-t * 32) + 0.25 * k * band(noise(d), 2600, 8000) * np.exp(-t * 80)
def crash():   # a batida final: madeira lascando
    t = tt(0.9); s = wood(0.9, 1.6) + 0.5 * thump(70, 30, 0.9, 5)
    for i in range(7): add_at = int(SR * (0.03 + 0.05 * i + 0.02 * rng.random())); s[add_at:add_at + 2400] += 0.35 * band(noise(0.05), 1800, 9000) * np.exp(-tt(0.05) * 70)
    return s
def slap():   # mãos se agarrando
    t = tt(0.18); return band(noise(0.18), 900, 8000) * np.exp(-t * 55) + 0.5 * thump(180, 100, 0.18, 30)
def step():   # pé no assoalho do vagão
    t = tt(0.14); return 0.8 * thump(110, 65, 0.14, 36) + 0.25 * band(noise(0.14), 1500, 6000) * np.exp(-t * 60)
def fall():   # corpo caindo sentado no assoalho
    t = tt(0.55); s = 0.9 * thump(80, 38, 0.55, 8); return s + 0.25 * band(noise(0.55), 400, 4000) * np.exp(-t * 14)
def clap():
    t = tt(0.12); return band(noise(0.12), 700, 7000) * np.exp(-t * 60)
def clack():   # junta do trilho: duas rodas
    a = 0.6 * thump(95, 55, 0.12, 30) + 0.3 * band(noise(0.12), 900, 4000) * np.exp(-tt(0.12) * 70)
    s = np.zeros(int(SR * 0.2)); s[:len(a)] += a; s[int(SR * 0.075):int(SR * 0.075) + len(a)] += 0.8 * a; return s
def spark():   # lampião falhando
    t = tt(0.08); return band(noise(0.08), 2500, 9000) * np.exp(-t * 60)
def beat(): return np.concatenate([thump(62, 40, 0.16, 20), np.zeros(int(SR * 0.06)), 0.7 * thump(58, 38, 0.16, 22)])
def wclip(name):
    with wave.open(os.path.join(SONS, name + '.wav')) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16) / 32768.0
        if w.getnchannels() > 1: x = x.reshape(-1, w.getnchannels()).mean(1)
        if w.getframerate() != SR: x = np.interp(np.arange(0, len(x), w.getframerate() / SR), np.arange(len(x)), x)
    return x
tN = np.arange(N) / SR
def crunch(d=0.16):   # passo / pé escorregando na neve
    t = tt(d); return band(noise(d), 600, 5000) * np.exp(-t * 22) * (1 + 0.6 * np.sin(2 * np.pi * 47 * t)) + 0.3 * thump(120, 70, d, 40)
def spray(d=0.4):   # neve espirrando
    t = tt(d); return band(noise(d), 1500, 8000) * np.minimum(1, t / 0.01) * np.exp(-t * 9)
def snowfall():   # corpo caindo na neve
    t = tt(0.6); return 0.8 * thump(75, 35, 0.6, 9) + 0.5 * band(noise(0.6), 300, 3000) * np.exp(-t * 12)
def log_hit():   # calcanhar batendo no tronco: madeira abafada
    t = tt(0.5); return 0.9 * thump(150, 70, 0.5, 16) + 0.4 * band(noise(0.5), 400, 2500) * np.exp(-t * 35)
# vento nos pinheiros: ruído médio com rajadas lentas (ciclos inteiros), um assobio alto bem baixo
gust = 1 + 0.6 * np.sin(2 * np.pi * 3 * tN / DUR) + 0.3 * np.sin(2 * np.pi * 7 * tN / DUR + 1)
wind = band(rng.standard_normal(N), 150, 1200) * 0.10 * gust
whist = band(rng.standard_normal(N), 2500, 5000) * 0.012 * gust
L += wind + whist; R += np.roll(wind, 2600) + np.roll(whist, 1100)
for t0, d in S['trans']: add(whoosh(max(0.25, d * 0.9)), t0, 0.06, rng.uniform(-0.3, 0.3))
# a fita rebobinando: chiado agudo que sobe de tom e um clique no começo e no fim
r0, r1 = S['rewind']; d = r1 - r0; t = tt(d)
f = 900 + 2600 * np.sin(np.pi * t / d); tape = 0.5 * np.sin(2 * np.pi * np.cumsum(f) / SR) * band(noise(d), 1000, 7000) + 0.5 * band(noise(d), 2000, 9000)
add(tape * np.sin(np.pi * t / d) ** 0.5, r0, 0.12); add(spark(), r0, 0.15); add(clap(), r1 - 0.02, 0.15)
# trancos (ganho 0,6) com neve espirrando nos pés
for ti, a in S['impacts']:
    if any(abs(ti - s) < 0.02 for s in S['slams']) or abs(ti - S['save']) < 0.02: continue
    add(thump(90, 45, 0.4, 10) + 0.3 * band(noise(0.4), 300, 1800) * np.exp(-tt(0.4) * 25), ti, 0.6 * 0.55 * a, 0.0)
    if a >= 0.7: add(spray(), ti + 0.02, 0.12 * a, rng.uniform(-0.4, 0.4))
for s in S['slams']: add(thump(80, 35, 0.7, 6) + 0.4 * band(noise(0.7), 300, 2000) * np.exp(-tt(0.7) * 14), s, 0.6 * 1.0, 0.0); add(whoosh(0.35), s - 0.05, 0.12)
add(thump(60, 28, 1.0, 4), S['slams'][-1] + 0.01, 0.6 * 0.5)
for x in S['lands']: add(snowfall(), x, 0.45, rng.uniform(-0.4, 0.4)); add(spray(0.6), x + 0.02, 0.2)
for g in S['grips']: add(thump(130, 80, 0.2, 25) + 0.4 * band(noise(0.2), 800, 5000) * np.exp(-tt(0.2) * 40), g + 0.02, 0.6 * 0.5)
# a trapaça: a mão pega neve (rangido) e joga (sopro + estouro de neve)
add(crunch(0.25), S['scoop'], 0.25); add(whoosh(0.2), S['flick'] - 0.15, 0.15); add(spray(0.5), S['flick'], 0.28)
# a luz falha (estalos) e o silêncio; o calcanhar acha o tronco; ela explode
for i in range(6): add(band(noise(0.06), 2500, 9000) * np.exp(-tt(0.06) * 60), S['lampOff'] + 0.0667 * i, 0.2 * (1 if i % 2 == 0 else 0.4))
quiet = 1 - 0.6 * np.clip((tN - 22.9) / 0.4, 0, 1) * np.clip((S['boom'] - tN) / 0.1, 0, 1)
L *= quiet; R *= quiet
for x in np.arange(23.2, S['save'], 0.35): add(crunch(0.2), x, 0.12, 0.3)   # o pé dela escorregando para trás
add(log_hit(), S['save'], 0.6 * 0.9, 0.3)
add(thump(70, 30, 1.0, 4) + 0.5 * band(noise(1.0), 200, 2000) * np.exp(-tt(1.0) * 6), S['boom'], 0.6 * 1.1); add(spray(0.8), S['boom'] + 0.03, 0.25)
for t0 in np.arange(22.6, S['save'] - 0.1, 0.62): add(beat(), t0, 0.4)
# passos na neve, pulinhos da Motivação, palmas da Disciplina
for t0, t1, dt in S['steps']:
    for i, x in enumerate(np.arange(t0 + 0.05, t1, dt * 1.6)): add(crunch(), x, 0.14, 0.4 - 0.05 * (i % 2))
h0, h1 = S['cheerHop']; P = DUR / 78
for x in np.arange(np.ceil(h0 / P) * P, h1, P): add(crunch(0.12), x, 0.1, 0.5)
c0, c1, cp = S['claps']
for x in np.arange(np.ceil(c0 / (cp / 2)) * cp / 2, c1, cp / 2): add(clap(), x, 0.2, -0.5)
# esforço do Ego (só ar) e gemidos pequenos só da Obsessão, nunca dois juntos
for t0 in S['egoGrunts']: add(exhale(0.25), t0, 0.14, -0.25)
gem = ['voz_pensa/dor_10', 'voz_pensa/dor_14', 'voz_pensa/dor_02', 'voz_pensa/dor_15', 'voz_pensa/dor_06']
last = -9
for i, m in enumerate(sorted(S['moans'])):
    if m < last + 0.15: continue
    clip = wclip(gem[i % len(gem)]); add(clip, m, 0.26, 0.2); last = m + len(clip) / SR
import sfx_teclado; sfx_teclado.som(S, add, rng, SR)   # fim com teclado: subir, teclas, enviar, a palavra voando, descer
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.3); mix /= np.max(np.abs(mix)) / 0.9
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('ok', sys.argv[2])
