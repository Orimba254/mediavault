// Storage wrapper with in-memory fallback. Edit here to extend storage wrapper with in-memory fallback.
const prefix = "mediavault.batch1.";
const memory = new Map();
export function read(key, fallback = null) {
  try {
    const value = localStorage.getItem(prefix + key);
    return value === null ? (memory.get(key) ?? fallback) : JSON.parse(value);
  } catch {
    return memory.get(key) ?? fallback;
  }
}
export function write(key, value) {
  memory.set(key, value);
  try {
    localStorage.setItem(prefix + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function remove(key) {
  memory.delete(key);
  try {
    localStorage.removeItem(prefix + key);
  } catch {/* memory fallback */ }
}
