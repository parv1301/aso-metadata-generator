'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { MetadataFormInput, KeywordFileParseResult, UploadedFile, SavedApp } from '@/lib/types';
import { SUPPORTED_LOCALES, BUSINESS_GOALS, IOS_LIMITS, GP_LIMITS } from '@/lib/constants';
import { FetchedMetadata } from '@/lib/store-fetch';
import { 
  parseKeywordData, 
  isStructuredKeywordData, 
  ParseResult,
  parseMultipleKeywordFiles,
  getTieredKeywordsFromUploaded,
  parseXlsxFile,
  parseKeywordFile
} from '@/lib/keyword-parser';

// LocalStorage key for saved apps
const SAVED_APPS_KEY = 'aso-generator-saved-apps';

// App Icon component with proper image handling
function AppIcon({ app, size = 32 }: { app: SavedApp; size?: number }) {
  const [imgError, setImgError] = useState(false);
  const iconUrl = app.iosIconUrl || app.gpIconUrl;
  
  if (!iconUrl || imgError) {
    return (
      <div 
        className="rounded-lg bg-gradient-to-br from-gray-200 to-gray-300 flex items-center justify-center flex-shrink-0"
        style={{ width: size, height: size }}
      >
        <span className="text-xs font-bold text-gray-500">
          {app.appName?.charAt(0)?.toUpperCase() || '?'}
        </span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={iconUrl}
      alt={app.appName}
      className="rounded-lg object-cover flex-shrink-0"
      style={{ width: size, height: size }}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
    />
  );
}

interface MetadataFormProps {
  onSubmit: (input: MetadataFormInput) => void;
  isLoading: boolean;
}

export default function MetadataForm({ onSubmit, isLoading }: MetadataFormProps) {
  const [formData, setFormData] = useState<MetadataFormInput>({
    gameName: '',
    locale: 'en-US',
    currentIosTitle: '',
    currentIosSubtitle: '',
    currentGpTitle: '',
    currentGpShort: '',
    currentGpLong: '',
    keywordList: '',
    iosKeywordBank: '',
    businessGoal: 'increase_impressions',
    autoFix: true,
  });

  // Store URL state for auto-fetch
  const [storeUrls, setStoreUrls] = useState({
    iosUrl: '',
    googlePlayUrl: '',
  });
  const [isFetching, setIsFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [fetchSuccess, setFetchSuccess] = useState<string | null>(null);
  const [fetchWarnings, setFetchWarnings] = useState<string[]>([]);

  // Keyword parsing state
  const [keywordParseResult, setKeywordParseResult] = useState<ParseResult | null>(null);
  const [showKeywordParser, setShowKeywordParser] = useState(false);
  const [rawKeywordInput, setRawKeywordInput] = useState('');

  // File upload state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [fileParseResult, setFileParseResult] = useState<KeywordFileParseResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileUploadError, setFileUploadError] = useState<string | null>(null);

  // Saved apps state
  const [savedApps, setSavedApps] = useState<SavedApp[]>([]);
  const [showAppSelector, setShowAppSelector] = useState(false);

  // Load saved apps from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SAVED_APPS_KEY);
      if (saved) {
        const apps = JSON.parse(saved) as SavedApp[];
        // Sort by lastUsed (most recent first)
        setSavedApps(apps.sort((a, b) => b.lastUsed - a.lastUsed));
      }
    } catch (e) {
      console.warn('Failed to load saved apps:', e);
    }
  }, []);

  // Save app to history
  const saveAppToHistory = useCallback((
    appName: string,
    urls: { iosUrl?: string; googlePlayUrl?: string },
    metadata: FetchedMetadata
  ) => {
    try {
      const existingApps = JSON.parse(localStorage.getItem(SAVED_APPS_KEY) || '[]') as SavedApp[];
      
      // Check if app already exists (by URL)
      const existingIndex = existingApps.findIndex(
        app => (urls.iosUrl && app.iosUrl === urls.iosUrl) || 
               (urls.googlePlayUrl && app.googlePlayUrl === urls.googlePlayUrl)
      );
      
      const now = Date.now();
      
      if (existingIndex >= 0) {
        // Update existing entry
        existingApps[existingIndex] = {
          ...existingApps[existingIndex],
          appName: appName || existingApps[existingIndex].appName,
          iosUrl: urls.iosUrl || existingApps[existingIndex].iosUrl,
          googlePlayUrl: urls.googlePlayUrl || existingApps[existingIndex].googlePlayUrl,
          iosIconUrl: metadata.icon || existingApps[existingIndex].iosIconUrl,
          gpIconUrl: metadata.icon || existingApps[existingIndex].gpIconUrl,
          iosTitle: metadata.iosTitle || existingApps[existingIndex].iosTitle,
          iosSubtitle: metadata.iosSubtitle || existingApps[existingIndex].iosSubtitle,
          gpTitle: metadata.gpTitle || existingApps[existingIndex].gpTitle,
          gpShort: metadata.gpShort || existingApps[existingIndex].gpShort,
          gpLong: metadata.gpLong || existingApps[existingIndex].gpLong,
          lastUsed: now,
        };
      } else {
        // Add new entry
        existingApps.unshift({
          id: `app-${now}-${Math.random().toString(36).substr(2, 9)}`,
          appName: appName || metadata.appName || 'Unknown App',
          iosUrl: urls.iosUrl,
          googlePlayUrl: urls.googlePlayUrl,
          iosIconUrl: metadata.icon,
          gpIconUrl: metadata.icon,
          iosTitle: metadata.iosTitle,
          iosSubtitle: metadata.iosSubtitle,
          gpTitle: metadata.gpTitle,
          gpShort: metadata.gpShort,
          gpLong: metadata.gpLong,
          lastUsed: now,
          createdAt: now,
        });
      }
      
      // Keep only last 20 apps
      const trimmedApps = existingApps.slice(0, 20);
      localStorage.setItem(SAVED_APPS_KEY, JSON.stringify(trimmedApps));
      setSavedApps(trimmedApps.sort((a, b) => b.lastUsed - a.lastUsed));
    } catch (e) {
      console.warn('Failed to save app to history:', e);
    }
  }, []);

  // Select app from history
  const handleSelectSavedApp = useCallback((app: SavedApp) => {
    setStoreUrls({
      iosUrl: app.iosUrl || '',
      googlePlayUrl: app.googlePlayUrl || '',
    });
    setFormData(prev => ({
      ...prev,
      gameName: app.appName || prev.gameName,
      currentIosTitle: app.iosTitle || '',
      currentIosSubtitle: app.iosSubtitle || '',
      currentGpTitle: app.gpTitle || '',
      currentGpShort: app.gpShort || '',
      currentGpLong: app.gpLong || '',
    }));
    setShowAppSelector(false);
    setFetchSuccess(`Loaded "${app.appName}" from history`);
    
    // Update lastUsed
    const updatedApps = savedApps.map(a => 
      a.id === app.id ? { ...a, lastUsed: Date.now() } : a
    ).sort((a, b) => b.lastUsed - a.lastUsed);
    setSavedApps(updatedApps);
    localStorage.setItem(SAVED_APPS_KEY, JSON.stringify(updatedApps));
  }, [savedApps]);

  // Remove app from history
  const handleRemoveSavedApp = useCallback((appId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updatedApps = savedApps.filter(a => a.id !== appId);
    setSavedApps(updatedApps);
    localStorage.setItem(SAVED_APPS_KEY, JSON.stringify(updatedApps));
  }, [savedApps]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  // Handle keyword list paste - detect AppTweak format
  const handleKeywordPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedText = e.clipboardData.getData('text');
    
    // Check if it looks like AppTweak/structured data
    if (isStructuredKeywordData(pastedText)) {
      e.preventDefault();
      setRawKeywordInput(pastedText);
      const result = parseKeywordData(pastedText);
      setKeywordParseResult(result);
      setShowKeywordParser(true);
    }
  };

  // Apply parsed keywords to form
  const handleApplyParsedKeywords = () => {
    if (keywordParseResult) {
      setFormData(prev => ({
        ...prev,
        keywordList: keywordParseResult.prioritizedList,
        iosKeywordBank: keywordParseResult.iosKeywordBank,
      }));
      setShowKeywordParser(false);
      setKeywordParseResult(null);
      setRawKeywordInput('');
    }
  };

  // Cancel keyword parsing
  const handleCancelKeywordParse = () => {
    setShowKeywordParser(false);
    setKeywordParseResult(null);
    // Set the raw text as-is
    setFormData(prev => ({
      ...prev,
      keywordList: rawKeywordInput,
    }));
    setRawKeywordInput('');
  };

  // ============================================================================
  // File Upload Handlers
  // ============================================================================

  const processUploadedFiles = useCallback((files: File[]) => {
    setFileUploadError(null);
    
    const validFiles = files.filter(f => {
      const ext = f.name.toLowerCase().split('.').pop();
      return ext === 'tsv' || ext === 'csv' || ext === 'txt' || ext === 'xlsx' || ext === 'xls';
    });

    if (validFiles.length === 0) {
      setFileUploadError('Please upload TSV, CSV, TXT, or Excel (XLSX/XLS) files containing keyword data.');
      return;
    }

    // Read all files - handle XLSX differently
    const filePromises = validFiles.map(file => {
      return new Promise<{ file: UploadedFile; keywords: import('@/lib/types').UploadedKeyword[] }>((resolve, reject) => {
        const ext = file.name.toLowerCase().split('.').pop();
        const isExcel = ext === 'xlsx' || ext === 'xls';
        
        const reader = new FileReader();
        reader.onload = (e) => {
          const uploadedFile: UploadedFile = {
            name: file.name,
            content: isExcel ? '[Excel Binary]' : (e.target?.result as string),
            size: file.size,
            lastModified: file.lastModified,
          };
          
          // Parse based on file type
          let keywords: import('@/lib/types').UploadedKeyword[] = [];
          if (isExcel) {
            keywords = parseXlsxFile(e.target?.result as ArrayBuffer, file.name);
          } else {
            keywords = parseKeywordFile(e.target?.result as string, file.name);
          }
          
          resolve({ file: uploadedFile, keywords });
        };
        reader.onerror = reject;
        
        // Read as ArrayBuffer for Excel, text for others
        if (isExcel) {
          reader.readAsArrayBuffer(file);
        } else {
          reader.readAsText(file);
        }
      });
    });

    Promise.all(filePromises)
      .then(results => {
        const loadedFiles = results.map(r => r.file);
        const allKeywords = results.flatMap(r => r.keywords);
        
        setUploadedFiles(prev => [...prev, ...loadedFiles]);
        
        // Combine with existing keywords from previously uploaded files
        // Re-parse existing text files
        const existingKeywords: import('@/lib/types').UploadedKeyword[] = [];
        for (const existingFile of uploadedFiles) {
          if (existingFile.content !== '[Excel Binary]') {
            existingKeywords.push(...parseKeywordFile(existingFile.content, existingFile.name));
          }
        }
        
        // Merge all keywords
        const mergedKeywords = [...existingKeywords, ...allKeywords];
        
        // Deduplicate and sort
        const result = processKeywordsForResult(mergedKeywords, [...uploadedFiles, ...loadedFiles]);
        setFileParseResult(result);
        
        // Auto-populate form fields
        setFormData(prev => ({
          ...prev,
          keywordList: result.prioritizedList,
          iosKeywordBank: result.iosKeywordBank,
        }));
      })
      .catch(err => {
        setFileUploadError(`Error reading files: ${err.message}`);
      });
  }, [uploadedFiles]);

  // Helper function to process keywords into result format
  const processKeywordsForResult = (
    keywords: import('@/lib/types').UploadedKeyword[], 
    files: UploadedFile[]
  ): KeywordFileParseResult => {
    // Deduplicate
    const seen = new Map<string, import('@/lib/types').UploadedKeyword>();
    for (const kw of keywords) {
      const normalized = kw.keyword.toLowerCase().trim();
      if (!seen.has(normalized)) {
        seen.set(normalized, kw);
      } else {
        const existing = seen.get(normalized)!;
        const getPriority = (p: string | null) => {
          if (!p) return 99;
          const scores: Record<string, number> = { 'P0': 0, 'P1': 1, 'P2': 2, 'P3': 3, 'P4': 4 };
          return scores[p.toUpperCase()] ?? 99;
        };
        if (getPriority(kw.keywordPriority) < getPriority(existing.keywordPriority) ||
            (kw.rank !== null && (existing.rank === null || kw.rank < existing.rank)) ||
            kw.volume > existing.volume) {
          seen.set(normalized, kw);
        }
      }
    }
    
    // Sort by priority
    const sorted = Array.from(seen.values()).sort((a, b) => {
      const getPriority = (p: string | null) => {
        if (!p) return 99;
        const scores: Record<string, number> = { 'P0': 0, 'P1': 1, 'P2': 2, 'P3': 3, 'P4': 4 };
        return scores[p.toUpperCase()] ?? 99;
      };
      const aPriority = getPriority(a.keywordPriority);
      const bPriority = getPriority(b.keywordPriority);
      if (aPriority !== bPriority) return aPriority - bPriority;
      if (a.rank !== null && b.rank !== null && a.rank !== b.rank) return a.rank - b.rank;
      if (a.rank !== null && b.rank === null) return -1;
      if (a.rank === null && b.rank !== null) return 1;
      return b.volume - a.volume;
    });
    
    // Calculate stats
    const ranked = sorted.filter(k => k.rank !== null && k.rankStatus === 'ranked');
    const totalVolume = sorted.reduce((sum, k) => sum + k.volume, 0);
    const topRanked = sorted.filter(k => k.rank !== null && k.rank <= 10).length;
    const highVolume = sorted.filter(k => k.volume > 30).length;
    const brandKeywords = sorted.filter(k => k.isBrand).length;
    const p0Count = sorted.filter(k => k.keywordPriority === 'P0').length;
    const p1Count = sorted.filter(k => k.keywordPriority === 'P1').length;
    const byPlatform: Record<string, number> = {};
    for (const kw of sorted) {
      byPlatform[kw.platform] = (byPlatform[kw.platform] || 0) + 1;
    }
    
    // Generate outputs
    const prioritizedList = sorted.map(k => k.keyword).join(', ');
    
    // Generate iOS keyword bank
    const tokens = new Set<string>();
    for (const kw of sorted) {
      if (kw.keyword.length <= 20) tokens.add(kw.keyword.toLowerCase());
      const words = kw.keyword.toLowerCase().split(/\s+/);
      for (const word of words) {
        if (word.length >= 3) tokens.add(word);
      }
    }
    const iosKeywordBank = Array.from(tokens).sort((a, b) => a.length - b.length || a.localeCompare(b)).join(',');
    
    return {
      keywords: sorted,
      prioritizedList,
      iosKeywordBank,
      stats: {
        total: sorted.length,
        ranked: ranked.length,
        unranked: sorted.length - ranked.length,
        avgVolume: sorted.length > 0 ? Math.round(totalVolume / sorted.length) : 0,
        topRanked,
        highVolume,
        brandKeywords,
        p0Count,
        p1Count,
        byPlatform,
      },
      filesSummary: files.map(f => ({ fileName: f.name, keywordCount: 0 })),
    };
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      processUploadedFiles(files);
    }
    // Reset input so same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      processUploadedFiles(files);
    }
  };

  const handleRemoveFile = (fileName: string) => {
    const newFiles = uploadedFiles.filter(f => f.name !== fileName);
    setUploadedFiles(newFiles);
    
    if (newFiles.length === 0) {
      setFileParseResult(null);
      setFormData(prev => ({
        ...prev,
        keywordList: '',
        iosKeywordBank: '',
      }));
    } else {
      // Re-parse remaining files
      const result = parseMultipleKeywordFiles(newFiles);
      setFileParseResult(result);
      setFormData(prev => ({
        ...prev,
        keywordList: result.prioritizedList,
        iosKeywordBank: result.iosKeywordBank,
      }));
    }
  };

  const handleClearAllFiles = () => {
    setUploadedFiles([]);
    setFileParseResult(null);
    setFormData(prev => ({
      ...prev,
      keywordList: '',
      iosKeywordBank: '',
    }));
  };

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setStoreUrls(prev => ({ ...prev, [name]: value }));
    setFetchError(null);
    setFetchSuccess(null);
  };

  const handleFetchMetadata = async () => {
    if (!storeUrls.iosUrl && !storeUrls.googlePlayUrl) {
      setFetchError('Please enter at least one store URL');
      return;
    }

    setIsFetching(true);
    setFetchError(null);
    setFetchSuccess(null);
    setFetchWarnings([]);

    try {
      const response = await fetch('/api/fetch-metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(storeUrls),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch metadata');
      }

      const metadata: FetchedMetadata = data.metadata;

      // Update form with fetched data
      const appName = formData.gameName || metadata.appName || '';
      setFormData(prev => ({
        ...prev,
        gameName: appName,
        currentIosTitle: metadata.iosTitle || prev.currentIosTitle,
        currentIosSubtitle: metadata.iosSubtitle || prev.currentIosSubtitle,
        currentGpTitle: metadata.gpTitle || prev.currentGpTitle,
        currentGpShort: metadata.gpShort || prev.currentGpShort,
        currentGpLong: metadata.gpLong || prev.currentGpLong,
      }));

      // Save to app history
      saveAppToHistory(appName, storeUrls, metadata);

      // Show success message
      const sources = [];
      if (metadata.iosTitle) sources.push('iOS');
      if (metadata.gpTitle) sources.push('Google Play');
      setFetchSuccess(`Successfully fetched metadata from ${sources.join(' and ')}`);

      // Show any warnings
      if (metadata.warnings && metadata.warnings.length > 0) {
        setFetchWarnings(metadata.warnings);
      }

    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Failed to fetch metadata');
    } finally {
      setIsFetching(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  const getCharCountClass = (current: number, max: number) => {
    const ratio = current / max;
    if (ratio > 1) return 'char-count-error';
    if (ratio > 0.9) return 'char-count-warning';
    return 'char-count';
  };

  return (
    <form onSubmit={handleSubmit} className="card space-y-6">
      {/* Saved Apps Selector */}
      {savedApps.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center">
              <svg className="w-5 h-5 mr-2 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Recent Apps
            </h3>
            <button
              type="button"
              onClick={() => setShowAppSelector(!showAppSelector)}
              className="text-sm text-indigo-600 hover:text-indigo-800 font-medium"
            >
              {showAppSelector ? 'Hide' : `Show all (${savedApps.length})`}
            </button>
          </div>
          
          {/* Quick access - always visible (first 4 apps) */}
          <div className="flex flex-wrap gap-2">
            {savedApps.slice(0, showAppSelector ? savedApps.length : 4).map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => handleSelectSavedApp(app)}
                className="group flex items-center space-x-2 bg-white border border-gray-200 rounded-xl px-3 py-2 hover:border-indigo-300 hover:bg-indigo-50 transition-all shadow-sm"
              >
                {/* App Icon */}
                <AppIcon app={app} size={32} />
                
                {/* App Name */}
                <div className="text-left">
                  <p className="text-sm font-medium text-gray-800 group-hover:text-indigo-700 truncate max-w-[120px]">
                    {app.appName}
                  </p>
                  <div className="flex items-center space-x-1">
                    {app.iosUrl && (
                      <svg className="w-3 h-3 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
                      </svg>
                    )}
                    {app.googlePlayUrl && (
                      <svg className="w-3 h-3 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.9 20.18,13.18L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
                      </svg>
                    )}
                  </div>
                </div>
                
                {/* Remove button */}
                <button
                  type="button"
                  onClick={(e) => handleRemoveSavedApp(app.id, e)}
                  className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-all ml-1"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Auto-Fetch Section */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center">
          <svg className="w-5 h-5 mr-2 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Auto-Fetch from Store (Optional)
        </h3>
        <p className="text-sm text-gray-500">
          Enter your app store URLs to automatically fetch current metadata
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="iosUrl" className="label flex items-center">
              <svg className="w-4 h-4 mr-1 text-gray-600" fill="currentColor" viewBox="0 0 24 24">
                <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
              </svg>
              iOS App Store URL
            </label>
            <input
              type="text"
              id="iosUrl"
              name="iosUrl"
              value={storeUrls.iosUrl}
              onChange={handleUrlChange}
              className="input-field"
              placeholder="https://apps.apple.com/app/id123456789"
            />
          </div>
          
          <div>
            <label htmlFor="googlePlayUrl" className="label flex items-center">
              <svg className="w-4 h-4 mr-1 text-green-600" fill="currentColor" viewBox="0 0 24 24">
                <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.9 20.18,13.18L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
              </svg>
              Google Play URL
            </label>
            <input
              type="text"
              id="googlePlayUrl"
              name="googlePlayUrl"
              value={storeUrls.googlePlayUrl}
              onChange={handleUrlChange}
              className="input-field"
              placeholder="https://play.google.com/store/apps/details?id=com.example.app"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleFetchMetadata}
          disabled={isFetching || (!storeUrls.iosUrl && !storeUrls.googlePlayUrl)}
          className="btn-secondary flex items-center space-x-2"
        >
          {isFetching ? (
            <>
              <span className="spinner border-gray-400"></span>
              <span>Fetching...</span>
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>Fetch Current Metadata</span>
            </>
          )}
        </button>

        {fetchError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start">
            <svg className="w-5 h-5 mr-2 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            {fetchError}
          </div>
        )}

        {fetchSuccess && (
          <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700 flex items-start">
            <svg className="w-5 h-5 mr-2 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            {fetchSuccess}
          </div>
        )}

        {fetchWarnings.length > 0 && (
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm">
            <div className="flex items-start text-yellow-700 mb-2">
              <svg className="w-5 h-5 mr-2 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <span className="font-medium">Some fields require manual entry:</span>
            </div>
            <ul className="ml-7 space-y-1 text-yellow-600">
              {fetchWarnings.map((warning, index) => (
                <li key={index} className="flex items-start">
                  <span className="mr-2">•</span>
                  <span>{warning}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Basic Info Section */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center">
          <svg className="w-5 h-5 mr-2 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Basic Information
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="gameName" className="label">
              Game/App Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="gameName"
              name="gameName"
              value={formData.gameName}
              onChange={handleChange}
              className="input-field"
              placeholder="e.g., Star Squad"
              required
            />
          </div>
          
          <div>
            <label htmlFor="locale" className="label">
              Locale
            </label>
            <select
              id="locale"
              name="locale"
              value={formData.locale}
              onChange={handleChange}
              className="input-field"
            >
              {SUPPORTED_LOCALES.map(locale => (
                <option key={locale.value} value={locale.value}>
                  {locale.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* iOS Current Metadata Section */}
      <div className="space-y-4 pt-4 border-t border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center">
          <svg className="w-5 h-5 mr-2 text-gray-700" fill="currentColor" viewBox="0 0 24 24">
            <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
          </svg>
          Current iOS Metadata
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="currentIosTitle" className="label">
              Current iOS Title
            </label>
            <input
              type="text"
              id="currentIosTitle"
              name="currentIosTitle"
              value={formData.currentIosTitle}
              onChange={handleChange}
              className="input-field"
              placeholder="Current App Store title"
              maxLength={50}
            />
            <p className={getCharCountClass(formData.currentIosTitle.length, IOS_LIMITS.TITLE)}>
              {formData.currentIosTitle.length}/{IOS_LIMITS.TITLE} characters
            </p>
          </div>
          
          <div>
            <label htmlFor="currentIosSubtitle" className="label">
              Current iOS Subtitle
            </label>
            <input
              type="text"
              id="currentIosSubtitle"
              name="currentIosSubtitle"
              value={formData.currentIosSubtitle}
              onChange={handleChange}
              className="input-field"
              placeholder="Current App Store subtitle"
              maxLength={50}
            />
            <p className={getCharCountClass(formData.currentIosSubtitle.length, IOS_LIMITS.SUBTITLE)}>
              {formData.currentIosSubtitle.length}/{IOS_LIMITS.SUBTITLE} characters
            </p>
          </div>
        </div>
      </div>

      {/* Google Play Current Metadata Section */}
      <div className="space-y-4 pt-4 border-t border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center">
          <svg className="w-5 h-5 mr-2 text-green-600" fill="currentColor" viewBox="0 0 24 24">
            <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.9 20.18,13.18L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
          </svg>
          Current Google Play Metadata
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="currentGpTitle" className="label">
              Current GP Title
            </label>
            <input
              type="text"
              id="currentGpTitle"
              name="currentGpTitle"
              value={formData.currentGpTitle}
              onChange={handleChange}
              className="input-field"
              placeholder="Current Play Store title"
              maxLength={50}
            />
            <p className={getCharCountClass(formData.currentGpTitle.length, GP_LIMITS.TITLE)}>
              {formData.currentGpTitle.length}/{GP_LIMITS.TITLE} characters
            </p>
          </div>
          
          <div>
            <label htmlFor="currentGpShort" className="label">
              Current GP Short Description
            </label>
            <textarea
              id="currentGpShort"
              name="currentGpShort"
              value={formData.currentGpShort}
              onChange={handleChange}
              className="input-field resize-none"
              rows={2}
              placeholder="Current short description"
              maxLength={100}
            />
            <p className={getCharCountClass(formData.currentGpShort.length, GP_LIMITS.SHORT_DESC)}>
              {formData.currentGpShort.length}/{GP_LIMITS.SHORT_DESC} characters
            </p>
          </div>
        </div>
        
        <div>
          <label htmlFor="currentGpLong" className="label">
            Current GP Long Description
          </label>
          <textarea
            id="currentGpLong"
            name="currentGpLong"
            value={formData.currentGpLong}
            onChange={handleChange}
            className="input-field resize-none scrollbar-thin"
            rows={4}
            placeholder="Current long description (paste full text)"
          />
          <p className={getCharCountClass(formData.currentGpLong.length, GP_LIMITS.LONG_DESC)}>
            {formData.currentGpLong.length}/{GP_LIMITS.LONG_DESC} characters
          </p>
        </div>
      </div>

      {/* Keywords Section */}
      <div className="space-y-4 pt-4 border-t border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center">
          <svg className="w-5 h-5 mr-2 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
          </svg>
          Keywords
        </h3>

        {/* File Upload Section */}
        <div className="space-y-3">
          <label className="label flex items-center">
            <svg className="w-4 h-4 mr-2 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            Upload Keyword File (Recommended)
          </label>
          
          {/* Drop Zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`relative border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-indigo-500 bg-indigo-50'
                : 'border-gray-300 hover:border-indigo-400 hover:bg-gray-50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".tsv,.csv,.txt,.xlsx,.xls"
              multiple
              onChange={handleFileSelect}
              className="hidden"
            />
            
            <div className="flex flex-col items-center space-y-2">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                isDragging ? 'bg-indigo-100' : 'bg-gray-100'
              }`}>
                <svg className={`w-6 h-6 ${isDragging ? 'text-indigo-600' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-700">
                  {isDragging ? 'Drop files here' : 'Drag & drop keyword files here'}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  or click to browse • Excel (XLSX/XLS), TSV, CSV, TXT supported
                </p>
              </div>
            </div>
          </div>

          {/* Upload Error */}
          {fileUploadError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start">
              <svg className="w-5 h-5 mr-2 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              {fileUploadError}
            </div>
          )}

          {/* Uploaded Files List */}
          {uploadedFiles.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">Uploaded Files ({uploadedFiles.length})</span>
                <button
                  type="button"
                  onClick={handleClearAllFiles}
                  className="text-xs text-red-600 hover:text-red-800 transition-colors"
                >
                  Clear All
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {uploadedFiles.map((file) => (
                  <div
                    key={file.name}
                    className="flex items-center space-x-2 bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-1.5"
                  >
                    <svg className="w-4 h-4 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <span className="text-sm text-indigo-700">{file.name}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveFile(file.name);
                      }}
                      className="text-indigo-400 hover:text-indigo-600 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Parse Result Summary */}
          {fileParseResult && fileParseResult.keywords.length > 0 && (
            <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-indigo-900 flex items-center">
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  Keyword Analysis
                </h4>
                <span className="text-sm bg-indigo-100 text-indigo-700 px-2 py-1 rounded-full font-medium">
                  {fileParseResult.keywords.length} keywords loaded
                </span>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white/70 p-3 rounded-lg text-center">
                  <div className="text-xl font-bold text-green-600">{fileParseResult.stats.ranked}</div>
                  <div className="text-xs text-gray-600">Ranked</div>
                </div>
                <div className="bg-white/70 p-3 rounded-lg text-center">
                  <div className="text-xl font-bold text-blue-600">{fileParseResult.stats.topRanked}</div>
                  <div className="text-xs text-gray-600">Top 10</div>
                </div>
                <div className="bg-white/70 p-3 rounded-lg text-center">
                  <div className="text-xl font-bold text-purple-600">{fileParseResult.stats.highVolume}</div>
                  <div className="text-xs text-gray-600">High Volume</div>
                </div>
                <div className="bg-white/70 p-3 rounded-lg text-center">
                  <div className="text-xl font-bold text-orange-600">{fileParseResult.stats.avgVolume}</div>
                  <div className="text-xs text-gray-600">Avg Volume</div>
                </div>
              </div>

              {/* Priority Breakdown */}
              {(fileParseResult.stats.p0Count > 0 || fileParseResult.stats.p1Count > 0) && (
                <div className="flex flex-wrap gap-2">
                  {fileParseResult.stats.p0Count > 0 && (
                    <span className="px-2 py-1 bg-red-100 text-red-700 text-xs font-medium rounded-full">
                      P0: {fileParseResult.stats.p0Count}
                    </span>
                  )}
                  {fileParseResult.stats.p1Count > 0 && (
                    <span className="px-2 py-1 bg-orange-100 text-orange-700 text-xs font-medium rounded-full">
                      P1: {fileParseResult.stats.p1Count}
                    </span>
                  )}
                  {fileParseResult.stats.brandKeywords > 0 && (
                    <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs font-medium rounded-full">
                      Brand: {fileParseResult.stats.brandKeywords}
                    </span>
                  )}
                </div>
              )}

              {/* Top Keywords Preview */}
              <div>
                <p className="text-xs font-medium text-gray-600 mb-2">Top Prioritized Keywords:</p>
                <div className="flex flex-wrap gap-1.5">
                  {fileParseResult.keywords.slice(0, 20).map((kw, idx) => (
                    <span
                      key={idx}
                      className={`px-2 py-1 text-xs rounded-full ${
                        kw.keywordPriority === 'P0'
                          ? 'bg-red-100 text-red-800 border border-red-200'
                          : kw.keywordPriority === 'P1'
                            ? 'bg-orange-100 text-orange-800 border border-orange-200'
                            : kw.rank !== null && kw.rank <= 5
                              ? 'bg-green-100 text-green-800 border border-green-200'
                              : 'bg-gray-100 text-gray-700 border border-gray-200'
                      }`}
                      title={`Vol: ${kw.volume}, Rank: ${kw.rank ?? 'N/A'}, Priority: ${kw.keywordPriority || 'None'}`}
                    >
                      {kw.keyword}
                      {kw.rank !== null && kw.rank <= 10 && (
                        <span className="ml-1 text-[10px] opacity-75">#{kw.rank}</span>
                      )}
                    </span>
                  ))}
                  {fileParseResult.keywords.length > 20 && (
                    <span className="px-2 py-1 text-xs text-gray-500">
                      +{fileParseResult.keywords.length - 20} more
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="relative flex items-center py-2">
            <div className="flex-grow border-t border-gray-300"></div>
            <span className="flex-shrink mx-4 text-gray-500 text-sm">or enter manually</span>
            <div className="flex-grow border-t border-gray-300"></div>
          </div>
        </div>
        
        <div>
          <label htmlFor="keywordList" className="label">
            Prioritized Keyword List <span className="text-red-500">*</span>
          </label>
          <textarea
            id="keywordList"
            name="keywordList"
            value={formData.keywordList}
            onChange={handleChange}
            onPaste={handleKeywordPaste}
            className="input-field resize-none"
            rows={3}
            placeholder="Paste AppTweak export or enter: strategy game, kingdom builder, war games, castle defense..."
            required
          />
          <p className="char-count">
            <span className="text-blue-600 font-medium">Pro tip:</span> Upload keyword files above or paste AppTweak/Sensor Tower export directly.
          </p>
        </div>

        {/* Keyword Parse Modal */}
        {showKeywordParser && keywordParseResult && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[80vh] overflow-hidden">
              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-4">
                <h3 className="text-lg font-semibold">AppTweak Keywords Detected</h3>
                <p className="text-sm text-blue-100">
                  {keywordParseResult.stats.total} unique keywords parsed
                </p>
              </div>
              
              <div className="p-4 overflow-y-auto max-h-[50vh]">
                {/* Stats Summary */}
                <div className="grid grid-cols-4 gap-3 mb-4">
                  <div className="bg-blue-50 p-3 rounded-lg text-center">
                    <div className="text-2xl font-bold text-blue-600">{keywordParseResult.stats.total}</div>
                    <div className="text-xs text-gray-600">Total</div>
                  </div>
                  <div className="bg-green-50 p-3 rounded-lg text-center">
                    <div className="text-2xl font-bold text-green-600">{keywordParseResult.stats.ranked}</div>
                    <div className="text-xs text-gray-600">Ranked</div>
                  </div>
                  <div className="bg-yellow-50 p-3 rounded-lg text-center">
                    <div className="text-2xl font-bold text-yellow-600">{keywordParseResult.stats.unranked}</div>
                    <div className="text-xs text-gray-600">Unranked</div>
                  </div>
                  <div className="bg-purple-50 p-3 rounded-lg text-center">
                    <div className="text-2xl font-bold text-purple-600">{keywordParseResult.stats.avgVolume}</div>
                    <div className="text-xs text-gray-600">Avg Volume</div>
                  </div>
                </div>

                {/* Top Keywords Preview */}
                <div className="mb-4">
                  <h4 className="font-medium text-gray-700 mb-2">Top Prioritized Keywords</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {keywordParseResult.keywords.slice(0, 30).map((kw, idx) => (
                      <span 
                        key={idx}
                        className={`px-2 py-1 text-xs rounded-full ${
                          kw.rank !== null && kw.rank <= 3 
                            ? 'bg-green-100 text-green-800 border border-green-200' 
                            : kw.rank !== null && kw.rank <= 10 
                              ? 'bg-blue-100 text-blue-800 border border-blue-200'
                              : 'bg-gray-100 text-gray-700 border border-gray-200'
                        }`}
                        title={`Vol: ${kw.volume}, Rank: ${kw.rank ?? 'N/A'}${kw.priority ? `, Priority: ${kw.priority}` : ''}`}
                      >
                        {kw.keyword}
                        {kw.rank !== null && kw.rank <= 10 && (
                          <span className="ml-1 text-[10px] opacity-75">#{kw.rank}</span>
                        )}
                      </span>
                    ))}
                    {keywordParseResult.keywords.length > 30 && (
                      <span className="px-2 py-1 text-xs text-gray-500">
                        +{keywordParseResult.keywords.length - 30} more
                      </span>
                    )}
                  </div>
                </div>

                {/* iOS Keyword Bank Preview */}
                <div>
                  <h4 className="font-medium text-gray-700 mb-2">iOS Keyword Bank Preview</h4>
                  <div className="bg-gray-50 p-2 rounded text-xs text-gray-600 font-mono max-h-20 overflow-y-auto">
                    {keywordParseResult.iosKeywordBank.slice(0, 500)}
                    {keywordParseResult.iosKeywordBank.length > 500 && '...'}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {keywordParseResult.iosKeywordBank.replace(/,/g, '').length} / {IOS_LIMITS.KEYWORD_FIELD} characters
                  </p>
                </div>
              </div>
              
              <div className="bg-gray-50 p-4 flex justify-end gap-3 border-t">
                <button
                  type="button"
                  onClick={handleCancelKeywordParse}
                  className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors"
                >
                  Use Raw Text
                </button>
                <button
                  type="button"
                  onClick={handleApplyParsedKeywords}
                  className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Apply Parsed Keywords
                </button>
              </div>
            </div>
          </div>
        )}
        
        <div>
          <label htmlFor="iosKeywordBank" className="label">
            iOS Keyword Bank
          </label>
          <textarea
            id="iosKeywordBank"
            name="iosKeywordBank"
            value={formData.iosKeywordBank}
            onChange={handleChange}
            className="input-field resize-none"
            rows={3}
            placeholder="strategy,game,kingdom,builder,war,castle,defense,medieval,empire,battle,conquest,multiplayer,pvp,online,free"
          />
          <p className={getCharCountClass(formData.iosKeywordBank.replace(/,/g, '').length, IOS_LIMITS.KEYWORD_FIELD)}>
            Comma-separated tokens for iOS keyword field. Max {IOS_LIMITS.KEYWORD_FIELD} characters total.
          </p>
        </div>
      </div>

      {/* Business Goal Section */}
      <div className="space-y-4 pt-4 border-t border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center">
          <svg className="w-5 h-5 mr-2 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
          </svg>
          Business Goal
        </h3>
        
        <div>
          <label htmlFor="businessGoal" className="label">
            Primary Optimization Goal <span className="text-red-500">*</span>
          </label>
          <select
            id="businessGoal"
            name="businessGoal"
            value={formData.businessGoal}
            onChange={handleChange}
            className="input-field"
          >
            {BUSINESS_GOALS.map(goal => (
              <option key={goal.value} value={goal.value}>
                {goal.label} — {goal.description}
              </option>
            ))}
          </select>
        </div>
        
        <div className="flex items-center">
          <input
            type="checkbox"
            id="autoFix"
            name="autoFix"
            checked={formData.autoFix}
            onChange={handleChange}
            className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
          />
          <label htmlFor="autoFix" className="ml-2 text-sm text-gray-700">
            Enable auto-fix for trivial issues (trim, shorten, formatting)
          </label>
        </div>
      </div>

      {/* Submit Button */}
      <div className="pt-4 border-t border-gray-200">
        <button
          type="submit"
          disabled={isLoading}
          className="btn-primary w-full flex items-center justify-center space-x-2"
        >
          {isLoading ? (
            <>
              <span className="spinner"></span>
              <span>Generating...</span>
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <span>Generate Metadata</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
