// Protected media URL adapter. Edit here to support additional storage providers.
export const localStorageAdapter=Object.freeze({previewPath(asset){const path=asset.storage?.previewPath||'';return /^\/api\/media\/[a-z0-9-]+\/preview$/.test(path)?path:null;}});
