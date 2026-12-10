// Dependency-free ZIP writer (stored entries). Edit here to add safe archive formats.
const encoder=new TextEncoder();
export function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
export function zipBytes(entries){
  const locals=[],central=[];let offset=0,centralSize=0;
  for(const {name,data} of entries){
    if(!/^[a-z0-9][a-z0-9.-]*$/i.test(name))throw new Error('Invalid archive filename');
    const n=encoder.encode(name),b=typeof data==='string'?encoder.encode(data):data,crc=crc32(b);
    const l=new Uint8Array(30+n.length),v=new DataView(l.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(12,33,true);v.setUint32(14,crc,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);l.set(n,30);locals.push(l,b);
    const c=new Uint8Array(46+n.length),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(14,33,true);w.setUint32(16,crc,true);w.setUint32(20,b.length,true);w.setUint32(24,b.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);c.set(n,46);central.push(c);centralSize+=c.length;offset+=l.length+b.length;
  }
  const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,entries.length,true);e.setUint16(10,entries.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
  const result=new Uint8Array(offset+centralSize+22);let pos=0;for(const part of [...locals,...central,end]){result.set(part,pos);pos+=part.length;}return result;
}
export const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function essayHtml(title,figures){return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title></head><body><main><h1>${escapeHtml(title)}</h1><p>Draft for review; publication rights must be respected.</p>${figures.map(f=>`<figure><img src="${/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(f.url)?f.url:''}" alt="${escapeHtml(f.alt)}" width="640"><figcaption>${escapeHtml(f.caption)}</figcaption></figure>`).join('\n')}</main></body></html>`;}
