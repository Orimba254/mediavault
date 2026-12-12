// Read-only consent and audience preview policy. Edit here to extend read-only consent and audience preview policy.
// Read-only preview policy. Never use this browser logic as a security boundary.
// Build a fresh snapshot-local index. Preserve the first matching record semantics.
const rightsKey=(id,assetId,org)=>[id,assetId,org].every(v=>typeof v==='string')?JSON.stringify([id,assetId,org]):null;
export function indexRights(data){
  const index=new Map();
  for(const r of data.rights.records){const k=rightsKey(r.id,r.assetId,r.organizationId);if(k!==null&&!index.has(k))index.set(k,r);}
  return index;
}
export function rightsFor(asset, data, index) {
  if(index){const k=rightsKey(asset.rightsRecordId,asset.id,asset.organizationId);if(k!==null)return index.get(k);}
  return data.rights.records.find(r => r.id === asset.rightsRecordId && r.assetId === asset.id && r.organizationId === asset.organizationId);
}
export function statusFor(asset, data, now = Date.now(), index) {
  const r = rightsFor(asset, data,index);
  if (!r) return "Unknown";
  if (r.consent.status === "withdrawn" || r.subjectRecords?.some(s=>s.status==='withdrawn')) return "Withdrawn";
  if (r.subjectRecords?.some(s=>!Number.isFinite(Date.parse(s.expiresAt))||Date.parse(s.expiresAt)<=now)) return "Expired";
  if (r.consent.expiresAt && (!Number.isFinite(Date.parse(r.consent.expiresAt)) || Date.parse(r.consent.expiresAt) <= now)) return "Expired";
  if (r.safeguardingFlag) return "Safeguarding hold";
  if (r.embargoDate && (!Number.isFinite(Date.parse(r.embargoDate)) || Date.parse(r.embargoDate) > now)) return "Embargoed";
  return ({ approved: "Approved", pending: "Pending", unknown: "Unknown", rejected: "Rejected" })[r.consent.status] ?? "Unknown";
}
export function isPreviewAllowed(asset, data, role, now = Date.now(), index) {
  const r = rightsFor(asset, data,index);
  if (!r || statusFor(asset, data, now,index) !== "Approved") return false;
  const audience = ["partner", "donor", "public"].includes(role.id) ? role.id : "staff";
  const p = data.portals.portals.find(p => p.audience === audience && p.organizationId === asset.organizationId);
  return Boolean((audience==='staff'||(r.externalReviewedBy&&r.externalReviewedBy!==r.consent.reviewedByUserId)) && p && p.roleIds.includes(role.id) && asset.collections.some(c => p.collectionIds.includes(c)) && r.allowedAudiences.includes(audience) && r.permissions[p.requiredPermission] === true);
}
export function canList(asset, data, role, now = Date.now(), index) {
  if (asset.organizationId !== data["users-roles"].organizations[0].id || !role.permissions.includes("asset.read")) return false;
  if (["admin", "communications-manager"].includes(role.id)) return true;
  return isPreviewAllowed(asset, data, role, now,index);
}

// Target usage is checked separately from the viewer's portal membership.
export function usageAllowed(asset,data,role,usage,now=Date.now()){
  if(!role?.permissions.includes('asset.download')||!canList(asset,data,role,now)||!isPreviewAllowed(asset,data,role,now))return false;
  const r=rightsFor(asset,data);
  const audience=({internal:'staff',website:'public',social:'public',donorDistribution:'donor',partnerDistribution:'partner',thirdPartyCommercial:'public'})[usage];
  const roleUsage=({public:'website',donor:'donorDistribution',partner:'partnerDistribution'})[role.id];
  return Boolean(audience&&(usage==='internal'||(r.externalReviewedBy&&r.externalReviewedBy!==r.consent.reviewedByUserId))&&(!roleUsage||roleUsage===usage)&&r.permissions[usage]===true&&r.allowedAudiences.includes(audience));
}

// Private reviewer access does not imply publication rights.
export function canReviewPreview(asset,data,role,now=Date.now(),index){return canList(asset,data,role,now,index)&&(['admin','communications-manager'].includes(role.id)?Boolean(rightsFor(asset,data,index)&&!['Withdrawn','Rejected','Safeguarding hold','Embargoed','Expired'].includes(statusFor(asset,data,now,index))):isPreviewAllowed(asset,data,role,now,index));}
