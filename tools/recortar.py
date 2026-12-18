# Recorta las hojas de sprites (4x2), quita el fondo y guarda cada cuadro como PNG.
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi

def procesar(src, prefijo, ancho_final, thr=30):
    im = Image.open(src).convert('RGB'); a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape
    borde = np.concatenate([a[:8].reshape(-1,3), a[-8:].reshape(-1,3), a[:, :8].reshape(-1,3), a[:, -8:].reshape(-1,3)])
    bg = np.median(borde, axis=0)
    # el fondo puede tener degradado: se compara contra un fondo local suavizado del borde
    d = np.linalg.norm(a - bg, axis=2)
    like = d < thr
    lab, n = ndi.label(like)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:,0], lab[:,-1]]))) - {0}
    bgmask = np.isin(lab, list(edge))
    fg = ~bgmask
    fg = ndi.binary_opening(fg, iterations=1)            # quita motas
    fg = ndi.binary_fill_holes(fg) | fg
    # alfa suave en el borde
    alpha = ndi.gaussian_filter(fg.astype(np.float32), 0.9)
    alpha = np.clip((alpha - .35) / .5, 0, 1)
    rgba = np.dstack([a, alpha*255]).astype(np.uint8)
    full = Image.fromarray(rgba, 'RGBA')
    cw, ch = w//4, h//2
    cuadros = []
    for r in range(2):
        for c in range(4):
            cuadros.append(full.crop((c*cw, r*ch, (c+1)*cw, (r+1)*ch)))
    # caja común para que todos los cuadros mantengan su alineación
    box = None
    for f in cuadros:
        b = f.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
        box = b if box is None else (min(box[0],b[0]), min(box[1],b[1]), max(box[2],b[2]), max(box[3],b[3]))
    esc = ancho_final / (box[2]-box[0])
    for i, f in enumerate(cuadros):
        f = f.crop(box); f = f.resize((ancho_final, round((box[3]-box[1])*esc)), Image.LANCZOS)
        f.save(f'img/{prefijo}{i}.png')
    print(prefijo, 'bg', bg, 'caja', box, 'tam', f.size)

procesar(sys.argv[1], 'avion', 260)
procesar(sys.argv[2], 'wilsito', 300)
