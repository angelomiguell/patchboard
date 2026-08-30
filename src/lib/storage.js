// Works both inside a Claude artifact (window.storage) and as a standalone
// deployed page (falls back to localStorage).
const hasClaudeStorage =
  typeof window !== "undefined" && !!window.storage && typeof window.storage.get === "function";

export async function storageGet(key) {
  if (hasClaudeStorage) {
    try {
      return await window.storage.get(key);
    } catch (e) {
      /* fall through */
    }
  }
  try {
    const v = localStorage.getItem(key);
    return v !== null ? { value: v } : null;
  } catch (e) {
    return null;
  }
}

export async function storageSet(key, value) {
  if (hasClaudeStorage) {
    try {
      return await window.storage.set(key, value);
    } catch (e) {
      /* fall through */
    }
  }
  try {
    localStorage.setItem(key, value);
    return { value };
  } catch (e) {
    console.warn("no persistent storage available", e);
    return null;
  }
}
