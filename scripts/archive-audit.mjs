// Audit a verified offline portable backup, not the live runtime. Never print asset names or identifiers.
import {resolve,join,dirname} from 'node:path';
import {mkdtempSync,copyFileSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {verifyBackup} from './backup.mjs';
import {originalKey} from '../server/media-processing.js';
import {statusFor} from '../frontend/js/services/rights-service.js';
export function auditArchive(folder){
 folder=resolve(folder);const manifest=verifyBackup(folder),scratch=mkdtempSync(join(dirname(folder),'.mv-audit-'));let db;
 try{
  // SQLite may create WAL/shm sidecars even during read-only opening. Work only on a disposable copy.
  for(const f of manifest.files.filter(x=>['mediavault.sqlite','mediavault.sqlite-wal'].includes(x.path)))copyFileSync(join(folder,'runtime',f.path),join(scratch,f.path));
  db=new DatabaseSync(join(scratch,'mediavault.sqlite'),{readOnly:true});
  const integrity=db.prepare('PRAGMA quick_check').all().every(row=>Object.values(row)[0]==='ok');
  if(!integrity)throw Error('Snapshot database integrity check failed.');
  const state=db.prepare('SELECT payload FROM state WHERE id=1').get();if(!state)throw Error('Missing snapshot state.');
  const data=JSON.parse(state.payload),assets=data.assets.assets,rights=data.rights.records;
  const records=new Map(manifest.files.map(x=>[x.path,x])),seeds=new Set(manifest.seedFiles.map(x=>x.path));
  const r={assets:assets.length,rightsRecords:rights.length,originalsVerified:0,originalsMissing:0,originalsMismatch:0,originalAvailabilityMismatch:0,previewPresent:0,previewMissing:0,videoProxyMissing:0,rightsMissing:0,metadataNotVerified:0,consentStatuses:{},orphanOriginals:0,recordedOriginalBytes:0,verifiedOriginalBytes:0};
  const keys=new Set();for(const a of assets){
   if(typeof a.id!=='string'||!(/^[a-z0-9-]+$/.test(a.id)))throw Error('Invalid asset identity in snapshot.');
   const key='originals/'+originalKey(a);if(keys.has(key))throw Error('Duplicate original identity.');keys.add(key);
   const original=records.get(key),size=a.technicalMetadata?.sizeBytes,hash=a.technicalMetadata?.checksumSha256;
   if(Number.isSafeInteger(size)&&size>=0)r.recordedOriginalBytes+=size;
   if(!original)r.originalsMissing++;else if(original.sha256!==hash||original.bytes!==size)r.originalsMismatch++;else{r.originalsVerified++;r.verifiedOriginalBytes+=original.bytes;}
   if(Boolean(original)!==Boolean(a.storage?.originalAvailable))r.originalAvailabilityMismatch++;
   if(records.has('previews/'+a.id+'.jpg')||seeds.has('previews/'+a.id+'.jpg'))r.previewPresent++;else r.previewMissing++;
   if(a.type==='video'&&!records.has('previews/'+a.id+'.mp4'))r.videoProxyMissing++;
   const right=rights.find(x=>x.id===a.rightsRecordId&&x.organizationId===a.organizationId&&x.assetId===a.id);
   if(!right)r.rightsMissing++;
   if(a.verifiedMetadata?.status!=='verified')r.metadataNotVerified++;
   const status=statusFor(a,data).toLowerCase();r.consentStatuses[status]=(r.consentStatuses[status]||0)+1;
  }
  r.orphanOriginals=manifest.files.filter(x=>x.path.startsWith('originals/')&&!keys.has(x.path)).length;
  const blockers=['originalsMissing','originalsMismatch','previewMissing','videoProxyMissing','rightsMissing','orphanOriginals'].filter(k=>r[k]>0);
  return {status:blockers.length?'review-required':'inventory-complete',backupVerified:true,sqliteIntegrity:true,...r,blockers,note:'Inventory only; metadata and consent require human review. No live runtime inspected. Availability flag differences are advisory; on-disk checksums are authoritative. Missing originals are not recreated from previews.'};
 }finally{try{db?.close();}finally{rmSync(scratch,{recursive:true,force:true});}}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{if(process.argv.length!==3)throw Error('Usage: npm run acceptance:audit -- <verified-portable-backup>');const result=auditArchive(resolve(process.argv[2]));console.log(JSON.stringify(result,null,2));if(result.blockers.length)process.exitCode=2;}catch(e){console.error(e.message);process.exitCode=1;}}
