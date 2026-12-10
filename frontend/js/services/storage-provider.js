// Provider selection for hybrid-ready architecture. Edit here to extend provider selection for hybrid-ready architecture.
import { config } from "../core/config.js";
import { localStorageAdapter } from "./adapters/local-storage-adapter.js";
// Extension point: future SharePoint and object-storage adapters implement previewPath.
export function getStorageProvider() {
  if (config.activeStorageAdapter !== "local-private") throw new Error("Local private storage is active.");
  return localStorageAdapter;
}
