import { SearchResult } from '@/hooks/useSearch';
import { StoredFile } from '@/hooks/useIndexedDB';
import { Button } from '@/components/ui/button';
import { Download, Trash2, FileText, Archive, Tag, Eye } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { pl } from 'date-fns/locale';

interface SearchResultsProps {
  results: SearchResult[];
  onDownload: (file: StoredFile) => void;
  onDelete: (categoryName: string, fileName: string) => void;
  onArchive?: (categoryName: string, fileName: string) => void;
  onSelectCategory?: (categoryName: string, isArchived: boolean) => void;
  onViewDetails?: (file: StoredFile) => void;
}

export default function SearchResults({
  results,
  onDownload,
  onDelete,
  onArchive,
  onSelectCategory,
  onViewDetails,
}: SearchResultsProps) {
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

  if (results.length === 0) {
    return (
      <div className="text-center py-12">
        <FileText className="w-12 h-12 mx-auto text-gray-300 mb-4" />
        <p className="text-gray-600">Brak wyników wyszukiwania</p>
      </div>
    );
  }

  const groupedResults = results.reduce(
    (acc, result) => {
      if (!acc[result.category]) {
        acc[result.category] = [];
      }
      acc[result.category].push(result);
      return acc;
    },
    {} as Record<string, SearchResult[]>
  );

  return (
    <div className="space-y-6">
      {Object.entries(groupedResults).map(([categoryName, categoryResults]) => (
        <div key={categoryName} className="space-y-3">
          <div className="flex items-center gap-2 px-4 py-2 bg-gray-100 rounded-lg border border-gray-200">
            <Tag className="w-4 h-4 text-blue-600" />
            <h3 className="text-gray-900 font-semibold">{categoryName}</h3>
            <span className="ml-auto text-gray-600 text-sm">{categoryResults.length} wynik(ów)</span>
          </div>

          <div className="space-y-2 ml-4">
            {categoryResults.map((result) => (
              <div
                key={`${result.category}-${result.procedure.name}-${result.isArchived}`}
                className="border border-gray-200 rounded-lg p-4 flex items-center justify-between group hover:bg-gray-50 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-blue-600 flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-gray-900 font-medium truncate">
                        {result.procedure.name}
                        {result.isArchived && (
                          <span className="ml-2 text-xs text-orange-600 font-normal">(zarchiwizowany)</span>
                        )}
                      </p>
                      <p className="text-gray-600 text-sm">
                        {result.procedure.description && (
                          <span>{result.procedure.description.substring(0, 60)}... • </span>
                        )}
                        {formatFileSize(result.procedure.size)} • {formatDate(result.procedure.lastModified || Date.now())}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 ml-4 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                  {onViewDetails && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onViewDetails(result.procedure)}
                      className="text-gray-600 hover:text-gray-900 hover:bg-gray-200"
                      title="Wyświetl szczegóły"
                    >
                      <Eye className="w-4 h-4" />
                    </Button>
                  )}

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onSelectCategory?.(categoryName, result.isArchived)}
                    className="text-gray-600 hover:text-gray-900 hover:bg-gray-200"
                    title="Przejdź do kategorii"
                  >
                    <Tag className="w-4 h-4" />
                  </Button>

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onDownload(result.procedure)}
                    className="text-gray-600 hover:text-gray-900 hover:bg-gray-200"
                    title="Pobierz procedurę"
                  >
                    <Download className="w-4 h-4" />
                  </Button>

                  {!result.isArchived && onArchive && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onArchive(categoryName, result.procedure.name)}
                      className="text-gray-600 hover:text-gray-900 hover:bg-gray-200"
                      title="Przenieś do archiwum"
                    >
                      <Archive className="w-4 h-4" />
                    </Button>
                  )}

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onDelete(categoryName, result.procedure.name)}
                    className="text-red-600 hover:text-red-700 hover:bg-red-100"
                    title="Usuń procedurę"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
