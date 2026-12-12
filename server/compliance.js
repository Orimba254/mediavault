// Aggregate review indicators only: no identities, evidence references, or automatic rights decisions.
import {indexRights,rightsFor,statusFor} from '../frontend/js/services/rights-service.js';
export function complianceSnapshot(data,user,now=Date.now()){
 if(!['admin','communications-manager'].includes(user.roleId)||user.organizationId!==data['users-roles'].organizations[0].id)throw Object.assign(Error('Compliance management access required.'),{status:403});
 const index=indexRights(data),day=86400000,today=new Date(now).toISOString().slice(0,10);
 const result={asOf:new Date(now).toISOString(),assets:0,missingRights:0,metadataPending:0,expiringSoon:0,retentionDue:0,retentionUnrecorded:0,legalHolds:0,safeguardingHolds:0,disposalReviewRequested:0,invalidExpiry:0,invalidRetentionDate:0,consentStatuses:{}};
 for(const a of data.assets.assets){if(a.organizationId!==user.organizationId)continue;result.assets++;if(a.verifiedMetadata?.status!=='verified')result.metadataPending++;const r=rightsFor(a,data,index),status=statusFor(a,data,now,index);result.consentStatuses[status]=(result.consentStatuses[status]||0)+1;if(!r){result.missingRights++;continue;}
  const dates=[r.consent?.expiresAt,...(r.subjectRecords||[]).map(s=>s.expiresAt)].filter(x=>x!==null&&x!==undefined&&x!=='').map(x=>Date.parse(x));if(dates.some(x=>!Number.isFinite(x)))result.invalidExpiry++;if(status==='Approved'&&dates.some(x=>x>now&&x<=now+30*day))result.expiringSoon++;
  if(r.safeguardingFlag)result.safeguardingHolds++;const t=r.retention;if(t?.legalHold)result.legalHolds++;if(t?.disposition==='review-disposal')result.disposalReviewRequested++;
  if(!t?.reviewDate)result.retentionUnrecorded++;else if(!/^\d{4}-\d{2}-\d{2}$/.test(t.reviewDate)||!Number.isFinite(Date.parse(t.reviewDate))||new Date(t.reviewDate).toISOString().slice(0,10)!==t.reviewDate)result.invalidRetentionDate++;else if(t.reviewDate<=today)result.retentionDue++;
 }
 return result;
}
