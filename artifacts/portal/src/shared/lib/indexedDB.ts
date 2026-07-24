// IndexedDB helper for storing files

const DB_NAME = "mts_exporter_db";
const DB_VERSION = 1;
const STORE_NAME = "files";

interface StoredFile {
  id: string;
  file: File;
  url: string;
  type: number; // 1 = image, 2 = pdf
}

// Open IndexedDB connection
const openDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      reject(new Error(request.error?.message));
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
  });
};

// Save files to IndexedDB
export const saveFilesToIndexedDB = async (
  key: string,
  files: { file: File; url: string; type: number }[]
): Promise<void> => {
  try {
    const db = await openDB();
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);

    const data: StoredFile[] = files.map((f, index) => ({
      id: `${key}_${index}`,
      file: f.file,
      url: f.url,
      type: f.type,
    }));

    // Clear existing files with the same key prefix
    const getAllRequest = store.getAllKeys();
    await new Promise<void>((resolve, reject) => {
      getAllRequest.onsuccess = () => {
        const keys = getAllRequest.result as string[];
        for (const k of keys.filter((k) => k.startsWith(`${key}_`))) {
          store.delete(k);
        }
        resolve();
      };
      getAllRequest.onerror = () =>
        reject(new Error(getAllRequest.error?.message));
    });

    // Save new files
    for (const item of data) {
      store.put(item);
    }

    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new Error(transaction.error?.message));
    });

    db.close();
  } catch (error) {
    console.error("Error saving to IndexedDB:", error);
    throw error;
  }
};

// Save stockyard files (2D array) to IndexedDB
export const saveStockyardFilesToIndexedDB = async (
  baseKey: string,
  filesArray: { file: File; url: string; type: number }[][]
): Promise<void> => {
  try {
    const db = await openDB();
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);

    // Clear existing stockyard files
    const getAllRequest = store.getAllKeys();
    await new Promise<void>((resolve, reject) => {
      getAllRequest.onsuccess = () => {
        const keys = getAllRequest.result as string[];
        for (const k of keys.filter((k) => k.startsWith(`${baseKey}_`))) {
          store.delete(k);
        }
        resolve();
      };
      getAllRequest.onerror = () =>
        reject(new Error(getAllRequest.error?.message));
    });

    // Save new files with stockyard index
    for (
      let stockyardIndex = 0;
      stockyardIndex < filesArray.length;
      stockyardIndex++
    ) {
      const files = filesArray[stockyardIndex];
      for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
        const f = files[fileIndex];
        const item: StoredFile = {
          id: `${baseKey}_${stockyardIndex}_${fileIndex}`,
          file: f.file,
          url: f.url,
          type: f.type,
        };
        store.put(item);
      }
    }

    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new Error(transaction.error?.message));
    });

    db.close();
  } catch (error) {
    console.error("Error saving stockyard files to IndexedDB:", error);
    throw error;
  }
};

// Get files from IndexedDB
export const getFilesFromIndexedDB = async (
  key: string
): Promise<{ file: File; url: string; type: number }[]> => {
  try {
    const db = await openDB();
    const transaction = db.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);

    const getAllRequest = store.getAll();

    const result = await new Promise<StoredFile[]>((resolve, reject) => {
      getAllRequest.onsuccess = () => resolve(getAllRequest.result);
      getAllRequest.onerror = () =>
        reject(new Error(getAllRequest.error?.message));
    });

    db.close();

    return result
      .filter((item) => item.id.startsWith(`${key}_`))
      .map((item) => ({
        file: item.file,
        url: item.url,
        type: item.type,
      }));
  } catch (error) {
    console.error("Error getting from IndexedDB:", error);
    return [];
  }
};

// Get stockyard files from IndexedDB (returns 2D array)
export const getStockyardFilesFromIndexedDB = async (
  baseKey: string
): Promise<{ file: File; url: string; type: number }[][]> => {
  try {
    const db = await openDB();
    const transaction = db.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);

    const getAllRequest = store.getAll();

    const result = await new Promise<StoredFile[]>((resolve, reject) => {
      getAllRequest.onsuccess = () => resolve(getAllRequest.result);
      getAllRequest.onerror = () =>
        reject(new Error(getAllRequest.error?.message));
    });

    db.close();

    // Group by stockyard index
    const filesMap = new Map<
      number,
      { file: File; url: string; type: number }[]
    >();

    const filteredResults = result.filter((item) =>
      item.id.startsWith(`${baseKey}_`)
    );
    for (const item of filteredResults) {
      const parts = item.id.split("_");
      const stockyardIndex = Number.parseInt(parts[parts?.length - 2], 10);

      if (!filesMap.has(stockyardIndex)) {
        filesMap.set(stockyardIndex, []);
      }
      filesMap.get(stockyardIndex)!.push({
        file: item.file,
        url: item.url,
        type: item.type,
      });
    }

    // Convert map to array
    const maxIndex = Math.max(...Array.from(filesMap.keys()), -1);
    const filesArray: { file: File; url: string; type: number }[][] = [];
    for (let i = 0; i <= maxIndex; i++) {
      filesArray[i] = filesMap.get(i) || [];
    }

    return filesArray;
  } catch (error) {
    console.error("Error getting stockyard files from IndexedDB:", error);
    return [];
  }
};

// Clear all files from IndexedDB
export const clearFilesFromIndexedDB = async (key?: string): Promise<void> => {
  try {
    const db = await openDB();
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);

    if (key) {
      // Clear only files with specific key prefix
      const getAllRequest = store.getAllKeys();
      await new Promise<void>((resolve, reject) => {
        getAllRequest.onsuccess = () => {
          const keys = getAllRequest.result as string[];
          for (const k of keys.filter((k) => k.startsWith(`${key}_`))) {
            store.delete(k);
          }
          resolve();
        };
        getAllRequest.onerror = () =>
          reject(new Error(getAllRequest.error?.message));
      });
    } else {
      // Clear all
      store.clear();
    }

    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new Error(transaction.error?.message));
    });

    db.close();
  } catch (error) {
    console.error("Error clearing IndexedDB:", error);
    throw error;
  }
};
// clear db
export const clearAllFilesFromIndexedDB2 = async (): Promise<void> => {
  try {
    const db = await openDB();
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);

    store.clear();

    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new Error(transaction.error?.message));
    });

    db.close();
  } catch (error) {
    console.error("Error clearing all files from IndexedDB:", error);
    throw error;
  }
};
