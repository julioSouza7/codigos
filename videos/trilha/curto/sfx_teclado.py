"""Sons do fim com teclado (comum aos curtos): o painel subindo, cada tecla, o toque em enviar, a palavra voando e o painel descendo. Tudo baixinho."""
import numpy as np
def som(S, add, rng, SR):
    tt = lambda d: np.arange(int(SR * d)) / SR
    def band(x, lo, hi):
        X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / np.sqrt(1 + (f / hi) ** 4); X *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4); return np.fft.irfft(X, len(x))
    def swish(d, lo, hi, rise=True):
        t = tt(d); n = rng.standard_normal(len(t)); return band(n, lo, hi) * np.sin(np.pi * t / d) ** 2 * ((t / d) if rise else (1 - t / d))
    def click():
        t = tt(0.05); return band(rng.standard_normal(len(t)), 2500, 9000) * np.exp(-t * 170) + 0.5 * np.sin(2 * np.pi * 900 * t) * np.exp(-t * 120)
    def pop(f0=520, f1=1150, d=0.12):
        t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 40); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 26)
    add(pop(700, 900, 0.08), S['cta'], 0.05)
    add(swish(0.4, 200, 1800, False), S['kbUp'] - 0.02, 0.07)
    for i, k in enumerate(S['keys']): add(click(), k, 0.11, 0.15 * ((i % 3) - 1))
    add(click(), S['send'], 0.1); add(pop(), S['send'] + 0.01, 0.12)
    add(swish(0.45, 900, 6000, True), S['fly'], 0.07)
    add(swish(0.36, 200, 1600, True), S['kbDown'], 0.06)
