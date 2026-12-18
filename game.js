(() => {
'use strict';
// ---------- Configuración de niveles (uno por tema) ----------
const LEVELS = [
  { id:'nivel1', nombre:'Nivel 1', audio:'audio/nivel1.mp3', minGap:0.20, minFuerza:1.5, viaje:1.3, vidas:4 },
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
for (let i=1;i<=8;i++){ const im = new Image(); im.src = `img/fondo${i}.jpg`; BG.push(im); }
const bgReady = () => BG.filter(im => im.complete && im.naturalWidth);
function drawBg(im, a, pulse){
  if (a <= 0) return;
  const z = 1.06 + pulse*.03, sc = Math.max(W/im.naturalWidth, H/im.naturalHeight) * z;
  const w = im.naturalWidth*sc, h = im.naturalHeight*sc;
  ctx.globalAlpha = a; ctx.drawImage(im, (W-w)/2, (H-h)/2, w, h); ctx.globalAlpha = 1;
}

// ---------- Progreso guardado ----------
const PILOTS = [ { id:'wilsito', nombre:'Wilsito', color:'#35e0ff' } ];   // agrega más pilotos aquí
const save = JSON.parse(localStorage.getItem('beatace')||'{"best":{}}');
save.pilot = save.pilot || 'wilsito';
const pilot = () => PILOTS.find(p => p.id === save.pilot) || PILOTS[0];
const persist = () => localStorage.setItem('beatace', JSON.stringify(save));

// ---------- Estado ----------
let flash = 0;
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
function buildNotes(L){
  const data = window.NIVELES[L.id];
  const out = []; let last = -9;
  for (const [t, s, low] of data.onsets){
    if (s < L.minFuerza || t-last < L.minGap) continue;
    last = t; out.push({ t, s, low });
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
    n.snake = !n.split && !n.burst && (i % 3 === 1);   // serpiente ondulante
    n.phase = rnd * 6.283;
    n.nextT = out[i+1] ? out[i+1].t : 0;
    n.drift = (rnd-.5) * 260;                          // desvío lateral en el recorrido
  });
  return { notes: out, data };
}

// ---------- Juego ----------
function start(i){
  lvl = LEVELS[i];
  const b = buildNotes(lvl); notes = b.notes; ni = 0;
  missiles = []; parts = []; rings = [];
  ship = { x:W/2, y:H-130, vx:0 }; target = null;
  lives = lvl.vidas; hits = 0; score = 0; combo = 0; invul = 0; shake = 0;
  music.src = lvl.audio; music.currentTime = 0; music.load();
  // móviles: el audio solo se puede iniciar dentro de un toque; se "desbloquea" aquí y se pausa
  music.play().then(() => { if (!audioOn){ music.pause(); music.currentTime = 0; } }).catch(()=>{});
  audioOn = false; lead = lvl.viaje + 1; leadStart = performance.now();
  tClock = -lead; state = 'play'; show(null);
  music.volume = 1;
}
let aRef = 0, pRef = 0, aLast = -1;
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

function spawn(n){
  const mid = n.split || n.burst;                 // estos explotan EXACTO en el golpe de la música, en el aire
  const xEnd = (n.aim && !mid) ? ship.x : n.x1;
  missiles.push({
    ts: n.t - lvl.viaje, te: n.t,
    sx: Math.max(24, Math.min(W-24, xEnd - n.drift)), sy: -40,
    ex: xEnd, ey: mid ? H*(.28 + ((n.s*7)%1)*.16) : ship.y,
    big: n.big, split: n.split, burst: n.burst, snake: n.snake, amp: 70 + (n.s%1)*30, cyc: 2, phase: n.phase, trail: [],
    nkids: n.big ? 5 : 3, spread: n.big ? 90 : 120, aimKids: n.aim, nextT: n.nextT,
    x:0, y:-40, done:false
  });
}
function splitMissile(m){
  m.done = true; flash = .8; beatPulse = 1; sfx(880, .15, 'triangle', .07);
  m.x = m.ex; m.y = m.ey;
  explode(m.x, m.y, '#ffd24a', 22, 220); rings.push({x:m.x, y:m.y, life:.4});
  // los hijos llegan a la línea en el SIGUIENTE golpe de la música (o medio segundo después)
  const gap = m.nextT - m.te, tArr = (gap >= .4 && gap <= 1.1) ? m.nextT : m.te + .7;
  const k = m.nkids, tx = m.aimKids ? ship.x : m.ex;
  for (let i=0;i<k;i++){
    const off = (i-(k-1)/2) * m.spread;
    missiles.push({
      ts: m.te, te: tArr, sx: m.x, sy: m.y,
      ex: Math.max(24, Math.min(W-24, tx + off)), ey: ship.y,
      big:false, kid:true, x:m.x, y:m.y, done:false
    });
  }
}
function burstMissile(m){
  m.done = true; flash = 1; beatPulse = 1; sfx(300, .25, 'sawtooth', .08);
  m.x = m.ex; m.y = m.ey;
  explode(m.x, m.y, '#b46bff', 22, 240); rings.push({x:m.x, y:m.y, life:.45});
  const n = 16, off = Math.random()*6.283, v = 200;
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
  while (ni < notes.length && notes[ni].t - lvl.viaje <= t){ spawn(notes[ni]); ni++; }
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
  m.done = true; lives--; hits++; combo = 0; invul = 1.6; shake = 12;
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
  $('endInfo').textContent = `Puntos ${Math.round(score)} · Impactos ${hits} · ${pct}% esquivado`;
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
function drawMissile(m){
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
function render(now, dt){
  const sx = cv.width/W, sy = cv.height/H;
  ctx.setTransform(sx,0,0,sy,0,0);
  const bg = ctx.createLinearGradient(0,0,0,H); bg.addColorStop(0,'#04061a'); bg.addColorStop(1,'#14123a');
  ctx.fillStyle = bg; ctx.fillRect(0,0,W,H);
  const bgs = bgReady();
  if (bgs.length && state !== 'menu' && lvl){
    // cambia de fondo en cada sección (cortes alineados a compases de 4 tiempos), con fundido
    const dur = b_dur(), bar = 4*60/(window.NIVELES[lvl.id].bpm||120), n = bgs.length;
    const pos = Math.max(0, tClock) / dur * n, i = Math.min(n-1, Math.floor(pos));
    const edge = Math.round((i+1)*dur/n/bar)*bar, left = edge - tClock;      // segundos para el próximo corte
    drawBg(bgs[i], 1, beatPulse);
    if (i < n-1 && left < 1.5) drawBg(bgs[i+1], 1 - left/1.5, beatPulse);
    ctx.fillStyle = 'rgba(4,6,26,.42)'; ctx.fillRect(0,0,W,H);
  }
  // estrellas (más rápidas con el pulso)
  ctx.fillStyle = '#cfe4ff';
  for (const s of stars){
    s.y += (60*s.z + beatPulse*140) * dt; if (s.y > H){ s.y = 0; s.x = Math.random()*W; }
    ctx.globalAlpha = .25 + s.z*.25; ctx.fillRect(s.x, s.y, s.z, s.z*2.2);
  }
  ctx.globalAlpha = 1;
  if (state === 'menu' || !ship){ return; }

  ctx.save();
  if (shake > 0) ctx.translate((Math.random()-.5)*shake, (Math.random()-.5)*shake);
  // línea de compás
  const yl = ship.y;
  ctx.strokeStyle = `rgba(53,224,255,${.12 + beatPulse*.6})`; ctx.lineWidth = 2 + beatPulse*4;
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
  for (const m of missiles) drawMissile(m);
  for (const r of rings){ ctx.strokeStyle = `rgba(255,255,255,${r.life*2})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(r.x, r.y, (0.5-r.life)*220, 0, 6.283); ctx.stroke(); }
  for (const p of parts){ ctx.globalAlpha = Math.max(0,p.life); ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, 3, 3); }
  ctx.globalAlpha = 1;
  if (lives > 0) drawPlane(ship.x, ship.y, invul > 0 && invul < 1.25);
  ctx.restore();

  if (flash > 0){ ctx.fillStyle = `rgba(255,255,255,${flash*.16})`; ctx.fillRect(0,0,W,H); }
  // HUD
  ctx.fillStyle = '#e8f0ff'; ctx.font = '700 22px Segoe UI, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(Math.round(score).toString().padStart(6,'0'), 20, 38);
  ctx.font = '600 12px Segoe UI, sans-serif'; ctx.fillStyle = 'rgba(232,240,255,.6)'; ctx.fillText(pilot().nombre.toUpperCase(), 20, 70);
  ctx.font = '700 22px Segoe UI, sans-serif'; ctx.textAlign = 'right';
  for (let i=0;i<lvl.vidas;i++){ ctx.fillStyle = i<lives ? '#ff3d9a' : 'rgba(255,255,255,.15)'; ctx.fillText('♥', W-20-i*28, 38); }
  const p = Math.max(0, Math.min(1, tClock / b_dur()));
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(20, 52, W-40, 5);
  ctx.fillStyle = '#35e0ff'; ctx.fillRect(20, 52, (W-40)*p, 5);
  // cuenta regresiva
  if (tClock < 0){
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '900 56px Segoe UI, sans-serif';
    ctx.fillText(tClock > -lvl.viaje ? '¡Listo!' : 'Prepárate', W/2, H/2);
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
