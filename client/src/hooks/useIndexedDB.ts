import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

export interface Attachment {
  id: string;
  name: string;
  data: Blob;
  size: number;
}

export interface StoredFile {
  id: string;
  name: string;
  procedureName?: string;
  categoryName: string;
  isArchived: boolean;
  data: Blob;
  lastModified: number;
  size: number;
  description?: string;
  attachments?: Attachment[];
  createdAt: number;
  archivedAt?: number;
}

export interface Category {
  name: string;
  procedures: StoredFile[];
  archived: StoredFile[];
}

const DB_NAME = 'ProcedureArchiveDB';
const DB_VERSION = 1;
const STORE_NAME = 'files';

export const useIndexedDB = () => {
  const [db, setDb] = useState<IDBDatabase | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);

  const loadCategories = useCallback(
    async (database: IDBDatabase) => {
      try {
        setLoading(true);
        
        // Check if object store exists
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          console.warn('Object store not found, clearing database');
          database.close();
          // Delete and recreate database
          const deleteRequest = indexedDB.deleteDatabase(DB_NAME);
          deleteRequest.onsuccess = () => {
            // Reinitialize database
            const newRequest = indexedDB.open(DB_NAME, DB_VERSION);
            newRequest.onupgradeneeded = (event) => {
              const newDb = (event.target as IDBOpenDBRequest).result;
              if (!newDb.objectStoreNames.contains(STORE_NAME)) {
                const store = newDb.createObjectStore(STORE_NAME, { keyPath: 'id' });
                store.createIndex('categoryName', 'categoryName', { unique: false });
              }
            };
            newRequest.onsuccess = () => {
              setDb(newRequest.result);
              setCategories([]);
              setLoading(false);
            };
          };
          return;
        }
        
        const transaction = database.transaction([STORE_NAME], 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.getAll();

        request.onsuccess = () => {
          const files: StoredFile[] = request.result;
          const categoryMap = new Map<string, Category>();

          files.forEach((file) => {
            if (!categoryMap.has(file.categoryName)) {
              categoryMap.set(file.categoryName, {
                name: file.categoryName,
                procedures: [],
                archived: [],
              });
            }

            const category = categoryMap.get(file.categoryName)!;
            if (file.isArchived) {
              category.archived.push(file);
            } else {
              category.procedures.push(file);
            }
          });

          const categoriesArray = Array.from(categoryMap.values())
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((cat) => ({
              ...cat,
              procedures: cat.procedures.sort((a, b) => a.name.localeCompare(b.name)),
              archived: cat.archived.sort((a, b) => a.name.localeCompare(b.name)),
            }));

          setCategories(categoriesArray);
        };

        request.onerror = () => {
          toast.error('Błąd podczas ładowania kategorii');
        };
      } catch (error) {
        console.error('Error loading categories:', error);
        if (error instanceof Error && error.name === 'NotFoundError') {
          console.warn('Object store not found, clearing database');
          database.close();
          const deleteRequest = indexedDB.deleteDatabase(DB_NAME);
          deleteRequest.onsuccess = () => {
            setDb(null);
            setCategories([]);
            window.location.reload();
          };
        } else {
          toast.error('Błąd podczas ładowania kategorii');
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const initDB = () => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        console.error('Error opening database');
        toast.error('Błąd podczas inicjalizacji bazy danych');
      };

      request.onupgradeneeded = (event) => {
        const database = (event.target as IDBOpenDBRequest).result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          const store = database.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('categoryName', 'categoryName', { unique: false });
        }
      };

      request.onsuccess = () => {
        const database = request.result;
        setDb(database);
        loadCategories(database);
      };
    };

    initDB();
  }, [loadCategories]);

  const createCategory = useCallback(
    async (categoryName: string) => {
      if (!db) {
        toast.error('Baza danych nie jest inicjalizowana');
        return;
      }

      try {
        setLoading(true);
        // Check if category already exists
        if (categories.some((c) => c.name === categoryName)) {
          toast.error('Kategoria już istnieje');
          return;
        }

        // Add a marker file to represent the category
        const markerId = `${categoryName}__marker__`;
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);

        const markerFile: StoredFile = {
          id: markerId,
          name: '__category_marker__',
          categoryName,
          isArchived: false,
          data: new Blob(),
          lastModified: Date.now(),
          size: 0,
          createdAt: Date.now(),
        };

        store.add(markerFile);

        transaction.oncomplete = () => {
          loadCategories(db);
          toast.success(`Kategoria "${categoryName}" utworzona`);
        };

        transaction.onerror = () => {
          toast.error('Błąd podczas tworzenia kategorii');
        };
      } catch (error) {
        toast.error('Błąd podczas tworzenia kategorii');
        console.error('Error creating category:', error);
      } finally {
        setLoading(false);
      }
    },
    [db, categories, loadCategories]
  );

  const addProcedure = useCallback(
    async (
      categoryName: string,
      file: File,
      description?: string,
      attachments?: File[],
      procedureName?: string
    ) => {
      if (!db) {
        toast.error('Baza danych nie jest inicjalizowana');
        return;
      }

      try {
        setLoading(true);
        const fileId = `${categoryName}/${file.name}/${Date.now()}`;

        const storedAttachments: Attachment[] = (attachments || []).map((att) => ({
          id: `${fileId}/att/${att.name}`,
          name: att.name,
          data: att,
          size: att.size,
        }));

        const storedFile: StoredFile = {
          id: fileId,
          name: file.name,
          procedureName: procedureName || file.name,
          categoryName,
          isArchived: false,
          data: file,
          lastModified: file.lastModified || Date.now(),
          size: file.size,
          description: description || '',
          attachments: storedAttachments,
          createdAt: Date.now(),
        };

        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        store.add(storedFile);

        transaction.oncomplete = () => {
          loadCategories(db);
          toast.success(`Procedura "${procedureName || file.name}" dodana`);
        };

        transaction.onerror = () => {
          toast.error('Błąd podczas dodawania procedury');
        };
      } catch (error) {
        toast.error('Błąd podczas dodawania procedury');
        console.error('Error adding procedure:', error);
      } finally {
        setLoading(false);
      }
    },
    [db, loadCategories]
  );

  const updateProcedure = useCallback(
    async (
      categoryName: string,
      fileName: string,
      newFile: File,
      description?: string,
      attachments?: File[],
      archiveOldVersion?: boolean,
      procedureName?: string
    ) => {
      if (!db) {
        toast.error('Baza danych nie jest inicjalizowana');
        return;
      }

      try {
        setLoading(true);
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const index = store.index('categoryName');
        const request = index.getAll(categoryName);

        request.onsuccess = () => {
          const files: StoredFile[] = request.result;
          const oldFile = files.find((f) => f.name === fileName);

          if (oldFile) {
            // Archive old file if requested
            if (archiveOldVersion) {
              const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
              const archivedFileId = `${categoryName}/_archived_${timestamp}_${fileName}/${Date.now()}`;

              const archivedFile: StoredFile = {
                ...oldFile,
                id: archivedFileId,
                isArchived: true,
                archivedAt: Date.now(),
              };

              store.add(archivedFile);
            }

            // Delete old file
            store.delete(oldFile.id);

            // Add new file
            const newFileId = `${categoryName}/${fileName}/${Date.now()}`;
            const storedAttachments: Attachment[] = (attachments || []).map((att) => ({
              id: `${newFileId}/att/${att.name}`,
              name: att.name,
              data: att,
              size: att.size,
            }));

            const storedNewFile: StoredFile = {
              id: newFileId,
              name: fileName,
              procedureName: procedureName || oldFile.procedureName || fileName,
              categoryName,
              isArchived: false,
              data: newFile,
              lastModified: newFile.lastModified || Date.now(),
              size: newFile.size,
              description: description || '',
              attachments: storedAttachments,
              createdAt: Date.now(),
            };

            store.add(storedNewFile);
          }
        };

        transaction.oncomplete = () => {
          loadCategories(db);
          toast.success(`Procedura "${procedureName || fileName}" zaktualizowana`);
        };

        transaction.onerror = () => {
          toast.error('Błąd podczas aktualizacji procedury');
        };
      } catch (error) {
        toast.error('Błąd podczas aktualizacji procedury');
        console.error('Error updating procedure:', error);
      } finally {
        setLoading(false);
      }
    },
    [db, loadCategories]
  );

  const deleteProcedure = useCallback(
    async (categoryName: string, fileName: string) => {
      if (!db) {
        toast.error('Baza danych nie jest inicjalizowana');
        return;
      }

      try {
        setLoading(true);
        let deletedProcedureName = fileName;
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const index = store.index('categoryName');
        const request = index.getAll(categoryName);

        request.onsuccess = () => {
          const files: StoredFile[] = request.result;
          const fileToDelete = files.find((f) => f.name === fileName);

          if (fileToDelete) {
            deletedProcedureName = fileToDelete.procedureName || fileName;
            store.delete(fileToDelete.id);
          }
        };

        transaction.oncomplete = () => {
          loadCategories(db);
          toast.success(`Procedura "${deletedProcedureName}" usuńęta`);
        };

        transaction.onerror = () => {
          toast.error('Błąd podczas usuwania procedury');
        };
      } catch (error) {
        toast.error('Błąd podczas usuwania procedury');
        console.error('Error deleting procedure:', error);
      } finally {
        setLoading(false);
      }
    },
    [db, loadCategories]
  );

  const archiveProcedure = useCallback(
    (categoryName: string, fileName: string) => {
      if (!db) {
        toast.error('Baza danych nie jest inicjalizowana');
        return;
      }

      try {
        setLoading(true);
        let archivedProcedureName = fileName;
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const index = store.index('categoryName');
        const request = index.getAll(categoryName);

        request.onsuccess = () => {
          const files: StoredFile[] = request.result;
          const fileToArchive = files.find((f) => f.name === fileName && !f.isArchived);

          if (!fileToArchive) {
            toast.error('Procedura jest już w archiwum');
            setLoading(false);
            return;
          }

          archivedProcedureName = fileToArchive.procedureName || fileName;
          const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
          const archivedFileId = `${categoryName}/_archived_${timestamp}_${fileName}/${Date.now()}`;

          const archivedFile: StoredFile = {
            ...fileToArchive,
            id: archivedFileId,
            isArchived: true,
            archivedAt: Date.now(),
          };

          store.add(archivedFile);
          store.delete(fileToArchive.id);
        };

        transaction.oncomplete = () => {
          loadCategories(db);
          toast.success(`Procedura "${archivedProcedureName}" przeniesiona do archiwum`);
          setLoading(false);
        };

        transaction.onerror = () => {
          toast.error('Błąd podczas archiwizacji procedury');
          setLoading(false);
        };
      } catch (error) {
        toast.error('Błąd podczas archiwizacji procedury');
        console.error('Error archiving procedure:', error);
        setLoading(false);
      }
    },
    [db, loadCategories]
  );

  const restoreProcedure = useCallback(
    (categoryName: string, fileName: string) => {
      if (!db) {
        toast.error('Baza danych nie jest inicjalizowana');
        return;
      }

      try {
        setLoading(true);
        let restoredProcedureName = fileName;
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const index = store.index('categoryName');
        const request = index.getAll(categoryName);

        request.onsuccess = () => {
          const files: StoredFile[] = request.result;
          const fileToRestore = files.find((f) => f.name === fileName && f.isArchived);

          if (!fileToRestore) {
            toast.error('Procedura nie znaleziona w archiwum');
            setLoading(false);
            return;
          }

          restoredProcedureName = fileToRestore.procedureName || fileName;
          const restoredFile: StoredFile = {
            ...fileToRestore,
            isArchived: false,
            archivedAt: undefined,
          };

          store.add(restoredFile);
          store.delete(fileToRestore.id);
        };

        transaction.oncomplete = () => {
          loadCategories(db);
          toast.success(`Procedura "${restoredProcedureName}" przywrócona z archiwum`);
          setLoading(false);
        };

        transaction.onerror = () => {
          toast.error('Błąd podczas przywracania procedury');
          setLoading(false);
        };
      } catch (error) {
        toast.error('Błąd podczas przywracania procedury');
        console.error('Error restoring procedure:', error);
        setLoading(false);
      }
    },
    [db, loadCategories]
  );

  const downloadFile = useCallback(async (file: StoredFile) => {
    try {
      const url = URL.createObjectURL(file.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error('Błąd podczas pobierania pliku');
      console.error('Error downloading file:', error);
    }
  }, []);

  const downloadAttachment = useCallback(async (attachment: Attachment) => {
    try {
      const url = URL.createObjectURL(attachment.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = attachment.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error('Błąd podczas pobierania załącznika');
      console.error('Error downloading attachment:', error);
    }
  }, []);

  const deleteCategory = useCallback(
    (categoryName: string) => {
      if (!db) {
        toast.error('Baza danych nie jest inicjalizowana');
        return;
      }

      try {
        setLoading(true);
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const index = store.index('categoryName');
        const request = index.getAll(categoryName);

        request.onsuccess = () => {
          const files: StoredFile[] = request.result;
          files.forEach((file) => {
            store.delete(file.id);
          });
        };

        transaction.oncomplete = () => {
          loadCategories(db);
          toast.success(`Kategoria "${categoryName}" usunięta`);
        };

        transaction.onerror = () => {
          toast.error('Błąd podczas usuwania kategorii');
        };
      } catch (error) {
        toast.error('Błąd podczas usuwania kategorii');
        console.error('Error deleting category:', error);
      } finally {
        setLoading(false);
      }
    },
    [db, loadCategories]
  );

  const renameCategory = useCallback(
    (oldName: string, newName: string) => {
      if (!db) {
        toast.error('Baza danych nie jest inicjalizowana');
        return;
      }

      if (categories.some((c) => c.name === newName)) {
        toast.error('Kategoria o tej nazwie już istnieje');
        return;
      }

      try {
        setLoading(true);
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const index = store.index('categoryName');
        const request = index.getAll(oldName);

        request.onsuccess = () => {
          const files: StoredFile[] = request.result;
          files.forEach((file) => {
            const updatedFile = {
              ...file,
              categoryName: newName,
            };
            store.put(updatedFile);
          });
        };

        transaction.oncomplete = () => {
          loadCategories(db);
          toast.success(`Kategoria zmieniona na "${newName}"`);
        };

        transaction.onerror = () => {
          toast.error('Błąd podczas zmiany nazwy kategorii');
        };
      } catch (error) {
        toast.error('Błąd podczas zmiany nazwy kategorii');
        console.error('Error renaming category:', error);
      } finally {
        setLoading(false);
      }
    },
    [db, categories, loadCategories]
  );

  const moveProcedureToCategory = useCallback(
    (fromCategory: string, procedureName: string, toCategory: string) => {
      if (!db) {
        toast.error('Baza danych nie jest inicjalizowana');
        return;
      }

      try {
        setLoading(true);
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const index = store.index('categoryName');
        const request = index.getAll(fromCategory);

        let movedProcedureName = procedureName;
        request.onsuccess = () => {
          const files: StoredFile[] = request.result;
          const procedureToMove = files.find((f) => f.name === procedureName);

          if (procedureToMove) {
            movedProcedureName = procedureToMove.procedureName || procedureName;
            const newId = `${toCategory}/${procedureName}/${Date.now()}`;
            const movedProcedure: StoredFile = {
              ...procedureToMove,
              id: newId,
              categoryName: toCategory,
            };

            store.add(movedProcedure);
            store.delete(procedureToMove.id);
          }
        };

        transaction.oncomplete = () => {
          loadCategories(db);
          toast.success(`Procedura "${movedProcedureName}" przeniesiona do "${toCategory}"`);
        };

        transaction.onerror = () => {
          toast.error('Błąd podczas przenoszenia procedury');
        };
      } catch (error) {
        toast.error('Błąd podczas przenoszenia procedury');
        console.error('Error moving procedure:', error);
      } finally {
        setLoading(false);
      }
    },
    [db, loadCategories]
  );

  return {
    db,
    categories,
    loading,
    createCategory,
    deleteCategory,
    renameCategory,
    addProcedure,
    updateProcedure,
    deleteProcedure,
    downloadFile,
    downloadAttachment,
    archiveProcedure,
    restoreProcedure,
    moveProcedureToCategory,
    loadCategories,
  };
};
