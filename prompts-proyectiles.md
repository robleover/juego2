# Prompt: hoja de sprites de proyectiles (1 solo archivo) — tema Japón, geishas y música

Genera **una imagen horizontal 3:2** (ej. 2496x1664, igual que las hojas del avión).
Guárdala en la carpeta del juego y avísame el nombre: la recorto en 8 cuadros con
fondo transparente (`img/misil0.png` … `img/misil7.png`) y la integro al juego.

## Prompt

```
Game sprite sheet, 8 projectile sprites arranged in a strict 4 columns x 2 rows grid,
each sprite centered in its own equal-size cell with generous empty margin, nothing
touching or crossing cell borders, all sprites the same scale and viewed from directly
above (top-down). Theme: traditional Japan, geisha culture and music (shamisen, taiko,
festival fireworks, paper lanterns, folding fans, jade and dragons). Cartoon style, bold
thick dark outlines, glossy cel-shaded colors, rich red / gold / indigo / jade palette,
chunky readable shapes that stay clear when shrunk to 40 pixels, same art style as a cute
red cartoon biplane. Perfectly flat uniform light-gray background (#7a8594), no ground
shadows, no gradients, no text, no kanji, no labels, no numbers, no grid lines.
Elongated projectiles point STRAIGHT DOWN (leading end toward the bottom of the image),
with a short glowing trail at the top.

Row 1, left to right:
1. Standard projectile: a Japanese festival firework rocket (hanabi) wrapped in red and
   white paper with gold ornamental bands, tiny fins, glowing orange spark trail.
2. Big heavy projectile: a chunky round-bodied taiko drum bomb, hot-pink and gold
   lacquer with drum rope lacing on the sides, pointing down, large magenta flame trail.
3. Splitter projectile: a closed golden folding fan (sensu) with a red tassel, pointing
   down, shimmering gold trail, looks like it is about to open.
4. Split fragment: a small glowing orange-gold eighth music note, simple and cute,
   with a short sparkling trail.

Row 2, left to right:
5. Burst bomb: a round violet paper lantern (chochin) shaped like a fireworks shell,
   with a lit fuse on top, gold bands, glowing purple aura, small spark trail.
6. Radial orb: a small glowing violet spirit-fire orb (hitodama), perfectly round, white
   hot core, soft lavender halo, no trail.
7. Snake head: a jade-green Japanese dragon (ryu) head, glossy emerald scales, golden
   whiskers and horns, bright yellow eyes, small fangs, neon-green glow, facing down.
8. Snake body segment: a single round polished jade bead with a thin gold ring around it
   and a lighter highlight, perfectly round, same green glow as the dragon head.
```

## Consejos

- Si el generador pone un fondo con degradado, agrega: `pure flat solid #7a8594 background, absolutely uniform`.
- Si los sprites se salen de su celda: `leave at least 15% empty margin around every sprite`.
- Deben verse bien en **tamaño chico** (~40 px): formas simples, contornos gruesos y colores muy distintos entre sí (rojo, rosa, dorado, naranja, violeta, verde).
- Opcional, otra hoja aparte: explosiones (4 cuadros: chispa dorada, bola de fuego, onda de pétalos de cerezo, humo) con el mismo fondo gris.
