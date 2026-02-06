import { useState, useEffect } from 'react';
import { useIndexedDB, Category, StoredFile } from '@/hooks/useIndexedDB';
import { useSearch } from '@/hooks/useSearch';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ProcedureList from '@/components/ProcedureList';
import ProcedureDialog from '@/components/ProcedureDialog';
import ProcedureDetailsDialog from '@/components/ProcedureDetailsDialog';
import SearchResults from '@/components/SearchResults';
import {
  FolderOpen,
  Plus,
  Upload,
  Search,
  FolderPlus,
  Loader2,
  Archive,
  Database,
  X,
  Edit,
  Trash2,
  AlertCircle,
  Download,
  FileDown,
} from 'lucide-react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';

/**
 * Design Philosophy: Corporate Minimalist
 * - Clean white background with subtle gray accents
 * - Professional blue (#3b82f6) for primary actions
 * - Minimal shadows and borders
 * - Inter font for modern, professional look
 */

export default function Home() {
  const {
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
    archiveProcedure,
    restoreProcedure,
    moveProcedureToCategory,
    loadCategories,
  } = useIndexedDB();

  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [initialized, setInitialized] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showCategoryDialog, setShowCategoryDialog] = useState(false);
  const [showProcedureDialog, setShowProcedureDialog] = useState(false);
  const [procedureDialogMode, setProcedureDialogMode] = useState<'add' | 'update'>('add');
  const [selectedProcedure, setSelectedProcedure] = useState<StoredFile | undefined>();
  const [globalSearchMode, setGlobalSearchMode] = useState(false);
  const [showArchivePanel, setShowArchivePanel] = useState(false);
  const [selectedArchiveCategory, setSelectedArchiveCategory] = useState<string | null>(null);
  const [showCategoryEditDialog, setShowCategoryEditDialog] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editCategoryName, setEditCategoryName] = useState('');
  const [showDeleteCategoryDialog, setShowDeleteCategoryDialog] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState<string | null>(null);
  const [deleteCategoryPassword, setDeleteCategoryPassword] = useState('');
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [detailsProcedure, setDetailsProcedure] = useState<StoredFile | null>(null);
  const [sortBy, setSortBy] = useState<'name' | 'date' | 'size'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [showDeleteProcedureDialog, setShowDeleteProcedureDialog] = useState(false);
  const [procedureToDelete, setProcedureToDelete] = useState<string | null>(null);
  const [procedureNameToDelete, setProcedureNameToDelete] = useState<string | null>(null);
  const [deleteProcedureCategory, setDeleteProcedureCategory] = useState<string | null>(null);
  const [isDeleteFromSearch, setIsDeleteFromSearch] = useState(false);

  const {
    searchQuery,
    setSearchQuery,
    searchType,
    setSearchType,
    searchResults,
    clearSearch,
  } = useSearch(categories);

  useEffect(() => {
    if (db && !initialized) {
      setInitialized(true);
    }
  }, [db, initialized]);

  useEffect(() => {
    if (categories.length > 0 && !selectedCategory) {
      setSelectedCategory(categories[0]);
    }
  }, [categories, selectedCategory]);

  useEffect(() => {
    if (selectedCategory) {
      const updatedCategory = categories.find(c => c.name === selectedCategory.name);
      if (updatedCategory) {
        setSelectedCategory(updatedCategory);
      }
    }
  }, [categories]);

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) {
      toast.error('Proszę wpisać nazwę kategorii');
      return;
    }
    await createCategory(newCategoryName);
    setNewCategoryName('');
    setShowCategoryDialog(false);
  };

  const handleEditCategory = async () => {
    if (!editingCategory || !editCategoryName.trim()) {
      toast.error('Proszę wpisać nową nazwę kategorii');
      return;
    }
    if (editCategoryName === editingCategory) {
      setShowCategoryEditDialog(false);
      return;
    }
    await renameCategory(editingCategory, editCategoryName);
    setShowCategoryEditDialog(false);
    setEditingCategory(null);
    setEditCategoryName('');
  };

  const handleDeleteCategory = async () => {
    if (!categoryToDelete) return;
    if (deleteCategoryPassword !== 'OZE') {
      toast.error('Niepoprawne hasło');
      return;
    }
    await deleteCategory(categoryToDelete);
    setShowDeleteCategoryDialog(false);
    setCategoryToDelete(null);
    setDeleteCategoryPassword('');
    if (selectedCategory?.name === categoryToDelete) {
      setSelectedCategory(null);
    }
  };

  const handleOpenAddDialog = () => {
    setProcedureDialogMode('add');
    setSelectedProcedure(undefined);
    setShowProcedureDialog(true);
  };

  const handleOpenUpdateDialog = (procedure: StoredFile) => {
    setProcedureDialogMode('update');
    setSelectedProcedure(procedure);
    setShowProcedureDialog(true);
  };

  const handleViewProcedureDetails = (procedure: StoredFile) => {
    setDetailsProcedure(procedure);
    setShowDetailsDialog(true);
  };

  const handleDownloadAttachment = (procedure: StoredFile, attachmentIndex: number) => {
    if (procedure.attachments && procedure.attachments[attachmentIndex]) {
      const attachment = procedure.attachments[attachmentIndex];
      const url = URL.createObjectURL(attachment.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = attachment.name;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleProcedureSubmit = async (data: {
    file: File;
    procedureName: string;
    description: string;
    attachments: File[];
    archiveOldVersion?: boolean;
    category?: string;
  }) => {
    if (procedureDialogMode === 'add') {
      if (!data.category) {
        toast.error('Proszę wybrać kategorię');
        return;
      }
      await addProcedure(
        data.category,
        data.file,
        data.description,
        data.attachments,
        data.procedureName
      );
    } else if (selectedProcedure && selectedCategory) {
      await updateProcedure(
        selectedCategory.name,
        selectedProcedure.name,
        data.file,
        data.description,
        data.attachments,
        data.archiveOldVersion,
        data.procedureName
      );
    }
  };

  const handleDeleteProcedure = async (fileName: string) => {
    setProcedureToDelete(fileName);
    const procedure = filteredProcedures.find(p => p.name === fileName);
    setProcedureNameToDelete(procedure?.procedureName || fileName);
    setDeleteProcedureCategory(selectedCategory?.name || null);
    setIsDeleteFromSearch(false);
    setShowDeleteProcedureDialog(true);
  };

  const handleConfirmDeleteProcedure = async () => {
    if (procedureToDelete && deleteProcedureCategory) {
      await deleteProcedure(deleteProcedureCategory, procedureToDelete);
      setShowDeleteProcedureDialog(false);
      setProcedureToDelete(null);
      setProcedureNameToDelete(null);
      setDeleteProcedureCategory(null);
    }
  };

  const handleArchiveProcedure = async (fileName: string) => {
    if (selectedCategory) {
      await archiveProcedure(selectedCategory.name, fileName);
    }
  };

  const handleArchiveFromSearch = async (categoryName: string, fileName: string) => {
    await archiveProcedure(categoryName, fileName);
  };

  const handleRestoreProcedure = async (fileName: string) => {
    if (selectedCategory) {
      await restoreProcedure(selectedCategory.name, fileName);
    }
  };

  const handleDeleteFromSearch = async (categoryName: string, fileName: string) => {
    setProcedureToDelete(fileName);
    const searchResult = searchResults.find(p => p.procedure.name === fileName);
    setProcedureNameToDelete(searchResult?.procedure.procedureName || fileName);
    setDeleteProcedureCategory(categoryName);
    setIsDeleteFromSearch(true);
    setShowDeleteProcedureDialog(true);
  };

  const handleDownloadFile = async (file: StoredFile) => {
    await downloadFile(file);
  };

  const handleSelectCategoryFromSearch = (categoryName: string, isArchived: boolean) => {
    const category = categories.find((c) => c.name === categoryName);
    if (category) {
      setSelectedCategory(category);
      setGlobalSearchMode(false);
      clearSearch();
      setTimeout(() => {
        const tabElement = document.querySelector(
          isArchived ? 'button[value="archived"]' : 'button[value="procedures"]'
        ) as HTMLElement;
        if (tabElement) {
          tabElement.click();
        }
      }, 0);
    }
  };

  const handleMoveProcedure = async (procedure: StoredFile, toCategory: string) => {
    if (selectedCategory) {
      await moveProcedureToCategory(selectedCategory.name, procedure.name, toCategory);
    }
  };

  const handleExportToExcel = () => {
    if (!selectedCategory) {
      toast.error('Wybierz kategorię');
      return;
    }
    const data = filteredProcedures.map((p) => ({
      'Nazwa procedury': p.procedureName || p.name,
      'Nazwa pliku': p.name,
      'Opis': p.description || '',
      'Rozmiar (KB)': ((p.size || 0) / 1024).toFixed(2),
      'Data dodania': new Date(p.createdAt || 0).toLocaleString('pl-PL'),
      'Liczba załączników': p.attachments?.length || 0,
    }));
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Procedury');
    const fileName = `procedury_${selectedCategory.name}_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(workbook, fileName);
    toast.success('Procedury wyeksportowane do Excel');
  };

  const handleExportToZip = async () => {
    if (!selectedCategory) {
      toast.error('Wybierz kategorię');
      return;
    }
    try {
      const zip = new JSZip();
      const folder = zip.folder(selectedCategory.name);
      if (!folder) return;
      for (const procedure of filteredProcedures) {
        if (procedure.data) {
          folder.file(procedure.name, procedure.data);
        }
        if (procedure.attachments) {
          const attachmentsFolder = folder.folder(`${procedure.name}_attachments`);
          if (attachmentsFolder) {
            for (const attachment of procedure.attachments) {
              attachmentsFolder.file(attachment.name, attachment.data);
            }
          }
        }
      }
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `procedury_${selectedCategory.name}_${new Date().toISOString().split('T')[0]}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Procedury wyeksportowane do ZIP');
    } catch (error) {
      toast.error('Błąd podczas eksportu do ZIP');
      console.error(error);
    }
  };

  const sortProcedures = (procedures: StoredFile[]) => {
    const sorted = [...procedures];
    sorted.sort((a, b) => {
      let compareValue = 0;
      if (sortBy === 'name') {
        compareValue = a.name.localeCompare(b.name);
      } else if (sortBy === 'date') {
        compareValue = (a.createdAt || 0) - (b.createdAt || 0);
      } else if (sortBy === 'size') {
        compareValue = (a.size || 0) - (b.size || 0);
      }
      return sortOrder === 'asc' ? compareValue : -compareValue;
    });
    return sorted;
  };

  const filteredProcedures = selectedCategory
    ? sortProcedures(
        selectedCategory.procedures
          .filter((p) => !p.name.includes('__category_marker__') && !p.isArchived)
          .filter((p) => p.name.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : [];

  const filteredArchived = selectedCategory
    ? sortProcedures(
        selectedCategory.archived
          .filter((p) => !p.name.includes('__category_marker__') && p.isArchived)
          .filter((p) => p.name.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : [];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white border-b border-gray-200">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Database className="w-8 h-8 text-gray-900" />
              <h1 className="text-2xl font-bold text-gray-900">System Archiwizacji Procedur</h1>
            </div>

            {db ? (
              <div className="text-gray-600 text-sm">System gotowy ✓</div>
            ) : (
              <div className="text-gray-600 text-sm">Inicjalizacja...</div>
            )}
          </div>

          {/* Search and Add Button - Top Bar */}
          {db && initialized && (
            <div className="flex flex-col sm:flex-row gap-3 items-center">
              <div className="flex-1 flex gap-2">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    placeholder={globalSearchMode ? "Szukaj procedur we wszystkich kategoriach..." : "Szukaj procedur..."}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 bg-white border-gray-200 text-gray-900 placeholder:text-gray-400"
                  />
                </div>

                <Button
                  variant="outline"
                  className="border-gray-200 text-gray-700 hover:bg-gray-50 whitespace-nowrap"
                  onClick={() => {
                    setGlobalSearchMode(!globalSearchMode);
                    if (globalSearchMode) {
                      clearSearch();
                    }
                  }} style={globalSearchMode ? {backgroundColor: '#3b82f6', color: 'white', borderColor: '#3b82f6'} : {backgroundColor: '#ffffff', color: '#374151', borderColor: '#e5e7eb'}}
                >
                  <Search className="w-4 h-4 mr-2" />
                  {globalSearchMode ? 'Zamknij wyniki wyszukiwania' : 'Szukaj'}
                </Button>
              </div>

              <Button
                onClick={handleOpenAddDialog}
                className="bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap"
              >
                <Plus className="w-4 h-4 mr-2" />
                Dodaj procedurę
              </Button>

              <Button
                className={`whitespace-nowrap ${
                  showArchivePanel
                    ? 'bg-blue-600 hover:bg-blue-700 text-white'
                    : 'border-gray-200 text-gray-700 hover:bg-gray-50 border'
                }`}
                onClick={() => setShowArchivePanel(!showArchivePanel)} style={{backgroundColor: '#ffffff'}}
              >
                <Archive className="w-4 h-4 mr-2" />
                Archiwum
              </Button>

              {globalSearchMode && (
                <select
                  value={searchType}
                  onChange={(e) => setSearchType(e.target.value as any)}
                  className="bg-white border border-gray-200 text-gray-900 rounded-lg px-3 py-2"
                >
                  <option value="all">Wszystkie</option>
                  <option value="active">Aktywne</option>
                  <option value="archived">Zarchiwizowane</option>
                </select>
              )}
            </div>
          )}
        </div>
      </header>

      {db && initialized ? (
        <main className="container mx-auto px-4 py-8">
          {/* Archive Panel */}
          {showArchivePanel && (
            <div className="glass-card-hover p-6 mb-6 w-full">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-gray-900">Archiwum Procedur</h2>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      setShowArchivePanel(false);
                      setSelectedArchiveCategory(null);
                    }}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    Powrót do aktualnych procedur
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setShowArchivePanel(false);
                      setSelectedArchiveCategory(null);
                    }}
                    className="text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {selectedArchiveCategory ? (
                <div className="space-y-4">
                  <Button
                    variant="outline"
                    className="border-gray-200 text-gray-700 hover:bg-gray-50"
                    onClick={() => setSelectedArchiveCategory(null)}
                  >
                    Wróć do kategorii
                  </Button>

                  <div className="glass-card-hover p-4">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">
                      Archiwum: {selectedArchiveCategory}
                    </h3>
                    <ProcedureList
                      procedures={
                        categories
                          .find((c) => c.name === selectedArchiveCategory)
                          ?.archived.filter((p) => !p.name.includes('__category_marker__')) || []
                      }
                      onDownload={handleDownloadFile}
                      onDelete={(fileName) => handleDeleteFromSearch(selectedArchiveCategory, fileName)}
                      isArchived={true}
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {categories.map((category) => {
                    const archivedCount = category.archived.filter((p) => !p.name.includes('__category_marker__')).length;
                    return (
                      <button
                        key={category.name}
                        onClick={() => setSelectedArchiveCategory(category.name)}
                        className="glass-card-hover p-4 text-left hover:bg-gray-100 transition-all"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-gray-900 font-medium">{category.name}</p>
                            <p className="text-gray-600 text-sm">{archivedCount} procedur w archiwum</p>
                          </div>
                          <Archive className="w-5 h-5 text-blue-600" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {!showArchivePanel && (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Sidebar - Categories */}
              <div className="lg:col-span-1">
              <div className="glass-card-hover p-6 overflow-x-hidden">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-gray-900">Kategorie</h2>
                  <Dialog open={showCategoryDialog} onOpenChange={setShowCategoryDialog}>
                    <DialogTrigger asChild>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="bg-white border-gray-200">
                      <DialogHeader>
                        <DialogTitle className="text-gray-900">Nowa kategoria</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <Input
                          placeholder="Nazwa kategorii"
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          className="bg-white border-gray-200 text-gray-900 placeholder:text-gray-400"
                        />
                        <Button
                          onClick={handleAddCategory}
                          disabled={loading}
                          className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                        >
                          {loading ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              Tworzenie...
                            </>
                          ) : (
                            <>
                              <FolderPlus className="w-4 h-4 mr-2" />
                              Utwórz
                            </>
                          )}
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="space-y-2">
                  {categories.map((category) => (
                    <div
                      key={category.name}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all group ${
                        selectedCategory?.name === category.name
                          ? 'bg-blue-50 text-gray-900 border border-blue-200'
                          : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
                      }`}
                    >
                      <button
                        onClick={() => {
                          setSelectedCategory(category);
                          setGlobalSearchMode(false);
                          clearSearch();
                        }}
                        className="flex-1 text-left"
                      >
                        <div className="font-medium">{category.name}</div>
                        <div className="text-xs text-gray-600">
                          {category.procedures.filter((p) => !p.name.includes('__category_marker__')).length} procedur
                        </div>
                      </button>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 text-gray-600 hover:text-gray-900 hover:bg-gray-200"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingCategory(category.name);
                            setEditCategoryName(category.name);
                            setShowCategoryEditDialog(true);
                          }}
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 text-gray-600 hover:text-red-600 hover:bg-red-50"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCategoryToDelete(category.name);
                            setShowDeleteCategoryDialog(true);
                          }}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

              {/* Main Content */}
              <div className="lg:col-span-3">
                {selectedCategory && !showArchivePanel ? (
                <div className="space-y-6">
                  {/* Global Search Results */}
                  {globalSearchMode && searchQuery && (
                    <div className="glass-card-hover p-6">
                      <SearchResults
                        results={searchResults}
                        onDownload={handleDownloadFile}
                        onDelete={handleDeleteFromSearch}
                        onArchive={handleArchiveFromSearch}
                        onSelectCategory={handleSelectCategoryFromSearch}
                        onViewDetails={handleViewProcedureDetails}
                      />
                    </div>
                  )}

                  {/* Procedures Tabs */}
                  {!globalSearchMode && (
                    <Tabs defaultValue="procedures" className="w-full">
                      <TabsList className="bg-gray-100 border border-gray-200">
                        <TabsTrigger value="procedures" className="text-gray-700 data-[state=active]:bg-white data-[state=active]:text-gray-900">
                          Procedury ({filteredProcedures.length})
                        </TabsTrigger>
                        <TabsTrigger value="archived" className="text-gray-700 data-[state=active]:bg-white data-[state=active]:text-gray-900">
                          Archiwum ({filteredArchived.length})
                        </TabsTrigger>
                      </TabsList>

                      <div className="mt-4 flex gap-2 items-center flex-wrap">
                        <label className="text-sm text-gray-700">Sortuj po:</label>
                        <select
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as 'name' | 'date' | 'size')}
                          className="px-3 py-2 border border-gray-200 rounded-md text-sm text-gray-900 bg-white hover:bg-gray-50"
                        >
                          <option value="date">Data dodania</option>
                          <option value="name">Nazwa</option>
                          <option value="size">Rozmiar</option>
                        </select>
                        <button
                          onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                          className="px-3 py-2 border border-gray-200 rounded-md text-sm text-gray-900 bg-white hover:bg-gray-50"
                        >
                          {sortOrder === 'asc' ? '↑ Rosnąco' : '↓ Malejąco'}
                        </button>
                        <div className="flex gap-2 ml-auto">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={handleExportToExcel}
                            className="border-gray-200 text-gray-700 hover:bg-gray-50"
                          >
                            <FileDown className="w-4 h-4 mr-2" />
                            Eksport Excel
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={handleExportToZip}
                            className="border-gray-200 text-gray-700 hover:bg-gray-50"
                          >
                            <Download className="w-4 h-4 mr-2" />
                            Eksport ZIP
                          </Button>
                        </div>
                      </div>

                      <TabsContent value="procedures" className="glass-card-hover p-6 mt-4">
                        <ProcedureList
                          procedures={filteredProcedures}
                          onDownload={handleDownloadFile}
                          onDelete={handleDeleteProcedure}
                          onArchive={handleArchiveProcedure}
                          onUpdate={handleOpenUpdateDialog}
                          onMove={handleMoveProcedure}
                          onViewDetails={handleViewProcedureDetails}
                          categories={categories.map((c) => c.name)}
                          currentCategory={selectedCategory.name}
                          isArchived={false}
                        />
                      </TabsContent>

                      <TabsContent value="archived" className="glass-card-hover p-6 mt-4">
                        <ProcedureList
                          procedures={filteredArchived}
                          onDownload={handleDownloadFile}
                          onDelete={handleDeleteProcedure}
                          onViewDetails={handleViewProcedureDetails}
                          onRestore={handleRestoreProcedure}
                          isArchived={true}
                        />
                      </TabsContent>
                    </Tabs>
                  )}
                </div>
              ) : (
                !showArchivePanel && (
                  <div className="glass-card-hover p-12 text-center">
                    <FolderOpen className="w-16 h-16 mx-auto text-gray-300 mb-4" />
                    <p className="text-gray-600">Brak kategorii. Utwórz pierwszą kategorię aby zacząć.</p>
                  </div>
                )
              )}

              {globalSearchMode && !selectedCategory && (
                <div className="glass-card-hover p-12 text-center">
                  <Search className="w-16 h-16 mx-auto text-gray-300 mb-4" />
                  <p className="text-gray-600">Wpisz zapytanie aby wyszukać procedury we wszystkich kategoriach</p>
                </div>
              )}
              </div>
            </div>
          )}
        </main>
      ) : (
        <main className="container mx-auto px-4 py-16">
          <div className="glass-card-hover p-12 text-center max-w-2xl mx-auto">
            <Loader2 className="w-16 h-16 mx-auto text-gray-300 mb-6 animate-spin" />
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Inicjalizacja Systemu</h2>
            <p className="text-gray-600">
              System archiwizacji procedur się uruchamia. Proszę czekać...
            </p>
          </div>
        </main>
      )}

      {/* Edit Category Dialog */}
      <Dialog open={showCategoryEditDialog} onOpenChange={setShowCategoryEditDialog}>
        <DialogContent className="bg-white border-gray-200">
          <DialogHeader>
            <DialogTitle className="text-gray-900">Edytuj kategorię</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Nowa nazwa kategorii"
              value={editCategoryName}
              onChange={(e) => setEditCategoryName(e.target.value)}
              className="bg-white border-gray-200 text-gray-900 placeholder:text-gray-400"
            />
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => setShowCategoryEditDialog(false)}
                className="border-gray-200 text-gray-700 hover:bg-gray-50"
              >
                Anuluj
              </Button>
              <Button
                onClick={handleEditCategory}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Zmiana...
                  </>
                ) : (
                  'Zmień nazwę'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Category Dialog */}
      <Dialog open={showDeleteCategoryDialog} onOpenChange={setShowDeleteCategoryDialog}>
        <DialogContent className="bg-white border-gray-200">
          <DialogHeader>
            <DialogTitle className="text-gray-900 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              Usunąć kategorię?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-gray-700">
              Czy na pewno chcesz usunąć kategorię <span className="font-semibold text-gray-900">"{categoryToDelete}"</span>?
            </p>
            <p className="text-red-600 text-sm">
              ⚠️ Wszystkie procedury w tej kategorii (zarówno aktywne jak i zarchiwizowane) zostaną trwale usunięte.
            </p>
            <div className="space-y-2">
              <label className="text-sm text-gray-700">Wpisz hasło aby potwierdzić:</label>
              <Input
                type="password"
                placeholder="Hasło"
                value={deleteCategoryPassword}
                onChange={(e) => setDeleteCategoryPassword(e.target.value)}
                className="border-gray-200 text-gray-900 placeholder:text-gray-400"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowDeleteCategoryDialog(false);
                  setDeleteCategoryPassword('');
                }}
                className="border-gray-200 text-gray-700 hover:bg-gray-50"
              >
                Anuluj
              </Button>
              <Button
                onClick={handleDeleteCategory}
                disabled={loading}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Usuwanie...
                  </>
                ) : (
                  'Usuń kategorię'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Procedure Dialog */}
      <ProcedureDialog
        open={showProcedureDialog}
        onOpenChange={setShowProcedureDialog}
        mode={procedureDialogMode}
        procedure={selectedProcedure}
        loading={loading}
        categories={categories.map((c) => c.name)}
        currentCategory={selectedCategory?.name}
        onSubmit={handleProcedureSubmit}
      />

      {/* Procedure Details Dialog */}
      <ProcedureDetailsDialog
        open={showDetailsDialog}
        onOpenChange={setShowDetailsDialog}
        procedure={detailsProcedure}
        onDownloadFile={handleDownloadFile}
        onDownloadAttachment={handleDownloadAttachment}
      />

      {/* Delete Procedure Dialog */}
      <Dialog open={showDeleteProcedureDialog} onOpenChange={setShowDeleteProcedureDialog}>
        <DialogContent className="bg-white border-gray-200 shadow-lg">
          <DialogHeader>
            <DialogTitle className="text-gray-900">Potwierdzenie usunięcia</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-gray-700">
              Czy na pewno chcesz usuńć procedurę <span className="font-medium">"{ procedureNameToDelete}"</span>?
            </p>
            <p className="text-gray-600 text-sm mt-2">Ta operacja nie może być cofnięta.</p>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setShowDeleteProcedureDialog(false)}
              className="border-gray-200 text-gray-700 hover:bg-gray-50"
            >
              Anuluj
            </Button>
            <Button
              onClick={handleConfirmDeleteProcedure}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Usuń procedurę
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
