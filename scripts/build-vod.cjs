// Add the exact frames used by mock exam lessons to a staging copy of dist.
// The first round's original recordings are already single-question files.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

if (!process.argv[2]) throw Error('Expected a Pages staging directory');
const dir = path.resolve(process.argv[2]);
const target = path.join(dir, 'speech-v1');
fs.mkdirSync(target);
const read = name => fs.readFileSync(path.join(dir, name), 'utf8');
const app = vm.createContext({});
app.window = app;
const html = read('index.html');
const source = html.slice(html.indexOf('var VOD_TEXT ='), html.indexOf('/* ================= 🎬 영상 설명'));
assert(source.startsWith('var VOD_TEXT') && source.includes('var VOD_SCENES'));
vm.runInContext(source, app);
for (const name of ['vod-art.js','vod-study.js','vod-scenes.js','vod-bank.js','vod-1.js']) {
  vm.runInContext(read(name), app, {filename:name});
}
const files = new Map(), saved = new Set();
let total = 0, old = 0, lessons = 0;
const track = file => {
  if (!files.has(file)) files.set(file, fs.readFileSync(path.join(dir, file)));
  return files.get(file);
};
for (let bundle = 1; bundle <= 6; bundle++) {
  for (const {round,questions} of JSON.parse(read('b'+bundle+'.json'))) {
    assert.equal(questions.length, 50);
    for (const [i,q] of questions.entries()) {
      const scene = round === 1 ? app.VOD_STUDY.first(app.VOD_SCENES['1-'+(i+1)](),i) : app.VOD_BANK(round,i,q);
      const {parts,files:paths} = scene;
      old += paths.reduce((n,f) => n + track(f).length, 0);
      let length = 0;
      for (const [index,start,count] of parts) {
        const file = paths[index];
        assert.match(file, /^\/vod-[a-z\d-]+\.mp3$/);
        const data = track(file).subarray(start*144,(start+count)*144);
        assert.equal(data.length,count*144);
        assert.equal(data[4],0);
        length += data.length;
        if (/^\/vod-m7-\d\d\.mp3$/.test(file)) {
          assert.equal(data.length,track(file).length);
          continue;
        }
        const id = path.basename(file,'.mp3')+'-'+start+'-'+count+'.mp3';
        if (!saved.has(id)) {
          fs.writeFileSync(path.join(target,id),data);
          saved.add(id);
        }
      }
      assert(Math.abs(length/6000-scene.alignment.dur)<.05);
      total += length;
      lessons++;
    }
  }
}
assert.equal(lessons,2550);
console.log({lessons, excerpts:saved.size, avgFullBytes:Math.round(old/lessons), avgClipBytes:Math.round(total/lessons)});
