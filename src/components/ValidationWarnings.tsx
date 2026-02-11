'use client';

import { useState } from 'react';

interface ValidationWarningsProps {
  warnings: string[];
}

export default function ValidationWarnings({ warnings }: ValidationWarningsProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  if (warnings.length === 0) return null;

  // Categorize warnings
  const errors = warnings.filter(w => 
    w.toLowerCase().includes('exceeds') || 
    w.toLowerCase().includes('error') ||
    w.toLowerCase().includes('banned')
  );
  const cautions = warnings.filter(w => 
    w.toLowerCase().includes('at limit') || 
    w.toLowerCase().includes('capacity') ||
    w.toLowerCase().includes('duplicate')
  );
  const infos = warnings.filter(w => 
    !errors.includes(w) && !cautions.includes(w)
  );

  return (
    <div className="warning-banner animate-fadeIn">
      <div 
        className="flex items-center justify-between cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center">
          <svg className="w-5 h-5 text-yellow-500 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          <span className="font-medium text-yellow-800">
            Validation Warnings ({warnings.length})
          </span>
        </div>
        <svg 
          className={`w-5 h-5 text-yellow-600 transition-transform ${isExpanded ? 'rotate-180' : ''}`} 
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {isExpanded && (
        <div className="mt-3 space-y-3">
          {/* Errors */}
          {errors.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-red-700 uppercase tracking-wider mb-1">
                Errors (must fix)
              </h4>
              <ul className="space-y-1">
                {errors.map((warning, i) => (
                  <li key={`error-${i}`} className="flex items-start text-sm text-red-700">
                    <svg className="w-4 h-4 mr-2 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                    {warning}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Cautions */}
          {cautions.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-yellow-700 uppercase tracking-wider mb-1">
                Cautions (review recommended)
              </h4>
              <ul className="space-y-1">
                {cautions.map((warning, i) => (
                  <li key={`caution-${i}`} className="flex items-start text-sm text-yellow-700">
                    <svg className="w-4 h-4 mr-2 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    {warning}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Info */}
          {infos.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-blue-700 uppercase tracking-wider mb-1">
                Information
              </h4>
              <ul className="space-y-1">
                {infos.map((warning, i) => (
                  <li key={`info-${i}`} className="flex items-start text-sm text-blue-700">
                    <svg className="w-4 h-4 mr-2 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                    </svg>
                    {warning}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
