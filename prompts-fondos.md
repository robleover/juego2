# Prompts para los fondos del Nivel 1 (shamisen + geishas)

Genera **6 imágenes verticales 9:16** (ej. 1080x1920) y guárdalas como
`img/fondo1.jpg` … `img/fondo6.jpg`. El juego las detecta solo y cambia de una a otra
a lo largo de la canción (con fundido, cortando en compases de 4 tiempos).
Si generas 4 o 8, también funciona (hasta 8).

## Bloque de estilo (pégalo al inicio de CADA prompt, así las 6 se ven como un set)

```
Vertical 9:16 video game background, anime-inspired ukiyo-e illustration with rich
painterly detail, traditional Japanese aesthetic, deep indigo, crimson and gold palette,
soft glowing paper lanterns, falling cherry blossom petals, atmospheric depth.
Composition for a top-down shoot-em-up: the CENTER and the bottom third of the image must
be calm, low-contrast and uncluttered (mist, water, soft gradient) so that bright
projectiles stay readable; place the geishas, musicians and architecture in the upper half
and along the left and right edges. No text, no logos, no UI, no watermark.
```

## Escenas (agrega UNA después del bloque de estilo)

1. **Casa de té al atardecer**
```
A geisha in a crimson kimono with a white-and-gold obi plays a shamisen, seated on a
tatami veranda of a wooden tea house at sunset; two more geishas with folding fans listen
on the left; distant pagoda silhouette, orange-pink sky, hanging red lanterns.
```

2. **Noche de luna llena y cerezos**
```
Night scene under a giant full moon, three geishas in indigo and lilac kimonos playing
shamisen on a wooden bridge over a still pond, cherry blossom trees framing both sides,
fireflies, moonlight reflected on the water, mist in the center.
```

3. **Escenario de teatro kabuki**
```
A traditional kabuki-style stage with painted gold folding screens (byobu) in the
background, a row of five geishas in vivid red and gold kimonos playing shamisen in
unison on the upper stage, drifting paper lanterns, dramatic warm spotlight from above,
stage floor fading into dark smoke.
```

4. **Otoño, templo en la montaña**
```
Autumn mountain temple at dusk, red maple leaves swirling in the wind, a geisha in an
orange and brown kimono playing shamisen on a temple balcony at the top-left, a second
musician with a taiko drum at the top-right, torii gate silhouette, layered misty mountains.
```

5. **Invierno, nieve y linternas**
```
Snowy night in an old Japanese town, a geisha in a white and silver kimono with blue
accents playing shamisen under a lantern-lit wooden roof, snow falling softly, warm
yellow lantern glow contrasting with cold blue shadows, small group of musicians
on the right edge, frozen pond fading into mist.
```

6. **Final festivo con fuegos artificiales**
```
Grand finale: Japanese summer festival (matsuri) at night, fireworks bursting in the sky
over a river, a line of geishas in colorful festival kimonos playing shamisen on a
lantern-decorated stage in the upper half, golden confetti-like petals, joyful energetic
atmosphere, calm dark river in the center and bottom.
```

## Consejos

- Si el generador no respeta "centro limpio", agrega: `large empty misty area in the middle, minimal detail in the lower 50%`.
- Para que las 6 coincidan, usa la **misma semilla / la primera imagen como referencia de estilo**.
- El juego oscurece el fondo ~40 % para que los misiles resalten, así que puedes pedir colores vivos.
- Formato: JPG, 1080x1920 aprox. (menos de 400 KB cada uno mejora la carga en celulares).
