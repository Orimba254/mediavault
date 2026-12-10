// Keyword search and filter. Edit here to extend basic prototype search and filter.
// Simple keyword matching only; no embeddings or AI.
export function filterAssets(assets, { query = "", type = "", collection = "", county = "" } = {}) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return assets.filter(a => {
    const text = [a.title, a.type, a.county, a.programme, a.thematicArea, a.intervention, a.description, a.credit, a.technicalMetadata?.originalFilename, a.technicalMetadata?.filename, ...(a.draftMetadata?.tags ?? []), ...(a.verifiedMetadata?.tags ?? [])].filter(Boolean).join(" ").toLowerCase();
    return (!type || a.type === type) && (!collection || a.collections.includes(collection)) && (!county || a.county === county) && words.every(w => text.includes(w));
  });
}
