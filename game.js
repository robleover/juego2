(() => {
'use strict';
// ---------- Configuración de niveles (uno por tema) ----------
const LEVELS = [
  { id:'nivel1', nombre:'Nivel 1', audio:'audio/nivel1.mp3', minGap:0.20, minFuerza:1.8, viaje:1.4, vidas:4 },
  // Agrega más niveles: copia el .mp3 a /audio, genera data con tools/analizar.js y añade aquí la entrada.
];
const W = 540, H = 840;            // resolución lógica
const $ = id => document.getElementById(id);
const cv = $('c'); let ctx = cv.getContext('2d');
const music = $('music');
const screens = { title:$('sTitle'), pilots:$('sPilots'), levels:$('sLevels'), end:$('sEnd'), pause:$('sPause') };
function show(n){ for (const k in screens) screens[k].classList.toggle('on', k===n); $('bPause').style.display = n===null ? 'block' : 'none'; }

function resize(){
  const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio||1, 2);
  cv.width = Math.round(r.width*d); cv.height = Math.round(r.height*d);
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();
if (window.ResizeObserver) new ResizeObserver(resize).observe(cv);
const FX = matchMedia('(pointer:coarse)').matches ? .45 : 1;   // menos brillos en celulares (rendimiento)
const TOUCH = matchMedia('(pointer:coarse)').matches;

// ---------- Sprites ----------
const AV = [], WI = [];
for (let i=0;i<8;i++){ AV[i]=new Image(); AV[i].src=`img/avion${i}.png`; WI[i]=new Image(); WI[i].src=`img/wilsito${i}.png`; }

// Fondos del nivel: img/fondo1.jpg ... fondo8.jpg (los que existan). Cambian a lo largo de la canción.
const BG = [];
for (let i=1;i<=8;i++){ const im = new Image(); im.src = `img/fondo${i}.jpg`; im._n = i-1; BG.push(im); }
const bgReady = () => BG.filter(im => im.complete && im.naturalWidth);
function drawBg(im, a, pulse){
  if (a <= 0) return;
  const z = 1.04 + pulse*.025, sc = Math.max(W/im.naturalWidth, H/im.naturalHeight) * z;
  const w = im.naturalWidth*sc, h = im.naturalHeight*sc;
  ctx.globalAlpha = a; ctx.drawImage(im, (W-w)/2, -(h-H)*.1, w, h); ctx.globalAlpha = 1;   // ancla arriba (ahí están los músicos)
}
// Cada fondo trae su "ambiente": color de acento (línea de compás, destellos, anillos), oscurecido y partículas.
//  tipo: petalo | luciernaga | brasa | hoja | nieve | chispa
const THEMES = [
  { nombre:'Atardecer',  acc:[255,179,107], dim:[40,12,36,.34], amb:'petalo',    col:['#ffc2d4','#ffd9e4','#ff9db8'] },
  { nombre:'Luna llena', acc:[190,212,255], dim:[6,10,34,.36],  amb:'luciernaga',col:['#f6ff9a','#c9ffb0','#ffffff'] },
  { nombre:'Kabuki',     acc:[255,210,74],  dim:[36,8,10,.38],  amb:'brasa',     col:['#ffd24a','#ff9a3d','#ffe9a6'] },
  { nombre:'Otoño',      acc:[255,138,61],  dim:[34,12,6,.36],  amb:'hoja',      col:['#ff7a2d','#e8431c','#ffb13d'] },
  { nombre:'Invierno',   acc:[170,225,255], dim:[8,18,44,.52],  amb:'nieve',     col:['#ffffff','#e6f4ff','#cfe8ff'] },
  { nombre:'Festival',   acc:[255,95,140],  dim:[8,6,28,.34],   amb:'chispa',    col:['#ff5f8c','#ffd24a','#5fd0ff','#9dff7a'] },
];
let theme = THEMES[0];
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const amb = Array.from({length:46}, () => ({ x:Math.random()*W, y:Math.random()*H, z:Math.random()*.8+.4, ph:Math.random()*6.283, c:0 }));
let fireworks = [], prevPulse = 0;
function launchFirework(){
  const x = 70 + Math.random()*(W-140), y = 90 + Math.random()*260, col = theme.col[Math.floor(Math.random()*theme.col.length)];
  for (let i=0;i<26;i++){ const a = i*6.283/26, v = 90 + Math.random()*40; fireworks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1.1,col}); }
}
function drawAmbient(dt){
  const t = performance.now()/1000, kind = theme.amb;
  for (const p of amb){
    const sp = (kind==='nieve'?50:kind==='hoja'?70:kind==='petalo'?45:kind==='brasa'?-40:kind==='chispa'?-10:12) * p.z + beatPulse*60*Math.sign(kind==='brasa'?-1:1);
    p.y += sp*dt; p.x += Math.sin(t*.9 + p.ph) * 22*dt + (kind==='hoja'||kind==='petalo' ? 16*dt : 0);
    if (p.y > H+10 || p.y < -10 || p.x > W+10){ p.y = sp < 0 ? H+5 : -5; p.x = Math.random()*W; p.c = Math.floor(Math.random()*theme.col.length); }
    p.c = p.c % theme.col.length;
    ctx.fillStyle = theme.col[p.c];
    if (kind==='petalo' || kind==='hoja'){
      ctx.globalAlpha = .75; ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(t*1.4*p.z + p.ph); ctx.scale(1, .6+.4*Math.sin(t*2+p.ph));
      ctx.beginPath(); ctx.ellipse(0,0, kind==='hoja'?6:5, kind==='hoja'?4:3, 0, 0, 6.283); ctx.fill(); ctx.restore();
    } else if (kind==='nieve'){
      ctx.globalAlpha = .55 + .35*p.z; ctx.beginPath(); ctx.arc(p.x,p.y,1.2+p.z*1.8,0,6.283); ctx.fill();
    } else if (kind==='luciernaga'){
      ctx.globalAlpha = .35 + .55*Math.abs(Math.sin(t*1.6+p.ph)); ctx.shadowColor = theme.col[p.c]; ctx.shadowBlur = 10*FX;
      ctx.beginPath(); ctx.arc(p.x,p.y,2.4*p.z+.6,0,6.283); ctx.fill(); ctx.shadowBlur = 0;
    } else if (kind==='brasa'){
      ctx.globalAlpha = .35 + .5*p.z; ctx.fillRect(p.x, p.y, 2.5, 2.5*(1+beatPulse));
    } else {                                      // chispa (festival)
      ctx.globalAlpha = .3 + .5*Math.abs(Math.sin(t*3+p.ph)); ctx.fillRect(p.x, p.y, 2, 2);
    }
  }
  ctx.globalAlpha = 1;
  // fuegos artificiales: uno por cada golpe fuerte de la música (festival), pequeñas ráfagas en kabuki
  if (beatPulse > .9 && prevPulse <= .9){ if (kind==='chispa') launchFirework(); }
  prevPulse = beatPulse;
  for (const f of fireworks){ f.x += f.vx*dt; f.y += f.vy*dt; f.vy += 60*dt; f.vx *= .985; f.vy *= .985; f.life -= dt; ctx.globalAlpha = Math.max(0,f.life); ctx.fillStyle = f.col; ctx.fillRect(f.x,f.y,3,3); }
  ctx.globalAlpha = 1; fireworks = fireworks.filter(f => f.life > 0);
}

// ---------- Progreso guardado ----------
const PILOTS = [ { id:'wilsito', nombre:'Wilsito', color:'#35e0ff' } ];   // agrega más pilotos aquí
const save = JSON.parse(localStorage.getItem('beatace')||'{"best":{}}');
save.pilot = save.pilot || 'wilsito';
const pilot = () => PILOTS.find(p => p.id === save.pilot) || PILOTS[0];
const persist = () => localStorage.setItem('beatace', JSON.stringify(save));

// ---------- Estado ----------
let flash = 0, lastBeat = -1;
let state = 'menu';            // menu | play | pause | end
let lvl = null, notes = [], ni = 0, missiles = [], parts = [], rings = [];
let ship, lives, hits, score, combo, invul, lead, leadStart, audioOn, tClock, beatPulse = 0, shake = 0;
const keys = {}; let target = null;
const stars = Array.from({length:90}, () => ({x:Math.random()*W, y:Math.random()*H, z:Math.random()*2+.4}));

// ---------- Sonido (efectos sintéticos) ----------
let ac;
function sfx(f, d, type='square', v=.06){
  try{
    ac = ac || new (window.AudioContext||window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, ac.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(30,f*.4), ac.currentTime+d);
    g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime+d);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime+d);
  }catch(e){}
}

// ---------- Construcción del nivel a partir de los golpes detectados ----------
const RAMP_FIN = .85, RAMP_VIAJE = .8, RAMP_GAP = .8, RAMP_FUERZA = .4;
function buildNotes(L){
  const data = window.NIVELES[L.id];
  const out = []; let last = -9;
  // Rampa de dificultad: arranca lento y suave; llega al 100 % de velocidad al 85 % de la canción.
  const ramp = t => Math.min(1, t / (data.duracion * RAMP_FIN));
  for (const [t, s, low, k] of data.onsets){
    const r = ramp(t), q = 1 - r;
    if (s < L.minFuerza + RAMP_FUERZA*q || t-last < L.minGap * (1 + RAMP_GAP*q)) continue;   // al inicio: menos misiles
    last = t; out.push({ t, s, low, k, ramp:r, viaje: L.viaje * (1 + RAMP_VIAJE*q) });          // al inicio: caen más lento
  }
  // Trayectoria determinista: carriles que oscilan + ocasionales misiles dirigidos a la nave
  const lanes = 7, mx = 50;
  let lane = 3, dir = 1;
  out.forEach((n, i) => {
    const r = Math.sin(i*12.9898)*43758.5453, rnd = r - Math.floor(r);
    if (rnd < .35) dir = -dir;
    lane += dir * (1 + (rnd>.8?1:0));
    if (lane<0||lane>=lanes){ dir=-dir; lane=Math.max(0,Math.min(lanes-1,lane)); }
    n.x1 = mx + (W-2*mx) * lane/(lanes-1);          // x al llegar a la línea de la nave
    n.aim = n.s > 4.2 || n.low;                        // golpes fuertes: apuntan a la nave
    n.big = n.s > 5.5;
    n.split = n.big || i % 7 === 2 || i % 7 === 5;     // se divide en abanico a mitad de camino
    n.burst = !n.split && (i % 7 === 4);               // explota en círculo
    n.snake = !n.split && !n.burst && (i % 3 === 1) && n.k % 4 === 0;   // serpiente ondulante (solo en tiempo fuerte: cruza el centro en el golpe)
    n.phase = rnd * 6.283;
    n.nextT = out[i+1] ? out[i+1].t : 0;
    n.drift = (rnd-.5) * 260;                          // desvío lateral en el recorrido
  });
  return { notes: out, data };
}

// ---------- Objetivos al compás: orbes que aparecen en el golpe y hay que atrapar (arriesgándose) ----------
const ORB_VIDA = 2.6, ORB_PTS = 300, ORB_CADA = 8;     // cada 8 tiempos (2 compases), viven 2.6 s
let orbs = [], orbList = [], oi = 0, orbGot = 0, orbStreak = 0, floaters = [];
function buildOrbs(L, notes, data){
  const T = 60/data.bpm, out = [];
  for (let j = 1; ; j++){
    const t = (data.t0||0) + j*ORB_CADA*T;
    if (t > data.duracion - ORB_VIDA - .5) break;
    if (t < 6) continue;                                           // un respiro al inicio
    const n = notes.find(q => q.t >= t + .6);                      // se colocan donde van a caer los misiles próximos
    const r = Math.sin(j*78.233)*43758.5453, rnd = r - Math.floor(r);
    const x = Math.max(44, Math.min(W-44, (n ? n.x1 : W/2) + (rnd-.5)*90));
    const y = LINE_Y - 60 - ((j*37) % 5) * 38;                     // entre la línea y bien arriba: hay que subir por ellos
    out.push({ t, x, y, life:ORB_VIDA });
  }
  return out;
}
function floatText(x, y, txt, col){ floaters.push({ x, y, txt, col, life:1 }); }
function grabOrb(o){
  o.done = true; orbGot++; orbStreak++;
  const mult = Math.min(5, orbStreak), pts = ORB_PTS * mult; score += pts;
  explode(o.x, o.y, '#ffe27a', 26, 280); rings.push({x:o.x, y:o.y, life:.4}); beatPulse = Math.max(beatPulse, .6);
  sfx(660 + mult*110, .18, 'triangle', .1); setTimeout(() => sfx(990 + mult*110, .2, 'triangle', .08), 70);
  floatText(o.x, o.y - 20, '+' + pts + (mult > 1 ? ' x' + mult : ''), '#ffe27a');
}

// ---------- Juego ----------
function start(i){
  lvl = LEVELS[i];
  const b = buildNotes(lvl); notes = b.notes; ni = 0;
  missiles = []; parts = []; rings = []; orbs = []; floaters = []; oi = 0; orbGot = 0; orbStreak = 0;
  orbList = buildOrbs(lvl, notes, b.data);
  ship = { x:W/2, y:H-130, vx:0 }; target = null;
  lives = lvl.vidas; hits = 0; score = 0; combo = 0; invul = 0; shake = 0;
  music.src = lvl.audio; music.currentTime = 0; music.load();
  // móviles: el audio solo se puede iniciar dentro de un toque; se "desbloquea" aquí y se pausa
  music.play().then(() => { if (!audioOn){ music.pause(); music.currentTime = 0; } }).catch(()=>{});
  audioOn = false; lead = lvl.viaje * (1 + RAMP_VIAJE) + 1; leadStart = performance.now();
  tClock = -lead; lastBeat = -1; state = 'play'; show(null);
  music.volume = 1;
}
let aRef = 0, pRef = 0, aLast = -1;
if (save.syncV !== 2){ save.sync = 0; save.syncV = 2; persist(); }   // datos de ritmo nuevos: calibración reiniciada
save.sync = save.sync || 0;                       // calibración de sincronía (segundos)
function clock(now){
  let raw;
  if (!audioOn){
    raw = (now-leadStart)/1000 - lead;
    if (raw >= 0){ audioOn = true; music.currentTime = 0; aLast = -1; music.play().catch(()=>{}); }
  } else {
    const c = music.currentTime;
    if (c !== aLast){ aLast = c; aRef = c; pRef = now; }      // el reloj del audio avanza a saltos: se interpola entre saltos
    raw = music.paused ? aRef : Math.min(aRef + (now-pRef)/1000, c + .1);
  }
  tClock = raw + save.sync;                        // sync>0 = los misiles llegan antes
  return tClock;
}
const b_dur = () => window.NIVELES[lvl.id].duracion;

const LINE_Y = H - 130;      // línea de compás fija: todos los misiles apuntan a posiciones fijas (el nivel es siempre igual)
function spawn(n){
  const mid = n.split || n.burst;                 // estos explotan EXACTO en el golpe de la música, en el aire
  const xEnd = n.x1;
  missiles.push({
    ts: n.t - n.viaje, te: n.t, ramp: n.ramp,
    sx: Math.max(24, Math.min(W-24, xEnd - n.drift)), sy: -40,
    ex: xEnd, ey: mid ? H*(.28 + ((n.s*7)%1)*.16) : LINE_Y,
    big: n.big, split: n.split, burst: n.burst, snake: n.snake, amp: 70 + (n.s%1)*30, cyc: 2, phase: n.phase, trail: [],
    nkids: n.big ? 5 : 3, spread: n.big ? 90 : 120, aimKids: n.aim, nextT: n.nextT,
    x:0, y:-40, done:false
  });
}
function splitMissile(m){
  m.done = true; flash = .8; beatPulse = 1; sfx(880, .15, 'triangle', .07);
  m.x = m.ex; m.y = m.ey;
  explode(m.x, m.y, '#ffd24a', 22, 220); explode(m.x, m.y, rgba(theme.acc,1), 10, 160); rings.push({x:m.x, y:m.y, life:.4});
  // los hijos llegan a la línea en el SIGUIENTE golpe de la música (o medio segundo después)
  const gap = m.nextT - m.te, tArr = (gap >= .4 && gap <= 1.1) ? m.nextT : m.te + .7;
  const k = m.nkids, tx = m.ex;
  for (let i=0;i<k;i++){
    const off = (i-(k-1)/2) * m.spread;
    missiles.push({
      ts: m.te, te: tArr, sx: m.x, sy: m.y,
      ex: Math.max(24, Math.min(W-24, tx + off)), ey: LINE_Y,
      big:false, kid:true, x:m.x, y:m.y, done:false
    });
  }
}
function burstMissile(m){
  m.done = true; flash = 1; beatPulse = 1; sfx(300, .25, 'sawtooth', .08);
  m.x = m.ex; m.y = m.ey;
  explode(m.x, m.y, '#b46bff', 22, 240); explode(m.x, m.y, rgba(theme.acc,1), 10, 170); rings.push({x:m.x, y:m.y, life:.45});
  const n = 16, off = (m.phase||0), v = 200 * (.6 + .4*(m.ramp ?? 1));
  for (let w=0; w<2; w++){                       // dos anillos concéntricos, el 2º desfasado
    for (let i=0;i<n;i++){
      const a = off + (i + w*.5)*6.283/n;
      missiles.push({ vel:true, kid:true, rad:true, vx:Math.cos(a)*v, vy:Math.sin(a)*v, x:m.x, y:m.y, big:false, done:false, beat:true, delay:w*.28 });
    }
  }
}
function explode(x, y, col, n=18, sp=260){
  for (let i=0;i<n;i++){
    const a = Math.random()*6.283, v = Math.random()*sp;
    parts.push({ x, y, vx:Math.cos(a)*v, vy:Math.sin(a)*v, life:.5+Math.random()*.5, max:1, col });
  }
}
function update(dt, now){
  const t = clock(now);
  // movimiento de la nave
  const sp = 520;
  let ix = (keys.ArrowRight||keys.d||keys.D?1:0) - (keys.ArrowLeft||keys.a||keys.A?1:0);
  let iy = (keys.ArrowDown||keys.s||keys.S?1:0) - (keys.ArrowUp||keys.w||keys.W?1:0);
  if (ix||iy){ target = null; ship.x += ix*sp*dt; ship.y += iy*sp*dt; }
  else if (target){
    const dx = target.x-ship.x, dy = target.y-ship.y, k = 1-Math.pow(.0001, dt);
    ship.x += dx*k; ship.y += dy*k;
  }
  ship.x = Math.max(26, Math.min(W-26, ship.x));
  ship.y = Math.max(H*.45, Math.min(H-50, ship.y));
  ship.vx = (ship.vx||0) + (((ship.x - (ship.px ?? ship.x))/Math.max(dt,.001)) - (ship.vx||0)) * Math.min(1, dt*12);
  ship.px = ship.x;

  // aparición de misiles al compás
  while (ni < notes.length && notes[ni].t - notes[ni].viaje <= t){ spawn(notes[ni]); ni++; }
  // objetivos: aparecen EXACTO en el golpe del compás
  while (oi < orbList.length && orbList[oi].t <= t){ const o = {...orbList[oi]}; orbs.push(o); oi++; beatPulse = Math.max(beatPulse,.7); sfx(1320, .12, 'sine', .06); }
  for (const o of orbs){
    o.life -= dt;
    const dx = o.x-ship.x, dy = o.y-ship.y;
    if (dx*dx + dy*dy < 34*34) grabOrb(o);
    else if (o.life <= 0){ o.done = true; orbStreak = 0; floatText(o.x, o.y, 'perdido', 'rgba(255,255,255,.6)'); }
  }
  orbs = orbs.filter(o => !o.done);
  for (const f of floaters){ f.life -= dt*1.2; f.y -= 40*dt; } floaters = floaters.filter(f => f.life > 0);
  // línea de impacto: pulso visual cuando un misil "toca el compás"
  for (const m of missiles.slice()){
    if (m.vel){                                  // proyectil radial de explosión
      if (m.delay > 0){ m.delay -= dt; continue; }
      m.px = m.x; m.py = m.y; m.x += m.vx*dt; m.y += m.vy*dt;
      if (m.y > H+60 || m.y < -60 || m.x < -60 || m.x > W+60) m.done = true;
      if (!m.done && invul <= 0){ const dx=m.x-ship.x, dy=m.y-ship.y; if (dx*dx+dy*dy < 19*19) hit(m); }
      continue;
    }
    const u = (t - m.ts) / (m.te - m.ts);       // 0..1 hasta la línea; >1 sigue de largo
    m.px = m.x; m.py = m.y;
    m.u = u; m.x = m.sx + (m.ex - m.sx) * u; m.y = m.sy + (m.ey - m.sy) * u;
    if (m.snake){
      const fade = Math.min(1, u*4);             // arranca recto y empieza a serpentear
      const T = 60 / (window.NIVELES[lvl.id].bpm || 120), tt = m.ts + u*(m.te-m.ts);
      m.x += Math.sin(6.283 * (tt - m.te) / (2*T)) * (m.phase > 3.14 ? -1 : 1) * m.amp * fade;   // cruza el centro EN cada golpe
      m.trail.unshift({x:m.x, y:m.y}); if (m.trail.length > 12) m.trail.pop();
    }
    if (m.burst && !m.done && u >= 1) { burstMissile(m); continue; }
    if (m.split && !m.done && u >= 1) { splitMissile(m); continue; }
    if (!m.beat && u >= 1 && !m.kid){ m.beat = true; beatPulse = 1; }
    if (m.kid && !m.beat && u >= 1){ m.beat = true; beatPulse = Math.max(beatPulse,.5); }
    if (m.y > H + 60 || m.x < -60 || m.x > W + 60) m.done = true;
    if (!m.done && invul <= 0 && (m.kid || u > .5)){
      const r = m.big ? 17 : m.kid ? 9 : 12, dx = m.x-ship.x, dy = m.y-ship.y;
      if (dx*dx + dy*dy < (r+10)*(r+10)) hit(m);
    }
  }
  missiles = missiles.filter(m => !m.done);
  if (invul > 0) invul -= dt;
  { // pulso del compás: cada tiempo (negra) late suave y cada 4º (inicio de compás) late fuerte
    const dd = window.NIVELES[lvl.id], T = 60/dd.bpm, bi = Math.floor((t - (dd.t0||0)) / T);
    if (t > 0 && bi !== lastBeat){ lastBeat = bi; beatPulse = Math.max(beatPulse, bi % 4 === 0 ? .8 : .45); }
  }
  beatPulse = Math.max(0, beatPulse - dt*4); flash = Math.max(0, flash - dt*5);
  shake = Math.max(0, shake - dt*30);
  for (const p of parts){ p.x+=p.vx*dt; p.y+=p.vy*dt; p.life-=dt; p.vx*=.97; p.vy*=.97; }
  parts = parts.filter(p => p.life > 0);
  rings.forEach(r => r.life -= dt); rings = rings.filter(r => r.life > 0);
  // puntos por sobrevivir
  if (t > 0) score += dt * 100;

  if (lives <= 0) return finish(false);
  if (t > b_dur() - .3 || (audioOn && music.ended)) finish(true);
}
function hit(m){
  m.done = true; lives--; hits++; combo = 0; orbStreak = 0; invul = 1.6; shake = 12;
  explode(ship.x, ship.y, '#ff7a3d', 40, 380); explode(m.x, m.y, '#fff', 14, 200);
  rings.push({x:ship.x, y:ship.y, life:.5});
  sfx(160, .35, 'sawtooth', .12);
}
function finish(win){
  if (state !== 'play') return;
  state = 'end'; music.pause();
  const total = notes.length, dodged = Math.max(0, total - hits);
  const pct = total ? Math.round(100*dodged/total) : 100;
  const stars = !win ? 0 : lives >= lvl.vidas ? 3 : lives >= Math.ceil(lvl.vidas/2) ? 2 : 1;
  if (win){
    const b = save.best[lvl.id] || {};
    save.best[lvl.id] = { stars:Math.max(stars, b.stars||0), score:Math.max(Math.round(score), b.score||0) };
    persist();
  }
  $('endTitle').textContent = win ? '¡Nivel completado!' : 'Nave destruida';
  $('endStars').textContent = win ? '★'.repeat(stars)+'☆'.repeat(3-stars) : '';
  $('endInfo').textContent = `Puntos ${Math.round(score)} · Orbes ${orbGot}/${orbList.length} · Impactos ${hits} · ${pct}% esquivado`;
  $('endImg').src = win ? 'img/avion7.png' : 'img/avion6.png';
  show('end');
}

// ---------- Dibujo ----------
function drawShip(x, y, flick){
  ctx.save(); ctx.translate(x, y);
  if (flick && Math.floor(performance.now()/70)%2) ctx.globalAlpha = .35;
  const f = 8 + Math.random()*10;
  const g = ctx.createLinearGradient(0,14,0,14+f+10); g.addColorStop(0,'#ffd24a'); g.addColorStop(1,'rgba(255,60,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-6,14); ctx.lineTo(0,14+f+14); ctx.lineTo(6,14); ctx.fill();
  ctx.shadowColor = '#35e0ff'; ctx.shadowBlur = 16*FX;
  ctx.fillStyle = '#9fb7d9'; ctx.beginPath();      // alas
  ctx.moveTo(0,-30); ctx.lineTo(8,-6); ctx.lineTo(34,14); ctx.lineTo(34,22); ctx.lineTo(8,14); ctx.lineTo(0,20);
  ctx.lineTo(-8,14); ctx.lineTo(-34,22); ctx.lineTo(-34,14); ctx.lineTo(-8,-6); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = '#e8f2ff'; ctx.beginPath();   // fuselaje
  ctx.moveTo(0,-34); ctx.lineTo(6,0); ctx.lineTo(5,18); ctx.lineTo(-5,18); ctx.lineTo(-6,0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#35e0ff'; ctx.beginPath(); ctx.ellipse(0,-6,3.2,8,0,0,6.283); ctx.fill();   // cabina
  ctx.fillStyle = '#ff3d9a'; ctx.fillRect(-30,16,6,3); ctx.fillRect(24,16,6,3);
  ctx.restore();
}
function drawPlane(x, y, flick){
  const v = ship.vx || 0, av = Math.abs(v);
  let f = 0;
  if (lives <= 0 || invul > 1.25) f = 6;                       // golpe / explosión
  else if (av > 380) f = v < 0 ? 2 : 3;                         // giro fuerte
  else if (av > 120) f = v < 0 ? 1 : 3;                         // inclinación
  else if (beatPulse > .55) f = 5;                              // cañones al compás
  const img = AV[f]; if (!img.complete || !img.naturalWidth){ return drawShip(x, y, flick); }
  const w = 83 * (1 + beatPulse*.06), h = w * img.naturalHeight/img.naturalWidth;
  const bob = Math.sin(performance.now()/160) * 2;
  ctx.save();
  if (flick && Math.floor(performance.now()/70)%2) ctx.globalAlpha = .5;
  ctx.drawImage(img, x - w/2, y - h*.53 + bob, w, h);
  ctx.restore();
}
function drawMissileVec(m){
  if (m.snake && m.trail.length){          // cuerpo de serpiente
    ctx.save();
    for (let i=m.trail.length-1;i>=1;i--){
      const p = m.trail[i]; ctx.globalAlpha = (1 - i/m.trail.length)*.8;
      ctx.fillStyle = '#3dff9a'; ctx.shadowColor = '#3dff9a'; ctx.shadowBlur = 10*FX;
      ctx.beginPath(); ctx.arc(p.x, p.y, 7 - i*.35, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }
  if (m.rad){                                // orbe radial
    if (m.delay > 0) return;
    ctx.save(); ctx.shadowColor = '#c58bff'; ctx.shadowBlur = 14*FX; ctx.fillStyle = '#e4c8ff';
    ctx.beginPath(); ctx.arc(m.x, m.y, 7, 0, 6.283); ctx.fill(); ctx.fillStyle = '#9b4dff';
    ctx.beginPath(); ctx.arc(m.x, m.y, 3.5, 0, 6.283); ctx.fill(); ctx.restore(); return;
  }
  ctx.save(); ctx.translate(m.x, m.y);
  let dx = m.vel ? m.vx : m.ex-m.sx, dy = m.vel ? m.vy : m.ey-m.sy;
  if (m.snake && m.px !== undefined && (m.x!==m.px || m.y!==m.py)){ dx = m.x-m.px; dy = m.y-m.py; }
  const a = Math.atan2(dy, dx) - Math.PI/2;   // la nariz apunta al avance
  ctx.rotate(a + Math.PI);
  const s = m.big ? 1.5 : m.kid ? .75 : 1;
  ctx.scale(s, s);
  const g = ctx.createLinearGradient(0,0,0,48); g.addColorStop(0,'rgba(255,140,40,.9)'); g.addColorStop(1,'rgba(255,60,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-4,6); ctx.lineTo(0,46+Math.random()*10); ctx.lineTo(4,6); ctx.fill();
  const col = m.split ? '#ffd24a' : m.rad ? '#c58bff' : m.burst ? '#b46bff' : m.snake ? '#3dff9a' : m.kid ? '#ff9a3d' : m.big ? '#ff3d9a' : '#ff4a3d';
  ctx.shadowColor = col; ctx.shadowBlur = 14*FX;
  ctx.fillStyle = '#d9dff0'; ctx.fillRect(-4,-10,8,18);
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-4,-10); ctx.lineTo(0,-22); ctx.lineTo(4,-10); ctx.fill();
  ctx.fillStyle = '#7b88b8'; ctx.beginPath(); ctx.moveTo(-4,4); ctx.lineTo(-10,12); ctx.lineTo(-4,10); ctx.fill();
  ctx.beginPath(); ctx.moveTo(4,4); ctx.lineTo(10,12); ctx.lineTo(4,10); ctx.fill();
  ctx.restore();
}
// Sprites brillantes de los proyectiles (img/misil0..7.png): tamaño en pantalla, ancla (fracción de altura donde está el "cuerpo") y color del resplandor
const MS = [];
for (let i=0;i<8;i++){ const im = new Image(); im.src = `img/misil${i}.png`; MS[i] = im; }
const SP = [
  { h:74, ay:.64, glow:'255,150,60'  },   // 0 cohete hanabi (normal)
  { h:82, ay:.66, glow:'255,70,160'   },   // 1 tambor taiko (grande)
  { h:76, ay:.62, glow:'255,210,90'   },   // 2 abanico dorado (divisor)
  { h:40, ay:.62, glow:'255,170,60'   },   // 3 corchea (fragmento)
  { h:64, ay:.60, glow:'190,110,255'  },   // 4 farol violeta (explosión en círculo)
  { h:36, ay:.60, glow:'190,130',     },   // 5 fuego fatuo (orbe radial)
  { h:58, ay:.55, glow:'60,255,150'   },   // 6 dragón (cabeza de serpiente)
  { h:24, ay:.50, glow:'60,255,150'   },   // 7 cuenta de jade (cuerpo)
];
SP[5].glow = '190,130,255';
const ok = i => MS[i].complete && MS[i].naturalWidth;
function glowAt(x, y, r, rgb, a){
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g; ctx.fillRect(x-r, y-r, r*2, r*2);
}
function sprite(i, x, y, rot, k=1, alpha=1){
  const im = MS[i], p = SP[i], h = p.h*k, w = h*im.naturalWidth/im.naturalHeight;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha;
  ctx.drawImage(im, -w/2, -h*p.ay, w, h); ctx.restore();
}
function drawMissile(m){
  if (![0,1,2,3,4,5,6,7].every(ok)) return drawMissileVec(m);
  if (m.vel && m.delay > 0) return;
  if (m.snake && m.trail.length){                    // cuerpo: cuentas de jade que se encogen y se desvanecen
    for (let i=m.trail.length-1;i>=1;i--){
      const p = m.trail[i], f = 1 - i/m.trail.length;
      if (i%2) continue;
      sprite(7, p.x, p.y, 0, .5 + f*.6, .35 + f*.65);
    }
  }
  const pulse = 1 + beatPulse*.18 + Math.sin(performance.now()/90 + (m.x||0))*.04;
  if (m.rad){                                         // orbe radial
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowAt(m.x, m.y, 26*pulse, SP[5].glow, .3); ctx.restore();
    sprite(5, m.x, m.y, 0, pulse); return;
  }
  let dx = m.vel ? m.vx : m.ex-m.sx, dy = m.vel ? m.vy : m.ey-m.sy;
  if (m.snake && m.px !== undefined && (m.x!==m.px || m.y!==m.py)){ dx = m.x-m.px; dy = m.y-m.py; }
  const rot = Math.atan2(dy, dx) - Math.PI/2;          // los sprites miran hacia abajo = avance
  const i = m.snake ? 6 : m.kid ? 3 : m.split ? 2 : m.burst ? 4 : m.big ? 1 : 0;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glowAt(m.x, m.y, SP[i].h*.62*pulse, SP[i].glow, .28 + beatPulse*.3); ctx.restore();
  sprite(i, m.x, m.y, rot, pulse);
}
function render(now, dt){
  const sx = cv.width/W, sy = cv.height/H;
  ctx.setTransform(sx,0,0,sy,0,0);
  const bg = ctx.createLinearGradient(0,0,0,H); bg.addColorStop(0,'#04061a'); bg.addColorStop(1,'#14123a');
  ctx.fillStyle = bg; ctx.fillRect(0,0,W,H);
  const bgs = bgReady();
  if (bgs.length){
    let i = 0, left = 99, n = bgs.length;
    if (state !== 'menu' && lvl){
      // un fondo por sección de la canción; el corte cae en un compás de 4 tiempos y se funde en 1.5 s
      const dur = b_dur(), bar = 4*60/(window.NIVELES[lvl.id].bpm||120);
      i = Math.min(n-1, Math.floor(Math.max(0, tClock) / dur * n));
      left = Math.round((i+1)*dur/n/bar)*bar - tClock;
    }
    drawBg(bgs[i], 1, beatPulse);
    let fade = 0;
    if (i < n-1 && left < 1.5){ fade = 1 - left/1.5; drawBg(bgs[i+1], fade, beatPulse); }
    theme = THEMES[(fade > .5 ? bgs[i+1] : bgs[i])._n] || THEMES[0];
    const d = theme.dim; ctx.fillStyle = `rgba(${d[0]},${d[1]},${d[2]},${d[3]})`; ctx.fillRect(0,0,W,H);
    drawAmbient(dt);
  } else {
    ctx.fillStyle = '#cfe4ff';
    for (const s of stars){
      s.y += (60*s.z + beatPulse*140) * dt; if (s.y > H){ s.y = 0; s.x = Math.random()*W; }
      ctx.globalAlpha = .25 + s.z*.25; ctx.fillRect(s.x, s.y, s.z, s.z*2.2);
    }
    ctx.globalAlpha = 1;
  }
  if (state === 'menu' || !ship){ return; }

  ctx.save();
  if (shake > 0) ctx.translate((Math.random()-.5)*shake, (Math.random()-.5)*shake);
  // línea de compás
  const yl = LINE_Y;
  ctx.strokeStyle = rgba(theme.acc, .16 + beatPulse*.7); ctx.lineWidth = 2 + beatPulse*4;
  if (beatPulse > 0){ const g = ctx.createLinearGradient(0,yl-60,0,yl+20); g.addColorStop(0,rgba(theme.acc,0)); g.addColorStop(1,rgba(theme.acc,beatPulse*.22)); ctx.fillStyle = g; ctx.fillRect(0,yl-60,W,80); }
  ctx.setLineDash([14,10]); ctx.beginPath(); ctx.moveTo(0,yl); ctx.lineTo(W,yl); ctx.stroke(); ctx.setLineDash([]);
  // avisos de misiles que se acercan
  for (const m of missiles){
    if (m.kid || m.vel) continue;
    const u = (tClock - m.ts)/(m.te-m.ts);
    if (u > 0 && u < 1){
      ctx.strokeStyle = m.split ? `rgba(255,210,74,${.15+u*.5})` : m.burst ? `rgba(180,107,255,${.15+u*.5})` : m.snake ? `rgba(61,255,154,${.15+u*.5})` : `rgba(255,61,154,${.15 + u*.5})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(m.ex, m.ey, 8 + (1-u)*26, 0, 6.283); ctx.stroke();
    }
  }
  for (const o of orbs){                                           // objetivos
    const k = Math.max(0, o.life/ORB_VIDA), born = Math.min(1, (ORB_VIDA-o.life)/.2), pu = 1 + beatPulse*.25, rr = 20*pu*born;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glowAt(o.x, o.y, 54*pu, '255,210,80', .35 + beatPulse*.3); ctx.restore();
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(performance.now()/600);
    ctx.shadowColor = '#ffd24a'; ctx.shadowBlur = 16*FX; ctx.fillStyle = '#ffe27a'; ctx.beginPath();
    for (let i=0;i<10;i++){ const a = i*Math.PI/5, r = i%2 ? rr*.5 : rr*1.15; ctx.lineTo(Math.cos(a)*r, Math.sin(a)*r); }
    ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff6cf'; ctx.beginPath(); ctx.arc(0,0,rr*.35,0,6.283); ctx.fill(); ctx.restore();
    ctx.strokeStyle = k < .3 ? '#ff5a5a' : '#ffe27a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(o.x, o.y, 34, -Math.PI/2, -Math.PI/2 + 6.283*k); ctx.stroke();   // tiempo restante
  }
  for (const m of missiles) drawMissile(m);
  for (const r of rings){ ctx.strokeStyle = rgba(theme.acc, Math.min(1,r.life*2.4)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(r.x, r.y, (0.5-r.life)*220, 0, 6.283); ctx.stroke(); }
  for (const p of parts){ ctx.globalAlpha = Math.max(0,p.life); ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, 3, 3); }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.font = '800 22px Segoe UI, sans-serif';
  for (const f of floaters){ ctx.globalAlpha = Math.min(1, f.life*1.5); ctx.fillStyle = f.col; ctx.fillText(f.txt, f.x, f.y); }
  ctx.globalAlpha = 1;
  if (lives > 0) drawPlane(ship.x, ship.y, invul > 0 && invul < 1.25);
  ctx.restore();

  if (flash > 0){ ctx.fillStyle = rgba(theme.acc.map(v => Math.round(v*.6+255*.4)), flash*.2); ctx.fillRect(0,0,W,H); }
  // HUD
  ctx.fillStyle = '#e8f0ff'; ctx.font = '700 22px Segoe UI, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(Math.round(score).toString().padStart(6,'0'), 20, 38);
  ctx.font = '600 12px Segoe UI, sans-serif'; ctx.fillStyle = 'rgba(232,240,255,.6)'; ctx.fillText(pilot().nombre.toUpperCase() + (orbStreak > 1 ? '   ★ x' + Math.min(5, orbStreak) : ''), 20, 70);
  ctx.font = '700 22px Segoe UI, sans-serif'; ctx.textAlign = 'right';
  for (let i=0;i<lvl.vidas;i++){ ctx.fillStyle = i<lives ? '#ff3d9a' : 'rgba(255,255,255,.15)'; ctx.fillText('♥', W-20-i*28, 38); }
  const p = Math.max(0, Math.min(1, tClock / b_dur()));
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(20, 52, W-40, 5);
  ctx.fillStyle = rgba(theme.acc, 1); ctx.fillRect(20, 52, (W-40)*p, 5);
  // cuenta regresiva
  if (tClock < 0){
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '900 56px Segoe UI, sans-serif';
    ctx.fillText(tClock > -lvl.viaje*1.9 ? '¡Listo!' : 'Prepárate', W/2, H/2);
  }
}

// ---------- Bucle ----------
let prev = performance.now();
function loop(now){
  const dt = Math.min(.05, (now-prev)/1000); prev = now;
  if (state === 'play') update(dt, now);
  render(now, dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ---------- Entrada ----------
let drag = null;
function ptr(e){
  const r = cv.getBoundingClientRect();
  if (e.pointerType === 'mouse'){
    target = { x:(e.clientX-r.left)/r.width*W, y:(e.clientY-r.top)/r.height*H - 40 };
  } else if (drag){                         // táctil: arrastre relativo, el dedo no tapa la nave
    target = { x: drag.sx + (e.clientX-drag.px)/r.width*W*1.3, y: drag.sy + (e.clientY-drag.py)/r.height*H*1.3 };
  }
}
cv.addEventListener('pointerdown', e => {
  if (state!=='play') return;
  e.preventDefault(); try{ cv.setPointerCapture(e.pointerId); }catch(_){}
  drag = { px:e.clientX, py:e.clientY, sx:ship.x, sy:ship.y }; target = null; ptr(e);
});
cv.addEventListener('pointermove', e => { if (state==='play'){ e.preventDefault(); ptr(e); } });
const endDrag = () => { drag = null; };
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  keys[e.key] = true;
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') togglePause();
  if (e.key.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => keys[e.key] = false);
function togglePause(){
  if (state === 'play'){ state = 'pause'; music.pause(); show('pause'); pausedAt = performance.now(); }
  else if (state === 'pause'){ resume(); }
}
let pausedAt = 0;
function resume(){
  if (audioOn) music.play(); else leadStart += performance.now() - pausedAt;
  state = 'play'; show(null);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && state==='play') togglePause(); });

// ---------- Menús ----------
let pilotImgs = [];
function buildPilots(){
  const g = $('pilotGrid'); g.innerHTML = ''; pilotImgs = [];
  for (let i=0;i<4;i++){
    const P = PILOTS[i], d = document.createElement('div');
    d.className = 'lv ' + (P ? 'pl big' + (P.id===save.pilot ? ' sel' : '') : 'lock');
    if (P){
      const im = document.createElement('img'); im.src = 'img/wilsito0.png'; d.appendChild(im); pilotImgs.push(im);
      const n = document.createElement('small'); n.textContent = P.nombre; d.appendChild(n);
      d.onclick = () => { save.pilot = P.id; persist(); buildPilots(); };
    } else d.innerHTML = '<b>🔒</b><small>Próximamente</small>';
    g.appendChild(d);
  }
}
let pf = 0;
setInterval(() => { pf++; const seq = [0,5,6,3,0,7]; pilotImgs.forEach(im => im.src = `img/wilsito${seq[pf % seq.length]}.png`); }, 700);
function buildLevels(){
  const g = $('lvGrid'); g.innerHTML = '';
  for (let i=0;i<9;i++){
    const d = document.createElement('div'), L = LEVELS[i];
    d.className = 'lv' + (L ? '' : ' lock');
    if (L){
      const b = save.best[L.id];
      d.innerHTML = `<b>${i+1}</b><small>${L.nombre}</small><span class="stars">${b ? '★'.repeat(b.stars)+'☆'.repeat(3-b.stars) : ''}</span>`;
      d.onclick = () => start(i);
    } else d.innerHTML = `<b>🔒</b><small>Próximamente</small>`;
    g.appendChild(d);
  }
}
$('bStart').onclick = () => { try{ const el = document.documentElement; (el.requestFullscreen||el.webkitRequestFullscreen||(()=>{})).call(el); }catch(e){}
  try{ ac = ac || new AudioContext(); ac.resume(); }catch(e){} buildPilots(); show('pilots'); };
$('bPilotBack').onclick = () => show('title');
$('bPilotOk').onclick = () => { buildLevels(); show('levels'); };
$('bBack').onclick = () => { buildPilots(); show('pilots'); };
$('bMenu').onclick = () => { state='menu'; buildLevels(); show('levels'); };
$('bRetry').onclick = () => start(LEVELS.indexOf(lvl));
$('bPause').onclick = togglePause;
const syncUi = () => $('syncVal').textContent = Math.round(save.sync*1000) + ' ms';
$('bSyncM').onclick = () => { save.sync = Math.max(-.4, save.sync - .02); persist(); syncUi(); };
$('bSyncP').onclick = () => { save.sync = Math.min(.4, save.sync + .02); persist(); syncUi(); };
syncUi();
$('bResume').onclick = resume;
$('bQuit').onclick = () => { music.pause(); state='menu'; buildLevels(); show('levels'); };
})();
