// Evidence checklist plus real offline inventory audit. Not a production authorization or signature.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {auditArchive} from './archive-audit.mjs';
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
export function evaluatePilot(backup,evidence){const e=JSON.parse(readFileSync(evidence,'utf8'));const digest=()=>createHash('sha256').update(readFileSync(join(backup,'manifest.json'))).digest('hex');const before=digest(),audit=auditArchive(backup);if(before!==digest())throw Error('Backup manifest changed during audit.');return assessEvidence(e,audit,before);}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{if(process.argv.length!==4)throw Error('Usage: npm run acceptance:gate -- <verified-backup> <private-evidence-json>');const r=evaluatePilot(resolve(process.argv[2]),resolve(process.argv[3]));console.log(JSON.stringify(r,null,2));if(r.blockers.length)process.exitCode=2;}catch(e){console.error(e.message);process.exitCode=1;}}
