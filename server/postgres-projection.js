import {searchable} from './catalog.js';
import {validVector} from './postgres-schema.js';
// All derived rows are updated in the same transaction as the authoritative state revision.
// Full rebuild keeps the initial single-organization adapter simple; not yet high-volume optimized.
export function rebuildPostgres(db,d){
 const assets=d.assets.assets,orgs=d['users-roles'].organizations;
 if(orgs.length!==1||!/^org-[a-z][a-z0-9-]{1,30}$/.test(orgs[0].id))throw Error('Exactly one organization per isolated database is required.');
 const rows=assets.map(a=>({id:a.id,organization_id:a.organizationId,title:a.title,created_at:a.createdAt??'',county:a.county??'',type:a.type??'',theme:a.thematicArea??'',search_public:searchable(a),search_private:searchable(a,true)}));
 const raw=(sql,rows)=>db.raw(sql,[JSON.stringify(rows)]);
 db.raw('DELETE FROM embeddings; DELETE FROM asset_collections; DELETE FROM rights; DELETE FROM assets; DELETE FROM collections; DELETE FROM workspaces; DELETE FROM organizations; DELETE FROM catalog_index');
 raw("INSERT INTO organizations SELECT x->>'id',x FROM jsonb_array_elements($1::jsonb) x",orgs);
 for(const [table,records] of [['assets',assets],['collections',d.collections.collections],['workspaces',d.workspaces.workspaces]])raw(`INSERT INTO ${table} SELECT x->>'organizationId',x->>'id',x FROM jsonb_array_elements($1::jsonb) x`,records);
 raw("INSERT INTO rights SELECT x->>'organizationId',x->>'id',x->>'assetId',x FROM jsonb_array_elements($1::jsonb) x",d.rights.records);
 raw('INSERT INTO catalog_index SELECT * FROM jsonb_to_recordset($1::jsonb) AS x(id text,organization_id text,title text,created_at text,county text,type text,theme text,search_public text,search_private text)',rows);
 raw("INSERT INTO asset_collections SELECT DISTINCT x->>'organizationId',x->>'id',c FROM jsonb_array_elements($1::jsonb) x CROSS JOIN LATERAL jsonb_array_elements_text(x->'collections') c",assets);
 const byId=new Map(assets.map(a=>[a.id,a]));const vectors=[];for(const [id,e] of Object.entries(d.intelligenceIndex??{})){const a=byId.get(id);if(a&&typeof e.previewHash==='string'&&typeof e.clip?.model==='string'&&validVector(e.clip.vector))vectors.push({organization_id:a.organizationId,asset_id:id,model_key:e.clip.model,preview_hash:e.previewHash,embedding:JSON.stringify(e.clip.vector)});}
 raw('INSERT INTO embeddings SELECT organization_id,asset_id,model_key,preview_hash,embedding::public.vector FROM jsonb_to_recordset($1::jsonb) AS x(organization_id text,asset_id text,model_key text,preview_hash text,embedding text)',vectors);
}
export function rankPostgres(db,org,key,vector,eligible){if(!validVector(vector)||!eligible.length)return [];return db.raw(`WITH authorized AS MATERIALIZED (SELECT e.asset_id,e.embedding FROM embeddings e JOIN jsonb_to_recordset($4::jsonb) a(id text,hash text) ON a.id=e.asset_id AND a.hash=e.preview_hash WHERE e.organization_id=$1 AND e.model_key=$2) SELECT asset_id AS id,1-(embedding OPERATOR(public.<=>) $3::public.vector) AS score FROM authorized ORDER BY embedding OPERATOR(public.<=>) $3::public.vector,asset_id LIMIT 20`,[org,key,JSON.stringify(vector),JSON.stringify(eligible)]).rows;}

// Full-text relevance on the same fresh, authorized candidate set; no draft tags.
export function rankTextPostgres(db,org,query,ids){if(!ids.length)return [];return db.raw(`WITH q AS (SELECT plainto_tsquery('simple'::regconfig,$2) AS words) SELECT id,ts_rank_cd(to_tsvector('simple'::regconfig,search_public),q.words) AS score FROM catalog_index CROSS JOIN q WHERE organization_id=$1 AND id IN (SELECT jsonb_array_elements_text($3::jsonb)) AND to_tsvector('simple'::regconfig,search_public) @@ q.words ORDER BY score DESC,id LIMIT 100`,[org,query,JSON.stringify(ids)]).rows;}
