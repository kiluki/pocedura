import { StoredFile } from '@/hooks/useIndexedDB';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, X } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { pl } from 'date-fns/locale';

interface ProcedureDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  procedure: StoredFile | null;
  onDownloadFile: (procedure: StoredFile) => void;
  onDownloadAttachment: (procedure: StoredFile, attachmentIndex: number) => void;
}

export default function ProcedureDetailsDialog({
  open,
  onOpenChange,
  procedure,
  onDownloadFile,
  onDownloadAttachment,
}: ProcedureDetailsDialogProps) {
  if (!procedure) return null;

  const formatFileSize = (bytes: number) => {
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const getRelativeTime = (date: Date | number) => {
    const dateObj = typeof date === 'number' ? new Date(date) : date;
    return formatDistanceToNow(dateObj, { addSuffix: true, locale: pl });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white border-gray-200 max-w-2xl shadow-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-gray-900 break-words">{procedure.procedureName || procedure.name}</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 pr-4 pl-4">
          {/* Procedure name */}
          <div className="border border-gray-200 rounded-lg p-4 bg-blue-50">
            <h3 className="text-gray-900 font-medium mb-2">Nazwa procedury</h3>
            <p className="text-gray-700 font-medium">{procedure.procedureName || procedure.name}</p>
          </div>

          {/* Main file info */}
          <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
            <h3 className="text-gray-900 font-medium mb-3">Główny plik procedury</h3>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-700 font-medium">{procedure.name}</p>
                <p className="text-gray-600 text-sm">
                  {formatFileSize(procedure.size)} • {getRelativeTime(procedure.createdAt)}
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => onDownloadFile(procedure)}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Download className="w-4 h-4 mr-2" />
                Pobierz
              </Button>
            </div>
          </div>

          {/* Description */}
          {procedure.description && (
            <div>
              <h3 className="text-gray-900 font-medium mb-2">Opis</h3>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-gray-700 whitespace-pre-wrap break-words">
                {procedure.description}
              </div>
            </div>
          )}

          {/* Attachments */}
          {procedure.attachments && procedure.attachments.length > 0 && (
            <div>
              <h3 className="text-gray-900 font-medium mb-3">
                Załączniki ({procedure.attachments.length})
              </h3>
              <div className="space-y-2">
                {procedure.attachments.map((att, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-lg p-3"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-gray-700 font-medium truncate">{att.name}</p>
                      <p className="text-gray-600 text-sm">{formatFileSize(att.size)}</p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => onDownloadAttachment(procedure, index)}
                      className="bg-blue-600 hover:bg-blue-700 text-white ml-2 flex-shrink-0"
                    >
                      <Download className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Metadata */}
          <div className="border border-gray-200 rounded-lg p-4 bg-gray-50 text-sm">
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-600">Dodano:</span>
                <span className="text-gray-900">{getRelativeTime(procedure.createdAt)}</span>
              </div>
              {procedure.isArchived && procedure.archivedAt && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Zarchiwizowano:</span>
                  <span className="text-orange-600">{getRelativeTime(procedure.archivedAt)}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Close button */}
        <div className="flex justify-end pt-4 border-t border-gray-200">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="border-gray-200 text-gray-700 hover:bg-gray-50"
          >
            <X className="w-4 h-4 mr-2" />
            Zamknij
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
