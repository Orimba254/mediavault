// URL query helpers. Edit here to extend url query helpers.
export function query(key, fallback = "") {
  return new URLSearchParams(location.search).get(key) ?? fallback;
}
export function pageUrl(page, params = {}) {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== "" && v !== null && v !== undefined) search.set(k, v);
  return `${page}${search.size ? `?${search}` : ""}`;
}
