// Explicit persistent-worker inference check; no archive media selected automatically.
import {mkdtempSync,writeFileSync,rmSync,statSync,realpathSync} from 'node:fs';
import {dirname,resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {configureAI,loadEnvironment} from '../server/runtime-config.js';
import {openModelWorker} from '../server/model-worker.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');loadEnvironment(root);configureAI(root);
const args=process.argv.slice(2);if(args.length&&!(args.length===2&&args[0]==='--whisper-file')){console.error('Usage: npm run ai:check -- [--whisper-file <authorized speech file>]');process.exit(1);}
const worker=openModelWorker({projectRoot:root});let failed=false;const tmp=mkdtempSync(join(tmpdir(),'mv-ai-check-'));
function vector(v){if(!Array.isArray(v)||v.length!==512||!v.every(Number.isFinite)||Math.abs(Math.sqrt(v.reduce((s,n)=>s+n*n,0))-1)>.01)throw Error('Invalid normalized vector.');}
try{
 if(process.env.MV_CLIP_CHECKPOINT){try{const p=join(tmp,'fixture.ppm'),size=256,buf=Buffer.alloc(size*size*3,255);for(let y=48;y<208;y++)for(let x=48;x<208;x++){const i=(y*size+x)*3;buf[i]=0;buf[i+1]=0;}writeFileSync(p,Buffer.concat([Buffer.from(`P6\n${size} ${size}\n255\n`),buf]));const labels=JSON.stringify(['blue square','water tank','printed sign']);vector((await worker.run('clip-image',p,labels)).vector);const first=worker.snapshot().lastMs;vector((await worker.run('clip-text','a blue square')).vector);const second=worker.snapshot().lastMs;vector((await worker.run('clip-image',p,labels)).vector);const s=worker.snapshot();if(s.workerStarts!==1||s.modelLoads!==1||s.completed!==3)throw Error('Worker reuse check failed.');console.log('PASS: OpenCLIP image and text inference; three operations, one model load.');console.log(JSON.stringify({firstImageMs:first,subsequentTextMs:second,subsequentImageMs:s.lastMs,workerStarts:s.workerStarts,modelLoads:s.modelLoads}));}catch{failed=true;console.error('FAIL: OpenCLIP persistent inference. Verify approved checkpoint, dependencies and device.');}}else console.log('SKIP: OpenCLIP checkpoint not configured.');
 if(args.length){try{if(!process.env.MV_WHISPER_MODEL_DIR)throw Error('Missing model');const path=realpathSync(args[1]);if(!statSync(path).isFile())throw Error('Not a file');const out=await worker.run('transcribe',path);if(!Array.isArray(out.segments)||!out.segments.some(s=>typeof s.text==='string'&&s.text.trim()))throw Error('No speech recognized');console.log('PASS: Whisper returned speech segments (accuracy requires manual review).');}catch{failed=true;console.error('FAIL: Whisper persistent inference. Verify model, recording, dependencies and device.');}}else console.log('SKIP: Supply --whisper-file with a non-sensitive speech recording to test Whisper.');
}finally{worker.close();rmSync(tmp,{recursive:true,force:true});}process.exitCode=failed?1:0;
