// Rights-checked quick preview. Edit here to extend metadata and media preview formats.
import { el, icon, linkButton } from '../core/dom.js';
import { pageUrl } from '../core/router.js';
import { canReviewPreview, statusFor, canList } from '../services/rights-service.js';
import { getStorageProvider } from '../services/storage-provider.js';
import { openDialog } from './modal.js';
export function previewAsset(a,ctx) {
  if (!canList(a,ctx.data,ctx.role)) return;
  const path = canReviewPreview(a,ctx.data,ctx.role) ? getStorageProvider().previewPath(a) : null;
  const visual = path ? el('img',{src:path,alt:a.verifiedMetadata.altText}) : el('div',{class:'preview__restricted'},icon('lock'),'Preview restricted');
  const details = el('dl', {class:'preview__details'}, [['Media type',a.type],['County',a.county],['Program',a.programme],['Theme',a.thematicArea],['Consent',statusFor(a,ctx.data)],['Credit',a.credit],['Draft tags',a.draftMetadata?.tags?.join(', ') ?? 'None']].flatMap(([k,v])=>[el('dt',{},k),el('dd',{},v || 'Not supplied')]));
  return openDialog(a.title,el('div',{class:'stack'},el('div',{class:'preview__image'},visual),el('p',{class:'muted small'},'Private review preview. Publication rights are checked separately.'),details,linkButton('Open asset details',pageUrl('asset.html',{id:a.id}),'secondary')), {wide:true});
}
