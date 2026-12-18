# Hoja 4x2 de proyectiles brillantes sobre fondo gris -> 8 PNG con transparencia (conserva el resplandor).
import sys, numpy as np
from PIL import Image
src = sys.argv[1]
a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
h, w, _ = a.shape; cw, ch = w//4, h//2
for i in range(8):
    r, c = divmod(i, 4)
    cell = a[r*ch:(r+1)*ch, c*cw:(c+1)*cw]
    borde = np.concatenate([cell[:6].reshape(-1,3), cell[-6:].reshape(-1,3), cell[:, :6].reshape(-1,3), cell[:, -6:].reshape(-1,3)])
    bg = np.median(borde, axis=0)
    d = np.linalg.norm(cell - bg, axis=2)
    al = np.clip((d - 7) / 45, 0, 1)                       # matte suave: el brillo queda semitransparente
    al = al * al * (3 - 2*al)
    col = (cell - bg*(1-al[...,None])) / np.maximum(al[...,None], .02)   # quita el gris mezclado
    col = np.clip(col, 0, 255)
    rgba = np.dstack([col, al*255]).astype(np.uint8)
    im = Image.fromarray(rgba, 'RGBA')
    bb = im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox()
    im = im.crop(bb)
    k = 256 / max(im.size); im = im.resize((max(1,round(im.width*k)), max(1,round(im.height*k))), Image.LANCZOS)
    im.save(f'img/misil{i}.png'); print(i, im.size)
