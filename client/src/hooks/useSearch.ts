import { useState, useCallback, useMemo } from 'react';
import { StoredFile, Category } from './useIndexedDB';

export interface SearchResult {
  category: string;
  procedure: StoredFile;
  isArchived: boolean;
}

export const useSearch = (categories: Category[]) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchType, setSearchType] = useState<'all' | 'active' | 'archived'>('all');

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) {
      return [];
    }

    const query = searchQuery.toLowerCase();
    const results: SearchResult[] = [];

    categories.forEach((category) => {
      if (searchType === 'all' || searchType === 'active') {
        category.procedures
          .filter((p) => !p.name.includes('__category_marker__'))
          .forEach((procedure) => {
            if (
              procedure.name.toLowerCase().includes(query) ||
              category.name.toLowerCase().includes(query)
            ) {
              results.push({
                category: category.name,
                procedure,
                isArchived: false,
              });
            }
          });
      }

      if (searchType === 'all' || searchType === 'archived') {
        category.archived
          .filter((p) => !p.name.includes('__category_marker__'))
          .forEach((procedure) => {
            if (
              procedure.name.toLowerCase().includes(query) ||
              category.name.toLowerCase().includes(query)
            ) {
              results.push({
                category: category.name,
                procedure,
                isArchived: true,
              });
            }
          });
      }
    });

    return results.sort((a, b) => {
      if (a.category !== b.category) {
        return a.category.localeCompare(b.category);
      }
      return a.procedure.name.localeCompare(b.procedure.name);
    });
  }, [categories, searchQuery, searchType]);

  const clearSearch = useCallback(() => {
    setSearchQuery('');
  }, []);

  return {
    searchQuery,
    setSearchQuery,
    searchType,
    setSearchType,
    searchResults,
    clearSearch,
    hasResults: searchResults.length > 0,
  };
};
