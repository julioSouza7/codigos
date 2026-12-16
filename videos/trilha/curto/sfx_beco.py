"""Som do curto 'duelo na parede num beco com neon' (sem música): zumbido da cidade e do neon em loop, goteira na poça, gotas de suor,
costas raspando no tijolo quando alguém escorrega, gemidos pequenos só do Ego (o mais forte), o neon dele apagando (silêncio no escuro)
e o tapa na parede com o neon acendendo de uma vez quando ele volta."""
import json, sys, wave, os
import numpy as np
SR = 48000
S = json.load(open(sys.argv[1])); DUR = S['dur']; N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N); rng = np.random.default_rng(57)
SONS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sons')
def tt(d): return np.arange(int(SR * d)) / SR
def add(sig, t0, g=1.0, pan=0.0, wrap=True):
    i = int(round(t0 * SR)); s = sig * g; idx = np.arange(len(s)) + i
    if wrap: idx %= N
    m = (idx >= 0) & (idx < N); idx = idx[m]; s = s[m]
    np.add.at(L, idx, s * min(1, 1 - pan)); np.add.at(R, idx, s * min(1, 1 + pan))
def band(x, lo, hi):   # filtro circular (o loop fecha sem emenda)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / np.sqrt(1 + (f / hi) ** 4); X *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4); return np.fft.irfft(X, len(x))
def lowpass(x, fc): return band(x, 1, fc)
def thump(f0, f1, d, dec):
    t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 25); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * dec)
def noise(d): return rng.standard_normal(int(SR * d))
def whoosh(d=0.3, hi=True):
    t = tt(d); n = noise(d); env = np.sin(np.pi * t / d) ** 2
    return (band(n, 300, 900) * (1 - t / d) + band(n, 1500, 6000) * (t / d) if hi else band(n, 150, 2200)) * env
def exhale(d=0.2):
    t = tt(d); return lowpass(noise(d), 2400) * np.minimum(1, t / 0.02) * np.exp(-t * 12)
def beat(): return np.concatenate([thump(62, 40, 0.16, 20), np.zeros(int(SR * 0.06)), 0.7 * thump(58, 38, 0.16, 22)])
def wclip(name):
    with wave.open(os.path.join(SONS, name + '.wav')) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16) / 32768.0
        if w.getnchannels() > 1: x = x.reshape(-1, w.getnchannels()).mean(1)
        if w.getframerate() != SR: x = np.interp(np.arange(0, len(x), w.getframerate() / SR), np.arange(len(x)), x)
    return x
def scrape(d=0.45):   # costas raspando no tijolo
    t = tt(d); n = noise(d); return (0.7 * band(n, 300, 2500) + 0.3 * band(n, 2500, 7000)) * np.sin(np.pi * t / d) ** 0.7 * (0.6 + 0.4 * np.sin(2 * np.pi * 23 * t) ** 2)
def sit():   # sentando no chão molhado
    t = tt(0.5); s = 0.9 * thump(85, 42, 0.4, 9); s = np.concatenate([s, np.zeros(len(t) - len(s))]); return s + 0.25 * band(noise(0.5), 1500, 7000) * np.exp(-t * 20)
def slap():   # palma batendo na parede
    t = tt(0.25); return band(noise(0.25), 800, 9000) * np.exp(-t * 45) + 0.6 * thump(160, 90, 0.25, 30)
def plink(f=2400):   # gota na poça
    t = tt(0.18); return np.sin(2 * np.pi * (f + 900 * np.exp(-t * 40)) * t) * np.exp(-t * 28) * 0.6
def buzz_burst(d=0.12):   # neon falhando
    t = tt(d); return (np.sign(np.sin(2 * np.pi * 120 * t)) * 0.4 + band(noise(d), 2000, 8000)) * (rng.random(len(t)) > 0.3) * np.exp(-t * 6)
tN = np.arange(N) / SR
COLL, REG = S['coll'], S['regrab']; SIL0, SIL1 = COLL + 0.3, REG
city = band(rng.standard_normal(N), 40, 260) * 0.09 + band(rng.standard_normal(N), 400, 2500) * 0.012 * (1 + 0.5 * np.sin(2 * np.pi * tN / 12.5))
L += city; R += np.roll(city, 2900)
on = np.ones(N); off0 = int(S['neonOff'] * SR); on[off0:int(REG * SR)] = 0   # zumbido do neon do Ego (corta quando ele apaga)
for f0 in S['flick']: i = int(f0 * SR); on[i:i + int(0.1 * SR)] = 0.2
hum = sum(np.sin(2 * np.pi * 120 * h * tN) / h for h in (1, 2, 3, 5)) * 0.018
L += hum * on * 1.0; R += hum * 0.7
for f0 in S['flick']: add(buzz_burst(), f0, 0.12, -0.2)
for n in range(20): add(plink(2100 + 300 * (n % 3)), n * 1.25 + 0.5625, 0.09, -0.4)   # goteira (período 1,25 s)
for t0, d in S['trans']: add(whoosh(max(0.25, d * 0.9), True), t0, 0.08, rng.uniform(-0.3, 0.3))
for k, ts in S['sweat'].items():
    for t0 in ts: add(plink(3000), t0 + 0.42, 0.12, -0.35 if k == 'ego' else 0.35)
for t0 in S['obFalls']: add(scrape(0.45), t0, 0.3, 0.4); add(sit(), t0 + 0.42, 0.5, 0.4); add(wclip('voz_pensa/dor_15' if t0 < 15 else 'voz_pensa/dor_02'), t0 + 0.1, 0.2, 0.4)
for t0 in S['obUps']: add(scrape(0.6), t0, 0.22, 0.4); add(exhale(0.25), t0 + 0.3, 0.2, 0.4)
add(scrape(0.18), S['slip'], 0.3, -0.4); add(slap(), S['slip'] + 0.12, 0.5, -0.4)
add(scrape(0.32), COLL, 0.35, -0.4); add(sit(), COLL + 0.3, 0.55, -0.4); add(thump(200, 120, 0.12, 30) * 0.5 + buzz_burst(0.12), S['neonOff'], 0.3, -0.3)
add(slap(), REG, 0.6, -0.3); add(thump(70, 32, 0.9, 4.5), REG + 0.02, 0.6)
t5 = tt(0.6); add((np.sign(np.sin(2 * np.pi * 120 * t5)) * 0.5 + band(noise(0.6), 1500, 8000) * 0.5) * np.exp(-t5 * 5), REG + 0.03, 0.35, -0.3)   # o neon acende de uma vez
add(scrape(0.35), REG + 0.02, 0.25, -0.4)
for p in S['pushes']: add(exhale(0.22), p, 0.25, -0.35)
for i, m in enumerate(S['moans']): add(wclip(['voz_pensa/dor_10', 'voz_pensa/dor_14', 'voz_pensa/dor_02', 'voz_pensa/dor_10', 'voz_pensa/dor_14', 'voz_pensa/dor_02'][i % 6]), m, 0.28, -0.3)
for t0 in list(np.arange(-0.4, S['tease'], 0.55)) + list(np.arange(S['pain0'] + 1.6, SIL0 - 0.2, 0.42)) + list(np.arange(S['end0'] + 0.1, DUR + 0.4, 0.55)):
    add(beat(), t0 % DUR, 0.45)
import sfx_teclado; sfx_teclado.som(S, add, rng, SR)   # fim com teclado: subir, teclas, enviar, a palavra voando, descer
lvl = np.where(tN < S['tease'], 1.0, np.where(tN < S['pain0'], 0.6, np.where(tN < SIL0, 0.6 + 0.4 * (tN - S['pain0']) / (SIL0 - S['pain0']), 1.0)))
drone = lowpass(rng.standard_normal(N), 80) * 4.0 * lvl; L += drone * 0.2; R += drone * 0.2
mix = np.stack([L, R], 1)
i0, i1 = int(SIL0 * SR), int(SIL1 * SR); mix[i0:i1] *= 0.12   # quase silêncio no escuro, antes de ele voltar
mix = np.tanh(mix * 1.3); mix /= np.max(np.abs(mix)) / 0.9
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('ok', sys.argv[2])
