# Análisis musical con librosa: tempo, rejilla de tiempos (beats), onsets por banda (bombo / caja / agudos).
import sys, json, numpy as np, librosa
src, out, name = sys.argv[1], sys.argv[2], sys.argv[3]
y, sr = librosa.load(src, sr=22050, mono=True)
dur = len(y)/sr
hop = 256
# tiempos (beat tracking) con tempo estable
tempo, beats = librosa.beat.beat_track(y=y, sr=sr, hop_length=hop, tightness=120, units='time')
tempo = float(np.atleast_1d(tempo)[0])
# onsets por banda
S = np.abs(librosa.stft(y, n_fft=2048, hop_length=hop))
f = librosa.fft_frequencies(sr=sr, n_fft=2048)
def banda(lo, hi, delta):
    m = (f>=lo)&(f<hi)
    env = librosa.onset.onset_strength(S=librosa.amplitude_to_db(S[m], ref=np.max), sr=sr, hop_length=hop)
    fr = librosa.onset.onset_detect(onset_envelope=env, sr=sr, hop_length=hop, delta=delta, wait=int(0.12*sr/hop), backtrack=False)
    t = librosa.frames_to_time(fr, sr=sr, hop_length=hop)
    return [(round(float(a),3), round(float(env[i]/ (env.max()+1e-9)),2)) for a,i in zip(t,fr)]
kick  = banda(30, 150, .10)
caja  = banda(150, 2500, .10)
agudo = banda(2500, 9000, .12)
todo  = librosa.onset.onset_detect(y=y, sr=sr, hop_length=hop, units='time', backtrack=False)
print('dur', round(dur,1), 'bpm', round(tempo,1), 'beats', len(beats), 'kick', len(kick), 'caja', len(caja), 'agudo', len(agudo), 'todo', len(todo))
# regularidad de beats
d = np.diff(beats); print('intervalo beat medio', round(float(d.mean()),3), 'desv', round(float(d.std()),4))
json.dump({'duracion':round(dur,2),'bpm':round(tempo,2),'beats':[round(float(b),3) for b in beats],
           'kick':kick,'caja':caja,'agudo':agudo,'todo':[round(float(t),3) for t in todo]}, open(out,'w'))

# ---- Nivel: golpes cuantizados a la rejilla de semicorcheas (1/16) ----
i = np.arange(len(beats)); T, t0 = np.polyfit(i, beats, 1)
g = T/4
todo = np.array(todo)
res = ((todo - t0)/g + .5) % 1 - .5
t0 += float(np.median(res))*g                      # corrige el desfase medio (el audio real manda)
slots = np.unique(np.round((todo - t0)/g).astype(int))
slots = slots[slots >= 0]
def fuerza(t):
    s = 0; low = 0
    for arr, w in ((kick, 1.0), (caja, .9), (agudo, .6)):
        for a, e in arr:
            if abs(a - t) <= .045:
                s = max(s, e*w)
                if arr is kick and e > .25: low = 1
    return s, low
notas = []
for k in slots:
    t = t0 + k*g
    s, low = fuerza(t)
    notas.append((round(float(t),3), s, low, int(k)))
# mapea la fuerza a la misma escala que usaba el juego (por cuantiles), para conservar el balance
viejo = json.loads(__import__('re').search(r'=(\{.*\});', open(sys.argv[4], encoding='utf-8').read().split('\n')[0]).group(1))
sv = np.sort([o[1] for o in viejo['onsets']]); ss = np.array([n[1] for n in notas])
rank = ss.argsort().argsort() / max(1, len(ss)-1)
mapeado = np.quantile(sv, rank)
onsets = [[n[0], round(float(m),2), n[2], n[3]] for n, m in zip(notas, mapeado)]
print('notas en rejilla', len(onsets), 'T', round(float(T),4), 'bpm', round(60/T,2), 't0', round(float(t0),3))
open(out.replace('.json', '.js') if out.endswith('.json') else out, 'w', encoding='utf-8').write(
  'window.NIVELES=window.NIVELES||{};window.NIVELES[%s]=%s;\n' % (json.dumps(name),
  json.dumps({'duracion':round(dur,2),'bpm':round(60/T,3),'t0':round(float(t0),4),'onsets':onsets})))
