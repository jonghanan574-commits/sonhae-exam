'use strict';

// Run with Node 18+ in a checkout of the site. No browser or network required.
// This checks lesson assembly and drawing callbacks, not actual browser playback.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dist = path.resolve(__dirname, '../dist');
const read = name => fs.readFileSync(path.join(dist, name), 'utf8');
const noop = () => {};
const app = vm.createContext({ addEventListener: noop, document: { addEventListener: noop, getElementById: () => null } });
app.window = app;

// Use the production board and both branches of the lesson builder. Only expose
// the private board constructor inside this test's isolated copy of the player.
const html = read('index.html');
const script = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1]).find(source => source.includes("function Board("));
assert(script, 'Missing VOD player');
const access = 'window.testBoard=(ctx,w,h)=>{wide=w>h;return Board(ctx,w,h)};';
vm.runInContext(read("vod-data1.js"), app, { filename: "vod-data1.js" });
vm.runInContext(script.replace(/function Board\s*\(/, access + '$&'), app, { filename: 'index.html' });
for (const name of ['vod-openings.js','vod-art.js', 'vod-study.js', 'vod-scenes.js', 'vod-bank.js', 'vod-1.js']) {
  vm.runInContext(read(name), app, { filename: name });
}

function makeBoard(width, height) {
  const gradient = () => ({ addColorStop: noop });
  const ctx = {
    globalAlpha: 1,
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    measureText(value) { return { width: String(value).length * 15 }; }
  };
  const methods = [
    'save restore beginPath closePath arc arcTo ellipse rect roundRect fillRect fillText',
    'strokeText moveTo lineTo stroke fill quadraticCurveTo bezierCurveTo translate scale',
    'rotate clip transform setLineDash strokeRect drawImage'
  ];
  for (const method of methods.join(' ').split(' ')) ctx[method] = noop;
  return app.testBoard(ctx, width, height);
}

const boards = [makeBoard(390, 690), makeBoard(720, 320)];
const audio = new Map();
const frameBytes = 144;
const frameSeconds = .024;
function inspectAudio(file) {
  if (audio.has(file)) return audio.get(file);
  assert.match(file, /^\/vod-[a-z\d-]+\.mp3$/);
  const bytes = fs.readFileSync(path.join(dist, file));
  assert(bytes.length > 0 && bytes.length % frameBytes === 0, file + ' is truncated');
  // 24 kHz, 48 kbps mono MPEG-2 Layer III. Keep one reservoir byte per frame.
  const reservoir = new Uint8Array(bytes.length / frameBytes);
  for (let frame = 0; frame < reservoir.length; frame++) {
    const offset = frame * frameBytes;
    if ((bytes.readUInt32BE(offset) & 0xfffffec0) >>> 0 !== 0xfff364c0) {
      throw Error(file + ' invalid MP3 header at byte ' + offset);
    }
    reservoir[frame] = bytes[offset + 4];
  }
  audio.set(file, reservoir);
  return reservoir;
}

let segmentCount = 0, sceneCount = 0, clipCount = 0;
function checkLesson(scene) {
  const { files, parts, segs, texts, alignment: { chunks, dur } } = scene;
  const sources = files.map(inspectAudio);
  let frames = 0;
  for (const [index, start, count] of parts) {
    assert([index, start, count].every(Number.isInteger), 'Non-integer MP3 slice');
    const source = sources[index];
    assert(source && start >= 0 && count > 0 && start + count <= source.length,
      'Out-of-bounds slice ' + [index, start, count]);
    assert.equal(source[start], 0, files[index] + ' clip depends on a preceding frame');
    frames += count;
    clipCount++;
  }
  assert(dur >= 60 && Math.abs(frames * frameSeconds - dur) < .05, 'Audio length mismatch');
  assert(chunks.length > 0 && segs.length === chunks.length, 'Caption count mismatch');
  assert(Math.abs(chunks.at(-1).e - dur) < .05, 'Missing final caption');
  let previousEnd = 0;
  for (const [i, segment] of segs.entries()) {
    const { s, e } = chunks[i];
    assert(s >= 0 && s >= previousEnd - .001 && s < e && e <= dur + .001,
      'Invalid time at caption ' + i);
    assert(typeof segment.cap === 'string' && segment.cap.trim(), 'Missing caption ' + i);
    assert(texts[segment.s]?.trim() && segment.d?.length, 'Missing lesson step ' + i);
    const lookup = app.VOD_ANCHOR.make(texts[segment.s], chunks[i]);
    for (const board of boards) {
      Object.assign(board, { _t0: s, _t1: e, _lookup: lookup, _cues: [], _mk: 0 });
      for (const draw of segment.d) draw(board, (s + e) / 2);
    }
    previousEnd = e;
    segmentCount++;
  }
  sceneCount++;
}

const rounds = Array.from({ length: 6 }, (_, i) => JSON.parse(read('b' + (i + 1) + '.json'))).flat();
assert.equal(rounds.length, 51);
for (const [roundIndex, { round, questions }] of rounds.entries()) {
  assert.equal(round, roundIndex + 1);
  assert.equal(questions.length, 50);
  for (const [i, q] of questions.entries()) {
    const key = round + '-' + (i + 1);
    try {
      assert.equal(q.n, i + 1);
      const scene = round === 1
        ? app.VOD_STUDY.first(app.VOD_SCENES[key](), i)
        : app.VOD_BANK(round, i, q);
      const first=app.vodOpening(round,i);
      assert.equal(first.sub,scene.sub);
      assert.equal(first.caption,scene.segs[0].cap);
      assert.equal(first.topic,app.VOD_STUDY.topicName(round,i));
      assert.equal(first.duration,Math.round(scene.alignment.dur));
      checkLesson(scene);
    } catch (error) {
      throw new Error('Lesson ' + key + ' failed', { cause: error });
    }
  }
}

console.log('PASS', { sceneCount, segmentCount, clipCount, audioFiles: audio.size, layouts: boards.length });
