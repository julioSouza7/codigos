"""Som do curto 'queda de braço no vagão' (sem música): o trem em loop (ronco grave, vibração e as juntas do trilho a cada 0,625 s),
o lampião zumbindo, os trancos e as batidas de mão no caixote (madeira), passos de quem entra e sai da mesa, a Motivação pulando,
as palmas da Disciplina, o túnel (rugido que engole tudo) e gemidos pequenos só da Obsessão (nunca encavalados). Tudo baixo."""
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
T0, T1 = S['tun0'], S['tun1']
tun = np.clip((tN - T0) / 0.35, 0, 1) * np.clip((T1 - tN) / 0.25, 0, 1)   # dentro do túnel
# o trem: ronco grave com a vibração de 7 Hz, chiado das rodas e vento pela porta (abafado no túnel)
rum = band(rng.standard_normal(N), 28, 170) * 0.30 * (1 + 0.25 * np.sin(2 * np.pi * 7 * tN))
hiss = band(rng.standard_normal(N), 1800, 6000) * 0.018 * (1 + 0.5 * np.sin(2 * np.pi * tN / 5))
wind = band(rng.standard_normal(N), 200, 1400) * 0.05 * (1 - 0.7 * tun)
roar = band(rng.standard_normal(N), 60, 900) * 0.32 * tun   # o túnel engole tudo
L += rum + hiss + wind + roar; R += np.roll(rum, 3100) + np.roll(hiss, 900) + np.roll(wind, 2200) + np.roll(roar, 1700)
for k in range(int(round(DUR / 0.625))): add(clack(), (0.15625 + k * 0.625) % DUR, 0.22 * (1 + 0.6 * float(T0 < (0.15625 + k * 0.625) < T1)), 0.05 * (-1) ** k)
lampOn = np.ones(N); lampOn[int(S['lampOff'] * SR):int(T1 * SR)] = 0   # zumbido do lampião
L += 0.006 * np.sin(2 * np.pi * 120 * tN) * lampOn; R += 0.005 * np.sin(2 * np.pi * 120 * tN) * lampOn
for i in range(6): add(spark(), S['lampOff'] - 0.4 + 0.0667 * i, 0.25 * (1 if i % 2 == 0 else 0.4), 0.0)
add(whoosh(0.5), T0 - 0.15, 0.22); add(whoosh(0.4), T1 - 0.1, 0.22)
for t0, d in S['trans']: add(whoosh(max(0.25, d * 0.9)), t0, 0.06, rng.uniform(-0.3, 0.3))
# trancos (impactos baixos, ganho 0,6) e batidas de mão no caixote
slams = S['slams']
for ti, a in S['impacts']:
    if any(abs(ti - s) < 0.02 for s in slams): continue
    add(thump(90, 45, 0.4, 10) + 0.3 * band(noise(0.4), 300, 1800) * np.exp(-tt(0.4) * 25), ti, 0.6 * 0.55 * a, 0.0)
for s in slams[:-1]: add(wood(0.4), s, 0.6 * 0.8, 0.15)
add(crash(), slams[-1], 0.6 * 1.0, -0.1); add(thump(60, 28, 1.0, 4), slams[-1] + 0.01, 0.6 * 0.6)
for g, k in zip(S['grips'], [0.9, 0.35, 0.8]): add(slap(), g - 0.02, 0.6 * k, 0.1)
add(fall(), slams[1] + 0.32, 0.45, 0.4); add(fall(), slams[-1] + 0.3, 0.5, -0.4)
# passos de quem entra e sai da mesa, pulinhos da Motivação, palmas da Disciplina
for t0, t1, dt in S['steps']:
    for i, x in enumerate(np.arange(t0 + 0.05, t1, dt * 1.6)): add(step(), x, 0.16, 0.45 - 0.05 * (i % 2))
h0, h1 = S['cheerHop']; P = DUR / 78
for x in np.arange(np.ceil(h0 / P) * P, h1, P): add(step(), x, 0.12, 0.5)
c0, c1, cp = S['claps']
for x in np.arange(np.ceil(c0 / (cp / 2)) * cp / 2, c1, cp / 2): add(clap(), x, 0.2, 0.55)
# esforço do Ego (só ar, sem voz) e gemidos pequenos só da Obsessão, nunca dois juntos
for t0 in S['egoGrunts']: add(exhale(0.25), t0, 0.14, -0.25)
gem = ['voz_pensa/dor_10', 'voz_pensa/dor_14', 'voz_pensa/dor_02', 'voz_pensa/dor_15', 'voz_pensa/dor_10']
last = -9
for i, m in enumerate(sorted(S['moans'])):
    clip = wclip(gem[i % len(gem)])
    if m < last + 0.15: continue
    add(clip, m, 0.26, 0.2); last = m + len(clip) / SR
# coração no escuro, enquanto ela está quase encostando
for t0 in np.arange(S['sag'] + 0.4, T1 - 0.1, 0.62): add(beat(), t0, 0.4)
import sfx_teclado; sfx_teclado.som(S, add, rng, SR)   # fim com teclado: subir, teclas, enviar, a palavra voando, descer
mix = np.stack([L, R], 1)
mix = np.tanh(mix * 1.3); mix /= np.max(np.abs(mix)) / 0.9
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('ok', sys.argv[2])
