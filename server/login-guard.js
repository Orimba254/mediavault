// Bounded, per-instance abuse controls; never use untrusted forwarded client IPs.
import {createHash} from 'node:crypto';
export function loginGuard({clock=Date.now,windowMs=15*60000,lockMs=60000,maxFailures=5,capacity=2048,globalLimit=60,globalWindow=60000}={}){
 const buckets=new Map();let requests=[];const key=(scope,name)=>createHash('sha256').update(scope+'\0'+(typeof name==='string'?name.trim().toLowerCase().slice(0,120):'')).digest('hex');
 function take(scope,name){const now=clock(),id=key(scope,name);requests=requests.filter(t=>t>now-globalWindow);for(const [k,b] of buckets)if(b.until<=now&&b.expires<=now)buckets.delete(k);if(requests.length>=globalLimit)return {retry:Math.max(1,Math.ceil((requests[0]+globalWindow-now)/1000))};requests.push(now);let b=buckets.get(id);if(b?.until>now)return {retry:Math.ceil((b.until-now)/1000)};if(!b){if(buckets.size>=capacity)return {retry:60};b={failures:0,expires:now+windowMs,until:0};buckets.set(id,b);}return {id};}
 function result(ticket,success){if(!ticket.id)return;const b=buckets.get(ticket.id);if(!b)return;if(success){buckets.delete(ticket.id);return;}if(++b.failures>=maxFailures){b.until=clock()+lockMs;b.failures=0;}b.expires=clock()+windowMs;}
 return {take,result,summary:()=>({trackedBuckets:buckets.size,lockedBuckets:[...buckets.values()].filter(b=>b.until>clock()).length,attemptLimitPerMinute:globalLimit,lockSeconds:lockMs/1000})};
}
export function sessionAlive(record,now=Date.now(),idleMs=30*60000){return !!record&&record.expiry>now&&record.lastSeen+idleMs>now;}
