// Uso: node analizar.js entrada.raw(f32le mono 22050) salida.js nombreNivel
const fs=require('fs');
const [,, inp, out, name]=process.argv;
const sr=22050, N=1024, H=512;
const b=fs.readFileSync(inp); const x=new Float32Array(b.buffer,b.byteOffset,b.length/4);
const dur=x.length/sr;
// FFT
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}
 for(let len=2;len<=n;len<<=1){const a=-2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let k=0;k<len/2;k++){const u=i+k,v=i+k+len/2;const tr=re[v]*cr-im[v]*ci,ti=re[v]*ci+im[v]*cr;re[v]=re[u]-tr;im[v]=im[u]-ti;re[u]+=tr;im[u]+=ti;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t;}}}}
const win=new Float32Array(N).map((_,i)=>0.5-0.5*Math.cos(2*Math.PI*i/N));
const frames=Math.floor((x.length-N)/H);
let prev=new Float32Array(N/2);
const flux=new Float32Array(frames), fluxLow=new Float32Array(frames);
const re=new Float32Array(N), im=new Float32Array(N);
const lowBin=Math.floor(200/(sr/N));
for(let f=0;f<frames;f++){
 for(let i=0;i<N;i++){re[i]=x[f*H+i]*win[i];im[i]=0;}
 fft(re,im);
 let s=0,sl=0;
 for(let k=1;k<N/2;k++){const m=Math.log1p(10*Math.hypot(re[k],im[k]));const d=m-prev[k];if(d>0){s+=d;if(k<lowBin)sl+=d;}prev[k]=m;}
 flux[f]=s;fluxLow[f]=sl;
}
const fps=sr/H;
// tempo por autocorrelacion
const mean=flux.reduce((a,b)=>a+b)/frames;
let best=0,bestLag=0;const scores=[];
for(let bpm=70;bpm<=180;bpm+=0.5){const lag=60/bpm*fps;let s=0;for(let f=0;f+Math.round(lag)<frames;f++){s+=(flux[f]-mean)*(flux[f+Math.round(lag)]-mean);}
 // interpolar
 scores.push([bpm,s]);if(s>best){best=s;bestLag=bpm;}}
// pick onsets
const W=Math.round(0.35*fps);
const on=[];let last=-1;
for(let f=2;f<frames-2;f++){
 let m=0,c=0;for(let j=Math.max(0,f-W);j<Math.min(frames,f+W);j++){m+=flux[j];c++;}m/=c;
 const v=flux[f];
 if(v>m*1.35+0.5 && v>=flux[f-1]&&v>=flux[f+1]&&v>=flux[f-2]&&v>=flux[f+2]){
  const t=f/fps; if(t-last>=0.16){on.push({t:+t.toFixed(3),s:+((v-m)/ (m+1e-6)).toFixed(2),low:fluxLow[f]/ (v+1e-6)>0.45?1:0});last=t;}
 }
}
const bpm=bestLag;
console.error('dur',dur.toFixed(1),'bpm',bpm,'onsets',on.length,'densidad',(on.length/dur).toFixed(2)+'/s');
// primer onset fuerte como fase de la rejilla
fs.writeFileSync(out,`window.NIVELES=window.NIVELES||{};window.NIVELES[${JSON.stringify(name)}]=${JSON.stringify({duracion:+dur.toFixed(2),bpm,onsets:on.map(o=>[o.t,o.s,o.low])})};\n`);
