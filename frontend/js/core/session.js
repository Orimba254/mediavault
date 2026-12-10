// Server-provided identity and navigation policy. Edit here to extend account UI permissions.
import { config } from "./config.js";
export function getRole(roles, user) {
  const id = user?.roleId ?? config.defaultRole;
  return roles.find(r => r.id === id) ?? roles.find(r => r.id === config.defaultRole) ?? roles[0];
}
export function has(role, permission) {
  return role?.permissions?.includes(permission) ?? false;
}

// Navigation is presentation only; server endpoints enforce permissions independently.
export function canNavigate(id,role,subscription){if(id==='intelligence'&&subscription?.features?.ai===false)return false;if(id==='workflows'&&subscription?.features?.workflows===false)return false;if(id==='editorial')return subscription?.features?.workflows!==false&&['admin','communications-manager','staff','field-contributor'].includes(role.id);if(id==='archive-integrity')return ['admin','communications-manager'].includes(role.id);if(id==='organization')return role.id==='admin';const required={rights:'rights.manage',intelligence:'asset.edit',analytics:'analytics.read',studio:'studio.use',field:'field.submit'};if(id==='workflows')return ['admin','communications-manager'].includes(role.id);if(id==='users')return role.id==='admin';if(id==='storage')return ['admin','communications-manager'].includes(role.id);if(id==='workspaces')return has(role,'workspace.manage')||has(role,'workspace.comment');return !required[id]||has(role,required[id]);}
