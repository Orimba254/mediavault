// Field queue and mock synchronization. Edit here to extend submission lifecycle and adapter integration.
import { config } from '../core/config.js';
import { listRecords, mutateRecords } from '../core/offline-db.js';
import { actor, canSubmit, canSee, validateSubmission } from './field-policy.js';
import { mockUpload } from './adapters/mock-upload-adapter.js';
const database = { list: listRecords, mutate: mutateRecords };
export function createFieldService(db = database, upload = mockUpload) {
  return {
    async list(ctx) {
      if (!canSubmit(ctx)) return [];
      return (await db.list()).filter(r => canSee(r,ctx)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
    },
    async seed(ctx) {
      if (!canSubmit(ctx)) throw new Error('Field access denied.');
      // Seeds are loaded only on explicit request and scoped to the original demo contributor.
      return db.mutate(records => {
        const existing = new Set(records.map(r=>r.id));
        const put = ctx.data['field-queue-seed'].uploads.filter(r=>canSee(r,ctx)&&!existing.has(r.id)).map(r=>({...r, reportedConsentStatus:r.consentStatus, consentStatus:'pending', thematicArea:null, fileBlob:null, filename:'Demo placeholder', fileSize:0, reviewStatus:'pending-review'}));
        return {put,remove:[],result:put.length};
      });
    },
    async create(input,ctx) {
      const clean = validateSubmission(input,ctx);
      const {file, ...metadata} = clean;
      const record = {...metadata, id:crypto.randomUUID(), organizationId:ctx.data["users-roles"].organizations[0]?.id||config.organizationId, submittedBy:actor(ctx), createdAt:new Date().toISOString(), assetType:'photo', consentStatus:'pending', reviewStatus:'pending-review', status:'queued', retryCount:0, demo:true, fileBlob:file||null, filename:file?.name||'Demo placeholder', fileSize:file?.size||0, mimeType:file?.type||null};
      return db.mutate(()=>({put:[record],remove:[],result:record}));
    },
    async remove(id,ctx) {
      return db.mutate(records=>{
        const record=records.find(r=>r.id===id);
        if (!record || !canSee(record,ctx)) throw new Error('Submission not available to this role.');
        return {put:[],remove:[id],result:true};
      });
    },
    async sync(id,ctx, options={}) {
      if (options.online === false || (options.online === undefined && globalThis.navigator?.onLine === false)) throw new Error('Offline — reconnect before mock synchronization.');
      const record=(await db.list()).find(r=>r.id===id);
      if (!record || !canSee(record,ctx)) throw new Error('Submission not available to this role.');
      if (!['queued','failed'].includes(record.status)) throw new Error('Submission already mock-synchronized.');
      let receipt, failure;
      try { receipt=await upload(record,options); } catch(error) { failure=error.message; }
      return db.mutate(records=>{
        const current=records.find(r=>r.id===id);
        if (!current || !canSee(current,ctx) || !['queued','failed'].includes(current.status) || current.retryCount!==record.retryCount) throw new Error('Queue changed in another tab. Refresh and retry.');
        const next={...current,status:failure?'failed':'mock-synced',retryCount:current.retryCount+1,lastAttemptAt:new Date().toISOString(),lastError:failure||null,receipt:receipt||null,reviewStatus:'pending-review',consentStatus:'pending'};
        return {put:[next],remove:[],result:next};
      });
    }
  };
}
export const fieldService = createFieldService();
