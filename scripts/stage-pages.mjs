// node scripts/stage-pages.mjs /absolute/path/to/new-staging-dir
import { cpSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
if(!process.argv[2]) throw Error('Expected a new staging directory');
const dest=resolve(process.argv[2]);
if(existsSync(dest)) throw Error('Choose a new directory to avoid stale files');
mkdirSync(dest);
cpSync(join(root,'dist'),dest,{recursive:true});
copyFileSync(join(root,'oauth','_worker.js'),join(dest,'_worker.js'));
for(const script of ['build-speech.mjs','build-vod.cjs']){
  execFileSync(process.execPath,[join(root,'scripts',script),dest],{stdio:'inherit'});
}
// Keep the older audio routes for installed clients and cached originals.
execFileSync('python3',[join(root,'scripts','master-speech.py'),dest],{
  stdio:'inherit',env:{...process.env,OPENBLAS_NUM_THREADS:'1'}
});
