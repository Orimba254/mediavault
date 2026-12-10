// Simulated intake; no file content is read, retained or transmitted. Edit here to change accepted types and limits.
import { config } from '../core/config.js';
export function classifyFile(file) {
  const type = file.type || '';
  const extension = file.name.split('.').pop().toLowerCase();
  if (/^(jpg|jpeg|png|webp|tif|tiff|dng|cr2|cr3|nef|arw)$/.test(extension) && (!type || type.startsWith('image/') || type === 'application/octet-stream')) return 'photo';
  if (/^(mp4|mov|webm|m4v)$/.test(extension) && (!type || type.startsWith('video/') || type === 'application/octet-stream')) return 'video';
  if (/^(pdf|docx|pptx|xlsx|txt)$/.test(extension)) return 'document';
  if (/^(svg|ai|eps)$/.test(extension)) return 'brand-asset';
  return null;
}
export function stageFiles(files, existing, ctx) {
  if (!ctx.role.permissions.includes('asset.upload')) return { accepted: [], rejected: ['This demo role cannot upload.'] };
  const accepted = [], rejected = [];
  const signatures = new Set(existing.map(f=>f.signature));
  for (const f of files) {
    const type = classifyFile(f);
    const max = config.fileSizeLimits[({photo:'photoMB',video:'videoMB',document:'documentMB','brand-asset':'brandAssetMB'})[type]];
    const signature = `${f.name}|${f.size}|${f.lastModified}`;
    if (!type || !Number.isFinite(f.size) || f.size <= 0 || f.size > max*1024*1024) { rejected.push(`${f.name}: unsupported type, empty file or exceeds size limit.`); continue; }
    if (signatures.has(signature)) { rejected.push(`${f.name}: possible duplicate in this queue.`); continue; }
    signatures.add(signature);
    accepted.push({ name:f.name, size:f.size, type, signature, status:'Pending consent review' });
  }
  return { accepted, rejected };
}
