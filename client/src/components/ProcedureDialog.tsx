import { useState, useEffect } from 'react';
import { StoredFile } from '@/hooks/useIndexedDB';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Upload, X, AlertCircle } from 'lucide-react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface ProcedureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'add' | 'update';
  procedure?: StoredFile;
  loading: boolean;
  categories: string[];
  currentCategory?: string;
  onSubmit: (data: {
    file: File;
    procedureName: string;
    description: string;
    attachments: File[];
    archiveOldVersion?: boolean;
    category?: string;
  }) => void;
}

export default function ProcedureDialog({
  open,
  onOpenChange,
  mode,
  procedure,
  loading,
  categories,
  currentCategory,
  onSubmit,
}: ProcedureDialogProps) {
  const [mainFile, setMainFile] = useState<File | null>(null);
  const [procedureName, setProcedureName] = useState('');
  const [description, setDescription] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [selectedCategory, setSelectedCategory] = useState(currentCategory || '');
  const [showArchiveDialog, setShowArchiveDialog] = useState(false);

  useEffect(() => {
    if (mode === 'update' && procedure) {
      setProcedureName(procedure.procedureName || '');
      setDescription(procedure.description || '');
      setAttachments([]);
      setSelectedCategory(currentCategory || '');
    } else {
      setProcedureName('');
      setDescription('');
      setAttachments([]);
      setSelectedCategory(currentCategory || '');
    }
    setMainFile(null);
  }, [mode, procedure, open, currentCategory]);

  const handleAddAttachment = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (attachments.length + files.length > 5) {
      toast.error('Maksymalnie 5 załączników');
      return;
    }
    setAttachments([...attachments, ...files]);
  };

  const handleRemoveAttachment = (index: number) => {
    setAttachments(attachments.filter((_, i) => i !== index));
  };

  const handleSubmit = () => {
    if (!procedureName.trim()) {
      toast.error('Proszę wpisać nazwę procedury');
      return;
    }

    if (!mainFile) {
      toast.error('Proszę wybrać plik procedury');
      return;
    }

    if (mode === 'add' && !selectedCategory) {
      toast.error('Proszę wybrać kategorię');
      return;
    }

    if (mode === 'update') {
      setShowArchiveDialog(true);
    } else {
      onSubmit({
        file: mainFile,
        procedureName,
        description,
        attachments,
        category: selectedCategory,
      });
      resetForm();
      onOpenChange(false);
    }
  };

  const handleArchiveDecision = (archiveOldVersion: boolean) => {
    if (!mainFile) return;

    onSubmit({
      file: mainFile,
      procedureName,
      description,
      attachments,
      archiveOldVersion,
      category: selectedCategory,
    });
    resetForm();
    onOpenChange(false);
    setShowArchiveDialog(false);
  };

  const resetForm = () => {
    setMainFile(null);
    setProcedureName('');
    setDescription('');
    setAttachments([]);
  };

  const formatFileSize = (bytes: number) => {
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="bg-white border-gray-200 max-w-2xl shadow-lg max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-gray-900">
              {mode === 'add' ? 'Dodaj nową procedurę' : 'Aktualizuj procedurę'}
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto space-y-4 pr-4">
            {/* Procedure name */}
            <div>
              <label className="text-gray-900 text-sm font-medium mb-2 block">Nazwa procedury*</label>
              <Input
                value={procedureName}
                onChange={(e) => setProcedureName(e.target.value)}
                placeholder="Wpisz nazwę procedury"
                className="bg-white border-gray-200 text-gray-900 placeholder:text-gray-400"
              />
            </div>

            {/* Category selection (only for add mode) */}
            {mode === 'add' && (
              <div>
                <label className="text-gray-900 text-sm font-medium mb-2 block">Wybierz kategorię*</label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full bg-white border border-gray-200 text-gray-900 rounded-lg px-3 py-2 appearance-none cursor-pointer hover:bg-gray-50 transition-colors"
                >
                  <option value="" className="bg-white text-gray-900">Wybierz kategorię...</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat} className="bg-white text-gray-900">
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Main file */}
            <div>
              <label className="text-gray-900 text-sm font-medium mb-2 block">
                Plik procedury {mode === 'update' ? '(nowa wersja)' : ''}*
              </label>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-gray-400 transition-colors">
                <input
                  type="file"
                  onChange={(e) => setMainFile(e.target.files?.[0] || null)}
                  className="hidden"
                  id="main-file-input"
                />
                <label htmlFor="main-file-input" className="cursor-pointer block">
                  <Upload className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                  <p className="text-gray-700">
                    {mainFile ? mainFile.name : 'Kliknij aby wybrać plik'}
                  </p>
                  {mainFile && (
                    <p className="text-gray-600 text-xs mt-1">{formatFileSize(mainFile.size)}</p>
                  )}
                </label>
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="text-gray-900 text-sm font-medium mb-2 block">Opis procedury</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Wpisz opis procedury..."
                className="w-full bg-white border border-gray-200 text-gray-900 placeholder:text-gray-400 rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                rows={3}
              />
            </div>

            {/* Attachments */}
            <div>
              <label className="text-gray-900 text-sm font-medium mb-2 block">
                Załączniki (maksymalnie 5)
              </label>

              {attachments.length > 0 && (
                <div className="space-y-2 mb-3 max-h-32 overflow-y-auto border border-gray-200 rounded-lg p-2 bg-gray-50">
                  {attachments.map((att, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-2"
                    >
                      <span className="text-gray-700 text-sm truncate">{att.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-gray-600 text-xs">{formatFileSize(att.size)}</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleRemoveAttachment(index)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {attachments.length < 5 && (
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer hover:border-gray-400 transition-colors">
                  <input
                    type="file"
                    multiple
                    onChange={handleAddAttachment}
                    className="hidden"
                    id="attachment-input"
                  />
                  <label htmlFor="attachment-input" className="cursor-pointer block">
                    <Upload className="w-6 h-6 mx-auto mb-1 text-gray-400" />
                    <p className="text-gray-700 text-sm">
                      Kliknij aby dodać załącznik ({attachments.length}/5)
                    </p>
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Buttons - Always visible */}
          <div className="flex gap-2 justify-end pt-4 border-t border-gray-200">
            <Button
              variant="outline"
              onClick={() => {
                resetForm();
                onOpenChange(false);
              }}
              className="border-gray-200 text-gray-700 hover:bg-gray-50"
            >
              Anuluj
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={loading || !mainFile}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {mode === 'add' ? 'Dodawanie...' : 'Aktualizowanie...'}
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 mr-2" />
                  {mode === 'add' ? 'Dodaj procedurę' : 'Aktualizuj procedurę'}
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Archive confirmation dialog */}
      <Dialog open={showArchiveDialog} onOpenChange={setShowArchiveDialog}>
        <DialogContent className="bg-white border-gray-200 shadow-lg">
          <DialogHeader>
            <DialogTitle className="text-gray-900 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-yellow-600" />
              Czy archiwizować starą wersję?
            </DialogTitle>
          </DialogHeader>

          <p className="text-gray-700">
            Stara wersja procedury "{procedure?.name}" zostanie przeniesiona do archiwum.
          </p>

          <div className="flex gap-2 justify-end pt-4">
            <Button
              variant="outline"
              onClick={() => handleArchiveDecision(false)}
              className="border-gray-200 text-gray-700 hover:bg-gray-50"
            >
              Nie, usuń starą wersję
            </Button>
            <Button
              onClick={() => handleArchiveDecision(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Tak, przenieś do archiwum
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
