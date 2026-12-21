// node tests/fortune-readings.cjs — exercise the same renderers used by the app.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = name => fs.readFileSync(path.resolve(__dirname, '../dist', name), 'utf8');
const html = read('index.html');
function between(start, stop) {
  const a = html.indexOf(start), b = html.indexOf(stop, a);
  assert(a >= 0 && b > a, start);
  return html.slice(a, b);
}
const el = {sjY:{}, sjM:{}, sjD:{}, sjForm:{}, sjOut:{}};
const context = vm.createContext({
  window:{}, LKU:{}, SJ:{}, document:{querySelector:()=>null}, $:id=>el[id], esc:String, rwMark(){}
});
vm.runInContext(read('fortune-readings.js'), context);
vm.runInContext([
  between('  var SLOT_NAMES =', '  var SLOT_CLR'),
  between('var MAJOR78 =', '  function lfDateStr()'),
  between('  var SUITS78', '  var PIPS78'),
  between('  function readingParagraphs', '  function tfWireResult'),
  between('  function tfOverall()', '  function tfResult'),
  between('  function jdn', '  function sjFill'),
  between('  function pillarHTML', '  /* ---- 이벤트 연결 ---- */')
].join('\n'), context);
const {TAROT, tfReading, tfOverall, sjShow, LKU, SJ} = context;
const results = {card:[], spread:[], saju:[]};
function check(type, markup, count, label) {
  assert(!/undefined|NaN|\[object Object\]/.test(markup), label);
  const paragraphs = [...markup.matchAll(/<p( class="fortune-extra")?>(.*?)<\/p>/g)];
  const text = paragraphs.map(m=>m[2].replace(/<[^>]*>/g,''));
  assert.equal(new Set(text).size, text.length, label);
  const original = paragraphs.reduce((n,m,i)=>n+(m[1] ? 0 : text[i].length),0);
  const expanded = text.join('').length;
  assert.equal(paragraphs.filter(m=>!m[1]).length, count, label);
  assert(expanded >= 3*original, label+' '+expanded+'/'+original);
  results[type].push({original,expanded});
}
assert.equal(TAROT.length, 78);
const symbols = new Set();
for (const c of TAROT) for (const rev of [false,true]) {
  for (let s=0; s<3; s++) {
    const markup = tfReading(c,s,rev);
    check('card', markup, 1, [c.ko,s,rev].join(' '));
    symbols.add(markup.match(/<p class="fortune-extra">(.*?)<\/p>/)[1]);
  }
}
assert.equal(symbols.size, 156);
for (let i=0; i<78; i++) for (let mask=0; mask<8; mask++) {
  LKU.drawn = [0,1,2].map(s=>({card:TAROT[(i+s)%78], rev:!!(mask & (1<<s))}));
  check('spread', tfOverall(), 1, 'spread '+i+' '+mask);
}
// Exercise the complete 60-day cycle, both calendar inputs, and known/unknown birth hour.
for (let i=0; i<60; i++) for (const c of ['s','l']) for (const g of ['m','f']) for (let hour=-1;hour<12;hour++) {
  const date = new Date(2000,0,1+i);
  el.sjY.value=date.getFullYear(); el.sjM.value=date.getMonth()+1; el.sjD.value=date.getDate();
  Object.assign(SJ,{g,c,h:hour<0?'m':hour});
  sjShow();
  assert.equal(el.sjOut.innerHTML.includes('시주를 비워'), hour<0);
  check('saju', el.sjOut.innerHTML, 10, [i,c,g,hour].join(' '));
}
for (const [k,rows] of Object.entries(results)) {
  const mean = key=>rows.reduce((n,r)=>n+r[key],0)/rows.length;
  console.log(k, rows.length, 'mean',mean('original').toFixed(1), '->', mean('expanded').toFixed(1),
    'min ratio', Math.min(...rows.map(r=>r.expanded/r.original)).toFixed(3));
}
