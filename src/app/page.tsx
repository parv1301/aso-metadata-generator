'use client';

import { useState, useCallback } from 'react';
import MetadataForm from '@/components/MetadataForm';
import ResultsModal from '@/components/ResultsModal';
import HistoryPanel from '@/components/HistoryPanel';
import { MetadataFormInput, GenerateResponse, MetadataCandidate, HistoryEntry } from '@/lib/types';

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<GenerateResponse | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [lastInput, setLastInput] = useState<MetadataFormInput | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const handleSubmit = useCallback(async (input: MetadataFormInput) => {
    setIsLoading(true);
    setError(null);
    setLastInput(input);

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ input }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || errorData.error || 'Failed to generate metadata');
      }

      const data: GenerateResponse = await response.json();
      setResults(data);
      setShowResults(true);

      // Save to history
      saveToHistory(input, data.candidates);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleRegenerate = useCallback(() => {
    if (lastInput) {
      handleSubmit(lastInput);
    }
  }, [lastInput, handleSubmit]);

  const handleCloseResults = useCallback(() => {
    setShowResults(false);
  }, []);

  const handleSelectFromHistory = useCallback((entry: HistoryEntry) => {
    setLastInput(entry.input);
    setResults({
      candidates: entry.allCandidates,
      validation_warnings: [],
    });
    setShowResults(true);
    setShowHistory(false);
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Generate Metadata</h2>
          <p className="text-gray-600 mt-1">
            Enter your app details and keywords to generate optimized metadata for iOS and Google Play
          </p>
        </div>
        <button
          onClick={() => setShowHistory(!showHistory)}
          className="btn-secondary flex items-center space-x-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>History</span>
        </button>
      </div>

      {error && (
        <div className="error-banner mb-6 animate-fadeIn">
          <div className="flex items-start">
            <svg className="w-5 h-5 text-red-500 mt-0.5 mr-3 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <div>
              <h3 className="text-sm font-medium text-red-800">Error generating metadata</h3>
              <p className="text-sm text-red-700 mt-1">{error}</p>
            </div>
            <button
              onClick={() => setError(null)}
              className="ml-auto text-red-500 hover:text-red-700"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className={showHistory ? 'lg:col-span-3' : 'lg:col-span-4'}>
          <MetadataForm onSubmit={handleSubmit} isLoading={isLoading} />
        </div>

        {showHistory && (
          <div className="lg:col-span-1">
            <HistoryPanel
              onSelect={handleSelectFromHistory}
              onClose={() => setShowHistory(false)}
            />
          </div>
        )}
      </div>

      {showResults && results && (
        <ResultsModal
          results={results}
          onClose={handleCloseResults}
          onRegenerate={handleRegenerate}
          isLoading={isLoading}
        />
      )}
    </div>
  );
}

// Helper function to save to localStorage
function saveToHistory(input: MetadataFormInput, candidates: MetadataCandidate[]) {
  try {
    const historyKey = 'aso-generator-history';
    const existingHistory = JSON.parse(localStorage.getItem(historyKey) || '[]') as HistoryEntry[];
    
    const newEntry: HistoryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      input,
      allCandidates: candidates,
    };
    
    // Keep last 20 entries
    const updatedHistory = [newEntry, ...existingHistory].slice(0, 20);
    localStorage.setItem(historyKey, JSON.stringify(updatedHistory));
  } catch (e) {
    console.warn('Failed to save to history:', e);
  }
}
