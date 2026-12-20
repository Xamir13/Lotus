const DB_NAME = "lotus-private-assets";
const STORE_NAME = "assets";
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("ذخیره‌سازی در این مرورگر در دسترس نیست."));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("بازکردن فضای ذخیره‌سازی ناموفق بود."));
  });
}
export async function saveAsset(id: string, file: Blob): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put({ id, file });
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error ?? new Error("ذخیرهٔ فایل ناموفق بود."));
  }); db.close();
}
export async function getAsset(id: string): Promise<Blob | null> {
  const db = await openDb();
  const result = await new Promise<Blob | null>((resolve, reject) => {
    const req = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve((req.result?.file as Blob | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error("خواندن فایل ناموفق بود."));
  }); db.close(); return result;
}
export async function deleteAsset(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error ?? new Error("حذف فایل ناموفق بود."));
  }); db.close();
}