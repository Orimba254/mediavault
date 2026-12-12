// Bounded, explicit live inventory checks. No rights, source hashes or metadata are rewritten.
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {lstat,realpath} from 'node:fs/promises';
import {join,resolve,dirname,relative} from 'node:path';
import {originalKey} from './media-processing.js';
import {statusFor,canReviewPreview,indexRights} from '../frontend/js/services/rights-service.js';
const limit=10;
const validId=id=>typeof id==='string'&&/^[a-z0-9-]+$/.test(id);
const fail=(message,status=400)=>Object.assign(Error(message),{status});
export function archivePage(data,user,role,page=1,filter='all'){
 if(!['admin','communications-manager'].includes(user.roleId))throw fail('Archive management access required.',403);
 if(!Number.isSafeInteger(page)||page<1||!['all','metadata','consent','unavailable'].includes(filter))throw fail('Invalid archive filters.');
 const all=data.assets.assets.filter(a=>a.organizationId===user.organizationId&&validId(a.id));
 const rightsIndex=indexRights(data),now=Date.now();
 const row=a=>({id:a.id,title:a.title,county:a.county,storedAvailable:Boolean(a.storage?.originalAvailable),metadata:a.verifiedMetadata?.status||'pending',consent:statusFor(a,data,now,rightsIndex),reviewable:canReviewPreview(a,data,role,now,rightsIndex)});
 const rows=all.map(row),filtered=rows.filter(a=>filter==='all'||filter==='metadata'&&a.metadata!=='verified'||filter==='consent'&&['Pending','Unknown'].includes(a.consent)||filter==='unavailable'&&!a.storedAvailable);
 const pages=Math.max(1,Math.ceil(filtered.length/limit));page=Math.min(page,pages);
 return {revision:data.reviewRevision,total:rows.length,metadataPending:rows.filter(a=>a.metadata!=='verified').length,consentPending:rows.filter(a=>['Pending','Unknown'].includes(a.consent)).length,storedUnavailable:rows.filter(a=>!a.storedAvailable).length,page,pages,filtered:filtered.length,rows:filtered.slice((page-1)*limit,page*limit),history:(data.archiveIntegrityHistory||[]).filter(h=>h.organizationId===user.organizationId).slice(-20).reverse()};
}
// Reject linked directory components, but allow native path aliases (drive casing, 8.3 names).
async function canonicalOriginals(folder){
 const input=resolve(folder),components=[];
 for(let p=input;;p=dirname(p)){components.push(p);if(dirname(p)===p)break;}
 for(const p of components.reverse()){const st=await lstat(p);if(!st.isDirectory()||st.isSymbolicLink())throw Error('Unsafe originals directory.');}
 return realpath(input);
}
export async function inspectOriginal(folder,a){
 if(!validId(a.id))return 'unverifiable';
 let dir,p,before;
 try{dir=await canonicalOriginals(folder);p=join(dir,originalKey(a));before=await lstat(p);if(!before.isFile()||before.isSymbolicLink()||relative(p,await realpath(p))!=='')return 'unverifiable';}catch(e){return e.code==='ENOENT'?'missing':'unverifiable';}
 const size=a.technicalMetadata?.sizeBytes,checksum=a.technicalMetadata?.checksumSha256;
 if(!Number.isSafeInteger(size)||size<0||typeof checksum!=='string'||!(/^[a-f0-9]{64}$/i.test(checksum)))return 'unverifiable';
 if(before.size!==size)return 'mismatch';
 // Bound a single request to existing supported media size; larger legacy files need offline audit.
 if(size>40*1024*1024)return 'unverifiable';
 try{const hash=createHash('sha256');let bytes=0;for await(const c of createReadStream(p)){bytes+=c.length;if(bytes>size)return 'unverifiable';hash.update(c);}const after=await lstat(p);if(relative(dir,await canonicalOriginals(folder))!==''||relative(p,await realpath(p))!==''||!after.isFile()||after.isSymbolicLink()||before.size!==after.size||before.mtimeMs!==after.mtimeMs||before.ctimeMs!==after.ctimeMs||before.ino!==after.ino)return 'unverifiable';return bytes===size&&hash.digest('hex')===checksum.toLowerCase()?'verified':'mismatch';}catch{return 'unverifiable';}
}
export function openArchiveIntegrity({store,originals,getData}){let busy=false;
 return {async check(user,role,p,current){
  if(!['admin','communications-manager'].includes(user.roleId))throw fail('Archive management access required.',403);
  if(!['scan','reconcile'].includes(p.action)||p.confirm!==true||!Array.isArray(p.ids)||!p.ids.length||p.ids.length>limit||new Set(p.ids).size!==p.ids.length||!p.ids.every(validId))throw fail('Select up to ten assets and confirm.');
  if(p.action==='reconcile'&&user.roleId!=='admin')throw fail('Administrator reconciliation required.',403);
  if(busy)throw fail('Another integrity check is running.',409);busy=true;
  try{const d=getData();if(p.revision!==d.reviewRevision)throw fail('Records changed. Reload and retry.',409);
   const assets=p.ids.map(id=>d.assets.assets.find(a=>a.id===id&&a.organizationId===user.organizationId));if(assets.some(a=>!a))throw fail('Archive item unavailable.',404);
   const rows=[];for(const a of assets)rows.push({id:a.id,status:await inspectOriginal(originals,a),storedAvailable:Boolean(a.storage?.originalAvailable)});
   const now=current();if(!now||now.id!==user.id||now.version!==user.version||now.roleId!==user.roleId)throw fail('Session changed.',403);
   const latest=getData();if(latest.reviewRevision!==d.reviewRevision)throw fail('Records changed. Reload and retry.',409);
   let changed=0;const counts={verified:0,missing:0,mismatch:0,unverifiable:0};for(const r of rows){counts[r.status]++;if(p.action==='reconcile'&&['verified','missing'].includes(r.status)){const a=latest.assets.assets.find(a=>a.id===r.id),next=r.status==='verified';if(Boolean(a.storage.originalAvailable)!==next){a.storage.originalAvailable=next;changed++;}r.storedAvailable=next;}}
   const record={at:new Date().toISOString(),actor:user.id,organizationId:user.organizationId,action:p.action,checked:rows.length,changed,...counts};
   // Every explicit operation records bounded history and an ordinary transactional audit event.
   latest.archiveIntegrityHistory=[...(latest.archiveIntegrityHistory||[]),record].slice(-100);
   const saved=store.save(latest,latest.reviewRevision,user.id,'archive-integrity-'+p.action,{...record,ids:p.ids});
   return {revision:saved.reviewRevision,rows,record};
  }finally{busy=false;}
 }};
}
