// After copying dist to a clean Pages staging directory, run
// node scripts/build-speech.mjs /path/to/staging
// The existing MP3 tracks stay available for mock exams and older app versions.
// Each lesson fetches just its exact MPEG frames, even on hosts ignoring Range.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {slides} from '../dist/part-lesson.js';

if(!process.argv[2])throw Error('Pass a Pages staging directory');
const dir=resolve(process.argv[2]),target=join(dir,'speech-e');
if(existsSync(target))throw Error('Use an empty speech-e output directory');
const spans=new Map();
let plans=0, shortest=Infinity, longest=0, mostBytes=0;
for(let s=0;s<4;s++){
  const sets=JSON.parse(readFileSync(join(dir,'part-'+s+'.json'))).sets;
  if(sets.length!==50||sets.some(set=>set.length!==20))throw Error('Invalid set count');
  for(const q of sets.flat()) for(let i=0;i<4;i++){
    const lesson=slides(q,i);
    let frames=0;
    for(const slide of lesson){
      let length=0;
      for(const span of slide.spans){
        if(span.length!==3||!span.every(Number.isSafeInteger)||span[1]<0||span[2]<=0)throw Error('Invalid span');
        spans.set(span.join('-'),span);
        length+=span[2];
      }
      if(Math.abs(length*.024-slide.seconds)>.001)throw Error('Invalid audio timing');
      frames+=length;
    }
    shortest=Math.min(shortest,frames*.024);
    longest=Math.max(longest,frames*.024);
    mostBytes=Math.max(mostBytes,frames*144);
    plans++;
  }
}
if(shortest<59.999)throw Error('Short lesson');
mkdirSync(target);
let last,track,bytes=0;
for(const [id,[n,start,count]] of [...spans].sort((a,b)=>a[1][0]-b[1][0])){
  if(n!==last){
    const name=n>100?'part-male-'+(n-100):'vod-s8-'+String(n).padStart(2,'0');
    track=readFileSync(join(dir,name+'.mp3'));
    last=n;
  }
  const clip=track.subarray(start*144,(start+count)*144);
  if(clip.length!==count*144)throw Error('Missing frames '+id);
  for(let k=0;k<clip.length;k+=144){
    if(clip[k]!==255||(clip[k+1]&254)!==242)throw Error('Bad frame '+id);
  }
  writeFileSync(join(target,id+'.mp3'),clip);
  bytes+=clip.length;
}
console.log({plans,shortest,longest,mostBytes,files:spans.size,bytes});
