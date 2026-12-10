// Asset inspector. Edit here to change asset detail layout and panels.
import { bootstrap } from '../core/bootstrap.js';
import { el,heading,notice,icon,linkButton,panel } from '../core/dom.js';
import { query,pageUrl } from '../core/router.js';
import { visibleAssets } from '../services/asset-service.js';
import { canReviewPreview,usageAllowed } from '../services/rights-service.js';
import { getStorageProvider } from '../services/storage-provider.js';
import { similarAssets } from '../services/intelligence-service.js';
import { emptyState } from '../components/empty-state.js';
import { rightsPanel } from '../components/rights-panel.js';
import { metadataPanel,intelligencePanel } from '../components/metadata-panel.js';
import { downloadPanel } from '../components/download-panel.js';
import { assetHistory } from '../components/asset-history.js';
import { details } from '../components/inspector-fields.js';
import { has } from '../core/session.js';
bootstrap('asset',(main,ctx)=>{
  const {data,role}=ctx;
  function render(message=''){
    const a=visibleAssets(data,role).find(a=>a.id===query('id'));
    main.replaceChildren();if(!a){main.append(emptyState('Asset unavailable','This record is not visible to the current account.','library.html','Back to library'));return;}
    const preview=canReviewPreview(a,data,role)?getStorageProvider().previewPath(a):null;
    main.append(linkButton('Back to library','library.html','secondary'),heading(a.title,`${a.type} · ${a.county??'Archive'}`,'ASSET · '+a.id.toUpperCase()),el('p',{role:'status',class:'review-feedback'},message));
    if(['admin','communications-manager'].includes(role.id))main.append(linkButton('Media workflows','workflows.html','secondary'));
    if(['admin','communications-manager'].includes(role.id)&&['internal','website','social','donorDistribution','partnerDistribution','thirdPartyCommercial'].some(u=>usageAllowed(a,data,role,u)))main.append(linkButton('Share with an account',pageUrl('collaboration.html',{asset:a.id}),'secondary'));
    const visual=el('div',{class:'asset-detail__preview'},preview?el('img',{src:preview,alt:a.verifiedMetadata.altText}):el('div',{class:'asset-card__restricted'},icon('lock'),'Preview restricted'));
    const similar=similarAssets(a,visibleAssets(data,role).filter(x=>canReviewPreview(x,data,role)));
    const playback=preview&&a.type==='video'&&a.storage.playbackPath?el('video',{src:a.storage.playbackPath,controls:true,preload:'metadata',class:'asset-video',poster:preview}):null;
    const left=el('div',{class:'stack'},visual,playback,el('p',{class:'small muted'},'Private review copy · original file availability is shown below.'),metadataPanel(a,ctx,render),panel('Technical information',details([['Media type',a.type],['Filename',a.technicalMetadata.originalFilename],['MIME type',a.technicalMetadata.mimeType],['Size (bytes)',a.technicalMetadata.sizeBytes],['Width',a.technicalMetadata.width],['Height',a.technicalMetadata.height],['Duration (seconds)',a.technicalMetadata.durationSeconds],['Checksum',a.technicalMetadata.checksumSha256],['Storage',a.storage.provider],...Object.entries(a.technicalMetadata.sourceTags||{}).map(([k,v])=>['Source tag: '+k,v]),...Object.entries(a.technicalMetadata.embeddedMetadata||{}).map(([k,v])=>['Embedded metadata: '+k,Array.isArray(v)?v.join(', '):v])])),panel('Related assets · tag matching',similar.length?el('ul',{class:'history-list'},similar.map(x=>el('li',{},el('a',{href:pageUrl('asset.html',{id:x.asset.id})},x.asset.title)))):el('p',{},'No related accessible assets.')));
    const right=el('div',{class:'stack'},downloadPanel(a,ctx,render),has(role,'rights.manage')?rightsPanel(a,ctx,render):null,has(role,'asset.edit')?intelligencePanel(a,ctx,render):null,has(role,'rights.manage')?assetHistory(a,ctx):panel('Version information',el('p',{},'Original and preview versions.')));
    main.append(el('div',{class:'asset-detail'},left,right));
  }render();
});
