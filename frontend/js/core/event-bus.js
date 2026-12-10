// Shared application events. Edit here to extend shared application events.
const bus = new EventTarget();
export function emit(name, detail) {
  bus.dispatchEvent(new CustomEvent(name, { detail }));
}
export function on(name, listener) {
  bus.addEventListener(name, listener);
  return () => bus.removeEventListener(name, listener);
}
