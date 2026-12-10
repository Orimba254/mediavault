// Server-side role projection. Never send restricted records to unauthorized accounts.
import {canList,rightsFor,canReviewPreview} from '../frontend/js/services/rights-service.js';
import {mayViewWorkspace} from '../frontend/js/services/workspace-policy.js';
export function withAccounts(d,accounts){d['users-roles'].users=accounts.list().map(({id,displayName,roleId,organizationId,active})=>({id,displayName,roleId,organizationId,active}));d['users-roles'].authenticationMode='authenticated';return d;}
export const roleOf=(d,user)=>d['users-roles'].roles.find(r=>r.id===user.roleId);
export function projectFor(d,user){delete d.editorialRequests;delete d.archiveIntegrityHistory;delete d.mediaWorkflow;delete d.collaboration;delete d.intelligenceIndex;const role=roleOf(d,user),manager=['admin','communications-manager'].includes(user.roleId);d.currentUser={id:user.id,displayName:user.displayName,roleId:user.roleId,username:user.username};if(manager){for(const a of d.assets.assets)if(!canReviewPreview(a,d,role))a.aiSuggestedMetadata=[];return d;}
 const audience=['partner','donor','public'].includes(role.id)?role.id:'staff',portal=d.portals.portals.find(p=>p.audience===audience&&p.roleIds.includes(role.id));const colIds=new Set(portal?.collectionIds||[]);
 d.assets.assets=d.assets.assets.filter(a=>canList(a,d,role));const ids=new Set(d.assets.assets.map(a=>a.id));
 for(const a of d.assets.assets){a.collections=a.collections.filter(c=>colIds.has(c));a.usageLog=[];a.aiSuggestedMetadata=[];delete a.draftMetadata;delete a.technicalMetadata.checksumSha256;delete a.storage.objectKey;delete a.technicalMetadata.sourceTags;delete a.technicalMetadata.embeddedMetadata;delete a.sourceCaption;delete a.sourceDocument;}
 d.rights.records=d.rights.records.filter(r=>ids.has(r.assetId)).map(r=>({id:r.id,assetId:r.assetId,organizationId:r.organizationId,consent:{status:r.consent.status,expiresAt:[r.consent.expiresAt,...(r.subjectRecords||[]).map(s=>s.expiresAt)].filter(Boolean).sort()[0]||null,reviewedByUserId:r.consent.reviewedByUserId},externalReviewedBy:r.externalReviewedBy,permissions:r.permissions,allowedAudiences:r.allowedAudiences,safeguardingFlag:r.safeguardingFlag,embargoDate:r.embargoDate,restrictions:r.restrictions,copyrightHolder:r.copyrightHolder,license:r.license,publicationApprovalHistory:[],followUpRequired:false}));
 d.collections.collections=d.collections.collections.filter(c=>colIds.has(c.id)).map(c=>({...c,parentId:colIds.has(c.parentId)?c.parentId:null,coverAssetId:ids.has(c.coverAssetId)?c.coverAssetId:null}));
 d.portals.portals=portal?[portal]:[];d.portalShares=[];
 d.workspaces.workspaces=d.workspaces.workspaces.filter(w=>mayViewWorkspace(w,user,role)).map(w=>({...w,assetIds:w.assetIds.filter(id=>ids.has(id)),shortlistAssetIds:w.shortlistAssetIds.filter(id=>ids.has(id)),comments:w.comments.filter(c=>c.assetId===null||ids.has(c.assetId)),approvals:w.approvals.filter(a=>ids.has(a.assetId)),tasks:w.tasks.filter(t=>user.roleId==='staff'||t.assigneeId===user.id)}));
 const memberIds=new Set([user.id,...d.workspaces.workspaces.flatMap(w=>w.memberIds)]);d['users-roles'].users=d['users-roles'].users.filter(u=>memberIds.has(u.id));
 if(d['field-queue-seed']){for(const k of Object.keys(d['field-queue-seed']))if(Array.isArray(d['field-queue-seed'][k]))d['field-queue-seed'][k]=[];}
 return d;
}
