"""Som do formato curto (sem música, no estilo da referência): woosh em cada corte, queda + chão rachando,
batimento de tensão, escorregão, silêncio antes da virada, impacto na volta, esforço em cada barra, gemidos pequenos só dela.
Uso: python3 sfx_curto.py schedule.json saida.wav"""
import json, sys, wave, os
import numpy as np
SR = 48000
S = json.load(open(sys.argv[1])); DUR = S['dur']; N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N); rng = np.random.default_rng(77)
SONS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sons')
def tt(d): return np.arange(int(SR * d)) / SR
def add(sig, t0, g=1.0, pan=0.0, wrap=False):
    i = int(t0 * SR); s = sig * g
    idx = (np.arange(len(s)) + i)
    if wrap: idx %= N
    m = (idx >= 0) & (idx < N); idx = idx[m]; s = s[m]
    np.add.at(L, idx, s * min(1, 1 - pan)); np.add.at(R, idx, s * min(1, 1 + pan))
def lowpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / np.sqrt(1 + (f / fc) ** 4); return np.fft.irfft(X, len(x))
def highpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / np.sqrt(1 + (fc / np.maximum(f, 1)) ** 4); return np.fft.irfft(X, len(x))
def thump(f0, f1, d, dec):
    t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 25); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * dec)
def noise(d): return rng.standard_normal(int(SR * d))
def whoosh(d=0.28, up=True):
    t = tt(d); n = noise(d); env = np.sin(np.pi * t / d) ** 2
    a = lowpass(n, 900) * (1 - t / d) + highpass(lowpass(n, 6000), 1500) * (t / d) if up else lowpass(n, 2500)
    return a * env
def crack():   # chão rachando: estalo seco + cascalho + grave
    t = tt(0.5); snap = highpass(noise(0.05), 1800) * np.exp(-tt(0.05) * 70)
    grav = np.zeros(len(t))
    for _ in range(40):
        i = rng.integers(0, int(SR * 0.35)); L_ = int(SR * rng.uniform(0.004, 0.012)); grav[i:i + L_] += highpass(rng.standard_normal(L_), 1200) * rng.uniform(0.2, 0.7) * np.exp(-np.arange(L_) / (L_ / 3))
    out = 0.9 * thump(70, 34, 0.5, 6) + 0.6 * lowpass(noise(0.5), 300) * np.exp(-t * 9)
    out[:len(snap)] += 0.9 * snap; out += 0.5 * grav * np.exp(-t * 4); return out
def creak(d=0.25):   # rangido de metal da barra
    t = tt(d); f = 180 + 60 * np.sin(2 * np.pi * 3 * t); x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.3
    return lowpass(x, 2200) * np.sin(np.pi * t / d) ** 2
def clang(f=520, d=1.0):
    t = tt(d); return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * k) for r, a, k in [(1, 1, 3), (2.76, 0.5, 5), (5.4, 0.3, 9)])
def beat():   # batimento (duplo)
    return np.concatenate([thump(62, 40, 0.16, 20), np.zeros(int(SR * 0.06)), 0.7 * thump(58, 38, 0.16, 22)])
def exhale(d=0.2):
    t = tt(d); return lowpass(noise(d), 2400) * np.minimum(1, t / 0.02) * np.exp(-t * 12)
def wclip(name):
    with wave.open(os.path.join(SONS, name + '.wav')) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16) / 32768.0
        if w.getnchannels() > 1: x = x.reshape(-1, w.getnchannels()).mean(1)
        if w.getframerate() != SR: x = np.interp(np.arange(0, len(x), w.getframerate() / SR), np.arange(len(x)), x)
    return x
SIL0, SIL1 = S['slip'] + 0.06, S['regrab']
for c in S['cuts']: add(whoosh(0.26), c - 0.13, 0.22, rng.uniform(-0.3, 0.3))
for k, t0 in S['drops'].items():
    add(creak(0.18), t0 - 0.05, 0.25); add(whoosh(0.3, False), t0 + 0.02, 0.2)
for k, t0 in S['lands'].items(): add(crack(), t0, 0.75 if k != 'disc' else 0.5)
t = 0.0   # batimento: no início (flash-forward) e no fim (loop), e subindo antes do escorregão
for t0 in list(np.arange(-0.4, S['tease'], 0.55)) + list(np.arange(S['pain0'] + 1.5, SIL0 - 0.2, 0.42)) + list(np.arange(S['end0'] - 0.05, DUR + 0.4, 0.55)):
    add(beat(), t0 % DUR if t0 < 0 else t0, 0.55, 0.0, wrap=True)
add(creak(0.4), 0.15, 0.18); add(creak(0.4), DUR - 0.45, 0.18)
add(lowpass(highpass(noise(0.12), 2000), 6000) * np.exp(-tt(0.12) * 20), S['slip'], 0.4)   # escorregão da mão
add(np.concatenate([thump(80, 30, 1.2, 3) * 1.2, np.zeros(1)]) + 0, S['regrab'], 0.9)
add(clang(480, 1.2), S['regrab'], 0.18); add(lowpass(noise(1.4), 3000) * np.exp(-tt(1.4) * 3), S['regrab'], 0.35)
for i, p in enumerate(S['pulls']):
    add(exhale(0.18), p - 0.05, 0.4); add(creak(0.14), p - 0.12, 0.12)
for i, m in enumerate(S['moans']): add(wclip(['voz_pensa/dor_10', 'voz_pensa/dor_14', 'voz_pensa/dor_02', 'voz_pensa/dor_10', 'voz_pensa/dor_14'][i % 5]), m, 0.28)
for k, evs in S['reps'].items():   # cada repetição: expiração + rangido (mais alto para quem está em foco no corte)
    for e in evs: add(exhale(0.16), e - 0.05, 0.16 if k != 'obs' else 0.2, 0.0); add(creak(0.12), e - 0.12, 0.08)
FAILV = {'motiv': 'voz_pensa/dor_15', 'ego': 'voz_pensa/dor_02', 'disc': 'voz_pensa/dor_14'}
for k, t0 in S['fails'].items():   # esforço curto de quem falha (um de cada vez, nunca junto)
    add(wclip(FAILV[k]), t0 + 0.12, 0.2); add(creak(0.35), t0 + 0.05, 0.2)
for t0 in (S['hookPop'], S['c0'], S['c1'], S['c2']): add(thump(160, 90, 0.12, 30), t0, 0.25)
# relógio: tique-taque a cada 0,5 s no vídeo todo (alinhado ao loop) — o tempo correndo para quem está pendurado
def tick(hi=True):
    t = tt(0.05); return highpass(rng.standard_normal(len(t)), 2500 if hi else 1500) * np.exp(-t * 150) + 0.5 * np.sin(2 * np.pi * (3200 if hi else 2400) * t) * np.exp(-t * 110)
for i in range(int(round(DUR / 0.5))):
    t0 = i * 0.5; add(tick(i % 2 == 0), t0, 0.36 if (t0 > S['pain0'] or t0 < S['tease'] or t0 > S['end0']) else 0.32)
for t0 in np.arange(2.6, S['fails']['motiv'], 0.34): add(whoosh(0.16), t0, 0.12, -0.2)   # chutes da motivação
add(creak(0.3), 6.6, 0.16); add(creak(0.3), 11.0, 0.14)                     # o ego e a disciplina mexendo na pegada
# grave de tensão (não é música): forte no começo/fim (loop), baixo no meio, sobe antes do escorregão, forte depois da volta
t = np.arange(N) / SR
lvl = np.where(t < S['tease'], 1.0, np.where(t < S['pain0'], 0.65, np.where(t < SIL0, 0.65 + 0.35 * (t - S['pain0']) / (SIL0 - S['pain0']), 1.0)))
add(lowpass(rng.standard_normal(N), 80) * 4.0 * lvl, 0, 0.22)
mix = np.stack([L, R], 1)
i0, i1 = int(SIL0 * SR), int(SIL1 * SR); mix[i0:i1] *= 0.02   # silêncio antes da virada
mix = np.tanh(mix * 1.4); mix /= np.max(np.abs(mix)) / 0.9
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('ok', sys.argv[2])
