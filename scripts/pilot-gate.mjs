// Evidence checklist plus real offline inventory audit. Not a production authorization or signature.
import {readFileSync,writeFileSync,realpathSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {auditArchive} from './archive-audit.mjs';
import {within} from '../server/tenant.js';
const version=JSON.parse(readFileSync(new URL('../package.json',import.meta.url))).version;
export const requiredGates=['windowsRegression','liveDatabase','browserAcceptance','actualRecovery','encryptedOffDeviceBackup','credentialRotation','rightsAndMetadataReview','safeguardingAndRetention','deploymentAndScanner','securityAssessment','representativeLoad','staffTraining','ipAndLicensing','institutionalAuthorization'];
export function assessEvidence(e,audit,manifestHash,{release=version,now=new Date()}={}){
 if(!e||e.format!==1||e.version!==release||!Number.isSafeInteger(e.expectedAssets)||e.expectedAssets<1||!Number.isSafeInteger(e.expectedOriginalBytes)||e.expectedOriginalBytes<1||!(/^[a-f0-9]{64}$/.test(e.backupManifestSha256||''))||!e.gates||typeof e.gates!=='object'||Array.isArray(e.gates)||Object.keys(e.gates).some(k=>!requiredGates.includes(k)))throw Error('Invalid or wrong-version evidence. Use the supplied template.');
 const blockers=[];if(e.backupManifestSha256!==manifestHash)blockers.push('backupIdentity');
 if(audit.status!=='inventory-complete'||!audit.backupVerified||!audit.sqliteIntegrity||audit.blockers.length||audit.assets!==e.expectedAssets||audit.originalsVerified!==e.expectedAssets||audit.verifiedOriginalBytes!==e.expectedOriginalBytes)blockers.push('archiveInventory');
 if(audit.originalAvailabilityMismatch!==0)blockers.push('availabilityReconciliation');
 for(const k of requiredGates){const g=e.gates[k];const date=g?.reviewedOn;const validDate=typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date&&date<=now.toISOString().slice(0,10);if(g?.status!=='passed'||!validDate||typeof g.reference!=='string'||g.reference.trim().length<3||g.reference.length>200)blockers.push(k);}
 return {status:blockers.length?'not-ready':'eligible-for-human-signoff',version:release,assets:audit.assets,verifiedOriginals:audit.originalsVerified,pendingMetadata:audit.metadataNotVerified,consentStatuses:audit.consentStatuses,blockers,note:'Backup bytes verified; other gates are operator attestations, not independently validated. This tool does not authorize deployment, approve rights or certify compliance.'};
}
function auditedBackup(backup){const digest=()=>createHash('sha256').update(readFileSync(join(backup,'manifest.json'))).digest('hex');const before=digest(),audit=auditArchive(backup);if(before!==digest())throw Error('Backup manifest changed during audit.');return {audit,hash:before};}
export function evaluatePilot(backup,evidence){const e=JSON.parse(readFileSync(evidence,'utf8'));const {audit,hash}=auditedBackup(backup);return assessEvidence(e,audit,hash);}
// Generate pending attestations only. Expected counts must come from an independent approved inventory.
export function prepareEvidence(backup,destination,expectedAssets,expectedOriginalBytes){
 if(!Number.isSafeInteger(expectedAssets)||expectedAssets<1||!Number.isSafeInteger(expectedOriginalBytes)||expectedOriginalBytes<1)throw Error('Supply positive independent expected asset and original-byte counts.');
 const root=realpathSync.native(resolve(dirname(fileURLToPath(import.meta.url)),'..')),source=realpathSync.native(backup),dest=resolve(destination),parent=realpathSync.native(dirname(dest));
 if(existsSync(dest)||within(root,parent)||within(source,parent))throw Error('Choose a new private evidence file outside source and backup directories.');
 const {audit,hash}=auditedBackup(source);
 const evidence={format:1,version,expectedAssets,expectedOriginalBytes,backupManifestSha256:hash,gates:Object.fromEntries(requiredGates.map(k=>[k,{status:'pending',reviewedOn:'',reference:''}]))};
 const result=assessEvidence(evidence,audit,hash);
 writeFileSync(dest,JSON.stringify(evidence,null,2)+'\n',{flag:'wx',mode:0o600});
 return {...result,evidenceCreated:true,note:'All attestations remain pending. Independent expected counts were supplied by the operator; no rights, deployment or security approvals were inferred. Protect this file with restricted storage and OS permissions.'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{const args=process.argv.slice(2);if(args[0]==='--prepare'&&args.length===5){const [,backup,destination,count,bytes]=args;if(!/^[1-9][0-9]*$/.test(count)||!/^[1-9][0-9]*$/.test(bytes))throw Error('Supply positive independent expected counts.');console.log(JSON.stringify(prepareEvidence(backup,destination,Number(count),Number(bytes)),null,2));}else if(args.length===2&&args[0]!=='--prepare'){const r=evaluatePilot(resolve(args[0]),resolve(args[1]));console.log(JSON.stringify(r,null,2));if(r.blockers.length)process.exitCode=2;}else throw Error('Usage: acceptance:gate -- <backup> <evidence> | acceptance:prepare -- <backup> <new-private-evidence> <expected-assets> <expected-original-bytes>');}catch(e){console.error(e.message);process.exitCode=1;}}
