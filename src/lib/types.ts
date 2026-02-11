/**
 * ASO Metadata Generator - Type Definitions
 * 
 * These types define the data structures used throughout the application
 * for metadata generation, validation, and API communication.
 */

// ============================================================================
// Input Types
// ============================================================================

/**
 * Business goals for ASO optimization
 * Each goal affects how keywords are prioritized and placed
 */
export type BusinessGoal = 
  | 'increase_impressions' 
  | 'improve_relevance' 
  | 'improve_conversion';

/**
 * Supported locales for metadata generation
 */
export type Locale = 
  | 'en-US' 
  | 'en-GB' 
  | 'es-ES' 
  | 'es-MX' 
  | 'fr-FR' 
  | 'de-DE' 
  | 'it-IT' 
  | 'pt-BR' 
  | 'ja-JP' 
  | 'ko-KR' 
  | 'zh-CN' 
  | 'zh-TW';

/**
 * Form input data from the user
 */
export interface MetadataFormInput {
  gameName: string;
  locale: Locale;
  currentIosTitle: string;
  currentIosSubtitle: string;
  currentGpTitle: string;
  currentGpShort: string;
  currentGpLong: string;
  keywordList: string;        // Comma-separated, prioritized
  iosKeywordBank: string;     // Comma-separated
  businessGoal: BusinessGoal;
  autoFix: boolean;           // Enable automatic trivial fixes
}

// ============================================================================
// Keyword Processing Types
// ============================================================================

/**
 * Normalized keyword with metadata
 */
export interface NormalizedKeyword {
  original: string;           // Original input
  normalized: string;         // After normalization (lowercase, trimmed, etc.)
  canonical: string;          // After canonicalization (stemming, etc.)
  priority: number;           // Order in user's prioritized list (0 = highest)
  isStopWord: boolean;
  isSingular: boolean;
  tier: 1 | 2 | 3;           // Tier1: top 3, Tier2: next 7, Tier3: rest
}

/**
 * Result of keyword deduplication algorithm
 */
export interface KeywordDeduplicationResult {
  finalKeywords: string[];           // Final list for iOS keyword field
  excludedFromTitle: string[];       // Excluded because in title/subtitle
  removedDuplicates: string[];       // Removed as duplicates
  removedStopWords: string[];        // Removed stop words
  charCount: number;                 // Total character count
  formattedField: string;            // Final comma-separated string
}

/**
 * Tiered keywords for candidate generation
 */
export interface TieredKeywords {
  tier1: string[];  // Top 3 priority keywords
  tier2: string[];  // Next 7 keywords
  tier3: string[];  // Remaining keywords
}

// ============================================================================
// Candidate Types
// ============================================================================

/**
 * Single keyword change with detailed rationale
 */
export interface KeywordChange {
  keyword: string;
  action: 'added' | 'removed' | 'kept' | 'moved';
  placement: string;           // Where it was placed (title, subtitle, keyword field, etc.)
  previousPlacement?: string;  // Where it was before (for moved/removed)
  
  // Metrics
  volume?: number;
  rank?: number | null;
  difficulty?: number;
  relevancyScore?: number;
  priority?: string;           // P0, P1, etc.
  
  // Rationale
  reason: string;              // Main reason for the change
  tradeoff?: string;           // What trade-off was made
  impact: 'high' | 'medium' | 'low';
}

/**
 * Complete keyword rationale for a candidate
 */
export interface KeywordRationale {
  summary: string;             // High-level strategy explanation
  
  // Detailed changes
  keywordsAdded: KeywordChange[];
  keywordsRemoved: KeywordChange[];
  keywordsKept: KeywordChange[];
  keywordsMoved: KeywordChange[];
  
  // Trade-off analysis
  tradeoffs: {
    description: string;
    benefit: string;
    cost: string;
    verdict: string;           // Why this trade-off makes sense
  }[];
  
  // Coverage analysis
  coverageAnalysis: {
    previousCoverage: string[];
    newCoverage: string[];
    gained: string[];
    lost: string[];
    netChange: string;         // Summary like "+5 high-volume keywords, -2 low-relevance"
  };
  
  // Recommendations
  alternativeApproach?: string;
}

/**
 * Generated metadata candidate
 */
export interface MetadataCandidate {
  id: 'A' | 'B' | 'C';
  
  // iOS metadata
  ios_title: string;
  ios_title_chars: number;
  ios_subtitle: string;
  ios_subtitle_chars: number;
  ios_keyword_field: string;
  ios_keyword_field_chars: number;
  
  // Google Play metadata
  gp_title: string;
  gp_title_chars: number;
  gp_short: string;
  gp_short_chars: number;
  gp_long_preview: string;     // First 600 chars with [3-LINE-PREVIEW] marker
  
  // Analysis
  covered_keywords: string[];
  estimated_coverage_lift: string;
  confidence: number;          // 0.0 - 1.0
  risk: string;
  
  // Keyword rationale (NEW)
  rationale?: KeywordRationale;
  
  // Auto-fix (if enabled)
  wasAutoFixed?: boolean;
  autoFixChanges?: string[];
}

// ============================================================================
// Validation Types
// ============================================================================

/**
 * Validation result for a single field
 */
export interface FieldValidation {
  field: string;
  isValid: boolean;
  currentValue: number;
  maxAllowed: number;
  message: string;
  suggestedFix?: string;
  severity: 'error' | 'warning' | 'info';
}

/**
 * Policy violation detected
 */
export interface PolicyViolation {
  field: string;
  violation: string;
  detectedPhrase?: string;
  rule: string;
  suggestedFix: string;
}

/**
 * Complete validation result for a candidate
 */
export interface CandidateValidation {
  candidateId: 'A' | 'B' | 'C';
  isValid: boolean;
  fieldValidations: FieldValidation[];
  policyViolations: PolicyViolation[];
  warnings: string[];
}

// ============================================================================
// API Types
// ============================================================================

/**
 * API request payload
 */
export interface GenerateRequest {
  input: MetadataFormInput;
}

/**
 * API response payload
 */
export interface GenerateResponse {
  candidates: MetadataCandidate[];
  validation_warnings: string[];
  processing_stats?: {
    keywordsProcessed: number;
    keywordsExcluded: number;
    generationTimeMs: number;
  };
}

/**
 * API error response
 */
export interface ApiError {
  error: string;
  details?: string;
  field?: string;
}

// ============================================================================
// History Types
// ============================================================================

/**
 * Saved generation run for localStorage history
 */
export interface HistoryEntry {
  id: string;
  timestamp: number;
  input: MetadataFormInput;
  selectedCandidate?: MetadataCandidate;
  allCandidates: MetadataCandidate[];
}

// ============================================================================
// Uploaded Keyword Data Types
// ============================================================================

/**
 * Represents a single keyword entry from an uploaded keyword file
 * Matches AppTweak/ASO tool export format
 */
export interface UploadedKeyword {
  platform: string;
  keyword: string;
  volume: number;
  rank: number | null;
  keywordPriority: string | null;  // P0, P1, P2, P3, P4
  relevancyScore: number | null;
  isBrand: boolean;
  difficulty: number | null;
  chance: number | null;
  kei: number | null;
  results: number | null;
  rankStatus: 'ranked' | 'unranked' | 'estimated' | 'unknown';
  growth: number | null;
  monthlyDownloads: number | null;
  maximumReach: number | null;
  conversionRate: number | null;
}

/**
 * Result of processing uploaded keyword files
 */
export interface KeywordFileParseResult {
  keywords: UploadedKeyword[];
  prioritizedList: string;
  iosKeywordBank: string;
  stats: {
    total: number;
    ranked: number;
    unranked: number;
    avgVolume: number;
    topRanked: number;      // Keywords in top 10
    highVolume: number;     // Keywords with volume > 30
    brandKeywords: number;  // Brand keywords count
    p0Count: number;        // Priority P0 count
    p1Count: number;        // Priority P1 count
    byPlatform: Record<string, number>;
  };
  filesSummary?: {
    fileName: string;
    keywordCount: number;
  }[];
}

/**
 * Uploaded file representation
 */
export interface UploadedFile {
  name: string;
  content: string;
  size: number;
  lastModified: number;
}

// ============================================================================
// App History Types
// ============================================================================

/**
 * Saved app entry for quick access history
 */
export interface SavedApp {
  id: string;
  appName: string;
  iosUrl?: string;
  googlePlayUrl?: string;
  iosIconUrl?: string;
  gpIconUrl?: string;
  iosTitle?: string;
  iosSubtitle?: string;
  gpTitle?: string;
  gpShort?: string;
  gpLong?: string;
  lastUsed: number;
  createdAt: number;
}

// ============================================================================
// Export Types
// ============================================================================

/**
 * CSV export row format for App Store Connect / Play Console
 */
export interface ExportRow {
  platform: 'ios' | 'google_play';
  locale: string;
  title: string;
  subtitle?: string;           // iOS only
  keywords?: string;           // iOS only
  short_description?: string;  // Google Play only
  long_description?: string;   // Google Play only
}
