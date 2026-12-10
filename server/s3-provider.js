// Private, path-style S3 replica transport; no browser credentials, listing, deletes or presigned URLs.
import {createHash,createHmac} from 'node:crypto';
import {digest,verify} from './storage-provider.js';
const MAX=40*1024*1024;
const hash=b=>createHash('sha256').update(b).digest('hex');
const hmac=(key,data)=>createHmac('sha256',key).update(data).digest();
const safeKey=k=>{if(typeof k!=='string'||!(/^[a-z0-9-]+-[a-f0-9]{64}\.(jpg|png|webp|tiff|mp4)$/).test(k))throw Error('Invalid replica key.');return k;};
export function s3Provider(env=process.env,request=fetch,clock=()=>new Date()){
 const names=['MV_S3_ENDPOINT','MV_S3_REGION','MV_S3_BUCKET','MV_S3_PREFIX','MV_S3_ACCESS_KEY','MV_S3_SECRET_KEY'];
 if(!names.some(k=>env[k]))return null;
 if(env.MV_S3_APPROVED!=='yes'||!names.every(k=>env[k]))throw Error('S3 replica requires explicit approval and complete private settings.');
 const [endpoint,region,bucket,prefix,access,secret]=names.map(k=>env[k]);let url;try{url=new URL(endpoint);}catch{throw Error('Invalid S3 endpoint.');}
 if(url.username||url.password||url.pathname!=='/'||url.search||url.hash||!(url.protocol==='https:'||(url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname))))throw Error('S3 endpoint must be HTTPS or loopback HTTP.');
 if(!/^[a-z0-9-]{1,40}$/.test(region)||!(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/).test(bucket)||!(/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/).test(prefix)||prefix.length>180||!(/^[A-Za-z0-9_-]{3,128}$/).test(access)||secret.length>1024||/[\r\n]/.test(secret))throw Error('Invalid S3 settings.');
 const token=env.MV_S3_SESSION_TOKEN;if(token&&(/[\r\n]/.test(token)||token.length>8192))throw Error('Invalid S3 session token.');
 async function call(method,key,bytes){const path='/'+bucket+'/'+prefix+'/'+safeKey(key),payload=bytes||Buffer.alloc(0),date=clock().toISOString().replace(/[:-]|\.\d{3}/g,''),day=date.slice(0,8),scope=`${day}/${region}/s3/aws4_request`;
  const headers={'host':url.host,'x-amz-content-sha256':hash(payload),'x-amz-date':date};if(token)headers['x-amz-security-token']=token;if(method==='PUT'){headers['content-type']='application/octet-stream';headers['if-none-match']='*';}
  const keys=Object.keys(headers).sort(),signed=keys.join(';'),canonical=[method,path,'',keys.map(k=>k+':'+headers[k].trim()+'\n').join(''),signed,hash(payload)].join('\n');const signing=hmac(hmac(hmac(hmac('AWS4'+secret,day),region),'s3'),'aws4_request');const sig=hmac(signing,['AWS4-HMAC-SHA256',date,scope,hash(canonical)].join('\n')).toString('hex');headers.authorization=`AWS4-HMAC-SHA256 Credential=${access}/${scope}, SignedHeaders=${signed}, Signature=${sig}`;
  return request(new URL(path,url),{method,headers,body:method==='PUT'?payload:undefined,redirect:'error',signal:AbortSignal.timeout(90000)});
 }
 async function read(key){const r=await call('GET',key);if(r.status===404){await r.body?.cancel();return null;}if(!r.ok){await r.body?.cancel();throw Error(`S3 read failed (${r.status}).`);}const declared=r.headers.get('content-length');if(declared&&Number(declared)>MAX){await r.body?.cancel();throw Error('Replica exceeds supported size.');}let size=0;const chunks=[];if(!r.body)throw Error('Replica response missing.');for await(const c of r.body){size+=c.length;if(size>MAX)throw Error('Replica exceeds supported size.');chunks.push(Buffer.from(c));}return Buffer.concat(chunks);}
 return {id:'s3',destination:digest(`${url.origin}|${region}|${bucket}|${prefix}`),read,async put(key,bytes,checksum){verify(bytes,checksum);const old=await read(key);if(old!==null){verify(old,checksum);return;}const r=await call('PUT',key,bytes);await r.body?.cancel();if(!r.ok&&r.status!==412)throw Error(`S3 write failed (${r.status}).`);verify(await read(key),checksum);}};
}
