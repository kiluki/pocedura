import { useState, useCallback } from 'react';
import { toast } from 'sonner';

export interface FileItem {
  name: string;
  kind: 'file' | 'directory';
  handle?: FileSystemFileHandle | FileSystemDirectoryHandle;
  lastModified?: number;
  size?: number;
}

export interface Category {
  name: string;
  handle: FileSystemDirectoryHandle;
  procedures: FileItem[];
  archived: FileItem[];
}

export const useFileSystem = () => {
  const [rootHandle, setRootHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);

  const requestRootAccess = useCallback(async () => {
    try {
      setLoading(true);
      const handle = await (window as any).showDirectoryPicker({
        mode: 'readwrite',
        startIn: 'desktop',
      });
      setRootHandle(handle);
      await loadCategories(handle);
      toast.success('Folder wybrany pomyślnie');
    } catch (error: any) {
      if (error.name !== 'AbortError') {
        toast.error('Błąd dostępu do folderu');
        console.error('Error accessing directory:', error);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCategories = useCallback(async (handle: FileSystemDirectoryHandle) => {
    try {
      setLoading(true);
      const cats: Category[] = [];

      for await (const entry of (handle as any).entries()) {
        const [name, entryHandle] = entry;
        if (entryHandle.kind === 'directory') {
          const procedures: FileItem[] = [];
          const archived: FileItem[] = [];

          // Load files from category folder
          for await (const fileEntry of (entryHandle as any).entries()) {
            const [fileName, fileHandle] = fileEntry;
            if (fileHandle.kind === 'file') {
              const file = await (fileHandle as FileSystemFileHandle).getFile();
              const item: FileItem = {
                name: fileName,
                kind: 'file',
                handle: fileHandle,
                lastModified: file.lastModified,
                size: file.size,
              };

              if (fileName.startsWith('_archived_')) {
                archived.push(item);
              } else {
                procedures.push(item);
              }
            }
          }

          cats.push({
            name,
            handle: entryHandle as FileSystemDirectoryHandle,
            procedures: procedures.sort((a, b) => a.name.localeCompare(b.name)),
            archived: archived.sort((a, b) => a.name.localeCompare(b.name)),
          });
        }
      }

      setCategories(cats.sort((a, b) => a.name.localeCompare(b.name)));
    } catch (error) {
      toast.error('Błąd podczas ładowania kategorii');
      console.error('Error loading categories:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const createCategory = useCallback(
    async (categoryName: string) => {
      if (!rootHandle) {
        toast.error('Proszę najpierw wybrać folder główny');
        return;
      }

      try {
        setLoading(true);
        const categoryHandle = await rootHandle.getDirectoryHandle(categoryName, {
          create: true,
        });

        // Create archive subfolder
        await categoryHandle.getDirectoryHandle('_archive', { create: true });

        await loadCategories(rootHandle);
        toast.success(`Kategoria "${categoryName}" utworzona`);
      } catch (error) {
        toast.error('Błąd podczas tworzenia kategorii');
        console.error('Error creating category:', error);
      } finally {
        setLoading(false);
      }
    },
    [rootHandle, loadCategories]
  );

  const addProcedure = useCallback(
    async (categoryName: string, file: File) => {
      if (!rootHandle) {
        toast.error('Proszę najpierw wybrać folder główny');
        return;
      }

      try {
        setLoading(true);
        const categoryHandle = await rootHandle.getDirectoryHandle(categoryName);
        const fileHandle = await categoryHandle.getFileHandle(file.name, {
          create: true,
        });

        const writable = await fileHandle.createWritable();
        await writable.write(file);
        await writable.close();

        await loadCategories(rootHandle);
        toast.success(`Procedura "${file.name}" dodana`);
      } catch (error) {
        toast.error('Błąd podczas dodawania procedury');
        console.error('Error adding procedure:', error);
      } finally {
        setLoading(false);
      }
    },
    [rootHandle, loadCategories]
  );

  const updateProcedure = useCallback(
    async (categoryName: string, fileName: string, newFile: File) => {
      if (!rootHandle) {
        toast.error('Proszę najpierw wybrać folder główny');
        return;
      }

      try {
        setLoading(true);
        const categoryHandle = await rootHandle.getDirectoryHandle(categoryName);
        const archiveHandle = await categoryHandle.getDirectoryHandle('_archive');

        // Archive old file
        const oldFileHandle = await categoryHandle.getFileHandle(fileName);
        const oldFile = await oldFileHandle.getFile();
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const archivedFileName = `_archived_${timestamp}_${fileName}`;
        const archivedFileHandle = await archiveHandle.getFileHandle(archivedFileName, {
          create: true,
        });

        const archivedWritable = await archivedFileHandle.createWritable();
        await archivedWritable.write(oldFile);
        await archivedWritable.close();

        // Write new file
        const newFileHandle = await categoryHandle.getFileHandle(fileName, {
          create: true,
        });
        const writable = await newFileHandle.createWritable();
        await writable.write(newFile);
        await writable.close();

        await loadCategories(rootHandle);
        toast.success(`Procedura "${fileName}" zaktualizowana`);
      } catch (error) {
        toast.error('Błąd podczas aktualizacji procedury');
        console.error('Error updating procedure:', error);
      } finally {
        setLoading(false);
      }
    },
    [rootHandle, loadCategories]
  );

  const deleteProcedure = useCallback(
    async (categoryName: string, fileName: string) => {
      if (!rootHandle) {
        toast.error('Proszę najpierw wybrać folder główny');
        return;
      }

      try {
        setLoading(true);
        const categoryHandle = await rootHandle.getDirectoryHandle(categoryName);
        await categoryHandle.removeEntry(fileName);

        await loadCategories(rootHandle);
        toast.success(`Procedura "${fileName}" usunięta`);
      } catch (error) {
        toast.error('Błąd podczas usuwania procedury');
        console.error('Error deleting procedure:', error);
      } finally {
        setLoading(false);
      }
    },
    [rootHandle, loadCategories]
  );

  const downloadFile = useCallback(async (handle: FileSystemFileHandle) => {
    try {
      const file = await handle.getFile();
      const url = URL.createObjectURL(file);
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

  const archiveProcedure = useCallback(
    async (categoryName: string, fileName: string) => {
      if (!rootHandle) {
        toast.error('Proszę najpierw wybrać folder główny');
        return;
      }

      try {
        setLoading(true);
        const categoryHandle = await rootHandle.getDirectoryHandle(categoryName);
        const archiveHandle = await categoryHandle.getDirectoryHandle('_archive');

        // Get the file to archive
        const fileHandle = await categoryHandle.getFileHandle(fileName);
        const file = await fileHandle.getFile();
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const archivedFileName = `_archived_${timestamp}_${fileName}`;

        // Create archived file
        const archivedFileHandle = await archiveHandle.getFileHandle(archivedFileName, {
          create: true,
        });
        const writable = await archivedFileHandle.createWritable();
        await writable.write(file);
        await writable.close();

        // Delete original file
        await categoryHandle.removeEntry(fileName);

        await loadCategories(rootHandle);
        toast.success(`Procedura "${fileName}" przeniesiona do archiwum`);
      } catch (error) {
        toast.error('Błąd podczas archiwizacji procedury');
        console.error('Error archiving procedure:', error);
      } finally {
        setLoading(false);
      }
    },
    [rootHandle, loadCategories]
  );

  const moveProcedureToCategory = useCallback(
    async (fromCategory: string, toCategory: string, fileName: string) => {
      if (!rootHandle) {
        toast.error('Proszę najpierw wybrać folder główny');
        return;
      }

      try {
        setLoading(true);
        const fromHandle = await rootHandle.getDirectoryHandle(fromCategory);
        const toHandle = await rootHandle.getDirectoryHandle(toCategory);

        // Get the file
        const fileHandle = await fromHandle.getFileHandle(fileName);
        const file = await fileHandle.getFile();

        // Create file in new category
        const newFileHandle = await toHandle.getFileHandle(fileName, { create: true });
        const writable = await newFileHandle.createWritable();
        await writable.write(file);
        await writable.close();

        // Delete from old category
        await fromHandle.removeEntry(fileName);

        await loadCategories(rootHandle);
        toast.success(`Procedura "${fileName}" przeniesiona do "${toCategory}"`);
      } catch (error) {
        toast.error('Błąd podczas przenoszenia procedury');
        console.error('Error moving procedure:', error);
      } finally {
        setLoading(false);
      }
    },
    [rootHandle, loadCategories]
  );

  return {
    rootHandle,
    categories,
    loading,
    requestRootAccess,
    createCategory,
    addProcedure,
    updateProcedure,
    deleteProcedure,
    downloadFile,
    loadCategories,
    archiveProcedure,
    moveProcedureToCategory,
  };
};
