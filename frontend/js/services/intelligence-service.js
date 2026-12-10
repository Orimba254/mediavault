// Human review of model suggestions. Edit here to extend review actions.
import { commitReview } from './review-service.js';
export function reviewSuggestion(ctx,assetId,suggestionId,status){return commitReview(ctx,assetId,'suggestion',{suggestionId,status});}
export function verifySuggestion(ctx,assetId,suggestionId,note){return commitReview(ctx,assetId,'verify-suggestion',{suggestionId,note});}
export function similarAssets(asset,assets){
  const tags=a=>new Set(a.verifiedMetadata.tags.map(t=>t.toLowerCase()));const source=tags(asset);
  return assets.filter(a=>a.id!==asset.id).map(a=>({asset:a,score:[...tags(a)].filter(t=>source.has(t)).length+(a.thematicArea===asset.thematicArea?2:0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,4);
}
