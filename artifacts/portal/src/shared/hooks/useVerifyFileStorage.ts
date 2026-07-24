import { openDB } from "idb";

const DB_NAME_REGIS = "verifyFilesDB";
const DB_VERSION = 2;

// Helper function to initialize DB (can be used outside React components)
const initDB = () =>
  openDB(DB_NAME_REGIS, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("documentBusines")) {
        db.createObjectStore("documentBusines");
      }
      if (!db.objectStoreNames.contains("mineral_stockyardsFiles")) {
        db.createObjectStore("mineral_stockyardsFiles");
      }
      if (!db.objectStoreNames.contains("mining_machine_images")) {
        db.createObjectStore("mining_machine_images");
      }
      if (!db.objectStoreNames.contains("mining_machine_docs")) {
        db.createObjectStore("mining_machine_docs");
      }
    },
  });

// Standalone function to clear all files (can be used outside React)
export const clearAllFilesFromIndexedDB = async () => {
  try {
    const db = await initDB();
    await db
      .transaction("documentBusines", "readwrite")
      .objectStore("documentBusines")
      .clear();
    await db
      .transaction("mineral_stockyardsFiles", "readwrite")
      .objectStore("mineral_stockyardsFiles")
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

  // Save files with group index (e.g., stockyard index)
  const saveGroupedFilesToIndexedDB = async (
    storeName: string,
    groupIndex: number,
    files: File[]
  ) => {
    const db = await initDB();
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const fileData = {
        name: file.name,
        type: file.type,
        lastModified: file.lastModified,
        blob: file,
        groupIndex: groupIndex,
      };
      // Use unique key: groupIndex_fileIndex_filename
      const key = `${groupIndex}_${i}_${file.name}`;
      await store.put(fileData, key);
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

  // Load files by group index
  const loadGroupedFilesFromIndexedDB = async (
    storeName: string,
    groupIndex: number
  ): Promise<File[]> => {
    const db = await initDB();
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const allFiles = await store.getAll();

    // Filter files by groupIndex
    return allFiles
      .filter((f: any) => f.groupIndex === groupIndex)
      .map((f: any) => {
        return new File([f.blob], f.name, {
          type: f.type,
          lastModified: f.lastModified,
        });
      });
  };

  // Load all grouped files and return as array of arrays (indexed by groupIndex)
  const loadAllGroupedFilesFromIndexedDB = async (
    storeName: string
  ): Promise<File[][]> => {
    const db = await initDB();
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const allFiles = await store.getAll();

    // Group files by groupIndex
    const groupedMap = new Map<number, any[]>();
    for (const file of allFiles) {
      const groupIndex = file.groupIndex ?? 0;
      if (!groupedMap.has(groupIndex)) {
        groupedMap.set(groupIndex, []);
      }
      groupedMap.get(groupIndex)!.push(file);
    }

    // Convert to array of arrays, filling gaps with empty arrays
    const maxIndex = Math.max(...Array.from(groupedMap.keys()), -1);
    const result: File[][] = [];
    for (let i = 0; i <= maxIndex; i++) {
      const filesInGroup = groupedMap.get(i) || [];
      result.push(
        filesInGroup.map((f: any) => {
          return new File([f.blob], f.name, {
            type: f.type,
            lastModified: f.lastModified,
          });
        })
      );
    }
    return result;
  };

  // save mining machine docs - uses grouped storage with machine index
  const saveMiningMachineDocsToIndexedDB = async (
    storeName: string,
    machineIndex: number,
    files: File[]
  ) => saveGroupedFilesToIndexedDB(storeName, machineIndex, files);

  // save mining machine images - uses grouped storage with machine index
  const saveMiningMachineImagesToIndexedDB = async (
    storeName: string,
    machineIndex: number,
    files: File[]
  ) => saveGroupedFilesToIndexedDB(storeName, machineIndex, files);

  // get mining machine docs - loads all grouped files from IndexedDB
  const getMiningMachineDocsFromIndexedDB = async (
    storeName: string
  ): Promise<File[][]> => loadAllGroupedFilesFromIndexedDB(storeName);

  // get mining machine images - loads all grouped files from IndexedDB
  const getMiningMachineImagesFromIndexedDB = async (
    storeName: string
  ): Promise<File[][]> => loadAllGroupedFilesFromIndexedDB(storeName);
  // clear mining machine docs
  const clearMiningMachineFromIndexedDB = async () => {
    const db = await initDB();
    await db
      .transaction("mining_machine_images", "readwrite")
      .objectStore("mining_machine_images")
      .clear();
    await db
      .transaction("mining_machine_docs", "readwrite")
      .objectStore("mining_machine_docs")
      .clear();

    db.close();
  };

  return {
    saveFilesToIndexedDB,
    saveGroupedFilesToIndexedDB,
    loadFilesFromIndexedDB,
    loadGroupedFilesFromIndexedDB,
    loadAllGroupedFilesFromIndexedDB,
    clearAllFilesFromIndexedDB,
    // mining machine docs
    saveMiningMachineDocsToIndexedDB,
    getMiningMachineDocsFromIndexedDB,
    // mining machine images
    saveMiningMachineImagesToIndexedDB,
    getMiningMachineImagesFromIndexedDB,
    // clear mining machine
    clearMiningMachineFromIndexedDB,
  };
};
