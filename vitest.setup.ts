// Provide an in-memory localStorage polyfill when Node's Web Storage API is unavailable or unconfigured.
function needsLocalStoragePolyfill(): boolean {
  try {
    if (typeof globalThis.localStorage === 'undefined') return true;
    const probeKey = '__vitest_storage_probe__';
    globalThis.localStorage.setItem(probeKey, '1');
    globalThis.localStorage.removeItem(probeKey);
    return false;
  } catch {
    return true;
  }
}

if (needsLocalStoragePolyfill()) {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, String(value));
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
      clear: () => {
        store.clear();
      },
      key: (index: number) => Array.from(store.keys())[index] ?? null,
      get length() {
        return store.size;
      },
    },
    configurable: true,
    writable: true,
  });
}
