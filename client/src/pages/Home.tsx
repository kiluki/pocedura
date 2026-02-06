import { useMemo, useState } from "react";

type Category = {
  name: string;
  handle: FileSystemDirectoryHandle;
};

type ProcedureFile = {
  name: string;
  size: number;
  lastModified: number;
  handle: FileSystemFileHandle;
  category: string;
};

type SortKey = "name" | "date" | "size";

type PendingMove = {
  targetCategory: string;
  mode: "move" | "copy";
};

const ARCHIVE_FOLDER_NAME = "archiwum";

const formatBytes = (value: number) => {
  if (value === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.floor(Math.log(value) / Math.log(1024));
  return `${(value / 1024 ** index).toFixed(1)} ${units[index]}`;
};

const formatDate = (timestamp: number) =>
  new Intl.DateTimeFormat("pl-PL", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));

const getFileMetadata = async (handle: FileSystemFileHandle) => {
  const file = await handle.getFile();
  return { size: file.size, lastModified: file.lastModified };
};

const copyFileToDirectory = async (
  fileHandle: FileSystemFileHandle,
  directoryHandle: FileSystemDirectoryHandle,
  targetName: string,
) => {
  const file = await fileHandle.getFile();
  const newHandle = await directoryHandle.getFileHandle(targetName, { create: true });
  const writable = await newHandle.createWritable();
  await writable.write(await file.arrayBuffer());
  await writable.close();
};

export default function Home() {
  const [rootHandle, setRootHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [procedures, setProcedures] = useState<ProcedureFile[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [selectedUploadCategory, setSelectedUploadCategory] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [updateFile, setUpdateFile] = useState<File | null>(null);
  const [selectedProcedure, setSelectedProcedure] = useState<ProcedureFile | null>(null);
  const [archiveFiles, setArchiveFiles] = useState<ProcedureFile[]>([]);
  const [showArchive, setShowArchive] = useState(false);
  const [pendingMoves, setPendingMoves] = useState<Record<string, PendingMove>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const refreshFromRoot = async (handle: FileSystemDirectoryHandle) => {
    const nextCategories: Category[] = [];
    for await (const [name, entry] of handle.entries()) {
      if (entry.kind === "directory") {
        nextCategories.push({ name, handle: entry });
      }
    }
    setRootHandle(handle);
    setCategories(nextCategories);
    setSelectedCategory("all");
    setSelectedUploadCategory(nextCategories[0]?.name ?? "");
    await reloadProcedures(nextCategories);
  };

  const reloadProcedures = async (categoryList = categories) => {
    const allProcedures: ProcedureFile[] = [];
    for (const category of categoryList) {
      for await (const [name, handle] of category.handle.entries()) {
        if (handle.kind === "file") {
          const metadata = await getFileMetadata(handle);
          allProcedures.push({
            name,
            size: metadata.size,
            lastModified: metadata.lastModified,
            handle,
            category: category.name,
          });
        }
      }
    }
    setProcedures(allProcedures);
  };

  const loadArchiveFiles = async (categoryName: string) => {
    const category = categories.find(item => item.name === categoryName);
    if (!category) {
      setArchiveFiles([]);
      return;
    }

    const archiveHandle = await category.handle.getDirectoryHandle(ARCHIVE_FOLDER_NAME, {
      create: true,
    });
    const files: ProcedureFile[] = [];
    for await (const [name, handle] of archiveHandle.entries()) {
      if (handle.kind === "file") {
        const metadata = await getFileMetadata(handle);
        files.push({
          name,
          size: metadata.size,
          lastModified: metadata.lastModified,
          handle,
          category: category.name,
        });
      }
    }
    setArchiveFiles(files);
  };

  const handleSelectRoot = async () => {
    try {
      const handle = await window.showDirectoryPicker({ mode: "readwrite" });
      await refreshFromRoot(handle);
      setStatusMessage("Załadowano strukturę folderów.");
    } catch (error) {
      console.error(error);
      setStatusMessage("Nie udało się otworzyć folderu głównego.");
    }
  };

  const handleCreateCategory = async () => {
    if (!rootHandle || !newCategoryName.trim()) return;
    await rootHandle.getDirectoryHandle(newCategoryName.trim(), { create: true });
    setNewCategoryName("");
    await refreshFromRoot(rootHandle);
  };

  const handleAddProcedure = async () => {
    if (!rootHandle || !selectedUploadCategory || !uploadFile) return;
    const category = categories.find(item => item.name === selectedUploadCategory);
    if (!category) return;

    const fileHandle = await category.handle.getFileHandle(uploadFile.name, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(await uploadFile.arrayBuffer());
    await writable.close();
    setUploadFile(null);
    await reloadProcedures();
    setStatusMessage("Dodano nową procedurę.");
  };

  const handleArchiveProcedure = async (procedure: ProcedureFile) => {
    const category = categories.find(item => item.name === procedure.category);
    if (!category) return;
    const archiveHandle = await category.handle.getDirectoryHandle(ARCHIVE_FOLDER_NAME, {
      create: true,
    });
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    await copyFileToDirectory(procedure.handle, archiveHandle, `${procedure.name}-${timestamp}`);
    await category.handle.removeEntry(procedure.name);
    await reloadProcedures();
    if (showArchive) {
      await loadArchiveFiles(procedure.category);
    }
    setStatusMessage("Plik przeniesiono do archiwum.");
  };

  const handleUpdateProcedure = async () => {
    if (!selectedProcedure || !updateFile) return;
    const category = categories.find(item => item.name === selectedProcedure.category);
    if (!category) return;

    const archiveHandle = await category.handle.getDirectoryHandle(ARCHIVE_FOLDER_NAME, {
      create: true,
    });
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    await copyFileToDirectory(
      selectedProcedure.handle,
      archiveHandle,
      `${selectedProcedure.name}-${timestamp}`,
    );
    await category.handle.removeEntry(selectedProcedure.name);
    const newHandle = await category.handle.getFileHandle(selectedProcedure.name, { create: true });
    const writable = await newHandle.createWritable();
    await writable.write(await updateFile.arrayBuffer());
    await writable.close();
    setUpdateFile(null);
    setSelectedProcedure(null);
    await reloadProcedures();
    setStatusMessage("Procedura została zaktualizowana.");
  };

  const handleMoveOrCopyProcedure = async (procedure: ProcedureFile) => {
    const pending = pendingMoves[procedure.name];
    if (!pending) return;
    const sourceCategory = categories.find(item => item.name === procedure.category);
    const targetCategory = categories.find(item => item.name === pending.targetCategory);
    if (!sourceCategory || !targetCategory) return;

    await copyFileToDirectory(procedure.handle, targetCategory.handle, procedure.name);
    if (pending.mode === "move") {
      await sourceCategory.handle.removeEntry(procedure.name);
    }
    setPendingMoves(current => {
      const { [procedure.name]: _, ...rest } = current;
      return rest;
    });
    await reloadProcedures();
    setStatusMessage(
      pending.mode === "move"
        ? "Procedura przeniesiona do nowej kategorii."
        : "Procedura skopiowana do nowej kategorii.",
    );
  };

  const filteredProcedures = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const base = procedures.filter(procedure => {
      const matchesCategory = selectedCategory === "all" || procedure.category === selectedCategory;
      const matchesSearch = !query || procedure.name.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });

    const sorted = [...base].sort((a, b) => {
      let comparison = 0;
      if (sortKey === "name") {
        comparison = a.name.localeCompare(b.name);
      }
      if (sortKey === "date") {
        comparison = a.lastModified - b.lastModified;
      }
      if (sortKey === "size") {
        comparison = a.size - b.size;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });

    return sorted;
  }, [procedures, searchQuery, selectedCategory, sortKey, sortOrder]);

  const archivePreview = useMemo(() => {
    if (!showArchive) return [];
    if (!selectedCategory || selectedCategory === "all") return [];
    return [...archiveFiles].sort((a, b) => b.lastModified - a.lastModified);
  }, [archiveFiles, selectedCategory, showArchive]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-slate-500">
              Archiwum procedur
            </p>
            <h1 className="text-2xl font-semibold text-slate-900">
              Lokalny system zarządzania procedurami
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Aplikacja działa bez baz danych i zapisuje pliki bezpośrednio w strukturze folderów.
              Wymaga przeglądarki wspierającej File System Access API (Chrome, Edge, Opera).
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleSelectRoot}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
            >
              Wybierz folder główny
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-8">
        {statusMessage && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {statusMessage}
          </div>
        )}

        <section className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-lg font-semibold">Lista procedur</h2>
                <p className="text-sm text-slate-600">
                  Procedury są pogrupowane według folderów kategorii w wybranym katalogu głównym.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium text-slate-700">Sortuj:</label>
                  <select
                    value={sortKey}
                    onChange={event => setSortKey(event.target.value as SortKey)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="date">Data</option>
                    <option value="name">Nazwa</option>
                    <option value="size">Rozmiar</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setSortOrder(current => (current === "asc" ? "desc" : "asc"))}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700"
                >
                  {sortOrder === "asc" ? "Rosnąco" : "Malejąco"}
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center">
              <div className="flex-1">
                <label className="text-xs font-semibold uppercase text-slate-500">Wyszukiwanie</label>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={event => setSearchQuery(event.target.value)}
                  placeholder="Wyszukaj po nazwie pliku..."
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="min-w-[200px]">
                <label className="text-xs font-semibold uppercase text-slate-500">Kategoria</label>
                <select
                  value={selectedCategory}
                  onChange={event => {
                    const nextValue = event.target.value;
                    setSelectedCategory(nextValue);
                    if (nextValue !== "all" && showArchive) {
                      void loadArchiveFiles(nextValue);
                    }
                  }}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="all">Wszystkie</option>
                  {categories.map(category => (
                    <option key={category.name} value={category.name}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-6 overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-100 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Plik</th>
                    <th className="px-4 py-3">Kategoria</th>
                    <th className="px-4 py-3">Rozmiar</th>
                    <th className="px-4 py-3">Ostatnia modyfikacja</th>
                    <th className="px-4 py-3">Akcje</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProcedures.map(procedure => (
                    <tr key={`${procedure.category}-${procedure.name}`} className="border-t border-slate-200">
                      <td className="px-4 py-3 font-medium text-slate-900">{procedure.name}</td>
                      <td className="px-4 py-3 text-slate-600">{procedure.category}</td>
                      <td className="px-4 py-3 text-slate-600">{formatBytes(procedure.size)}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(procedure.lastModified)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedProcedure(procedure)}
                            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700"
                          >
                            Aktualizuj
                          </button>
                          <button
                            type="button"
                            onClick={() => handleArchiveProcedure(procedure)}
                            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700"
                          >
                            Archiwizuj
                          </button>
                          <div className="flex items-center gap-2">
                            <select
                              value={pendingMoves[procedure.name]?.targetCategory ?? ""}
                              onChange={event =>
                                setPendingMoves(current => ({
                                  ...current,
                                  [procedure.name]: {
                                    targetCategory: event.target.value,
                                    mode: current[procedure.name]?.mode ?? "move",
                                  },
                                }))
                              }
                              className="rounded-md border border-slate-300 px-2 py-1 text-xs"
                            >
                              <option value="">Wybierz kategorię</option>
                              {categories
                                .filter(category => category.name !== procedure.category)
                                .map(category => (
                                  <option key={category.name} value={category.name}>
                                    {category.name}
                                  </option>
                                ))}
                            </select>
                            <select
                              value={pendingMoves[procedure.name]?.mode ?? "move"}
                              onChange={event =>
                                setPendingMoves(current => ({
                                  ...current,
                                  [procedure.name]: {
                                    targetCategory: current[procedure.name]?.targetCategory ?? "",
                                    mode: event.target.value as "move" | "copy",
                                  },
                                }))
                              }
                              className="rounded-md border border-slate-300 px-2 py-1 text-xs"
                            >
                              <option value="move">Przenieś</option>
                              <option value="copy">Kopiuj</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => handleMoveOrCopyProcedure(procedure)}
                              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Wykonaj
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredProcedures.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                        Brak procedur do wyświetlenia.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <aside className="flex flex-col gap-6">
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-semibold">Kategorie</h3>
              <p className="text-sm text-slate-600">
                Foldery w katalogu głównym reprezentują kategorie. Dodaj nowy folder, aby utworzyć
                kategorię.
              </p>
              <div className="mt-4 space-y-3">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={event => setNewCategoryName(event.target.value)}
                  placeholder="Nazwa kategorii"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={handleCreateCategory}
                  className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                >
                  Utwórz kategorię
                </button>
              </div>
              <ul className="mt-4 space-y-2 text-sm text-slate-700">
                {categories.map(category => (
                  <li key={category.name} className="flex items-center justify-between">
                    <span>{category.name}</span>
                    <span className="text-xs text-slate-500">{category.name === ARCHIVE_FOLDER_NAME ? "archiwum" : "kategoria"}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-semibold">Dodaj procedurę</h3>
              <p className="text-sm text-slate-600">
                Wskaż plik z lokalnego dysku. Plik zostanie skopiowany do wybranej kategorii.
              </p>
              <div className="mt-4 space-y-3">
                <select
                  value={selectedUploadCategory}
                  onChange={event => setSelectedUploadCategory(event.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Wybierz kategorię</option>
                  {categories.map(category => (
                    <option key={category.name} value={category.name}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <input
                  type="file"
                  onChange={event => setUploadFile(event.target.files?.[0] ?? null)}
                  className="w-full text-sm"
                />
                <button
                  type="button"
                  onClick={handleAddProcedure}
                  className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                >
                  Dodaj plik
                </button>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-semibold">Aktualizacja procedury</h3>
              <p className="text-sm text-slate-600">
                Wybierz procedurę z listy, wskaż nowy plik i zaktualizuj wersję. Poprzednia wersja
                trafi do archiwum.
              </p>
              <div className="mt-4 space-y-3">
                <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  {selectedProcedure
                    ? `${selectedProcedure.name} (${selectedProcedure.category})`
                    : "Brak wybranej procedury"}
                </div>
                <input
                  type="file"
                  onChange={event => setUpdateFile(event.target.files?.[0] ?? null)}
                  className="w-full text-sm"
                />
                <button
                  type="button"
                  onClick={handleUpdateProcedure}
                  className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                >
                  Aktualizuj plik
                </button>
              </div>
            </section>
          </aside>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="text-base font-semibold">Archiwum kategorii</h3>
              <p className="text-sm text-slate-600">
                Archiwum przechowuje starsze wersje procedur w folderze "{ARCHIVE_FOLDER_NAME}".
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !showArchive;
                setShowArchive(next);
                if (next && selectedCategory !== "all") {
                  void loadArchiveFiles(selectedCategory);
                }
              }}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              {showArchive ? "Ukryj archiwum" : "Pokaż archiwum"}
            </button>
          </div>

          {showArchive && selectedCategory !== "all" && (
            <div className="mt-4 overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-100 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Plik</th>
                    <th className="px-4 py-3">Rozmiar</th>
                    <th className="px-4 py-3">Data archiwizacji</th>
                  </tr>
                </thead>
                <tbody>
                  {archivePreview.map(file => (
                    <tr key={file.name} className="border-t border-slate-200">
                      <td className="px-4 py-3 font-medium text-slate-900">{file.name}</td>
                      <td className="px-4 py-3 text-slate-600">{formatBytes(file.size)}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(file.lastModified)}</td>
                    </tr>
                  ))}
                  {archivePreview.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-4 py-6 text-center text-sm text-slate-500">
                        Brak archiwalnych plików dla wybranej kategorii.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {showArchive && selectedCategory === "all" && (
            <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Wybierz konkretną kategorię, aby wyświetlić archiwum.
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900">Uprawnienia</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              Uprawnienia do odczytu i zapisu są kontrolowane przez system operacyjny oraz
              uprawnienia przyznane podczas wyboru folderu głównego.
            </li>
            <li>
              Jeśli użytkownik nie ma praw do zapisu w danej kategorii, przeglądarka zablokuje
              akcję zapisu.
            </li>
            <li>
              Zarządzanie dostępem odbywa się poza aplikacją, zgodnie z polityką bezpieczeństwa
              organizacji.
            </li>
          </ul>
        </section>
      </main>
    </div>
  );
}
