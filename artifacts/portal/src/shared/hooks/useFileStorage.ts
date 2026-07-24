import { openDB } from "idb";

const DB_NAME_REGIS = "regisFilesDB";
const DB_VERSION = 1;

// Helper function to initialize DB (can be used outside React components)
const initDB = () =>
  openDB(DB_NAME_REGIS, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("logoFiles")) {
        db.createObjectStore("logoFiles");
      }
      if (!db.objectStoreNames.contains("logoFilesPdf")) {
        db.createObjectStore("logoFilesPdf");
      }

      if (!db.objectStoreNames.contains("enterpriseFiles")) {
        db.createObjectStore("enterpriseFiles");
      }
      if (!db.objectStoreNames.contains("enterpriseFilesPdf")) {
        db.createObjectStore("enterpriseFilesPdf");
      }

      if (!db.objectStoreNames.contains("imageStore")) {
        db.createObjectStore("imageStore");
      }
      if (!db.objectStoreNames.contains("pdfStore")) {
        db.createObjectStore("pdfStore");
      }

      // userImageFiles
      if (!db.objectStoreNames.contains("userImageFiles")) {
        db.createObjectStore("userImageFiles");
      }
      // userPdfFiles
      if (!db.objectStoreNames.contains("userPdfFiles")) {
        db.createObjectStore("userPdfFiles");
      }
    },
  });

// Standalone function to clear all files (can be used outside React)
export const clearAllFilesFromIndexedDB = async () => {
  try {
    const db = await initDB();
    await db
      .transaction("logoFiles", "readwrite")
      .objectStore("logoFiles")
      .clear();

    await db
      .transaction("logoFilesPdf", "readwrite")
      .objectStore("logoFilesPdf")
      .clear();

    await db
      .transaction("enterpriseFiles", "readwrite")
      .objectStore("enterpriseFiles")
      .clear();

    await db
      .transaction("enterpriseFilesPdf", "readwrite")
      .objectStore("enterpriseFilesPdf")
      .clear();

    await db
      .transaction("imageStore", "readwrite")
      .objectStore("imageStore")
      .clear();
    await db
      .transaction("pdfStore", "readwrite")
      .objectStore("pdfStore")
      .clear();

    await db
      .transaction("userImageFiles", "readwrite")
      .objectStore("userImageFiles")
      .clear();
    await db
      .transaction("userPdfFiles", "readwrite")
      .objectStore("userPdfFiles")
      .clear();

    db.close();
  } catch (err) {
    console.log(err);
  }
};

export const useFileStorage = () => {
  const saveFilesToIndexedDB = async (storeName: string, files: File[]) => {
    const db = await initDB();
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);

    for (const file of files) {
      const fileData = {
        name: file.name,
        type: file.type,
        lastModified: file.lastModified,
        blob: file,
      };
      await store.put(fileData, file.name);
    }

    await tx.done;
  };

  const loadFilesFromIndexedDB = async (storeName: string): Promise<File[]> => {
    const db = await initDB();
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const allFiles = await store.getAll();

    return allFiles.map((f: any) => {
      return new File([f.blob], f.name, {
        type: f.type,
        lastModified: f.lastModified,
      });
    });
  };

  // clear file
  const clearFileFromIndexedDB = async (storeName: string) => {
    const db = await initDB();
    await db.transaction(storeName, "readwrite").objectStore(storeName).clear();
  };

  return {
    saveFilesToIndexedDB,
    loadFilesFromIndexedDB,
    clearAllFilesFromIndexedDB, // Re-export for hook users
    clearFileFromIndexedDB,
  };
};
