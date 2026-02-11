'use client';

import { useState } from 'react';
import { MetadataCandidate, KeywordChange } from '@/lib/types';
import { IOS_LIMITS, GP_LIMITS, PREVIEW_MARKERS } from '@/lib/constants';

interface CandidateCardProps {
  candidate: MetadataCandidate;
  isSelected: boolean;
  onSelect: () => void;
}

export default function CandidateCard({ candidate, isSelected, onSelect }: CandidateCardProps) {
  const [showRationale, setShowRationale] = useState(false);
  
  const getHeaderGradient = () => {
    switch (candidate.id) {
      case 'A': return 'candidate-a';
      case 'B': return 'candidate-b';
      case 'C': return 'candidate-c';
    }
  };

  const getConfidenceColor = () => {
    if (candidate.confidence >= 0.7) return 'text-green-600';
    if (candidate.confidence >= 0.4) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getCharBadgeColor = (current: number, max: number) => {
    const ratio = current / max;
    if (ratio > 1) return 'tag-red';
    if (ratio > 0.9) return 'tag-yellow';
    return 'tag-blue';
  };

  // Format GP long preview with marker highlighted
  const formatGpLongPreview = (text: string) => {
    const parts = text.split(PREVIEW_MARKERS.THREE_LINE_END);
    if (parts.length === 2) {
      return (
        <>
          <span>{parts[0]}</span>
          <span className="bg-yellow-100 text-yellow-800 px-1 rounded text-xs font-medium">
            --- 3-LINE PREVIEW END ---
          </span>
          <span className="text-gray-400">{parts[1]}</span>
        </>
      );
    }
    return text;
  };

  return (
    <div 
      className={`candidate-card cursor-pointer transition-all ${
        isSelected ? 'ring-2 ring-offset-2 ring-blue-500 shadow-lg' : 'hover:shadow-md'
      }`}
      onClick={onSelect}
    >
      {/* Header */}
      <div className={`candidate-header ${getHeaderGradient()} flex items-center justify-between`}>
        <span>Candidate {candidate.id}</span>
        <div className="flex items-center space-x-2">
          <span className={`text-sm font-medium ${getConfidenceColor()} bg-white bg-opacity-20 px-2 py-0.5 rounded`}>
            {Math.round(candidate.confidence * 100)}% conf
          </span>
          {candidate.wasAutoFixed && (
            <span className="text-xs bg-white bg-opacity-20 px-2 py-0.5 rounded">
              auto-fixed
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-4 space-y-4">
        {/* iOS Section */}
        <div>
          <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 flex items-center">
            <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 24 24">
              <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
            </svg>
            iOS App Store
          </h4>
          
          <div className="space-y-2">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">Title</span>
                <span className={`tag ${getCharBadgeColor(candidate.ios_title_chars, IOS_LIMITS.TITLE)}`}>
                  {candidate.ios_title_chars}/{IOS_LIMITS.TITLE}
                </span>
              </div>
              <p className="text-sm font-medium text-gray-900 mt-0.5">{candidate.ios_title}</p>
            </div>
            
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">Subtitle</span>
                <span className={`tag ${getCharBadgeColor(candidate.ios_subtitle_chars, IOS_LIMITS.SUBTITLE)}`}>
                  {candidate.ios_subtitle_chars}/{IOS_LIMITS.SUBTITLE}
                </span>
              </div>
              <p className="text-sm text-gray-700 mt-0.5">{candidate.ios_subtitle}</p>
            </div>
            
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">Keywords</span>
                <span className={`tag ${getCharBadgeColor(candidate.ios_keyword_field_chars, IOS_LIMITS.KEYWORD_FIELD)}`}>
                  {candidate.ios_keyword_field_chars}/{IOS_LIMITS.KEYWORD_FIELD}
                </span>
              </div>
              <p className="text-xs text-gray-600 mt-0.5 font-mono break-all">
                {candidate.ios_keyword_field}
              </p>
            </div>
          </div>
        </div>

        {/* Google Play Section */}
        <div className="pt-3 border-t border-gray-100">
          <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 flex items-center">
            <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 24 24">
              <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.9 20.18,13.18L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
            </svg>
            Google Play
          </h4>
          
          <div className="space-y-2">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">Title</span>
                <span className={`tag ${getCharBadgeColor(candidate.gp_title_chars, GP_LIMITS.TITLE)}`}>
                  {candidate.gp_title_chars}/{GP_LIMITS.TITLE}
                </span>
              </div>
              <p className="text-sm font-medium text-gray-900 mt-0.5">{candidate.gp_title}</p>
            </div>
            
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">Short Description</span>
                <span className={`tag ${getCharBadgeColor(candidate.gp_short_chars, GP_LIMITS.SHORT_DESC)}`}>
                  {candidate.gp_short_chars}/{GP_LIMITS.SHORT_DESC}
                </span>
              </div>
              <p className="text-sm text-gray-700 mt-0.5">{candidate.gp_short}</p>
            </div>
            
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500">Long Description (preview)</span>
                <span className="tag tag-blue">
                  {candidate.gp_long_preview.length}/{GP_LIMITS.PREVIEW_LENGTH}
                </span>
              </div>
              <p className="text-xs text-gray-600 mt-0.5 whitespace-pre-wrap max-h-32 overflow-y-auto scrollbar-thin">
                {formatGpLongPreview(candidate.gp_long_preview)}
              </p>
            </div>
          </div>
        </div>

        {/* Analysis Section */}
        <div className="pt-3 border-t border-gray-100">
          <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Analysis</h4>
          
          <div className="space-y-2">
            <div>
              <span className="text-xs text-gray-500">Covered Keywords</span>
              <div className="flex flex-wrap gap-1 mt-1">
                {candidate.covered_keywords.slice(0, 8).map((kw, i) => (
                  <span key={i} className="tag tag-green text-xs">{kw}</span>
                ))}
                {candidate.covered_keywords.length > 8 && (
                  <span className="tag tag-blue text-xs">+{candidate.covered_keywords.length - 8} more</span>
                )}
              </div>
            </div>
            
            <div>
              <span className="text-xs text-gray-500">Coverage Estimate</span>
              <p className="text-xs text-gray-700 mt-0.5">{candidate.estimated_coverage_lift}</p>
            </div>
            
            <div>
              <span className="text-xs text-gray-500">Risk Assessment</span>
              <p className={`text-xs mt-0.5 ${
                candidate.risk.toLowerCase().includes('none') 
                  ? 'text-green-600' 
                  : 'text-yellow-600'
              }`}>
                {candidate.risk}
              </p>
            </div>
          </div>
        </div>

        {/* Auto-fix changes */}
        {candidate.autoFixChanges && candidate.autoFixChanges.length > 0 && (
          <div className="pt-3 border-t border-gray-100">
            <h4 className="text-xs font-semibold text-yellow-600 uppercase tracking-wider mb-2">
              Auto-Fix Applied
            </h4>
            <ul className="text-xs text-gray-600 space-y-1">
              {candidate.autoFixChanges.map((change, i) => (
                <li key={i} className="flex items-start">
                  <svg className="w-3 h-3 text-yellow-500 mr-1 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  {change}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Keyword Rationale Section */}
        {candidate.rationale && (
          <div className="pt-3 border-t border-gray-100">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowRationale(!showRationale);
              }}
              className="flex items-center justify-between w-full text-left"
            >
              <h4 className="text-xs font-semibold text-purple-600 uppercase tracking-wider flex items-center">
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
                Keyword Rationale
              </h4>
              <svg 
                className={`w-4 h-4 text-gray-400 transition-transform ${showRationale ? 'rotate-180' : ''}`} 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {showRationale && (
              <div className="mt-3 space-y-4">
                {/* Strategy Summary */}
                {candidate.rationale.summary && (
                  <div className="bg-purple-50 rounded-lg p-3">
                    <p className="text-sm text-purple-800">{candidate.rationale.summary}</p>
                  </div>
                )}

                {/* Keywords Added */}
                {candidate.rationale.keywordsAdded && candidate.rationale.keywordsAdded.length > 0 && (
                  <div>
                    <h5 className="text-xs font-semibold text-green-600 mb-2 flex items-center">
                      <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clipRule="evenodd" />
                      </svg>
                      Keywords Added
                    </h5>
                    <div className="space-y-2">
                      {candidate.rationale.keywordsAdded.map((kw: KeywordChange, i: number) => (
                        <KeywordChangeCard key={i} change={kw} type="added" />
                      ))}
                    </div>
                  </div>
                )}

                {/* Keywords Removed */}
                {candidate.rationale.keywordsRemoved && candidate.rationale.keywordsRemoved.length > 0 && (
                  <div>
                    <h5 className="text-xs font-semibold text-red-600 mb-2 flex items-center">
                      <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM7 9a1 1 0 000 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                      </svg>
                      Keywords Removed
                    </h5>
                    <div className="space-y-2">
                      {candidate.rationale.keywordsRemoved.map((kw: KeywordChange, i: number) => (
                        <KeywordChangeCard key={i} change={kw} type="removed" />
                      ))}
                    </div>
                  </div>
                )}

                {/* Trade-offs */}
                {candidate.rationale.tradeoffs && candidate.rationale.tradeoffs.length > 0 && (
                  <div>
                    <h5 className="text-xs font-semibold text-orange-600 mb-2 flex items-center">
                      <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                      </svg>
                      Trade-offs
                    </h5>
                    <div className="space-y-2">
                      {candidate.rationale.tradeoffs.map((tradeoff, i) => (
                        <div key={i} className="bg-orange-50 rounded-lg p-3 text-xs">
                          <p className="font-medium text-orange-800 mb-1">{tradeoff.description}</p>
                          <div className="grid grid-cols-2 gap-2 mt-2">
                            <div>
                              <span className="text-green-600 font-medium">Benefit:</span>
                              <p className="text-gray-700">{tradeoff.benefit}</p>
                            </div>
                            <div>
                              <span className="text-red-600 font-medium">Cost:</span>
                              <p className="text-gray-700">{tradeoff.cost}</p>
                            </div>
                          </div>
                          <div className="mt-2 pt-2 border-t border-orange-200">
                            <span className="text-orange-700 font-medium">Verdict:</span>
                            <p className="text-gray-700">{tradeoff.verdict}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Coverage Analysis */}
                {candidate.rationale.coverageAnalysis && (
                  <div>
                    <h5 className="text-xs font-semibold text-blue-600 mb-2 flex items-center">
                      <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
                      </svg>
                      Coverage Analysis
                    </h5>
                    <div className="bg-blue-50 rounded-lg p-3 text-xs">
                      <p className="font-medium text-blue-800 mb-2">{candidate.rationale.coverageAnalysis.netChange}</p>
                      
                      {candidate.rationale.coverageAnalysis.gained.length > 0 && (
                        <div className="mb-2">
                          <span className="text-green-600 font-medium">Gained: </span>
                          <span className="text-gray-700">
                            {candidate.rationale.coverageAnalysis.gained.join(', ')}
                          </span>
                        </div>
                      )}
                      
                      {candidate.rationale.coverageAnalysis.lost.length > 0 && (
                        <div>
                          <span className="text-red-600 font-medium">Lost: </span>
                          <span className="text-gray-700">
                            {candidate.rationale.coverageAnalysis.lost.join(', ')}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Alternative Approach */}
                {candidate.rationale.alternativeApproach && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <h5 className="text-xs font-semibold text-gray-600 mb-1">Alternative Approach</h5>
                    <p className="text-xs text-gray-700">{candidate.rationale.alternativeApproach}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Helper component for keyword change display
function KeywordChangeCard({ change, type }: { change: KeywordChange; type: 'added' | 'removed' }) {
  const bgColor = type === 'added' ? 'bg-green-50' : 'bg-red-50';
  const textColor = type === 'added' ? 'text-green-800' : 'text-red-800';
  const impactColors = {
    high: 'bg-purple-100 text-purple-700',
    medium: 'bg-blue-100 text-blue-700',
    low: 'bg-gray-100 text-gray-600',
  };

  return (
    <div className={`${bgColor} rounded-lg p-2 text-xs`}>
      <div className="flex items-center justify-between mb-1">
        <span className={`font-semibold ${textColor}`}>{change.keyword}</span>
        <div className="flex items-center space-x-1">
          {change.volume !== undefined && (
            <span className="tag tag-blue text-xs">Vol: {change.volume.toLocaleString()}</span>
          )}
          {change.rank !== undefined && change.rank !== null && (
            <span className="tag tag-green text-xs">Rank: #{change.rank}</span>
          )}
          <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${impactColors[change.impact]}`}>
            {change.impact}
          </span>
        </div>
      </div>
      
      {change.placement && (
        <p className="text-gray-600 mb-1">
          <span className="font-medium">Placement:</span> {change.placement}
        </p>
      )}
      
      {change.previousPlacement && (
        <p className="text-gray-600 mb-1">
          <span className="font-medium">Was in:</span> {change.previousPlacement}
        </p>
      )}
      
      <p className="text-gray-700">{change.reason}</p>
      
      {change.tradeoff && (
        <p className="text-gray-600 mt-1 italic">{change.tradeoff}</p>
      )}
    </div>
  );
}
