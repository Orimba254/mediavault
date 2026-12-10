// Private local intelligence operations. Edit here to extend model adapters and processing policy.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {existsSync,statSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {canReviewPreview,usageAllowed} from '../frontend/js/services/rights-service.js';
import {roleOf} from './access.js';
import {openModelWorker} from './model-worker.js';
import {searchable} from './catalog.js';
import {originalKey,available} from './media-processing.js';
const run=promisify(execFile),opts={windowsHide:true,timeout:180000,maxBuffer:2*1024*1024};
const labels=['water tank','water tap','water pipeline','solar panels','water pump','borehole','river','vegetation','grassland','dry landscape','livestock','cattle','goats','fodder crops','farm field','meeting room','group of people','building','road','tools and machinery','printed sign','trees','soil','water collection container'];
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const manager=u=>['admin','communications-manager'].includes(u?.roleId);
const hash=b=>createHash('sha256').update(b).digest('hex');
const modelKey=()=>{try{const p=resolve(process.env.MV_CLIP_CHECKPOINT||'');const s=statSync(p);return s.isFile()?hash(`${p}:${s.size}:${s.mtimeMs}`):null;}catch{return null;}};
const whisperReady=()=>{try{return !!process.env.MV_WHISPER_MODEL_DIR&&['model.bin','config.json','tokenizer.json','vocabulary.txt'].every(n=>statSync(join(process.env.MV_WHISPER_MODEL_DIR,n)).isFile());}catch{return false;}};
const vectorOk=v=>Array.isArray(v)&&v.length===512&&v.every(Number.isFinite)&&v.some(x=>x!==0);
export const cosine=(a,b)=>{if(a.length!==b.length||!a.length)return 0;let dot=0,x=0,y=0;for(let i=0;i<a.length;i++){dot+=a[i]*b[i];x+=a[i]**2;y+=b[i]**2;}return x&&y?dot/Math.sqrt(x*y):0;};
export function pixelSignature(bytes){if(bytes.length!==32*32*3)throw Error('Unexpected decoded image size.');const hist=Array(64).fill(0),grid=[];for(let i=0;i<bytes.length;i+=3){hist[(bytes[i]>>6)*16+(bytes[i+1]>>6)*4+(bytes[i+2]>>6)]++;}for(let y=0;y<8;y++)for(let x=0;x<8;x++){let s=0;for(let dy=0;dy<4;dy++)for(let dx=0;dx<4;dx++){const i=((y*4+dy)*32+x*4+dx)*3;s+=(bytes[i]*.299+bytes[i+1]*.587+bytes[i+2]*.114)/16;}grid.push(s);}const mean=grid.reduce((s,n)=>s+n,0)/64;return {hist,hash:grid.map(n=>n>=mean?'1':'0').join('')};}
export const visualScore=(a,b)=>.65*cosine(a.hist,b.hist)+.35*[...a.hash].filter((x,i)=>x===b.hash[i]).length/64;
export function captionDraft(a){if(a.verifiedMetadata?.status!=='verified')return null;return [a.title,[a.programme,a.county,a.country,a.capturedDate].filter(Boolean).join(' · '),a.description,a.credit?'Credit: '+a.credit:null].filter(Boolean).join('\n\n');}
export function openIntelligence({store,getData,storage,seed,projectRoot}){
 let busy=false;
 const worker=openModelWorker({projectRoot});
 const preview=a=>{const p=join(storage,'previews',a.id+'.jpg');return existsSync(p)?p:join(seed,'previews',a.id+'.jpg');};
 const allowed=(a,d,u)=>manager(u)&&a&&a.organizationId===u.organizationId&&canReviewPreview(a,d,roleOf(d,u));
 const source=a=>{const p=preview(a);if(!existsSync(p))throw fail('Preview unavailable.',404);return {path:p,hash:hash(readFileSync(p))};};
 const entry=(d,a)=>d.intelligenceIndex?.[a.id]||{};
 const matching=(d,a)=>{const e=entry(d,a);try{return e.previewHash===source(a).hash?e:{};}catch{return {};}};
 const indexed=(d,a,kind)=>{const e=matching(d,a);return kind==='clip'?!!modelKey()&&e.clip?.model===modelKey()&&vectorOk(e.clip.vector):!!e[kind];};
 const isImage=a=>['photo','image'].includes(a.type);
 const visible=(d,u)=>d.assets.assets.filter(a=>allowed(a,d,u));
 const python=(task,...args)=>worker.run(task,...args);
 async function capabilities(){let ocr=false;try{const {stdout}=await run(process.env.MV_TESSERACT||'tesseract',['--list-langs'],{...opts,timeout:5000});ocr=stdout.split(/\r?\n/).includes('eng');}catch{}return {visual:await available(),ocr,clipConfigured:!!modelKey(),whisperConfigured:whisperReady(),device:process.env.MV_AI_DEVICE==='cuda'?'cuda':'cpu',threads:Math.max(1,Math.min(8,Number(process.env.MV_AI_THREADS)||2)),worker:worker.snapshot()};}
 function summary(d,u){return visible(d,u).map(a=>{const e=matching(d,a);return {id:a.id,title:a.title,type:a.type,county:a.county,visual:!!e.visual,clip:!!e.clip&&e.clip.model===modelKey(),ocr:e.ocr??null,transcript:usageAllowed(a,d,roleOf(d,u),'internal')&&e.transcript?.originalHash===a.technicalMetadata.checksumSha256?e.transcript:null,caption:captionDraft(a),at:e.at??null};});}
 async function action(p,user,currentUser){if(!manager(user))throw fail('Intelligence access required.',403);if(busy)throw fail('Another intelligence operation is running. Retry after it finishes.',409);if(p.confirm!==true)throw fail('Confirm authorized local processing.');const kind=p.action;if(!['visual','ocr','clip','transcribe','semantic','hybrid','similar','forget'].includes(kind))throw fail('Unknown operation.');let d=getData(),a=d.assets.assets.find(a=>a.id===p.assetId);if(['visual','clip'].includes(kind)&&a&&!isImage(a))throw fail('Choose a photograph for image indexing.');if(!['semantic','hybrid'].includes(kind)&&!allowed(a,d,user))throw fail('Asset unavailable for intelligence processing.',403);busy=true;
 try{
  if(kind==='hybrid'){
   if(p.county!==undefined&&(typeof p.county!=='string'||p.county.length>80))throw fail('Invalid county filter.');
   if(typeof p.query!=='string'||!p.query.trim()||p.query.length>200)throw fail('Enter a query up to 200 characters.');
   const tokens=[...new Set(p.query.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[])].slice(0,30);if(!tokens.length)throw fail('Enter searchable words.');
   const key=modelKey();let vector=null,notice=key?'':'OpenCLIP not configured; metadata and authorized text only.';
   if(key){try{const out=await python('clip-text',p.query.trim());if(!vectorOk(out.vector))throw Error('Invalid model output');vector=out.vector;}catch{notice='Neural inference failed; metadata and authorized text only.';}}
   const u=currentUser();if(!manager(u)||u.id!==user.id)throw fail('Session changed.',403);d=getData();if(vector&&modelKey()!==key)throw fail('Model changed; repeat search.',409);
   const candidates=visible(d,u).filter(a=>!p.county||a.county===p.county),lex=[],neural=[];
   for(const a of candidates){const e=matching(d,a),internal=usageAllowed(a,d,roleOf(d,u),'internal');
    const metadata=searchable(a),ocr=internal?e.ocr?.text||'':'',transcript=internal&&e.transcript?.originalHash===a.technicalMetadata.checksumSha256?e.transcript.segments.map(s=>s.text).join(' '):'';
    const fields=[['metadata',metadata,3],['OCR',ocr,1],['transcript',transcript,1]];let score=0;const matches=[];
    for(const [name,text,weight] of fields){const lower=text.toLowerCase();const hits=tokens.filter(t=>lower.includes(t)).length;if(hits){score+=hits*weight/tokens.length;matches.push(name);}}
    if(score)lex.push({id:a.id,score,matches});if(vector&&isImage(a)&&e.clip?.model===key&&vectorOk(e.clip.vector))neural.push({id:a.id,hash:e.previewHash,vector:e.clip.vector});
   }
   lex.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
   const ranked=vector?(store.rankVectors?store.rankVectors(u.organizationId,key,vector,neural.map(({id,hash})=>({id,hash}))):neural.map(a=>({id:a.id,score:cosine(vector,a.vector)})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,20)):[];
   const fullText=store.rankText?store.rankText(u.organizationId,p.query.trim(),candidates.map(a=>a.id)):[];
   const rows=new Map(),add=(r,i,kind)=>{const item=rows.get(r.id)||{id:r.id,score:0,matches:[]};item.score+=1/(60+i+1);item.matches.push(...(kind==='text'?r.matches:[kind==='fulltext'?'full-text metadata':'visual similarity']));rows.set(r.id,item);};lex.slice(0,100).forEach((r,i)=>add(r,i,'text'));ranked.forEach((r,i)=>add(r,i,'vector'));fullText.forEach((r,i)=>add(r,i,'fulltext'));
   const titles=new Map(candidates.map(a=>[a.id,a.title]));return {method:vector?'Hybrid text + OpenCLIP (reciprocal rank fusion)':store.rankText?'Metadata, PostgreSQL full-text and authorized text search':'Metadata and authorized text search',notice:notice||(!ranked.length?'No compatible indexed images matched the current scope.':''),results:[...rows.values()].filter(r=>titles.has(r.id)).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,20).map(r=>({...r,title:titles.get(r.id)}))};
  }
  if(kind==='semantic'){const key=modelKey();if(!key)throw fail('Configure a local OpenCLIP checkpoint first.',503);if(p.county!==undefined&&(typeof p.county!=='string'||p.county.length>80))throw fail('Invalid county filter.');if(typeof p.query!=='string'||!p.query.trim()||p.query.length>200)throw fail('Enter a query up to 200 characters.');const {vector}=await python('clip-text',p.query.trim());if(!vectorOk(vector))throw fail('Invalid model output.');const u=currentUser();if(!manager(u)||u.id!==user.id)throw fail('Session changed.',403);d=getData();if(modelKey()!==key)throw fail('Model changed; repeat search.',409);const eligible=visible(d,u).filter(a=>isImage(a)&&(!p.county||a.county===p.county)).flatMap(a=>{const e=matching(d,a);return e.clip?.model===key&&vectorOk(e.clip.vector)?[{id:a.id,title:a.title,hash:e.previewHash,vector:e.clip.vector}]:[];});if(store.rankVectors){const titles=new Map(eligible.map(a=>[a.id,a.title]));return {results:store.rankVectors(u.organizationId,key,vector,eligible.map(({id,hash})=>({id,hash}))).map(r=>({...r,title:titles.get(r.id)})),method:'OpenCLIP / pgvector exact cosine similarity'};}return {results:eligible.map(a=>({id:a.id,title:a.title,score:cosine(vector,a.vector)})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,20),method:'OpenCLIP cosine similarity'};}
  if(kind==='similar'){const e=matching(d,a);if(!e.visual&&!e.clip)throw fail('Index this image first.');const useClip=e.clip?.model===modelKey()&&vectorOk(e.clip.vector);return {method:useClip?'OpenCLIP image embeddings':'Pixel color and luminance similarity',results:visible(d,user).filter(b=>b.id!==a.id&&isImage(b)).flatMap(b=>{const r=matching(d,b);const score=useClip&&r.clip?.model===e.clip.model&&vectorOk(r.clip.vector)?cosine(e.clip.vector,r.clip.vector):!useClip&&e.visual&&r.visual?visualScore(e.visual,r.visual):null;return score===null?[]:[{id:b.id,title:b.title,score}];}).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,20)};}
  if(kind==='forget'){delete (d.intelligenceIndex??{})[a.id];a.aiSuggestedMetadata=a.aiSuggestedMetadata.filter(s=>!s.localModel||s.verifiedAt);store.save(d,d.reviewRevision,user.id,'intelligence-forget',{assetId:a.id});return {message:'Stored analysis and unverified model suggestions removed.'};}
  const src=source(a), checksum=a.technicalMetadata.checksumSha256;let result;
  if(kind==='visual'){const {stdout}=await run(process.env.MV_FFMPEG||'ffmpeg',['-nostdin','-v','error','-threads','1','-filter_threads','1','-protocol_whitelist','file','-f','jpeg_pipe','-i',src.path,'-frames:v','1','-vf','scale=32:32','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{...opts,encoding:'buffer'});result=pixelSignature(stdout);}
  if(kind==='ocr'){if(!['eng','swa','eng+swa'].includes(p.language||'eng'))throw fail('Choose English or Swahili.');const {stdout}=await run(process.env.MV_TESSERACT||'tesseract',[src.path,'stdout','-l',p.language||'eng','--psm','11'],opts).catch(()=>{throw fail('OCR failed. Install Tesseract and the selected language data.',503);});result={text:stdout.trim().slice(0,20000),language:p.language||'eng',engine:'Tesseract'};}
  if(kind==='clip'){const key=modelKey();if(!key)throw fail('Configure a local OpenCLIP checkpoint first.',503);const out=await python('clip-image',src.path,JSON.stringify(labels));if(!vectorOk(out.vector)||!Array.isArray(out.tags))throw fail('Invalid model output.');if(modelKey()!==key)throw fail('Model changed; analysis discarded.',409);result={model:key,vector:out.vector,tags:out.tags.filter(t=>labels.includes(t.label)&&Number.isFinite(t.score)).slice(0,5)};}
  if(kind==='transcribe'){if(a.type!=='video'||!usageAllowed(a,d,roleOf(d,user),'internal'))throw fail('Approved internal video use required.',403);if(!whisperReady())throw fail('Configure a local Whisper model first.',503);const path=join(storage,'originals',originalKey(a));if(!existsSync(path)||hash(readFileSync(path))!==checksum)throw fail('Original video unavailable or checksum mismatch.',409);const out=await python('transcribe',path);if(!Array.isArray(out.segments)||out.segments.length>300||!out.segments.every(s=>typeof s.text==='string'&&s.text.length<=1000&&Number.isFinite(s.start)&&Number.isFinite(s.end)))throw fail('Invalid transcription output.');result={originalHash:checksum,language:String(out.language).slice(0,20),segments:out.segments,engine:'faster-whisper'};}
  const u=currentUser();d=getData();a=d.assets.assets.find(x=>x.id===p.assetId);if(!u||u.id!==user.id||!allowed(a,d,u)||source(a).hash!==src.hash||a.technicalMetadata.checksumSha256!==checksum||(kind==='transcribe'&&!usageAllowed(a,d,roleOf(d,u),'internal')))throw fail('Rights, source or session changed; analysis discarded.',409);
  d.intelligenceIndex??={};if(!d.intelligenceIndex[a.id]&&Object.keys(d.intelligenceIndex).length>=1000)throw fail('Local index limit reached (1,000 assets).');const e=matching(d,a);d.intelligenceIndex[a.id]={...e,previewHash:src.hash,[kind==='transcribe'?'transcript':kind]:result,at:new Date().toISOString()};
  if(kind==='clip'){for(const tag of result.tags){if(!a.aiSuggestedMetadata.some(s=>s.field==='tag'&&s.value===tag.label))a.aiSuggestedMetadata.push({id:randomUUID(),field:'tag',value:tag.label,status:'suggested',source:'OpenCLIP',localModel:true,notice:'Suggested by local OpenCLIP; awaiting human verification of location, program context and publication rights.'});}}
  store.save(d,d.reviewRevision,u.id,'intelligence-'+kind,{assetId:a.id,engine:kind});return {message:'Analysis saved. Review machine-generated information before use.'};
 }finally{busy=false;}}
 return {capabilities,summary,action,allowed,indexed,isBusy:()=>busy,close:()=>worker.close()};
}
