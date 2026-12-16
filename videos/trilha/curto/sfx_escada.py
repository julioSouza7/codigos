"""Som do curto 'escadaria sem fim de madrugada' (sem música): vento lá no alto e a cidade lá embaixo em loop, zumbido dos postes,
passos no concreto (os do Ego na frente, os dos outros mais longe), a respiração dele no frio, os três parando (bufada, sentar, desabar),
gemidos pequenos só do Ego (nunca encavalados), os postes apagando quando ele desaba (quase silêncio) e acendendo morro acima quando ele volta."""
import json, sys, wave, os
import numpy as np
SR = 48000
S = json.load(open(sys.argv[1])); DUR = S['dur']; N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N); rng = np.random.default_rng(83)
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
def breath(d=0.55):   # bufada longa no frio
    t = tt(d); return band(noise(d), 300, 2600) * np.sin(np.pi * t / d) ** 1.5
def beat(): return np.concatenate([thump(62, 40, 0.16, 20), np.zeros(int(SR * 0.06)), 0.7 * thump(58, 38, 0.16, 22)])
def wclip(name):
    with wave.open(os.path.join(SONS, name + '.wav')) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16) / 32768.0
        if w.getnchannels() > 1: x = x.reshape(-1, w.getnchannels()).mean(1)
        if w.getframerate() != SR: x = np.interp(np.arange(0, len(x), w.getframerate() / SR), np.arange(len(x)), x)
    return x
def step():   # pé no degrau de concreto: batida curta + areia
    t = tt(0.14); return 0.8 * thump(120, 70, 0.14, 38) + 0.35 * band(noise(0.14), 1800, 7000) * np.exp(-t * 60)
def sit():   # sentando no degrau
    t = tt(0.5); s = 0.9 * thump(85, 42, 0.4, 9); s = np.concatenate([s, np.zeros(len(t) - len(s))]); return s + 0.2 * band(noise(0.5), 1500, 7000) * np.exp(-t * 20)
def scrape(d=0.3):   # roupa e joelho raspando no concreto
    t = tt(d); n = noise(d); return (0.7 * band(n, 300, 2500) + 0.3 * band(n, 2500, 7000)) * np.sin(np.pi * t / d) ** 0.7
def clunk():   # relé do poste
    t = tt(0.22); return 0.6 * thump(190, 115, 0.22, 26) + 0.5 * band(noise(0.22), 2000, 8000) * np.exp(-t * 110)
def slap():   # palma batendo no degrau
    t = tt(0.25); return band(noise(0.25), 800, 9000) * np.exp(-t * 45) + 0.6 * thump(160, 90, 0.25, 30)
tN = np.arange(N) / SR
COLL, REG = S['coll'], S['regrab']; SIL0, SIL1 = COLL + 0.25, REG
wind = band(rng.standard_normal(N), 90, 650) * 0.16 * (1 + 0.45 * np.sin(2 * np.pi * tN / 12.5)) + band(rng.standard_normal(N), 1200, 4000) * 0.012 * (1 + 0.6 * np.sin(2 * np.pi * tN / 8.333 + 1))
city = band(rng.standard_normal(N), 35, 200) * 0.07
L += wind + city; R += np.roll(wind, 4100) + np.roll(city, 1900)
on = np.ones(N); on[int(S['lampsOff'] * SR):int(REG * SR)] = 0   # zumbido dos postes (corta no escuro)
hum = sum(np.sin(2 * np.pi * 120 * h * tN) / h for h in (1, 2, 3)) * 0.010
L += hum * on; R += hum * on * 0.8
for t0, d in S['trans']: add(whoosh(max(0.25, d * 0.9), True), t0, 0.07, rng.uniform(-0.3, 0.3))
for i, t0 in enumerate(S['egoSteps']): add(step() * (1 + 0.15 * rng.standard_normal()), t0, 0.22, -0.08 + 0.1 * (i % 2))
for k, ts in S['otherSteps'].items():
    for t0 in ts: add(step(), t0, 0.07, 0.35)
for k, t0 in S['stops'].items(): add(breath(0.6), t0 + 0.1, 0.22, 0.35)
for k, t0 in S['sits'].items(): add(sit(), t0, 0.35, 0.35)
add(scrape(0.3), S['obFall'] - 0.2, 0.3, 0.35); add(sit(), S['obFall'], 0.5, 0.35); add(exhale(0.3), S['obFall'] + 0.15, 0.2, 0.35)
add(scrape(0.3), COLL - 0.25, 0.35, -0.2); add(sit(), COLL, 0.6, -0.2); add(clunk(), S['lampsOff'], 0.55, 0.1)
add(slap(), REG, 0.6, -0.2); add(thump(70, 32, 0.9, 4.5), REG + 0.02, 0.6); add(whoosh(0.45, False), REG + 0.05, 0.25)
for i, t0 in enumerate(S['lamps']): add(clunk(), t0, 0.5 * 0.8 ** i, 0.5 if i % 2 else -0.5)
# respiração dele no frio (mesmo ritmo do vapor na tela: a cada 1,25 s)
for n in range(20):
    t0 = n * 1.25 + 0.02
    if COLL - 0.1 < t0 < REG + 0.3: continue
    add(exhale(0.28), t0, 0.09 if t0 < S['pain0'] else 0.13, -0.1)
gem = ['voz_pensa/dor_10', 'voz_pensa/dor_14', 'voz_pensa/dor_02', 'voz_pensa/dor_15', 'voz_pensa/dor_10', 'voz_pensa/dor_14']
for i, m in enumerate(S['moans']): add(wclip(gem[i % 6]), m, 0.28, -0.15)
for t0 in list(np.arange(-0.4, S['tease'], 0.55)) + list(np.arange(S['pain0'] + 1.4, SIL0 - 0.2, 0.42)) + list(np.arange(S['end0'] + 0.1, DUR + 0.4, 0.55)):
    add(beat(), t0 % DUR, 0.45)
import sfx_teclado; sfx_teclado.som(S, add, rng, SR)   # fim com teclado: subir, teclas, enviar, a palavra voando, descer
lvl = np.where(tN < S['tease'], 1.0, np.where(tN < S['pain0'], 0.6, np.where(tN < SIL0, 0.6 + 0.4 * (tN - S['pain0']) / (SIL0 - S['pain0']), 1.0)))
drone = lowpass(rng.standard_normal(N), 80) * 4.0 * lvl; L += drone * 0.2; R += drone * 0.2
mix = np.stack([L, R], 1)
i0, i1 = int(SIL0 * SR), int(SIL1 * SR); mix[i0:i1] *= 0.14   # quase silêncio no escuro, antes de ele voltar
mix = np.tanh(mix * 1.3); mix /= np.max(np.abs(mix)) / 0.9
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('ok', sys.argv[2])
