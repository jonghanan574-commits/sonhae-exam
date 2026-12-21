// node tests/life-media.cjs /path/to/staged-pages
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const dir = path.resolve(process.argv[2]);
const ctx=vm.createContext({});
for (const file of ['part-voice.js','part-audio.js','part-lesson.js']) {
  const code=fs.readFileSync(path.join(dir,file),'utf8');
  vm.runInContext(code.replace(/^import .*$/mg,'').replace(/^export /mg,''),ctx,{filename:file});
}
const banks=[1,3,2].map(s=>require(path.join(dir,'part-'+s+'.json')).sets.flat());
const plan=require(path.join(dir,'life-v1.json'));
const checked=new Set(), fixes=new Set();
let slots=0, cases=0;
assert.equal(plan.length,51);
for(const row of plan){
  assert.equal(row.length,40);
  for(const [i,id] of row.entries()){
    const q=banks[i<20?0:i<30?1:2][id];
    slots++;
    for(const choice of [null,0,1,2,3]){
      const frames=ctx.slides(q,choice);
      assert.deepEqual([...new Set(frames.map(f=>f.phase))],[0,1,2]);
      for(const frame of frames){
        assert(frame.seconds>0 && frame.caption && frame.render());
        for(const [n,start,count] of frame.spans){
          if(n===86)fixes.add(q.ref);
          const clip=[n,start,count].join('-')+'.mp3';
          if(checked.has(clip))continue;
          for(const [folder,stride] of [['speech-p2',288],['speech-e',144]]){
            assert.equal(fs.statSync(path.join(dir,folder,clip)).size,count*stride,clip);
          }
          checked.add(clip);
        }
      }
      cases++;
    }
  }
}
assert.deepEqual([...fixes].sort((a,b)=>a-b),[249,743,937,2144,2146,2248,2547,2942,4243]);
console.log({slots,cases,clips:checked.size,corrected:fixes.size});
