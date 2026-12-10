// Field submission policy. Edit here to change allowed demo metadata and file limits.
import { has } from '../core/session.js';
import { config } from '../core/config.js';
export const MAX_FIELD_BYTES = config.fieldMaxMiB * 1024 * 1024;
const types = new Set(['image/jpeg','image/png','image/webp']);
export function canSubmit(ctx) { return has(ctx.role, 'field.submit'); }
export function canManage(ctx) { return has(ctx.role, 'rights.manage') && canSubmit(ctx); }
export function actor(ctx) {
  const user = ctx.data['users-roles'].users.find(u => u.roleId === ctx.role.id && u.organizationId === (ctx.data["users-roles"].organizations[0]?.id||config.organizationId));
  if (!user) throw new Error('No demo contributor for this role.');
  return user.id;
}
export function canSee(record, ctx) {
  return canSubmit(ctx) && record.organizationId === (ctx.data["users-roles"].organizations[0]?.id||config.organizationId) && (canManage(ctx) || record.submittedBy === actor(ctx));
}
export function validateSubmission(input, ctx) {
  if (!canSubmit(ctx)) throw new Error('This demo role cannot submit field media.');
  const taxonomy = ctx.data.taxonomy;
  const text = (value, label, max, required = false) => {
    const s = String(value ?? '').trim();
    if ((required && !s) || s.length > max) throw new Error(`${label}: ${required ? 'required; ' : ''}maximum ${max} characters.`);
    return s;
  };
  const title = text(input.title, 'Title', 120, true);
  const notes = text(input.notes, 'Notes', 600);
  const consentEvidenceReference = text(input.consentEvidenceReference, 'Fictional consent reference', 120);
  for (const [field, options] of [['programme',taxonomy.programmes],['county',taxonomy.counties],['intervention',taxonomy.interventions],['thematicArea',taxonomy.thematicAreas]]) {
    if (!options.includes(input[field])) throw new Error(`Select a valid ${field}.`);
  }
  if (!['unknown','pending','reported-recorded'].includes(input.consentStatus)) throw new Error('Select a valid reported consent status.');
  if (input.consentStatus === 'reported-recorded' && !consentEvidenceReference) throw new Error('Enter a fictional reference for reported consent.');
  if (input.demoAcknowledged !== true) throw new Error('Confirm that this is non-sensitive fictional test media.');
  const file = input.file;
  if (file && (!(file instanceof Blob) || !types.has(file.type) || file.size < 1 || file.size > MAX_FIELD_BYTES)) throw new Error(`Choose a non-empty JPEG, PNG or WebP up to ${config.fieldMaxMiB} MiB.`);
  if (!file && !input.usePlaceholder) throw new Error('Choose a test image or use the demo placeholder.');
  return {title, notes, consentEvidenceReference: consentEvidenceReference || null, programme:input.programme, county:input.county, intervention:input.intervention, thematicArea:input.thematicArea, reportedConsentStatus:input.consentStatus, file};
}
