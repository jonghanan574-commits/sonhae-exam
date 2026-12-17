// 파트별 공략 전투. 별도 점수나 HP를 저장하지 않고 현재 세트의 답안으로 계산한다.
// part-sfx.mp3 · CC0 recordings, trimmed, levelled and packed into 600 ms slots.
// 0–5 EZduzziteh /content/hurt-sound-effects, 6–14 thebardofblasphemy
// /content/grunts-male-death-and-pain, 15–16 qubodup /content/15-vocal-male-strainhurtpainjump-sounds,
// 25–39 rubberduck /content/75-cc0-breaking-falling-hit-sfx. https://opengameart.org
// 17–19 dave.des (127197), deleted_user_6479820 (393811), CVLTIV8R (810485),
// 40 Breviceps (447910) via freesound.org. 20–24, 41–42 Kenney Impact, Sci-Fi
// and Interface Sounds via github.com/Barty-Bart/motion-graphics/tree/main/skills/sound-effects/sfx
const prefs='partBattle.sfx.v1';
let sound=true, context, output, sprite, loading;
try{sound=localStorage.getItem(prefs)!=='off';}catch{}
const voices=new Set();
const random=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[Math.floor(random(0,a.length))];
function warm(){
  if(!sound||sprite||loading)return;
  loading=fetch('./part-sfx.mp3').then(res=>{
    if(!res.ok)throw Error('audio load');
    return res.arrayBuffer();
  }).catch(()=>{loading=null;return null;});
}
function unlock(){
  if(!sound)return;
  try{
    if(!context){
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!AC)return;
      context=new AC({latencyHint:'interactive'});
      output=context.createGain();
      output.gain.value=.73;
      const limit=context.createDynamicsCompressor();
      limit.threshold.value=-9;limit.ratio.value=7;limit.attack.value=.002;limit.release.value=.085;
      output.connect(limit).connect(context.destination);
    }
    if(context.state!=='running')context.resume().catch(()=>{});
    warm();
    if(loading&&!sprite&&!decoding){
      decoding=true;
      loading.then(data=>data&&context.decodeAudioData(data.slice(0)))
        .then(buffer=>{sprite=buffer;}).catch(()=>{loading=null;}).finally(()=>{decoding=false;});
    }
  }catch{/* a silent device must still be able to grade answers */}
}
let decoding=false;
function play(source,start,vol,duration,fade=.036){
  const volume=context.createGain();
  volume.gain.setValueAtTime(vol,start);
  volume.gain.setValueAtTime(vol,start+duration-fade);
  volume.gain.linearRampToValueAtTime(0,start+duration);
  source.connect(volume).connect(output);
  voices.add(source);
  source.onended=()=>{voices.delete(source);source.disconnect();volume.disconnect();};
}
function cancelAudio(){
  for(const source of voices){try{source.stop();}catch{}}
  voices.clear();
}
function sample(id,when,vol,rate=1,len=.535){
  if(!sprite)return;
  const src=context.createBufferSource();
  src.buffer=sprite;
  src.playbackRate.value=rate;
  const dt=Math.min(len,.545);
  play(src,when,vol,dt/rate);
  src.start(when,id*.60+.018,dt);
}
function tone(when,f0,f1,duration,volume,type='sine'){
  const osc=context.createOscillator();
  osc.type=type;
  osc.frequency.setValueAtTime(f0,when);
  osc.frequency.exponentialRampToValueAtTime(f1,when+duration);
  play(osc,when,volume,duration,duration-.002);
  osc.start(when);osc.stop(when+duration);
}
// Base attacks, a surface resonance, and a short vocal all start on the same clock.
const materials={
 rock:[34,35,36],steel:[28,29,30],ice:[31,32,33],wood:[37,38,39],
 soft:[40,40,42],flame:[24,25],wing:[27,25,28],shell:[29,34,28]
};
let lastCry=-1,lastHit=-1;
function audible(enemy,style,success,win,combo){
  if(!sound)return;
  unlock();
  if(!context||!output)return;
  cancelAudio();
  const now=context.currentTime+.006, t=now+strike[style]/1000,heavy=style===1;
  const f=random(.92,1.07),m=enemy.material;
  sample(style===3?19:style===0?18:17,now,style===3 ? .105 : .24,f*(heavy ? .88 : 1.16),.28);
  if(!success){
    // The blow lands on the knight's breastplate. Let the vocal follow the metal.
    const cry=pick([0,1,2,3,6,7,11,12,15,16].filter(n=>n!==lastCry));lastCry=cry;
    const thud=pick([20,21,22,23].filter(n=>n!==lastHit));lastHit=thud;
    sample(thud,t,.89,heavy ? .76:f);
    sample(pick([28,29,30]),t+.006,.51,f*(heavy ? .77:1.08),.39);
    sample(pick(materials[m]),t+.03,.34,f);
    tone(t,heavy?157:218,44,heavy ? .19:.13,.35);
    tone(t+.018,925*f,554*f,.16,.074,'triangle');
    sample(cry,t+random(.045,.075),.44,random(.88,1.05),.36);
    return;
  }
  const thud=pick([20,21,22,23].filter(n=>n!==lastHit));lastHit=thud;
  sample(thud,t,.9,heavy?f*.78:f);
  const texture=pick(materials[m]);
  sample(pick([25,26,27].filter(n=>n!==texture)),t+.005,.54,random(.85,1.17));
  tone(t,heavy?176:236,heavy?48:65,.132,heavy ? .4 : .27);
  sample(texture,t+.014,m==='flame' ? .34 : .47,f*(style===2?1.22:.94),.44);
  if(m==='steel'||m==='shell')tone(t+.011,1018*f,852*f,.19,.093);
  if(m==='ice')sample(41,t+.067,.27,f*1.21);
  if(m==='soft')sample(40,t+.074,.38,f*1.65);
  if(m==='rock'||heavy)sample(36,t+.091,.24,f*.73,.32);
  const candidates=enemy.pitch<.95?[0,1,3,6,7,10,11,12,13,16]:[0,2,4,5,6,8,9,11,14,15];
  const cry=pick(candidates.filter(n=>n!==lastCry));lastCry=cry;
  sample(cry,t+random(.045,.085),.32,enemy.pitch*random(.92,1.10),.345);
  if(win){
    [523,659,784,1046].forEach((hz,i)=>tone(t+.27+i*.09,hz,hz,.27,.14,'triangle'));
  }else if(combo>0&&combo%5===0)sample(41,t+.23,.25,1.4);
}
const soundIcon=()=>`<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" fill="none">
 <path d="M3 9h4l5-5v16l-5-5H3Z" fill="currentColor"/><path d="${sound?'M16 8q4 4 0 8m3-11q7 7 0 14':'M16 9l6 6m0-6-6 6'}"/></svg>`;

// Each of the 200 pairs (species, element) occurs once. The same actor appears
// on its own island, during play, and in the set's result.
const species=[
  ['뿔비룡','flame',.88],['해파랑','soft',1.46],['바위대장','rock',.76],['가시복','soft',1.34],
  ['보물아귀','wood',.97],['눈송이왕','ice',.86],['송곳박쥐','wing',1.28],['갑옷게','shell',1.11],
  ['숲도깨비','wood',.82],['톱니로봇','steel',.83],['쌍뿔풍뎅이','shell',.93],['불새','flame',1.3],
  ['외눈마왕','flame',.74],['사막코브라','shell',1.10],['꿈버섯','soft',1.41],['유령해적','wing',1.20],
  ['거울늑대','ice',.92],['꽃이빨','wood',1.25],['수정달팽이','ice',1.08],['화산거북','rock',.78]
];
const essences=[
  ['홍련','#ffb64c','#fa5143','#942458','#ffdb58'],
  ['서리','#b4feff','#40b9ff','#414db5','#cffdff'],
  ['이끼','#d2ff76','#41cf84','#087976','#fff48c'],
  ['뇌전','#fff69b','#ffb214','#b95120','#77fbff'],
  ['황혼','#f7bcff','#bc69fb','#5625b1','#ff9ac2'],
  ['흑철','#a4bcdd','#4a6896','#2e254f','#ffce61'],
  ['산호','#ffccdb','#ff729e','#bd285d','#ffe2a8'],
  ['심해','#7ffaff','#03b7c2','#18418a','#fff8a2'],
  ['대지','#ffd590','#c68045','#77354b','#9ef89e'],
  ['달빛','#e4e0ff','#8586ff','#433895','#fece68']
];
export function opponent(s,set){
  const id=(s*50+set)*17%200,element=Math.floor(id/20);
  const type=(id%20+11*element)%20;
  const [name,material,pitch]=species[type];
  return {id,type,element,material,pitch,name:essences[element][0]+' '+name};
}
const ink='#252442',white='#fffcf5',gold='#ffca48';
const path=(d,fill,stroke=ink,w=3)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const line=(d,stroke=ink,w=3)=>path(d,'none',stroke,w);
const paint=(d,fill)=>path(d,fill,'none',0);
const oval=(x,y,rx,ry,fill,stroke='none',w=3)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const dot=(x,y,r,fill,stroke,w)=>oval(x,y,r,r,fill,stroke,w);
const group=(content,tr='',cls='')=>`<g transform="${tr}" class="${cls}">${content}</g>`;
const both=shape=>shape+group(shape,'scale(-1 1)');
const shade=(id,a,b,c)=>`<linearGradient id="${id}" x1=".25" y1="0" x2=".62" y2="1"><stop stop-color="${a}"/><stop offset=".57" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
const jewel=(x,y,color,r=8)=>group(path('M0-9 7 0 0 9-7 0Z',color,ink,2)+paint('M0-7 0 1-5 0Z',white),`translate(${x} ${y}) scale(${r/8})`);
const glint=(x,y,size)=>group(paint('M0-8 2-2 8 0 2 2 0 8-2 2-8 0-2-2Z',white),`translate(${x} ${y}) scale(${size})`);
const horn=path('M16-22Q40-31 40-51Q56-26 32-10Z','#ffd982')+paint('M24-23Q41-33 41-43Q44-27 31-19Z',white);
const wing=path('M21-4Q39-34 62-33L55-19 63-6Q50-8 49 6Q36 2 27 20Z','#663b9c')+
  path('M28 4 53-25 42-3Z','#ef7ec4',ink,2);
const feet=fill=>both(oval(20,33,15,10,fill,ink,3.5)+line('M16 41l1-5m8 5-1-5',ink,2.4));
function face(mode,element){
  let eyes;
  const iris=element===5?'#ff7e45':'#4f3567';
  if(mode===1){
    eyes=dot(0,-3,18,white,ink,3.7)+dot(-3,-3,11,iris)+dot(-4,-3,6,ink)+dot(-8,-8,4,white)+dot(2,1,2,white);
  }else if(mode===2){
    eyes=both(path('M6-3 29-13Q30 8 14 6Z','#fff475',ink,3.5)+oval(16,-1,2.4,5,ink));
  }else if(mode===3){
    eyes=both(oval(16,-3,10,13,white,ink)+oval(14,-2,6,9,ink)+dot(12,-6,2.8,white)+dot(16,1,1.7,'#78e4fb'));
  }else{
    eyes=both(path('M6-5 28-12Q32 6 17 7Q7 7 6-5Z',white)+oval(14,0,5,6.7,ink)+dot(12,-2,2,white)+line('M5-5 30-14',ink,4.8));
  }
  const grin=mode===1?group(path('M-13 20Q0 24 13 20Q0 33-13 20Z',white,ink,2.7)):
    path('M-16 13Q-1 17 15 12Q14 25 1 26Q-12 26-16 13Z','#512141',ink,2.6)+
    paint('M-8 22Q-3 17 7 23Q0 27-8 22Z','#fb7193')+both(paint('M6 15 13 14 10 20Z',white));
  return `<g class="mb-normal"><g class="mb-eyes">${eyes}</g>${grin}</g>
    <g class="mb-hurt">${both(line('m25-10-14 6 14 8',ink,5))}${oval(0,17,10,12,'#4c1b3e',ink)}${oval(0,23,6,4,'#ff7e9e')}</g>`;
}

function beast(enemy,slot){
  const {type,element,id}=enemy;
  const [,hi,mid,lo,light]=essences[element], key='mb-'+slot+'-'+id;
  const skin=`url(#${key})`, metal=`url(#${key}-m)`;
  const defs=`<defs>${shade(key,hi,mid,lo)}${shade(key+'-m',white,light,mid)}</defs>`;
  // Ten separate elemental crests, mounted on different parts of each creature.
  const crest=[
    path('M-8 1Q-13-7-5-16L-3-9Q3-14 1-25Q20-8 7 2Z','#ff6c28')+paint('M-4 1Q-5-6 2-12Q1-5 6-1Z','#ffed72'),
    both(path('M0 3-13-11-4-10 0-20Z','#73dbff',ink,2.4))+jewel(0,-5,white,6),
    both(path('M0 0Q-17-1-17-14Q-2-16 0-1Z','#76e74c',ink,2.2))+line('M0 1Q-4-13 5-19','#235c48',3),
    path('M-1 5 11-12H4L9-23H-3L-11-6H-3Z',gold,ink,2.5),
    path('M-13-7-5-2 0-19 6-3 14-8 9 4H-9Z',gold,ink,2.4)+dot(0,-2,3,'#bf48ff'),
    path('M-12 2-13-12-5-7 0-20 6-6 15-12 10 3Z',metal)+dot(0,-2,3,white),
    [0,60,120,180,240,300].map(a=>group(oval(0,-9,5.6,7.5,'#ff8faf',ink,1.8),'rotate('+a+')')).join('')+dot(0,0,6,gold,ink,2),
    path('M0-20Q21 6 0 6Q-18 6 0-20Z','#47d7ff')+oval(-4,-3,2,4,white),
    both(path('M1 2-12 1-15-11-3-7Z','#83df95',ink,2.4))+jewel(0,-8,'#ffd877',9),
    path('M6-22Q-6-11 10-6Q-10 7-12-11Q-11-21 6-22Z',gold,ink,2.4)+glint(8,-15,.58)
  ][element];
  const trim=(x,y,k=1)=>group(crest,`translate(${x} ${y}) scale(${k})`);
  const body=(d,c=skin)=>path(d,c,ink,3.7);
  const spots=both(dot(32,5,3,hi)+dot(27,10,1.6,hi));
  const eyes=(mode=0,x=-2,y=-1,z=1)=>group(face(mode,element),`translate(${x} ${y}) scale(${z})`);
  const mitt=both(oval(35,16,10,12,skin,ink)+line('M29 17l1 4m6-5v5',hi,2.6));
  const flap=item=>group(both(item),'','mb-flap');
  const ruff=both(path('M8-10 41-25 34-10 46-14 39 4 47 4 29 23 16 16Z',skin));
  let art='';
  switch(type){
    case 0: // dragon
      art=flap(wing)+feet(lo)+both(horn)+body('M-37-8Q-39-36-2-35Q32-34 35-6L46 0 34 7Q35 35 5 38Q-24 41-35 13L-45 6Z')+
        oval(-4,20,22,15,metal)+line('M-19 29Q-4 33 12 28',lo,2.3)+
        both(path('M17-23 38-29 32-14Z',mid,ink,2.5))+mitt+trim(-2,-28)+spots+eyes(0,-4,-2,.99);
      break;
    case 1: // jelly, separate tentacles
      art=group([-29,-14,1,16,29].map((x,i)=>group(path(`M-7 8q-7 17 1 ${25+i%2*7}t14-6Q3 24 9 9Z`,skin),`translate(${x} 0)`)).join(''),'','mb-flap')+
        body('M-45 7Q-42-35-7-36Q33-39 46 5Q51 18 34 14Q23 23 11 14Q0 23-10 15Q-29 22-34 12Q-53 17-45 7Z')+
        trim(3,-32)+oval(-20,-23,10,4,'#fff9')+spots+eyes(3,-3,-6,.85);
      break;
    case 2: // crag golem
      art=both(path('M16 19H34L42 36 36 42H13Z',lo))+body('M-37-15-24-34 8-38 31-28 36 4 22 30-21 32-37 10Z')+
        both(body('M33-17 49-11 57 13 46 29 29 27 26 7Z')+path('M33-17 49-11 42 0 26 7Z',hi,ink,2)+line('M49 5l-5 6 5 8',ink,2))+
        paint('M-31-20-22-31 7-35 19-27-18-24Z',hi)+line('M-17-31-19-21-10-18l-3 5',lo,3)+trim(2,-31)+eyes(2,-2,0,.91);
      break;
    case 3: // balloon fish
      art=path('M25 0 58-27 53 1 61 20 25 11Z',metal)+
        [-145,-105,-65,-22,21,66,113,152].map(a=>group(path('M-10-31 0-50 9-31',light),`rotate(${a})`)).join('')+
        oval(-3,0,42,37,skin,ink,4)+oval(-6,18,30,16,metal)+
        group(path('M24 9Q55-3 44 21Q36 27 24 9Z',mid),'','mb-flap')+trim(-4,-31)+spots+eyes(3,-10,-4,.96);
      break;
    case 4: // toothy treasure chest
      art=feet(ink)+body('M-40-6 37-6 34 35-35 35Z',skin)+
        both(path('M28-3H37V35H27Z',gold))+line('M-34 24H35',lo,3)+
        path('M-43-7-39-27Q-34-37-17-36H21Q35-34 37-26L43-5Z',skin)+
        path('M-43-9H43V0H-43Z',gold)+both(path('M27-35H35L39-9H30Z',gold,ink,2.5))+
        path('M-34 1H34L26 18H-29Z','#381930')+
        [-26,-15,-4,7,18].map(x=>group(paint('M-3 1H7L2 11Z',white),`translate(${x} 0)`)).join('')+
        jewel(0,29,gold,8)+trim(1,-34)+eyes(2,0,-16,.92);
      break;
    case 5: // yeti
      art=feet(lo)+both(horn)+body('M-43-13-31-10-37-29-14-25-17-39 1-31 15-42 19-29 37-33 34-15 45-16 39-2 46 13 33 13 31 32 17 27 5 39-7 31-22 38-28 24-44 28-38 10-47 1Z',metal)+
        oval(-1,-1,30,22,skin,ink)+mitt+both(path('M14 9Q18-3 26-8Q28 11 22 18Z',white,ink,2.4))+trim(-4,-29)+eyes(0,-3,-4,.81);
      break;
    case 6: // bat
      art=flap(path('M16-7Q32-39 63-35L55-23Q40-13 59 7Q40-1 40 18Q30 11 22 30Z',skin)+line('M26 8 52-28 44-7',lo,2.8))+
        both(body('M7-19 29-45Q40-30 27-5Z')+paint('M17-18 28-35 27-16Z','#ff92ad'))+
        body('M-32 1Q-31-28-1-25Q31-28 32 0Q28 23 9 29L1 39-7 30Q-32 27-32 1Z')+
        trim(0,-21)+eyes(3,0,0,.93)+both(path('M-13 13-10 25-6 14',white,ink,1.8));
      break;
    case 7: // crab
      art=both(line('M22 17Q27 18 42 34M20 22Q33 30 31 40',ink,6))+
        both(path('M24 16Q47 10 45-8C28-11 35-32 45-32L48-21 57-35Q71-18 54-5Q54 16 36 22Z',skin))+
        body('M-36-4Q-26-20 1-19Q30-20 35-1L39 12 25 29Q0 40-24 29L-39 10Z')+
        both(oval(16,-12,13,16,metal,ink))+trim(0,-18)+eyes(3,-1,-8,.93);
      break;
    case 8: // tree spirit
      art=both(line('M25-14 39-35 37-46M36-32 50-35 52-42',ink,9)+line('M25-14 39-35 37-46M36-32 50-35 52-42','#a5643c',4))+
        both(oval(24,-27,19,14,skin,ink))+oval(0,-33,22,13,skin,ink)+
        body('M-32-23Q-4-17 30-24Q27 16 43 34L22 30 10 41 2 33-9 38-24 30-40 32Q-25 13-32-23Z','#c78242')+
        line('M18 8V24L25 32M-22-15V1L-16 8V17M3-16-1-11 3-8','#864825')+
        trim(0,-31)+eyes(1,0,1,.88);
      break;
    case 9: // mech
      art=feet(lo)+both(path('M27-12H43V13H27Z',metal)+path('M35 4H49V24H35Z',skin))+
        body('M-32-18-19-31H20L34-17V16L23 33H-22L-34 17Z')+
        path('M-29-14H27L25 8H-26Z',ink)+both(dot(22,22,4,gold,ink,2))+
        line('M-9 27H9M-8 31H8',ink,2)+trim(0,-29)+eyes(2,-2,0,.91);
      break;
    case 10: // stag beetle
      art=both(line('M30-1 48-8 46-17M24 9 49 8 54 19M20 20 41 32 42 41',ink,5))+
        oval(0,5,37,34,skin,ink,4)+line('M0 14V38',ink)+
        both(path('M10-17Q28-26 16-34L24-37 19-52Q49-39 24-12Z',metal))+
        oval(-2,-1,30,21,lo,ink)+trim(0,-24)+both(dot(17,25,5,light))+eyes(2,-2,1,.81);
      break;
    case 11: // phoenix
      art=flap(path('M24 0Q51-10 52-38Q68-23 47 4L61-1Q55 15 43 15L48 20Q37 25 23 20Z',metal))+
        body('M-33 3Q-39-20-17-27L-21-42-2-35 19-44 11-25Q33-24 32 8L21 31 9 29 0 44-9 30-21 34Z')+
        trim(-1,-28)+eyes(0,-2,0,.89)+path('M-13 11-4 5 6 13-6 24Z',gold,ink,2.6);
      break;
    case 12: // cyclops
      art=feet(lo)+ruff+both(horn)+oval(0,3,36,36,skin,ink,4)+mitt+
        both(path('M14 15 23 12 20 27Z',white,ink,2.4))+trim(1,-29)+eyes(1,-3,1,1.08);
      break;
    case 13: // cobra
      art=path('M-18 19Q-63 21-41 36T31 38Q52 37 56 19Q42 28 28 23Z',skin)+
        body('M0-37C-41-40-52-10-29 11L-14 26 14 26 33 10C49-13 38-41 0-37Z')+
        both(path('M21-20Q41-17 34-1L23 8Z',metal,ink,2.5))+
        oval(-2,14,21,23,metal,ink)+oval(-3,-3,25,20,skin,ink)+trim(-2,-31)+eyes(2,-4,-4,.8)+
        line('M-6 14-5 31-10 35M-5 30 1 33','#f33362',3);
      break;
    case 14: // mushroom
      art=feet(lo)+oval(0,12,31,26,metal,ink,4)+
        body('M-45-2C-43-24-23-39-2-39Q31-41 44-8Q53 7 34 4Q1-8-36 5Q-48 5-45-2Z')+
        oval(-20,-20,11,9,white)+oval(23,-15,8,6,light)+dot(6,-26,5,white)+trim(-2,-35)+eyes(3,-2,12,.77);
      break;
    case 15: // ghost
      art=body('M-31 0Q-35-31 1-30Q34-30 35 0L44 12 32 11Q33 20 47 29Q32 37 24 31L12 41 0 30-11 39-22 29-38 33-33 13-48 15Z')+
        path('M-36-14-44-29Q-31-38-23-30Q-3-53 19-31L43-34 37-13Q1-23-36-14Z','#3b3051')+
        line('M-37-19Q0-28 39-18',gold,3)+eyes(3,-2,0,.92)+
        path('M4-10 25-11Q26 13 12 6Q3 4 4-10Z',ink)+line('M16-9 31-16',ink,4)+trim(0,-27,.99);
      break;
    case 16: // wolf
      art=feet(lo)+ruff+both(body('M5-26 33-48 30-9Z')+paint('M17-25 30-40 26-18Z','#ffaeaf'))+
        body('M-34-13-20-27 20-28 35-9 32 13 18 29 0 37-19 30-32 13Z')+
        path('M-25 13-12 3 0 9 10 4 24 12 0 35Z',metal,lo,2)+trim(0,-23)+eyes(0,-2,-1,.92)+
        path('M-9 8 5 8-3 14Z',ink,ink,1.7);
      break;
    case 17: // man-eating flower
      art=both(path('M1 38Q-8 10-41 26Q-28 45-1 37Z','#73ce48'))+line('M0 7V34',ink,10)+line('M0 8V34','#55c155',5)+
        Array.from({length:8},(_,j)=>group(oval(0,-32,14,16,j%2?mid:light,ink,2.7),`rotate(${45*j})`)).join('')+
        dot(0,-2,29,skin,ink,4)+trim(1,-32,.88)+eyes(2,-2,-1,.95);
      break;
    case 18: // crystal snail
      art=oval(19,4,34,33,metal,ink,4)+line('M12-19Q42-24 43 4T15 23Q2 14 14 4Q31-5 32 12Q31 17 25 14',lo,6)+
        both(jewel(34,-20,light,10))+body('M-46 0Q-44-28-19-22Q8-18 9 9L12 22Q38 27 47 33Q-44 55-46 15Z')+
        line('M-25-18-34-33M-5-19 0-37',ink,4)+dot(-34,-33,6,mid,ink)+dot(0,-37,6,mid,ink)+
        trim(22,-22)+eyes(3,-19,5,.8);
      break;
    case 19: // turtle
      art=feet(lo)+path('M36 29 55 9 51 30Z',metal)+oval(9,4,40,33,skin,ink,4)+
        [0,1,2].map(n=>group(path('M-9-20 0-43 11-18Z',metal),`translate(${n*20-10} ${n===1?-5:3})`)).join('')+
        line('M20-12 39-1 36 19 20 26 6 13Z',lo,4)+oval(-16,10,29,25,skin,ink,3.6)+
        trim(-14,-13,.83)+eyes(0,-18,9,.79);
  }
  return defs+group(art,'','mb-creature');
}
export function islandBeast(s,set){
  return group(beast(opponent(s,set),'map'),'translate(0 -26) scale(.58)','mb-mini');
}

// A short illustrated arena, with a separate foreground and a fixed HUD.
const biomes=[
  ['#ff9169','#ffe69d','#bd5566','#75395f','#ffbe65'],
  ['#61cafa','#e8feff','#63a3e3','#4b61a4','#e8feff'],
  ['#6bd8db','#fdffba','#44ae85','#166565','#bdf472'],
  ['#7674d5','#ffcfaa','#816292','#464178','#fada86'],
  ['#a677e9','#ffe1ec','#98589f','#513779','#ffa8c6'],
  ['#455989','#a9b9e5','#4d6292','#343559','#9ab4d3'],
  ['#ff93bf','#fff8c9','#ed85a3','#983f78','#ffecb3'],
  ['#078cb7','#88f3ed','#218eb6','#1e4b89','#7de2e4'],
  ['#ffb85c','#fff4b5','#d77d4c','#9d4a43','#ffd074'],
  ['#434792','#dba4f4','#695493','#343464','#a4afe8']
];
function scenery({id,element:e}){
  const [sky,haze,far,near,grass]=biomes[e], sun=90+id*73%191;
  const pine=paint('M-15 1-6-15H-11L-4-29H-8L1-47 9-29H6L13-15H8L17 1Z',near);
  const tower=paint('M-11 0V-26H-13V-33H-8V-29H-3V-33H3V-29H8V-33H13V-26H11V0Z',near)+
    line('M-4-21v5m8-5v5',haze,2.8);
  const coral=line('M0 2v-34M0-12q-14 2-12-13M0-7q12 0 11-11',near,6);
  const peak=paint('M-26 2-18-25-9-26-6-43 4-46 7-19 14-24 21 2Z',near);
  const prop=[peak,pine,pine,tower,tower,tower,coral,coral,peak,pine][e];
  const details=Array.from({length:18},(_,i)=>{
    const x=(id*11+i*83)%390,y=(id*37+i*63)%73;
    return (e===7?dot(x,y,i%5+1,'none','#ffffff80',.9):i%3?dot(x,y,1.3,'#fff9'):glint(x,y,.48))+
      line(`M${x} ${91+i*11%25}h${3+i%8}`,i%2?'#ffffff9e':'#3219522a',2);
  }).join('');
  const props=[3,27,109,137,217,247,334,370,387].map((x,i)=>
    group(prop,`translate(${x} 88) scale(${.32+((id+3*i)%7)*.11})`)).join('');
  return `<defs>${shade('mb-sky',sky,haze,haze)}${shade('mb-ground',grass,grass,far)}</defs>`+
    paint('M-12-12H392V92H-12Z','url(#mb-sky)')+
    dot(sun,46,35,'#fff4')+dot(sun,46,23,'#fff9ce')+
    paint('M-6 37h27q6-11 15-7 13-20 27 0 13-2 14 7h39Q62 43-6 37M231 21h41q9-9 17-7 10-13 20-1 12-1 14 6h70v5H231Z','#fffb')+
    group(paint('M-21 48 12 61 43 39 62 63 89 50 151 70 179 42 201 54 228 37 276 66 333 35 405 75V90H-21Z',far),'','mb-far')+
    paint('M-4 86Q60 47 142 75T270 62Q300 50 390 71V96H-4Z',far)+
    props+paint('M-10 78Q72 70 122 82T251 80T391 77V99H-10Z',near)+
    paint('M-12 89Q60 83 158 87T392 86V128H-12Z','url(#mb-ground)')+
    line('M-8 89Q60 83 158 87T390 86','#fff9',2)+details+
    oval(66,100,43,6,'#3115463d')+oval(302,101,53,7,'#3115463d');
}
const arms=[
  path('M-7-9-7-51 0-65 8-50 7-9Z','#83dafa')+paint('M-5-10-5-50 0-60 0-10Z',white),
  path('M-6 2-6-40H5V2Z','#a25737')+path('M-21-33-20-54-12-58H13L21-54 21-33 14-29H-14Z','#677798')+line('M-14-51V-36M14-51V-36',white,4)+jewel(0,-44,gold),
  path('M-3 4-3-57H3V4Z',gold)+path('M0-78 10-54 0-44-10-54Z','#39d8ed')+line('M0-53V-66',white,3),
  line('M0 3V-37',ink,10)+line('M0 3V-37',gold,5)+path('M-13-50Q-21-24 0-24T14-50Q0-24-13-50Z',gold)+dot(0,-44,10,'#bb70ff',ink)+dot(-3,-47,4,white)
];
function knight(style){
  const steel='url(#mb-steel)';
  const blade=arms[style]+path('M-13-14-7-10 0-13 8-10 13-14 12-5H-12Z',gold)+dot(0,1,8,steel,ink);
  return `<defs>${shade('mb-steel',white,'#bbdefb','#6576bd')}</defs>`+
    group(path('M-8 5Q-25 6-61 30L-47 31-52 38Q-22 39-5 24Z','#dc3256')+line('M-38 28-19 17','#ff8c66',4),'','mb-cloak')+
    both(path('M6 22H19L23 34Q32 36 30 44H5Z','#526799')+line('M11 31H21',gold,4))+
    path('M-18 3H17L20 22Q4 39-19 21Z',steel)+line('M-13 21H14',ink,6)+jewel(3,20,gold,6)+
    group(path('M1-25Q-7-66-48-44L-54-32-43-34-48-20Q-26-38 1-25Z','#e52e54')+line('M-11-40Q-29-49-42-39','#ff8c69',4),'','mb-plume')+
    path('M-8-25-9-37 5-37 6-25Z',gold)+
    path('M-32-4Q-30-36 1-34Q28-34 31-7L29 10Q-2 25-31 9Z',steel,ink,3.7)+
    path('M-13-12Q1-16 31-13L30 4Q8 12-11 4Z','#222744')+
    group(line('M2-7v6m19-7v6','#69fdff',5),'','mb-visor')+group(line('M0-8l6 4-6 4m25-8-6 4 6 4','#ffeb8f',3),'','mb-wince')+line('M-26-17Q-21-27-12-27',white,5)+
    path('M-17-16-3-19 9-15 16-20 33-16 31-10 15-12 10-8 4-11-16-9Z',gold)+
    dot(-20,-5,8,gold,ink)+dot(-20,-5,3,'#ac5636')+
    path('M-38 13-24 7-8 12-10 28-24 39-37 29Z',gold)+
    path('M-33 16-24 13-13 16-14 26-24 33-33 26Z','#2772db',ink,1.7)+jewel(-24,22,white,6)+
    group(group(group(blade,'rotate(28)'),'','mb-arm'),'translate(27 20)');
}
const strike=[230,310,200,285];
const colors=['#ffaf23','#fb4c32','#03dbfa','#ac62ff'];
function impact(style,hit){
  const color=hit?colors[style]:['#f13060','#ff4821','#a03cfd','#f835a5'][style];
  const shards=Array.from({length:11},(_,i)=>group(i%3===1?
    path('M0-7Q9 4 0 5Q-8 4 0-7Z','#f6344c',white,1.4):
    paint('M0-10 3 0 0 10-3 0Z',i%3?color:white),'','mb-shard')).join('');
  const burst=path('M-12-12-40-38-8-23 2-48 10-20 43-33 21-6 48 1 20 11 29 38 5 22-7 47-13 15-41 33-23 6-62-4Z',color,white,3)+
    paint('M-9-6-18-22 1-11 14-24 10-5 26 0 11 6 15 25 0 11-15 30-9 5-31 1Z',white);
  const slash=[
    'M-88-51Q-18-67 29 34Q-29-40-88-51Z',
    'M-47-72Q6-47 0 40Q-8-25-47-72Z',
    'M-105 33-1-18 26-20-5-5Z',
    'M-99-5-6-14 10 0-3 12Z'
  ][style];
  const claws=[-14,0,14].map(x=>group(path('M-53-32Q8-10 24 27Q-3 0-53-32Z',white,color,2),`translate(${x} 0)`)).join('');
  return group(group(!hit&&style===0?claws:path(slash,white,color,3),'','mb-swipe')+
    group(burst,'','mb-burst')+shards,hit?'translate(278 65)':'translate(92 65) scale(-1 1)','mb-fx');
}

const css=`
#scrParts .pe-top:has(.mb-stage){background:white}
#scrParts .mb-stage{position:relative;isolation:isolate;max-width:532px;width:calc(100% - 28px);margin:0 auto 10px;overflow:hidden;border-radius:18px;box-shadow:0 2px 5px #12224018;background:#daeafc}
#scrParts .mb-field{display:block;width:100%;height:auto;overflow:visible}
#scrParts .mb-info{position:absolute;top:8%;left:32%;width:36%;display:grid;gap:3px;padding:5px 7px 6px;background:#191d3ced;border-radius:12px;color:white;box-shadow:inset 0 1px #ffffff48,0 2px 4px #15103738;border:1px solid #ffffff85;text-align:center;letter-spacing:0;line-height:1.16;pointer-events:none}
#scrParts .mb-info strong{font-weight:900;font-size:clamp(12px,3.55vw,16px);white-space:nowrap}
#scrParts .mb-gauge{position:relative;height:clamp(13px,3.6vw,17px);background:#070b22;border-radius:10px;overflow:hidden;box-shadow:0 1px #ffffff40}
#scrParts .mb-gauge i{position:absolute;inset:0;background:linear-gradient(#ff989b,#fb3156 50%,#de1938);transform-origin:left;border-radius:inherit}
#scrParts .mb-gauge b{position:absolute;inset:0;display:grid;place-items:center;font-size:clamp(10px,2.8vw,12px);color:white;text-shadow:0 1px 2px #330018,0 0 3px #50021e;font-variant-numeric:tabular-nums}
#scrParts button.mb-audio{position:absolute;top:0;right:0;width:42px;min-height:42px;color:white;background:transparent;display:grid;place-items:center}
#scrParts button.mb-audio svg{width:29px;height:29px;padding:6px;background:#191d3cca;box-shadow:inset 0 0 0 1px #fff7;border-radius:100%}
#scrParts .mb-creature{stroke-linejoin:round;stroke-linecap:round}
#scrParts .mb-far{opacity:.55}
#scrParts .mb-hurt,#scrParts .mb-fx,#scrParts .mb-wince{opacity:0}
#scrParts .mb-stage .mb-info{top:5%}
#scrParts .mb-info .mb-life{background:linear-gradient(#62f6eb,#00adba 55%,#017394)}
#scrParts .mb-stage.mb-counter .mb-word{left:14%;top:19%;color:#fff8b4;transform:rotate(9deg)}
#scrParts .mb-stage.mb-fallen .mb-dash{transform:translateY(12px) rotate(-15deg) scale(.95,.8);filter:grayscale(.6)}
#scrParts .mb-fallen .mb-visor{opacity:0}
#scrParts .mb-fallen .mb-wince{opacity:1}
#scrParts .mb-word{position:absolute;left:66%;top:25%;font-size:clamp(19px,6vw,28px);font-weight:1000;color:#fff;-webkit-text-stroke:4px #36203d;paint-order:stroke fill;line-height:1;pointer-events:none;transform:rotate(-9deg);opacity:0;filter:drop-shadow(0 2px 0 #42224780)}
#scrParts .mb-stage.mb-won .mb-enemy{opacity:0}
#scrParts .mb-stage.mb-won .mb-info{background:#433280}
#scrParts .mb-gauge .mb-prev{opacity:0}
#scrParts .mb-trophy{opacity:0}
#scrParts .mb-won .mb-trophy{opacity:1}
#scrParts .mb-result{padding-top:12px}
#scrParts .mb-result+.pe-wrap{padding-top:4px}
@media(prefers-reduced-motion:no-preference){
 #scrParts .mb-enemy .mb-creature{animation:mb-hover 1.82s ease-in-out infinite}
 #scrParts .mb-flap{animation:mb-wing 1.25s ease-in-out alternate infinite}
 #scrParts .mb-cloak,#scrParts .mb-plume{animation:mb-wind 1.32s ease-in-out alternate infinite}
 #scrParts .mb-eyes{animation:mb-blink 4.5s linear infinite}
}
@keyframes mb-hover{50%{transform:translateY(-3px) scale(.99,1.025)}}
@keyframes mb-wing{to{transform:scale(.975,.82)}}
@keyframes mb-wind{to{transform:skewY(6deg)}}
@keyframes mb-blink{90%,96%{transform:scaleY(1)}93%{transform:scaleY(.04)}}
@media(max-height:600px){
 #scrParts .mb-stage{max-width:302px;margin-bottom:5px}
 #scrParts .mb-info{top:4%;left:31%;width:38%;gap:1px;padding:3px 4px}
 #scrParts .mb-info strong{font-size:12px}
 #scrParts .mb-gauge{height:13px}
 #scrParts .mb-gauge b{font-size:10px}
}
@media(max-height:420px){
 #scrParts .mb-stage{max-width:248px}
 #scrParts .mb-info strong{font-size:11px}
 #scrParts .mb-info{left:30%;width:40%}
 #scrParts .pe-top:has(.mb-stage) .pe-head{padding-block:2px}
}
`;
function reduced(){
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
// All distances are in the same 380 x 118 coordinate space, even on a foldable.
function animate(stage,enemy,style,hit,win,hp){
  const delay=strike[style],heavy=style===1,still=reduced();
  const fx=(target,frames,duration,start=delay,easing='ease-out',fill='backwards')=>{
    const node=typeof target==='string'?stage.querySelector(target):target;
    node?.animate?.(frames,{duration,delay:start,easing,fill});
  };
  const pop=(target,transforms,dur,start)=>fx(target,{transform:transforms},dur,start);
  const word=stage.querySelector('.mb-word');
  fx(word,{opacity:[0,1,1,1,0],transform:still?[]:['translateY(12px)','translateY(-14px)']},720);
  const target=hit?'.mb-foe ':'.mb-self ';
  const life=hit?hp:Number(stage.dataset.life);
  {
    fx(target+'i',{transform:[`scaleX(${(life+5)/100})`,`scaleX(${life/100})`]},still?1:440);
    fx(target+'.mb-prev',{opacity:[1,1]},delay,0);
    fx(target+'.mb-current',{opacity:[0,0]},delay,0);
  }
  if(still)return;
  const rest='translate(0,0)',poses=[
    ['translate(-8px,0) rotate(-12deg)','translate(75px,-12px)','translate(165px,0) rotate(10deg)'],
    ['translate(-8px,-9px) rotate(-18deg)','translate(90px,-31px)','translate(161px,1px) rotate(13deg)'],
    ['translate(-9px,2px) rotate(4deg)','translate(26px,1px)','translate(143px,-1px) rotate(7deg)'],
    ['translate(-7px,1px) rotate(-11deg)','translate(4px,0)','translate(-6px,1px) rotate(-5deg)']
  ][style];
  const end=poses[2],recovery=heavy?470:370;
  if(style!==3){
    // Clear the flight path, then bring back both gauges as the hit registers.
    fx('.mb-info',{transform:[rest,'translateY(-110%)','translateY(-110%)',rest],offset:[0,.18,.57,1]},delay+recovery,0,'ease-in-out');
  }
  if(hit){
    fx('.mb-dash',{transform:[rest,...poses],offset:[0,.32,.63,1]},delay,0,'ease-in');
    fx('.mb-dash',{transform:[end,end,'translate(94px,-12px)',rest]},recovery,delay,'ease-in-out','none');
    pop('.mb-arm',['rotate(0)','rotate(-84deg)',`rotate(${[63,48,42,45][style]}deg)`],delay,0);
    fx('.mb-arm',{transform:[`rotate(${[63,48,42,45][style]}deg)`,'rotate(0)']},recovery-100,delay+100,'ease-out','none');
    if(style===3)fx('.mb-bolt',{transform:['translate(130px,73px)','translate(278px,65px)'],opacity:[0,1,1]},delay-86,86,'ease-in');
  }else{
    const charge=[
      'translate(-190px,3px) rotate(-19deg)',
      'translate(-214px,3px) scale(1.12,.88)',
      'translate(-180px,-4px) rotate(18deg)',
      'translate(9px,0) rotate(7deg)'
    ][style];
    const mid=heavy?'translate(-100px,-31px)':style===3?'translate(-13px,0) scale(1.1)':'translate(-80px,0)';
    fx('.mb-enemy',{transform:[rest,'translate(10px,1px) scale(.94,1.06)',mid,charge,charge,'translate(-28px,-7px)',rest],
      offset:[0,.12,.24,delay/(delay+recovery),(delay+67)/(delay+recovery),.83,1]},delay+recovery,0,'linear');
    if(style===3)fx('.mb-bolt',{transform:['translate(263px,65px)','translate(88px,63px)'],opacity:[0,1,1]},delay-75,75,'ease-in');
    const recoil=['translate(-18px,0) rotate(-23deg)','translate(-11px,13px) scale(1.1,.67)','translate(-14px,-16px) rotate(-17deg)','translate(-19px,6px) rotate(-12deg) scale(.81)'][style];
    pop('.mb-dash',[rest,recoil,recoil,'translate(4px,2px) rotate(7deg)',rest],465);
    pop('.mb-arm',['rotate(0)','rotate(45deg)','rotate(-12deg)','rotate(0)'],390);
    fx('.mb-visor',{opacity:[0,0,0,1]},530);
    fx('.mb-wince',{opacity:[1,1,1,0]},530);
    fx('.mb-dash',{filter:['brightness(2) sepia(1)','brightness(1)']},200);
  }
  fx('.mb-fx',{opacity:[1,1,1,1,0]},530);
  fx('.mb-swipe',{opacity:[1,1,0],transform:['scale(.6)','scale(1.22)']},175);
  fx('.mb-burst',{opacity:[1,1,0],transform:['scale(.45)','scale(1.18)','scale(.98)']},hit?206:323);
  stage.querySelectorAll('.mb-shard').forEach((node,i)=>{
    const angle=(i+.5)*Math.PI*2/11,x=Math.cos(angle)*random(32,78),y=Math.sin(angle)*random(27,48);
    const points=[0,.25,.5,.75,1].map(t=>`translate(${x*t}px,${y*t+48*t*t-27*t}px) rotate(${90+i*33+66*t}deg) scale(${1.05-.88*t})`);
    fx(node,{transform:points},random(320,470),delay,'linear');
  });
  const weight=heavy?6:style===3?2:4;
  pop('.mb-field',[rest,`translate(${-weight}px,${weight}px)`,`translate(${weight}px,-2px)`,'translate(-2px,1px)',rest],heavy?255:145);
  if(!hit)return;
  const soft=enemy.material==='soft',solid=['rock','steel','shell'].includes(enemy.material);
  const offset=solid?9:soft?16:20;
  const flinch=[
    `translate(${offset}px,-4px) rotate(17deg) scale(.86,1.02)`,
    `translate(${offset/2}px,13px) scale(1.15,.65)`,
    `translate(${offset}px,-13px) rotate(13deg)`,
    `translate(${offset}px,0) rotate(-11deg) scale(.83)`
  ][style];
  pop('.mb-enemy',[rest,flinch,flinch,soft?'translate(-5px,-6px) scale(.75,1.22)':'translate(-4px,2px) rotate(-7deg)',rest],solid?338:480);
  fx('.mb-normal',{opacity:[0,0,0,1]},485);
  fx('.mb-hurt',{opacity:[1,1,1,0]},485);
  fx('.mb-creature',{filter:['brightness(2.3)','brightness(1)']},185);
  if(win){
    fx('.mb-enemy',{opacity:[1,1,0]},360,delay+270);
    fx('.mb-trophy',{opacity:[0,1,1],transform:['scale(.1)','scale(1.12)','scale(1)']},444,delay+490);
  }
}
const cup=both(path('M20-20H36Q38 4 16 7Z',gold,ink,4))+
  path('M-23-26H23Q23 3 6 10V19H16L22 27H-22L-16 19H-6V10Q-22 4-23-26Z',gold,ink,4)+
  line('M-18-20H17',white,4)+jewel(0,-6,'#ff4878',10)+glint(-34,-30,1.1)+glint(35,10,.8);

export function createBattle(el){
  const sheet=document.createElement('style');
  sheet.textContent=css;
  document.head.append(sheet);
  let buzz=0;
  function stop(){
    clearTimeout(buzz);
    cancelAudio();
  }
  el.addEventListener('click',e=>{
    const button=e.target.closest('.mb-audio');
    if(!button)return;
    sound=!sound;
    if(sound)unlock();else stop();
    try{localStorage.setItem(prefs,sound?'on':'off');}catch{}
    button.setAttribute('aria-pressed',String(sound));
    button.innerHTML=soundIcon();
  });
  function html(s,set,qs,answers,result=''){
    warm();
    const enemy=opponent(s,set);
    const score=qs.filter((q,i)=>answers[i]===q.a).length;
    const hp=100-score*5,hit=result==='hit',win=hp===0;
    // One attack per newly saved answer. Rendering a review never replays damage.
    const count=answers.filter(Number.isInteger).length;
    const life=100-(count-score)*5;
    const counter=result==='counter';
    const gauge=(own,value,damaged)=>`<div class="mb-gauge ${own?'mb-self':'mb-foe'}" role="progressbar" aria-label="${own?'내':enemy.name} 체력" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}">
        <i class="${own?'mb-life':''}" style="transform:scaleX(${value/100})"></i>
        <b class="mb-current">${own?'내':'적'} HP ${value} / 100</b>
        ${damaged?`<b aria-hidden="true" class="mb-prev">${own?'내':'적'} HP ${value+5} / 100</b>`:''}
      </div>`;
    const style=(enemy.id+Math.max(0,count-(result?1:0)))%4;
    return `<div class="mb-stage${win?' mb-won':''}${counter?' mb-counter':''}${life===0?' mb-fallen':''}" data-life="${life}" data-hp="${hp}" data-boss="${enemy.id}" data-style="${style}">
      <svg class="mb-field" viewBox="0 0 380 118" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
        ${scenery(enemy)}
        ${group(group(knight(style),'','mb-dash'),'translate(66 64) scale(.82)')}
        ${group(group(beast(enemy,'arena'),'','mb-enemy')+group(cup,'','mb-trophy'),'translate(302 64) scale(.85)')}
        ${style===3?'<g class="mb-bolt" opacity="0">'+dot(0,0,17,'#b27aff99')+dot(0,0,9,white,counter?essences[enemy.element][2]:'#9743fd',4)+'</g>':''}
        ${result?impact(style,hit):''}
      </svg>
      <div class="mb-info"><strong>${win?'몬스터 격파!':enemy.name}</strong>
        ${gauge(false,hp,hit)}${gauge(true,life,counter)}
      </div>
      ${result?`<span class="mb-word" aria-hidden="true">−5</span>`:''}
      <button type="button" class="mb-audio" aria-label="전투 효과음" aria-pressed="${sound}">${soundIcon()}</button>
    </div>`;
  }
  function feedback(s,set,hit,answers,qs){
    const stage=el.querySelector('.mb-stage'),enemy=opponent(s,set);
    const style=Number(stage.dataset.style),hp=Number(stage.dataset.hp);
    let combo=0;
    for(let i=answers.filter(Number.isInteger).length-1;i>=0&&answers[i]===qs[i].a;i--)combo++;
    try{audible(enemy,style,hit,hp===0,combo);}catch{cancelAudio();}
    if(stage.animate)animate(stage,enemy,style,hit,hp===0,hp);
    if(sound&&!reduced()&&navigator.vibrate){
      buzz=setTimeout(()=>{if(stage.isConnected)navigator.vibrate(hit?[14,28,10,18][style]:[22,28,12]);},strike[style]);
    }
    const panel=el.querySelector('.pe-analysis');
    panel.style.scrollMarginTop=(el.querySelector('.pe-top').offsetHeight+10)+'px';
    panel.scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'});
  }
  return {html,start:unlock,stop,feedback};
}
