import {complianceSnapshot} from './compliance.js';
import {editorialView,editorialCommand} from './editorial.js';
import {archivePage,openArchiveIntegrity} from './archive-integrity.js';
import {entitlements,branding,validateLogo,addTaxonomy,taxonomyFields,usageSnapshot} from './commercial.js';
// Local authenticated HTTP API and static application server. Edit here for production HTTP integration.
import {createServer} from 'node:http';
import {deployment,configureAI,loadEnvironment,requestAllowed} from './runtime-config.js';
import {validateTenantLaunch,seedForRuntime,assertTenantState} from './tenant.js';
import {acquireRuntime} from './runtime-lock.js';
import {randomBytes,randomUUID,timingSafeEqual,createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, createReadStream, statSync, statfsSync, writeFileSync, unlinkSync} from 'node:fs';
import {resolve,dirname,join,extname,basename,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {directoryProvider,graphProvider,objectKey,verify} from './storage-provider.js';
import {s3Provider} from './s3-provider.js';
import {openTransfers,chunkBytes} from './transfers.js';
import {openMediaWorkflows} from './media-workflows.js';
import {openIngestion} from './ingestion.js';
import {originalKey,available} from './media-processing.js';
import {applyRightsCommand} from './rights-policy.js';
import {openIntelligence} from './intelligence.js';
import {openIntelligenceQueue} from './intelligence-queue.js';
import {loginGuard,sessionAlive} from './login-guard.js';
import {openSecurity,scannerConfig} from './security.js';
import {startReadiness,minimumFreeBytes} from './readiness.js';
import {openStore} from './store.js';
import {backend,assertSQLite} from './postgres.js';
import {closeDatabase} from './database.js';
import {collaborationView,markRead,applyShare,recordWorkspaceActivity,shareForDownload} from './collaboration.js';
import {openAccounts} from './accounts.js';
import {withAccounts,projectFor,roleOf} from './access.js';
import {visibleCollections} from '../frontend/js/services/collection-service.js';
import {entraProvider} from './entra.js';
import {openMicrosoft,sharePointSource,parseGroupPolicy,groupAllowed} from './microsoft-integration.js';
import {applyEvent} from '../frontend/js/services/review-service.js';
import {rightsFor,statusFor,usageAllowed,canReviewPreview} from '../frontend/js/services/rights-service.js';
const projectRoot=resolve(dirname(fileURLToPath(import.meta.url)),'..');loadEnvironment(projectRoot);configureAI(projectRoot);const deploy=deployment();const cookieSecure=deploy.secure?'; Secure':'';const root=join(projectRoot,'frontend'), storage=resolve(process.env.MEDIAVAULT_DATA_DIR||join(projectRoot,'private/runtime'));
const tenant=validateTenantLaunch(storage,deploy),seed=seedForRuntime(storage,join(projectRoot,'private/seed'));const cookieName=tenant?'mv_session_'+tenant.id.replaceAll('-','_'):'mv_session';
if(existsSync(join(projectRoot,'product-edition.json'))&&!tenant)throw Error('Generic edition requires an operator-provisioned tenant. Use npm run tenant -- onboard.');
const subscription=entitlements(tenant);
const minFree=minimumFreeBytes();const databaseMode=backend();if(databaseMode==='postgres'&&deploy.secure)throw Error('PostgreSQL mode is local pilot only; proxy deployment not yet accepted.');if(databaseMode==='sqlite')assertSQLite(storage);
const releaseLock=acquireRuntime(storage,'server');process.on('exit',releaseLock);if(tenant&&JSON.stringify(validateTenantLaunch(storage,deploy))!==JSON.stringify(tenant))throw Error('Tenant settings changed; restart.');
const originals=join(storage,'originals'), previews=join(storage,'previews'); mkdirSync(originals,{recursive:true});mkdirSync(previews,{recursive:true});
const store=openStore(storage,seed,tenant), sessions=new Map(), port=deploy.port, accounts=openAccounts(storage,process.env.MEDIAVAULT_PASSWORD,{requireBootstrap:deploy.secure,organizationId:tenant?.organizationId,maxUsers:tenant?.maxUsers}),entra=entraProvider(port,deploy.origin);assertTenantState(store.get(),tenant);
const getData=()=>withAccounts(store.get(),accounts);
const archiveIntegrity=openArchiveIntegrity({store,originals,getData});
const intelligence=openIntelligence({store,getData,storage,seed,projectRoot});
const workflows=openMediaWorkflows({store,getData,storage,intelligence});
const aiQueue=openIntelligenceQueue({storage,intelligence,getData,accounts,maxActive:tenant?.maxAIJobs,enabled:subscription.features.ai});
const security=openSecurity(storage,scannerConfig());
const guard=loginGuard();
const ingestion=openIngestion(storage,store,getData,accounts,security,tenant);
const transfers=openTransfers(storage,getData,ingestion,tenant);
const processorReady=await available();
const readiness=startReadiness({storage,processorReady,scannerConfig:security.config,minimum:minFree});
const groupPolicy=parseGroupPolicy(process.env.MV_ENTRA_ROLE_GROUPS);
const microsoft=openMicrosoft({storage,source:sharePointSource(),ingestion,accounts,getData,processorReady,tenant:entra?.tenant,policy:groupPolicy});
const providers=new Map();
if(process.env.MV_ARCHIVE_DIR){const p=directoryProvider(process.env.MV_ARCHIVE_DIR,[projectRoot,storage]);providers.set(p.id,p);}
const graph=graphProvider();if(graph)providers.set(graph.id,graph);
const s3=s3Provider();if(s3)providers.set(s3.id,s3);
const busy=new Set();
const allowedOrigins=deploy.origins;const started=Date.now();const counters={requests:0,errors:0};let stopping=false;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.png':'image/png','.tiff':'image/tiff','.mp4':'video/mp4','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
function json(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));}
function file(res,path,attachment){if(!existsSync(path)||!statSync(path).isFile())return json(res,404,{message:'File unavailable.'});res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','Content-Length':statSync(path).size,...(attachment?{'Content-Disposition':`attachment; filename="${attachment.replace(/[^a-zA-Z0-9._-]/g,'_')}"`}:{})});createReadStream(path).pipe(res);}
function playback(req,res,p){if(!existsSync(p)||!statSync(p).isFile())return json(res,404,{message:'Playback unavailable.'});const size=statSync(p).size;const range=req.headers.range;let start=0,end=size-1;if(range){const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m||(!m[1]&&!m[2])){res.writeHead(416,{'Content-Range':`bytes */${size}`});return res.end();}if(!m[1])start=Math.max(0,size-Number(m[2]));else{start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]));}if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=size){res.writeHead(416,{'Content-Range':`bytes */${size}`});return res.end();}}res.writeHead(range?206:200,{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':end-start+1,...(range?{'Content-Range':`bytes ${start}-${end}/${size}`}:{})});createReadStream(p,{start,end}).pipe(res);}
function auth(req){const key=(req.headers.cookie||'').split(/;\s*/).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);const record=sessions.get(key),user=record&&accounts.get(record.id);if(!sessionAlive(record)||!user?.active||user.version!==record.version){sessions.delete(key);return null;}record.lastSeen=Date.now();return {key,user};}
async function body(req,limit=1024*1024){let size=0;const parts=[];for await(const chunk of req){size+=chunk.length;if(size>limit){const e=Error('Request exceeds file size limit.');e.status=413;throw e;}parts.push(chunk);}return Buffer.concat(parts);}
const sha=b=>createHash('sha256').update(b).digest('hex');
function project(d){for(const a of d.assets.assets)a.storage.originalAvailable=existsSync(join(originals,originalKey(a)));return d;}

function signIn(res,user,expiresAt=Date.now()+8*3600000){for(const [k,v] of sessions)if(!sessionAlive(v))sessions.delete(k);if(sessions.size>=1000)throw Error('Too many sessions.');const key=randomBytes(32).toString('hex');sessions.set(key,{id:user.id,version:user.version,expiry:expiresAt,lastSeen:Date.now()});res.setHeader('Set-Cookie',`${cookieName}=${key}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.max(0,Math.floor((expiresAt-Date.now())/1000))}${cookieSecure}`);}
function decorate(d){d.subscription=subscription;d.organizationBrand=branding(tenant);return d;}
function view(d,user){return decorate(projectFor(project(withAccounts(d,accounts)),user));}

const server=createServer(async(req,res)=>{
 counters.requests++;const requestId=randomUUID();res.setHeader('X-Request-ID',requestId);const begin=Date.now();res.on('finish',()=>{if(res.statusCode>=500)counters.errors++;if(process.env.MV_REQUEST_LOG==='yes')console.log(JSON.stringify({event:'http',id:requestId,method:req.method,status:res.statusCode,durationMs:Date.now()-begin}));});
 if(deploy.secure)res.setHeader('Strict-Transport-Security','max-age=31536000');res.setHeader('Permissions-Policy','camera=(self), microphone=(), geolocation=()');
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; style-src 'self'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 try{
 if(!requestAllowed(req,deploy))return json(res,403,{message:'Host not permitted.'});
 const u=new URL(req.url,`http://127.0.0.1:${port}`),path=u.pathname,method=req.method;
 if(!['GET','HEAD'].includes(method)&&!allowedOrigins.has(req.headers.origin))return json(res,403,{message:'Origin not permitted.'});
 if(path==='/api/health'&&method==='GET'){try{store.get();return json(res,stopping?503:200,{status:stopping?'stopping':'ok',database:databaseMode,version:'1.0.0-rc.1'});}catch{return json(res,503,{status:'unavailable'});}}
 if(path==='/api/ready'&&method==='GET'){let database=true;try{store.get();}catch{database=false;}const r=readiness.snapshot({database,stopping});return json(res,r.ready?200:503,{status:r.status});}
 if(stopping)return json(res,503,{message:'Maintenance in progress.'});
 if(path==='/api/login'&&method==='POST'){
  const {username='admin',password:attempt}=JSON.parse((await body(req,8192)).toString());
  const ticket=guard.take('login',username);if(ticket.retry){res.setHeader('Retry-After',ticket.retry);return json(res,429,{message:'Too many attempts. Try again shortly.'});}
  const user=accounts.login(username,attempt);guard.result(ticket,!!user);
  if(!user){security.record('unknown','local-login','','denied');return json(res,401,{message:'Incorrect credentials.'});}security.record(user.id,'local-login','','success');signIn(res,user);return json(res,200,{ok:true});
 }
 if(path==='/api/auth/options'&&method==='GET')return json(res,200,{entra:!!entra,organization:branding(tenant)});
 if(path==='/api/brand/logo'&&method==='GET'){if(!tenant?.logo||!subscription.features.logo)return json(res,404,{message:'Logo unavailable.'});const b=validateLogo(tenant.logo);res.writeHead(200,{'Content-Type':'image/png','Content-Length':b.length});return res.end(b);}
 if(path==='/css/tenant-brand.css'&&method==='GET'){res.writeHead(200,{'Content-Type':'text/css; charset=utf-8'});return res.end(tenant?`.sidebar__monogram {background:${tenant.accent};color:#fff} .sidebar__workspace {border-left:3px solid ${tenant.accent};padding-left:8px} .tenant-logo {width:100%;height:100%;object-fit:contain;background:white;border-radius:4px} .tenant-login-logo {max-width:100px;max-height:80px;object-fit:contain}`:'');}
 if(path==='/api/auth/entra/start'&&method==='GET'){if(!entra)return json(res,404,{message:'Microsoft sign-in not configured.'});if(req.headers.host!==new URL(deploy.origin).host){res.writeHead(302,{Location:deploy.origin+'/api/auth/entra/start'});return res.end();}const x=entra.start();res.setHeader('Set-Cookie',`mv_oidc=${x.browser}; HttpOnly; SameSite=Lax; Path=/api/auth/entra; Max-Age=300${cookieSecure}`);res.writeHead(302,{Location:x.url});return res.end();}
 if(path==='/api/auth/entra/callback'&&method==='GET'){try{if(!entra||req.headers.host!==new URL(deploy.origin).host)throw Error('Not configured.');const claims=await entra.finish(u.searchParams,/\bmv_oidc=([a-zA-Z0-9_-]+)\b/.exec(req.headers.cookie||'')?.[1]);const user=accounts.byEntra(claims.oid);if(!user||!groupAllowed(groupPolicy,user.roleId,claims))throw Error('Account or group not authorized.');microsoft.audit(user.id,'entra-login',user.id,'success');signIn(res,user,Math.min(Date.now()+3600000,claims.expiry));res.writeHead(302,{Location:'/index.html'});return res.end();}catch{microsoft.audit('unknown','entra-login','identity','denied');res.writeHead(302,{Location:'/login.html?error=entra'});return res.end();}}
 if(path==='/login.html'||path==='/js/core/login.js'||/^\/(css\/|assets\/brand\/|assets\/icons\/)/.test(path)){const p=resolve(root,'.'+path);if(!p.startsWith(root+sep))return json(res,404,{});return file(res,p);}
 const session=auth(req);if(!session){if(path.startsWith('/api/'))return json(res,401,{message:'Sign in required.'});const share=path==='/collaboration.html'&&/^[a-f0-9-]{36}$/.test(u.searchParams.get('share')||'')?u.searchParams.get('share'):null;res.writeHead(302,{Location:share?'/login.html?share='+share:'/login.html'});return res.end();}
 if(path==='/api/logout'&&method==='POST'){sessions.delete(session.key);security.record(session.user.id,'logout','','success');res.setHeader('Set-Cookie',cookieName+'=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'+cookieSecure);return json(res,200,{ok:true});}
 const user=session.user,actor=user.id,role=roleOf(getData(),user),manager=['admin','communications-manager'].includes(user.roleId);
 if(path==='/api/editorial'&&method==='GET'){if(!subscription.features.workflows)return json(res,403,{message:'Advanced workflows are not enabled on this plan.'});return json(res,200,editorialView(getData(),user,role));}
 if(path==='/api/editorial'&&method==='POST'){if(!subscription.features.workflows)return json(res,403,{message:'Advanced workflows are not enabled on this plan.'});const p=JSON.parse((await body(req,16384)).toString()),current=auth(req)?.user;if(!current||current.id!==actor||current.roleId!==user.roleId)return json(res,401,{message:'Session changed.'});const d=getData(),result=editorialCommand(d,current,role,p);store.save(d,d.reviewRevision,actor,'editorial-'+result.action,result);return json(res,200,result);}
 if(path==='/api/compliance'&&method==='GET'){if(!manager)return json(res,403,{message:'Compliance management access required.'});return json(res,200,complianceSnapshot(getData(),user));}
 if(path==='/api/archive-integrity'&&method==='GET')return json(res,200,archivePage(getData(),user,role,Number(u.searchParams.get('page')||1),u.searchParams.get('filter')||'all'));
 if(path==='/api/archive-integrity'&&method==='POST'){if(!manager)return json(res,403,{message:'Archive management access required.'});const p=JSON.parse((await body(req,8192)).toString());return json(res,200,await archiveIntegrity.check(user,role,p,()=>auth(req)?.user));}
 if(path==='/api/organization'&&method==='GET'){if(user.roleId!=='admin')return json(res,403,{message:'Administrator access required.'});const d=getData();return json(res,200,{organization:d['users-roles'].organizations[0],subscription,branding:branding(tenant),taxonomy:Object.fromEntries(taxonomyFields.map(k=>[k,d.taxonomy[k]])),usage:usageSnapshot({data:d,accounts,jobs:ingestion.list(user),transfers:transfers.summary(),ai:aiQueue.summary()})});}
 if(path==='/api/organization/taxonomy'&&method==='POST'){if(!tenant||user.roleId!=='admin')return json(res,403,{message:'Managed tenant administrator required.'});const p=JSON.parse((await body(req,8192)).toString());const current=auth(req)?.user;if(!current||current.id!==actor||current.roleId!=='admin')return json(res,403,{message:'Session changed.'});const d=getData();if(p.revision!==d.reviewRevision)return json(res,409,{message:'Records changed. Reload and retry.'});const added=addTaxonomy(d,p);store.save(d,d.reviewRevision,actor,'taxonomy-add',added);return json(res,200,{ok:true});}
 if(path.startsWith('/api/intelligence')&&!subscription.features.ai)return json(res,403,{message:'Intelligence is not enabled on this plan.'});
 if(path.startsWith('/api/workflows')&&!subscription.features.workflows)return json(res,403,{message:'Advanced media workflows are not enabled on this plan.'});
 if(path.startsWith('/api/workflows')){
  if(!manager)return json(res,403,{message:'Media workflow management access required.'});
  if(path==='/api/workflows'&&method==='GET')return json(res,200,workflows.list(user));
  if(path==='/api/workflows/transcript'&&method==='GET')return json(res,200,workflows.transcript(user,u.searchParams.get('asset')));
  if(method==='POST'){
   const p=JSON.parse((await body(req)).toString()),current=auth(req)?.user;if(!current)return json(res,401,{message:'Session changed.'});
   if(path==='/api/workflows/action')return json(res,200,workflows.command(current,p));
   if(path==='/api/workflows/duplicates')return json(res,200,await workflows.duplicate(current,p,()=>auth(req)?.user));
   if(path==='/api/workflows/export'){const out=await workflows.output(current,p,()=>auth(req)?.user);res.writeHead(200,{'Content-Type':out.mime,'Content-Length':out.bytes.length,'Content-Disposition':`attachment; filename="${out.name}"`});return res.end(out.bytes);}
  }return json(res,404,{message:'Not found.'});
 }
 if(path==='/api/account'&&method==='GET')return json(res,200,{id:user.id,username:user.username,displayName:user.displayName,roleId:user.roleId});
 if(path==='/api/account/password'&&method==='POST'){const p=JSON.parse((await body(req,8192)).toString());if(!auth(req))return json(res,401,{message:'Session changed.'});const ticket=guard.take('password',user.id);if(ticket.retry){res.setHeader('Retry-After',ticket.retry);return json(res,429,{message:'Too many attempts. Try again shortly.'});}try{accounts.changePassword(user,p.current,p.next);guard.result(ticket,true);}catch(e){guard.result(ticket,false);security.record(actor,'password-change','','denied');throw e;}for(const [k,v] of sessions)if(v.id===actor)sessions.delete(k);return json(res,200,{message:'Password changed. Sign in again.'});}
 if(path==='/api/account/revoke-sessions'&&method==='POST'){for(const [k,v] of sessions)if(v.id===actor)sessions.delete(k);security.record(actor,'sessions-revoked','','success');res.setHeader('Set-Cookie',cookieName+'=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'+cookieSecure);return json(res,200,{ok:true});}
 if(path==='/api/security/revoke-account'&&method==='POST'){
  if(user.roleId!=='admin')return json(res,403,{message:'Administrator access required.'});const p=JSON.parse((await body(req,8192)).toString()),current=auth(req)?.user;
  if(!current||current.id!==actor||current.roleId!=='admin')return json(res,401,{message:'Session changed.'});
  if(p.confirm!==true||typeof p.id!=='string'||p.id.length>120||p.id===actor)return json(res,400,{message:'Select another account and confirm.'});
  const target=accounts.get(p.id);if(!target||target.organizationId!==current.organizationId)return json(res,404,{message:'Account unavailable.'});
  let revoked=0;for(const [k,v] of sessions)if(v.id===target.id){sessions.delete(k);revoked++;}security.record(actor,'admin-session-revocation',target.id,'success');return json(res,200,{revoked});
 }
 if(path==='/api/security'&&method==='GET'){if(user.roleId!=='admin')return json(res,403,{message:'Administrator access required.'});const jobs=ingestion.list(user);return json(res,200,{scannerMode:security.config.mode,authentication:{...guard.summary(),activeSessions:[...sessions.values()].filter(v=>sessionAlive(v)).length,idleMinutes:30,maxHours:8},quarantined:jobs.filter(j=>j.status==='quarantined').map(j=>({id:j.id,filename:j.filename,scannedAt:j.scannedAt})),audit:security.recent()});}
 if(path==='/api/users'&&method==='GET'){if(user.roleId!=='admin')return json(res,403,{message:'Administrator access required.'});return json(res,200,accounts.list());}
 if(path==='/api/users'&&method==='POST'){if(user.roleId!=='admin')return json(res,403,{message:'Administrator access required.'});const p=JSON.parse((await body(req)).toString());if(!auth(req))return json(res,401,{message:'Session changed.'});return json(res,200,accounts.save(user,p));}
 if(path==='/api/collaboration/status'&&method==='GET'){const d=collaborationView(getData(),user,accounts,store);return json(res,200,{revision:d.revision,unread:d.unread});}
 if(path==='/api/collaboration'&&method==='GET')return json(res,200,collaborationView(getData(),user,accounts,store));
 if(path==='/api/collaboration/read'&&method==='POST'){const p=JSON.parse((await body(req)).toString());if(!auth(req))return json(res,401,{message:'Session changed.'});markRead(getData(),user,accounts,store,p.ids);return json(res,200,{ok:true});}
 if(path==='/api/collaboration/action'&&method==='POST'){const p=JSON.parse((await body(req)).toString());if(!auth(req))return json(res,401,{message:'Session changed.'});const d=getData();if(p.revision!==d.reviewRevision)return json(res,409,{message:'Records changed. Reload and retry.'});const {event,share}=applyShare(d,user,accounts,p);store.save(d,p.revision,actor,event.kind,{id:share.id,assetId:share.assetId,recipientId:share.recipientId});return json(res,200,{id:share.id,message:p.action==='create'?'Recipient-bound share created.':'Share revoked.'});}
 if(path==='/api/operations'&&method==='GET'){if(!manager)return json(res,403,{message:'Operations access required.'});let freeBytes=null;try{const f=statfsSync(storage);freeBytes=f.bavail*f.bsize;}catch{}return json(res,200,{version:'1.0.0-rc.1',tenant:tenant?{id:tenant.id,name:tenant.name,limits:{users:tenant.maxUsers,originalBytes:tenant.maxOriginalBytes,activeAIJobs:tenant.maxAIJobs},usage:{users:accounts.list().length,originalBytes:getData().assets.assets.reduce((n,a)=>n+(a.technicalMetadata.sizeBytes||0),0)}}:null,database:databaseMode,deployment:deploy.mode,uptimeSeconds:Math.floor((Date.now()-started)/1000),requests:counters.requests,serverErrors:counters.errors,freeBytes,processorReady,readiness:readiness.snapshot({stopping}),accounts:accounts.list().filter(x=>x.active).length,assets:getData().assets.assets.length,providers:[...providers.keys()],infrastructure:{rssBytes:process.memoryUsage().rss,heapUsedBytes:process.memoryUsage().heapUsed,transfers:transfers.summary(),replicaOperations:busy.size,singleWriter:true},queue:ingestion.list(user).reduce((o,j)=>(o[j.status]=(o[j.status]||0)+1,o),{})});}
 if(path.startsWith('/api/intelligence')&&!manager)return json(res,403,{message:'Intelligence access required.'});
 if(path==='/api/intelligence'&&method==='GET'){const capabilities=await intelligence.capabilities(),current=auth(req)?.user;if(!current||current.id!==actor||!['admin','communications-manager'].includes(current.roleId))return json(res,403,{message:'Session changed.'});return json(res,200,{capabilities,assets:intelligence.summary(getData(),current)});}
 if(path==='/api/intelligence/jobs'&&method==='GET')return json(res,200,aiQueue.list(user));
 if(path==='/api/intelligence/jobs'&&method==='POST'){const p=JSON.parse((await body(req)).toString());const current=auth(req)?.user;if(!current)return json(res,401,{message:'Session changed.'});return json(res,200,aiQueue.command(current,p));}
 if(path==='/api/intelligence/action'&&method==='POST'){const p=JSON.parse((await body(req)).toString());if(!auth(req))return json(res,401,{message:'Session changed.'});return json(res,200,await intelligence.action(p,user,()=>auth(req)?.user));}
 if(path==='/api/library/context'&&method==='GET'){
  const d=projectFor(getData(),user);d.collections.collections=visibleCollections(d,role);d.databaseEngine=databaseMode;d.assets.assets=[];d.rights.records=[];d.workspaces.workspaces=[];d.portalShares=[];return json(res,200,decorate(d));
 }
 if(path==='/api/library/search'&&method==='POST'){
  const p=JSON.parse((await body(req)).toString());if(!auth(req))return json(res,401,{message:'Session changed.'});
  const d=projectFor(getData(),user);const result=store.catalog(d,role,p);project({assets:{assets:result.assets}});return json(res,200,result);
 }
 if(path==='/api/data'&&method==='GET')return json(res,200,view(getData(),user));
 if(path.startsWith('/api/microsoft')){
  if(!manager)return json(res,403,{message:'Microsoft integration management access required.'});
  if(path==='/api/microsoft'&&method==='GET')return json(res,200,microsoft.view(user));
  if(method==='POST'&&['/api/microsoft/scan','/api/microsoft/import'].includes(path)){const p=JSON.parse((await body(req)).toString());const valid=()=>auth(req)?.user.id===user.id&&auth(req)?.user.version===user.version;if(!valid())return json(res,401,{message:'Session changed.'});return json(res,200,await (path.endsWith('/scan')?microsoft.scan(user,p.confirm,valid):microsoft.ingest(user,p,valid)));}
  return json(res,404,{message:'Not found.'});
 }
 if(path.startsWith('/api/storage')&&!manager)return json(res,403,{message:'Storage management access required.'});

 if(path==='/api/storage'&&method==='GET'){
  const d=getData();
  return json(res,200,{providers:['directory','sharepoint','s3'].map(id=>({id,configured:providers.has(id)})),assets:d.assets.assets.map(a=>({id:a.id,title:a.title,county:a.county,local:existsSync(join(originals,originalKey(a))),eligible:usageAllowed(a,d,role,'internal'),rights:statusFor(a,d)})),replicas:store.replicas().map(r=>({assetId:r.assetId,provider:r.provider,status:r.status,at:r.at,activeDestination:providers.get(r.provider)?.destination===r.destination,followUp:!d.assets.assets.some(a=>a.id===r.assetId&&usageAllowed(a,d,role,'internal'))}))});
 }
 if(path==='/api/storage/action'&&method==='POST'){
  const {assetId,provider,action,confirm}=JSON.parse((await body(req)).toString());if(!auth(req))return json(res,401,{message:'Session changed.'});const p=providers.get(provider);if(!p||!['copy','verify','restore'].includes(action)||confirm!==true)return json(res,400,{message:'Choose a configured provider and confirm the operation.'});
  const d=getData(),a=d.assets.assets.find(a=>a.id===assetId);if(!a||!usageAllowed(a,d,role,'internal'))return json(res,403,{message:'Internal-use rights approval required.'});
  const key=objectKey(a),checksum=a.technicalMetadata.checksumSha256,local=join(originals,originalKey(a)),lock=a.id;if(busy.has(lock))return json(res,409,{message:'An operation is already running for this asset.'});busy.add(lock);
  const record=status=>store.saveReplica({assetId:a.id,provider:p.id,destination:p.destination,key,checksum,status,at:new Date().toISOString()});
  const permitted=()=>{const current=getData(),asset=current.assets.assets.find(x=>x.id===assetId);return Boolean(asset&&asset.technicalMetadata.checksumSha256===checksum&&usageAllowed(asset,current,role,'internal')&&auth(req)?.user.id===actor&&auth(req)?.user.roleId===user.roleId);};
  try{
   if(!permitted())return json(res,403,{message:'Access changed.'});
   if(action==='copy'){if(!existsSync(local))return json(res,404,{message:'Import the original first.'});const bytes=verify(readFileSync(local),checksum);record('in-progress');await p.put(key,bytes,checksum);}
   const bytes=verify(await p.read(key),checksum);record('verified');
   if(!permitted())return json(res,409,{message:'Rights or session changed during operation. Any replica needs follow-up.'});
   if(action==='restore'){if(existsSync(local))verify(readFileSync(local),checksum);else writeFileSync(local,bytes,{flag:'wx',mode:0o600});}
   return json(res,200,{message:action==='restore'?'Original verified and available locally.':'Replica checksum verified.',status:'verified'});
  }catch(e){record('needs-review');return json(res,400,{message:'Storage operation failed or could not be verified. Check destination and checksum before retrying.'});}finally{busy.delete(lock);}
 }
 if(path==='/api/events'&&method==='POST'){
  const p=JSON.parse((await body(req)).toString());if(!auth(req))return json(res,401,{message:'Session changed.'});const d=getData();if(p.revision!==d.reviewRevision)return json(res,409,{message:'Records changed. Reload and retry.'});
  if(p.kind==='rights-edit'&&p.payload?.status==='approved'&&(!p.payload.evidenceReference?.trim()||!p.payload.copyrightHolder?.trim()||!p.payload.license?.trim()))return json(res,400,{message:'Approval requires evidence reference, copyright holder and license.'});
  if(['share-create','share-revoke'].includes(p.kind))return json(res,400,{message:'External sharing is not enabled.'});
  if(['suggestion','verify-suggestion'].includes(p.kind)&&!d.assets.assets.some(a=>a.id===p.assetId&&canReviewPreview(a,d,role)))return json(res,403,{message:'Suggestion access restricted.'});
  if(p.kind==='download')return json(res,400,{message:'Use the protected original download endpoint.'});
  const event={id:randomUUID(),actorId:actor,at:new Date().toISOString(),assetId:p.assetId,kind:p.kind,payload:p.payload};const outcome=applyRightsCommand(d,event,user,role);if(outcome===null&&!applyEvent(d,event))return json(res,400,{message:'Invalid or unauthorized change.'});if(event.kind?.startsWith('workspace-'))recordWorkspaceActivity(d,event,user,accounts);return json(res,200,{ok:true,data:view(store.save(d,p.revision,actor,p.kind,event),user),message:outcome||'Saved to the database.'});
 }
 if(path.startsWith('/api/transfers')){
  if(!role.permissions.includes('asset.upload'))return json(res,403,{message:'Upload access required.'});
  if(path==='/api/transfers'&&method==='GET')return json(res,200,{transfers:transfers.list(user),chunkBytes});
  if(path==='/api/transfers/chunk'&&method==='POST'){if(req.headers['content-type']!=='application/octet-stream')return json(res,415,{message:'Binary chunk required.'});const bytes=await body(req,chunkBytes);const current=auth(req)?.user;if(!current||current.id!==actor)return json(res,401,{message:'Session changed.'});return json(res,200,transfers.chunk(current,u.searchParams.get('id'),Number(u.searchParams.get('offset')),bytes));}
  if(path==='/api/transfers/action'&&method==='POST'){const p=JSON.parse((await body(req,8192)).toString()),current=auth(req)?.user;if(!current||current.id!==actor)return json(res,401,{message:'Session changed.'});if(p.action==='discard')return json(res,200,transfers.discard(current,p.id));if(!processorReady)return json(res,503,{message:'Media processor unavailable.'});if(p.action==='start')return json(res,200,transfers.start(current,p));if(p.action==='finish')return json(res,202,transfers.finish(current,p.id));}
  return json(res,404,{message:'Not found.'});
 }
 if(path==='/api/ingestion'&&method==='GET'){if(!role.permissions.includes('asset.upload')&&!manager)return json(res,403,{message:'Upload access required.'});return json(res,200,{processorReady,scannerMode:security.config.mode,jobs:ingestion.list(user)});}
 if(path==='/api/ingestion/action'&&method==='POST'){if(!role.permissions.includes('asset.upload')&&!manager)return json(res,403,{message:'Upload access required.'});const p=JSON.parse((await body(req)).toString());if(!auth(req))return json(res,401,{message:'Session changed.'});return json(res,200,ingestion.action(user,p.id,p.action));}
 if((path==='/api/upload'||path==='/api/ingestion')&&method==='POST'){
  if(!role.permissions.includes('asset.upload'))return json(res,403,{message:'Upload access required.'});if(!processorReady)return json(res,503,{message:'Install FFmpeg and FFprobe, then restart MediaVault.'});
  if(req.headers['content-type']!=='application/octet-stream')return json(res,415,{message:'Select a supported media file.'});const packet=await body(req,41*1024*1024+4);if(!auth(req))return json(res,401,{message:'Session changed.'});let b=packet; // Compatibility with old JPEG clients: discard their untrusted thumbnail.
  if(path==='/api/upload'){if(packet.length<5)throw Error('Invalid upload packet.');const n=packet.readUInt32BE(0);if(n<10||n>1024*1024||n+4>=packet.length)throw Error('Invalid upload packet.');b=packet.subarray(n+4);}
  const filename=basename((u.searchParams.get('filename')||'photo.jpg').replace(/\\/g,'/')).slice(0,160),county=u.searchParams.get('county')||'',title=(u.searchParams.get('title')||filename).trim().slice(0,120);const job=ingestion.stage(user,b,filename,county,title);return json(res,202,{id:job.id,status:job.status,message:'File queued for server processing.'});
 }
 const shareMatch=/^\/api\/collaboration\/share\/([a-f0-9-]{36})\/download$/.exec(path);if(shareMatch&&method==='GET'){
  const d=getData(),s=shareForDownload(d,shareMatch[1],user,accounts),a=d.assets.assets.find(a=>a.id===s.assetId),p=join(originals,originalKey(a));if(!existsSync(p))return json(res,404,{message:'Original not imported.'});verify(readFileSync(p),a.technicalMetadata.checksumSha256);a.usageLog.push({id:randomUUID(),event:'original-download-request',actorId:actor,audience:['partner','donor','public'].includes(role.id)?role.id:'staff',usage:s.usage,shareId:s.id,occurredAt:new Date().toISOString(),followUpRequired:false,demo:false});store.save(d,d.reviewRevision,actor,'share-download',{id:a.id,shareId:s.id,usage:s.usage});return file(res,p,a.technicalMetadata.originalFilename||originalKey(a));
 }
 const m=/^\/api\/media\/([a-z0-9-]+)\/(preview|original|playback)$/.exec(path);if(m&&method==='GET'){
  const d=getData(),a=d.assets.assets.find(a=>a.id===m[1]);if(!a)return json(res,404,{message:'Unknown asset.'});
  if(m[2]==='playback'){if(a.type!=='video'||!canReviewPreview(a,d,role))return json(res,403,{message:'Playback restricted.'});return playback(req,res,join(previews,a.id+'.mp4'));}
  if(m[2]==='preview'){if(!canReviewPreview(a,d,role))return json(res,403,{message:'Preview restricted.'});const p=join(previews,a.id+'.jpg'),s=join(seed,'previews',a.id+'.jpg');return file(res,existsSync(p)?p:existsSync(s)?s:join(previews,a.id+'.jpg'));}
  const usage=u.searchParams.get('usage');if(!usageAllowed(a,d,role,usage))return json(res,403,{message:'Download denied by rights policy.'});const p=join(originals,originalKey(a));if(!existsSync(p))return json(res,404,{message:'Original not imported.'});verify(readFileSync(p),a.technicalMetadata.checksumSha256);a.usageLog.push({id:randomUUID(),event:'original-download-request',actorId:actor,audience:['partner','donor','public'].includes(role.id)?role.id:'staff',usage,occurredAt:new Date().toISOString(),followUpRequired:false,demo:false});store.save(d,d.reviewRevision,actor,'original-download',{id:a.id,usage});return file(res,p,a.technicalMetadata.originalFilename||originalKey(a));
 }
 if(method==='GET'&&(path==='/'||/^\/[a-z-]+\.html$/.test(path)||/^\/js\/[a-zA-Z0-9_\/-]+\.js$/.test(path))){const p=resolve(root,'.'+(path==='/'?'/index.html':path));if(p.startsWith(root+sep))return file(res,p);}
 return json(res,404,{message:'Not found.'});
 }catch(e){console.error(deploy.secure?JSON.stringify({event:'request-error',id:requestId,status:e.status||400}):e.message);if(!res.headersSent)json(res,e.status||400,{message:e.status===413?'File too large.':e.diagnostic?'Database operation failed. Contact your administrator.':deploy.secure&&(!e.status||e.status>=500)?'Request failed. Check inputs or contact administrator.':e.message});else res.end();}
});
if(processorReady)ingestion.kick();
server.requestTimeout=240000;server.headersTimeout=15000;server.keepAliveTimeout=5000;server.maxHeadersCount=64;
async function shutdown(){if(stopping)return;stopping=true;readiness.stop();const drained=new Promise(r=>server.close(r));await Promise.all([drained,ingestion.stop(),aiQueue.stop()]);intelligence.close();aiQueue.close();microsoft.close();ingestion.close();security.close();store.close();accounts.close();closeDatabase();releaseLock();process.exit(0);}
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);if(tenant&&process.env.MV_MANAGED_IPC_SHUTDOWN==='yes'&&process.send)process.on('message',m=>{if(m?.type==='mediavault-tenant-shutdown')void shutdown();});if(process.env.MV_TEST_IPC_SHUTDOWN==='yes'&&process.send)process.on('message',m=>{if(m?.type==='mediavault-test-shutdown')void shutdown();});
server.listen(port,deploy.bind,()=>{console.log(`MediaVault: ${deploy.secure?deploy.origin:'http://127.0.0.1:'+port}\n${accounts.initialPassword?(process.env.MEDIAVAULT_PASSWORD?'Use your configured initial administrator password.':'Initial administrator password: '+accounts.initialPassword):'Use your existing administrator password.'}\nDatabase: ${databaseMode}\nPrivate storage: ${storage}`);});
