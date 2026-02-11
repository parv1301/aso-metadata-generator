'use client';

import { useState } from 'react';
import { GenerateResponse, MetadataCandidate } from '@/lib/types';
import CandidateCard from './CandidateCard';
import ValidationWarnings from './ValidationWarnings';
import { exportToCSV, copyToClipboard } from '@/lib/export';

interface ResultsModalProps {
  results: GenerateResponse;
  onClose: () => void;
  onRegenerate: () => void;
  isLoading: boolean;
}

export default function ResultsModal({ results, onClose, onRegenerate, isLoading }: ResultsModalProps) {
  const [selectedCandidate, setSelectedCandidate] = useState<'A' | 'B' | 'C'>('A');
  const [copySuccess, setCopySuccess] = useState<string | null>(null);

  const handleExportCSV = () => {
    const candidate = results.candidates.find(c => c.id === selectedCandidate);
    if (candidate) {
      exportToCSV(candidate);
    }
  };

  const handleCopyToClipboard = async () => {
    const candidate = results.candidates.find(c => c.id === selectedCandidate);
    if (candidate) {
      const success = await copyToClipboard(candidate);
      if (success) {
        setCopySuccess('Copied to clipboard!');
        setTimeout(() => setCopySuccess(null), 2000);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black bg-opacity-50 transition-opacity" onClick={onClose} />
      
      {/* Modal */}
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative bg-white rounded-2xl shadow-xl max-w-7xl w-full max-h-[90vh] overflow-hidden animate-fadeIn">
          {/* Header */}
          <div className="sticky top-0 z-10 bg-white border-b border-gray-200 px-6 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Generated Metadata Candidates</h2>
                <p className="text-sm text-gray-500 mt-1">
                  Compare 3 optimized candidates and select the best one for your app
                </p>
              </div>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-500 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            {/* Candidate selector tabs */}
            <div className="flex space-x-2 mt-4">
              {(['A', 'B', 'C'] as const).map(id => (
                <button
                  key={id}
                  onClick={() => setSelectedCandidate(id)}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    selectedCandidate === id
                      ? id === 'A'
                        ? 'bg-blue-100 text-blue-700 ring-2 ring-blue-500'
                        : id === 'B'
                          ? 'bg-purple-100 text-purple-700 ring-2 ring-purple-500'
                          : 'bg-green-100 text-green-700 ring-2 ring-green-500'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  Candidate {id}
                  {results.candidates.find(c => c.id === id)?.wasAutoFixed && (
                    <span className="ml-2 text-xs">(auto-fixed)</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Content */}
          <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)] scrollbar-thin">
            {/* Validation Warnings */}
            {results.validation_warnings.length > 0 && (
              <ValidationWarnings warnings={results.validation_warnings} />
            )}

            {/* Candidates Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
              {results.candidates.map(candidate => (
                <CandidateCard
                  key={candidate.id}
                  candidate={candidate}
                  isSelected={selectedCandidate === candidate.id}
                  onSelect={() => setSelectedCandidate(candidate.id)}
                />
              ))}
            </div>

            {/* Processing Stats */}
            {results.processing_stats && (
              <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                <h4 className="text-sm font-medium text-gray-700 mb-2">Processing Statistics</h4>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-2xl font-bold text-blue-600">{results.processing_stats.keywordsProcessed}</p>
                    <p className="text-xs text-gray-500">Keywords Processed</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-yellow-600">{results.processing_stats.keywordsExcluded}</p>
                    <p className="text-xs text-gray-500">Keywords Excluded</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-green-600">{results.processing_stats.generationTimeMs}ms</p>
                    <p className="text-xs text-gray-500">Generation Time</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <button
                  onClick={handleExportCSV}
                  className="btn-success flex items-center space-x-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span>Export CSV (Candidate {selectedCandidate})</span>
                </button>
                
                <button
                  onClick={handleCopyToClipboard}
                  className="btn-secondary flex items-center space-x-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                  </svg>
                  <span>{copySuccess || 'Copy to Clipboard'}</span>
                </button>
              </div>
              
              <div className="flex items-center space-x-3">
                <button
                  onClick={onRegenerate}
                  disabled={isLoading}
                  className="btn-secondary flex items-center space-x-2"
                >
                  {isLoading ? (
                    <span className="spinner border-gray-400"></span>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  )}
                  <span>Regenerate</span>
                </button>
                
                <button onClick={onClose} className="btn-primary">
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
