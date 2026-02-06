import { StoredFile } from '@/hooks/useIndexedDB';
import { Button } from '@/components/ui/button';
import { Download, Trash2, FileText, Archive, Edit2, Paperclip, Move, Eye } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { pl } from 'date-fns/locale';
import { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface ProcedureListProps {
  procedures: StoredFile[];
  onDownload: (file: StoredFile) => void;
  onDelete: (fileName: string) => void;
  onArchive?: (fileName: string) => void;
  onUpdate?: (file: StoredFile) => void;
  onMove?: (file: StoredFile, toCategory: string) => void;
  onViewDetails?: (file: StoredFile) => void;
  onRestore?: (fileName: string) => void;
  categories?: string[];
  currentCategory?: string;
  isArchived?: boolean;
}

export default function ProcedureList({
  procedures,
  onDownload,
  onDelete,
  onArchive,
  onUpdate,
  onMove,
  onViewDetails,
  onRestore,
  categories = [],
  currentCategory = '',
  isArchived = false,
}: ProcedureListProps) {
  const [expandedProcedure, setExpandedProcedure] = useState<string | null>(null);

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const formatDate = (timestamp: number) => {
    if (!timestamp) return 'Nieznana data';
    return formatDistanceToNow(new Date(timestamp), {
      addSuffix: true,
      locale: pl,
    });
  };

  if (procedures.length === 0) {
    return (
      <div className="text-center py-12">
        <FileText className="w-12 h-12 mx-auto text-gray-300 mb-4" />
        <p className="text-gray-600">Brak procedur w tej kategorii</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {procedures.map((procedure) => (
        <div key={procedure.id} className="glass-card-hover p-4 space-y-3">
          {/* Main procedure info */}
          <div className="flex items-center justify-between">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5 text-blue-600 flex-shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-gray-900 font-medium truncate">{procedure.procedureName || procedure.name}</p>
                  <p className="text-gray-600 text-sm">
                    {formatFileSize(procedure.size)} • Dodano: {formatDate(procedure.createdAt)}
                  </p>
                  {procedure.archivedAt && (
                    <p className="text-orange-600 text-xs">
                      Przeniesiono do archiwum: {formatDate(procedure.archivedAt)}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 ml-4 flex-shrink-0">
              {onViewDetails && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onViewDetails(procedure)}
                  className="text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                  title="Wyświetl szczegóły"
                >
                  <Eye className="w-4 h-4" />
                </Button>
              )}

              <Button
                size="sm"
                variant="ghost"
                onClick={() => onDownload(procedure)}
                className="text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                title="Pobierz procedurę"
              >
                <Download className="w-4 h-4" />
              </Button>

              {!isArchived && onUpdate && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onUpdate(procedure)}
                  className="text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                  title="Aktualizuj procedurę"
                >
                  <Edit2 className="w-4 h-4" />
                </Button>
              )}

              {!isArchived && onArchive && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onArchive(procedure.name)}
                  className="text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                  title="Przenieś do archiwum"
                >
                  <Archive className="w-4 h-4" />
                </Button>
              )}

              {!isArchived && onMove && categories.length > 1 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                      title="Przenieś do innej kategorii"
                    >
                      <Move className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="bg-white border-gray-200">
                    {categories
                      .filter((cat) => cat !== currentCategory)
                      .map((category) => (
                        <DropdownMenuItem
                          key={category}
                          onClick={() => onMove(procedure, category)}
                          className="text-gray-700 cursor-pointer hover:bg-gray-100"
                        >
                          {category}
                        </DropdownMenuItem>
                      ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              {isArchived && onRestore && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onRestore(procedure.name)}
                  className="text-gray-600 hover:text-green-600 hover:bg-green-50"
                  title="Przywróć z archiwum"
                >
                  <Archive className="w-4 h-4" />
                </Button>
              )}

              <Button
                size="sm"
                variant="ghost"
                onClick={() => onDelete(procedure.name)}
                className="text-gray-600 hover:text-red-600 hover:bg-red-50"
                title="Usuń procedurę"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Description */}
          {procedure.description && (
            <div className="px-8 py-2 bg-gray-50 rounded text-sm text-gray-700">
              {procedure.description}
            </div>
          )}

          {/* Attachments */}
          {procedure.attachments && procedure.attachments.length > 0 && (
            <div className="px-8">
              <button
                onClick={() =>
                  setExpandedProcedure(expandedProcedure === procedure.id ? null : procedure.id)
                }
                className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700"
              >
                <Paperclip className="w-4 h-4" />
                {procedure.attachments.length} załącznik{procedure.attachments.length === 1 ? '' : 'ów'}
              </button>

              {expandedProcedure === procedure.id && (
                <div className="mt-2 space-y-2">
                  {procedure.attachments.map((attachment) => (
                    <div
                      key={attachment.id}
                      className="flex items-center justify-between bg-gray-50 p-2 rounded text-sm"
                    >
                      <span className="text-gray-700 truncate">{attachment.name}</span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          const url = URL.createObjectURL(attachment.data);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = attachment.name;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="text-gray-600 hover:text-gray-900 hover:bg-gray-200"
                      >
                        <Download className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
