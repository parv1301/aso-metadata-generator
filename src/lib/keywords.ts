/**
 * ASO Metadata Generator - Keyword Processing
 * 
 * This module implements the keyword normalization, deduplication, and
 * optimization algorithms for iOS keyword field generation.
 * 
 * Key concepts from "The Advanced ASO Book":
 * - iOS keyword field: comma-separated, no spaces after commas, max 100 chars
 * - Do NOT repeat keywords from title or subtitle in keyword field
 * - Remove stop words for better keyword density
 * - Prefer longer combinable tokens for long-tail matches
 * 
 * Algorithm steps:
 * 1. Normalize: lowercase, trim, NFKC unicode normalization, remove punctuation
 * 2. Canonicalize: simple stemming (plural->singular), synonym resolution
 * 3. Source exclusion: remove tokens found in title/subtitle
 * 4. Deduplicate: remove exact matches, keep singular over plural
 * 5. Combinability compression: greedy selection for max keyword coverage
 * 6. Format: comma-separated string ≤ 100 chars
 */

import { 
  NormalizedKeyword, 
  KeywordDeduplicationResult, 
  TieredKeywords 
} from './types';
import { 
  STOP_WORDS, 
  SYNONYMS, 
  REVERSE_SYNONYMS, 
  IOS_LIMITS 
} from './constants';

// ============================================================================
// Step 1: Normalization
// ============================================================================

/**
 * Normalize a keyword string
 * - Lowercase
 * - Trim whitespace
 * - NFKC unicode normalization
 * - Remove leading/trailing punctuation
 */
export function normalizeKeyword(keyword: string): string {
  if (!keyword) return '';
  
  // NFKC normalization (handles unicode equivalents)
  let normalized = keyword.normalize('NFKC');
  
  // Lowercase and trim
  normalized = normalized.toLowerCase().trim();
  
  // Remove leading/trailing punctuation (keep internal punctuation for compound words)
  normalized = normalized.replace(/^[^\w\s]+|[^\w\s]+$/g, '');
  
  // Normalize internal whitespace
  normalized = normalized.replace(/\s+/g, ' ');
  
  return normalized;
}

/**
 * Parse a comma-separated keyword string into normalized tokens
 */
export function parseKeywords(input: string): string[] {
  if (!input || typeof input !== 'string') return [];
  
  return input
    .split(',')
    .map(k => normalizeKeyword(k))
    .filter(k => k.length > 0);
}

// ============================================================================
// Step 2: Token Canonicalization
// ============================================================================

/**
 * Simple stemming: remove trailing 's' for plurals if reasonable
 * This is a lightweight alternative to full NLP stemming libraries
 */
export function simpleStem(word: string): string {
  if (!word || word.length < 3) return word;
  
  // Don't stem words that commonly end in 's'
  const noStemWords = new Set([
    'boss', 'class', 'pass', 'mass', 'glass', 'grass', 'cross',
    'chess', 'dress', 'press', 'stress', 'princess', 'fortress',
    'progress', 'success', 'process', 'access', 'address',
    'business', 'virus', 'bonus', 'focus', 'status', 'versus',
    'plus', 'us', 'bus', 'thus', 'gas', 'has', 'was', 'is', 'his',
  ]);
  
  if (noStemWords.has(word)) return word;
  
  // Handle common plural patterns
  if (word.endsWith('ies') && word.length > 4) {
    // Check if it's a -ie singular (zombie/zombies, movie/movies)
    // vs a -y singular (army/armies, story/stories)
    const stem = word.slice(0, -1); // Remove just 's' -> "zombie"
    const yForm = word.slice(0, -3) + 'y'; // Remove 'ies', add 'y' -> "army"
    
    // Words ending in -ie + s (zombie, cookie, movie, etc.)
    // These just need 's' removed, not converted to 'y'
    const ieWords = ['zombie', 'cookie', 'movie', 'brownie', 'calorie', 'birdie', 
                     'selfie', 'smoothie', 'rookie', 'newbie', 'goodie', 'hoodie'];
    if (ieWords.includes(stem)) {
      return stem;
    }
    
    // Default: assume -y singular pattern (armies -> army)
    return yForm;
  }
  
  if (word.endsWith('es') && word.length > 4) {
    // Remove 'es' for words ending in s, x, z, ch, sh
    const stem = word.slice(0, -2);
    if (/[sxz]$/.test(stem) || /[cs]h$/.test(stem)) {
      return stem;
    }
    // Otherwise just remove 's'
    return word.slice(0, -1);
  }
  
  if (word.endsWith('s') && !word.endsWith('ss')) {
    return word.slice(0, -1);
  }
  
  return word;
}

/**
 * Canonicalize a token - apply stemming and synonym resolution
 */
export function canonicalizeToken(token: string): string {
  // Check if token is a known synonym expansion
  const canonical = REVERSE_SYNONYMS[token];
  if (canonical) return canonical;
  
  // Apply simple stemming to each word in multi-word tokens
  const words = token.split(' ');
  const stemmed = words.map(w => simpleStem(w)).join(' ');
  
  return stemmed;
}

/**
 * Check if a token is a stop word
 */
export function isStopWord(token: string): boolean {
  return STOP_WORDS.has(token.toLowerCase());
}

// ============================================================================
// Step 3: Source Exclusion
// ============================================================================

/**
 * Extract tokens from title and subtitle for exclusion
 * Splits on whitespace and punctuation, normalizes each token
 */
export function extractTitleSubtitleTokens(title: string, subtitle: string): Set<string> {
  const combined = `${title} ${subtitle}`;
  
  // Split on whitespace and common punctuation
  const tokens = combined
    .toLowerCase()
    .split(/[\s\-–—:;,.|!?&+]+/)
    .map(t => normalizeKeyword(t))
    .filter(t => t.length > 0);
  
  return new Set(tokens);
}

/**
 * Check if a keyword should be excluded because it appears in title/subtitle
 * Uses both exact match and substring checking
 * 
 * Book rule: "Do NOT repeat keywords from title or subtitle in the keyword field"
 */
export function shouldExcludeFromKeywordField(
  keyword: string, 
  titleSubtitleTokens: Set<string>
): boolean {
  const normalizedKeyword = normalizeKeyword(keyword);
  const keywordWords = normalizedKeyword.split(' ');
  
  // Check exact match
  if (titleSubtitleTokens.has(normalizedKeyword)) {
    return true;
  }
  
  // Check if any word in the keyword is in title/subtitle
  for (const word of keywordWords) {
    if (word.length > 2 && titleSubtitleTokens.has(word)) {
      return true;
    }
  }
  
  // Check if keyword is a substring of any title/subtitle token
  for (const token of titleSubtitleTokens) {
    if (token.length > 2 && normalizedKeyword.includes(token)) {
      return true;
    }
    if (normalizedKeyword.length > 2 && token.includes(normalizedKeyword)) {
      return true;
    }
  }
  
  return false;
}

// ============================================================================
// Step 4: Deduplication
// ============================================================================

/**
 * Check if two tokens are synonyms
 */
export function areSynonyms(token1: string, token2: string): boolean {
  const canonical1 = REVERSE_SYNONYMS[token1] || token1;
  const canonical2 = REVERSE_SYNONYMS[token2] || token2;
  
  if (canonical1 === canonical2) return true;
  
  // Check if either is in the other's synonym list
  const synonyms1 = SYNONYMS[canonical1] || [];
  const synonyms2 = SYNONYMS[canonical2] || [];
  
  return synonyms1.includes(token2) || synonyms2.includes(token1);
}

/**
 * Deduplicate tokens
 * - Remove exact duplicates
 * - Keep singular over plural
 * - Choose highest-priority when synonyms exist
 */
export function deduplicateTokens(
  tokens: Array<{ token: string; priority: number }>
): Array<{ token: string; priority: number }> {
  const seen = new Map<string, { token: string; priority: number }>();
  const stemmedMap = new Map<string, { token: string; priority: number }>();
  
  for (const { token, priority } of tokens) {
    const stemmed = canonicalizeToken(token);
    
    // Check for exact duplicate
    if (seen.has(token)) {
      const existing = seen.get(token)!;
      if (priority < existing.priority) {
        seen.set(token, { token, priority });
      }
      continue;
    }
    
    // Check for stemmed/plural duplicate
    if (stemmedMap.has(stemmed)) {
      const existing = stemmedMap.get(stemmed)!;
      // Keep shorter (likely singular) form, or higher priority
      if (token.length < existing.token.length || 
          (token.length === existing.token.length && priority < existing.priority)) {
        // Remove old, add new
        seen.delete(existing.token);
        seen.set(token, { token, priority });
        stemmedMap.set(stemmed, { token, priority });
      }
      continue;
    }
    
    seen.set(token, { token, priority });
    stemmedMap.set(stemmed, { token, priority });
  }
  
  return Array.from(seen.values());
}

// ============================================================================
// Step 5: Combinability Compression
// ============================================================================

/**
 * Greedy selection algorithm for iOS keyword field
 * Selects keywords to maximize coverage while staying under character limit
 * 
 * Book insight: "Prefer longer multiword tokens that create combinable 
 * long-tail matches (e.g., 'battle royale' preferred over 'battle' and 
 * 'royale' separately)"
 * 
 * @param keywords - Prioritized list of keywords
 * @param maxChars - Maximum character count (default 100 for iOS)
 * @returns Selected keywords that fit within limit
 */
export function greedyKeywordSelection(
  keywords: Array<{ token: string; priority: number }>,
  maxChars: number = IOS_LIMITS.KEYWORD_FIELD
): string[] {
  // Sort by priority first, then by length (longer = more combinable)
  const sorted = [...keywords].sort((a, b) => {
    // Primary sort: priority (lower is better)
    if (a.priority !== b.priority) {
      return a.priority - b.priority;
    }
    // Secondary sort: longer tokens first (more combinable)
    return b.token.length - a.token.length;
  });
  
  const selected: string[] = [];
  let currentLength = 0;
  const usedWords = new Set<string>();
  
  for (const { token } of sorted) {
    // Calculate length including comma separator
    const addedLength = selected.length === 0 ? token.length : token.length + 1;
    
    // Check if adding this token would exceed limit
    if (currentLength + addedLength > maxChars) {
      continue;
    }
    
    // Check for word overlap with already selected keywords
    const tokenWords = token.split(' ');
    const hasOverlap = tokenWords.some(w => usedWords.has(w) && w.length > 2);
    
    // Allow some overlap for multi-word tokens (they provide combinability value)
    if (hasOverlap && tokenWords.length === 1) {
      continue;
    }
    
    selected.push(token);
    currentLength += addedLength;
    tokenWords.forEach(w => usedWords.add(w));
  }
  
  return selected;
}

// ============================================================================
// Step 6: Output Formatting
// ============================================================================

/**
 * Format keywords for iOS keyword field
 * Comma-separated, no spaces after commas
 * 
 * Book citation: "iOS keyword field best-practices: separate by commas, 
 * not spaces; do not duplicate tokens"
 */
export function formatKeywordField(keywords: string[]): string {
  return keywords.join(',');
}

// ============================================================================
// Main Deduplication Algorithm
// ============================================================================

/**
 * Complete keyword deduplication and optimization pipeline
 * 
 * @param keywordBank - User's iOS keyword bank (comma-separated)
 * @param iosTitle - Current iOS title
 * @param iosSubtitle - Current iOS subtitle
 * @returns Optimized keyword field and processing stats
 */
export function processKeywords(
  keywordBank: string,
  iosTitle: string,
  iosSubtitle: string
): KeywordDeduplicationResult {
  const result: KeywordDeduplicationResult = {
    finalKeywords: [],
    excludedFromTitle: [],
    removedDuplicates: [],
    removedStopWords: [],
    charCount: 0,
    formattedField: '',
  };
  
  // Step 1: Parse and normalize keywords
  const rawKeywords = parseKeywords(keywordBank);
  
  if (rawKeywords.length === 0) {
    return result;
  }
  
  // Step 3: Build exclusion set from title/subtitle
  const titleSubtitleTokens = extractTitleSubtitleTokens(iosTitle, iosSubtitle);
  
  // Process each keyword
  const processedKeywords: Array<{ token: string; priority: number }> = [];
  
  rawKeywords.forEach((keyword, index) => {
    // Check stop words (single-word only)
    if (keyword.split(' ').length === 1 && isStopWord(keyword)) {
      result.removedStopWords.push(keyword);
      return;
    }
    
    // Check title/subtitle exclusion
    if (shouldExcludeFromKeywordField(keyword, titleSubtitleTokens)) {
      result.excludedFromTitle.push(keyword);
      return;
    }
    
    processedKeywords.push({ token: keyword, priority: index });
  });
  
  // Step 4: Deduplicate
  const beforeDedup = processedKeywords.length;
  const deduplicated = deduplicateTokens(processedKeywords);
  const afterDedup = deduplicated.length;
  
  if (beforeDedup > afterDedup) {
    // Track removed duplicates (approximate - we don't track exact removed tokens)
    result.removedDuplicates = processedKeywords
      .filter(pk => !deduplicated.find(dk => dk.token === pk.token))
      .map(pk => pk.token);
  }
  
  // Step 5: Greedy selection for combinability
  const selected = greedyKeywordSelection(deduplicated);
  
  // Step 6: Format output
  result.finalKeywords = selected;
  result.formattedField = formatKeywordField(selected);
  result.charCount = result.formattedField.length;
  
  return result;
}

// ============================================================================
// Keyword Tiering
// ============================================================================

/**
 * Organize keywords into tiers based on priority
 * - Tier 1: Top 3 keywords (highest priority for title/subtitle)
 * - Tier 2: Next 7 keywords (secondary placement)
 * - Tier 3: Remaining keywords (keyword field and long description)
 */
export function tierKeywords(keywordList: string): TieredKeywords {
  const keywords = parseKeywords(keywordList);
  
  return {
    tier1: keywords.slice(0, 3),
    tier2: keywords.slice(3, 10),
    tier3: keywords.slice(10),
  };
}

// ============================================================================
// Coverage Analysis
// ============================================================================

/**
 * Calculate which keywords from the user's list are covered by the metadata
 */
export function calculateCoveredKeywords(
  userKeywords: string[],
  iosTitle: string,
  iosSubtitle: string,
  iosKeywordField: string,
  gpTitle: string,
  gpShort: string,
  gpLong: string
): string[] {
  const allMetadata = [
    iosTitle,
    iosSubtitle,
    iosKeywordField,
    gpTitle,
    gpShort,
    gpLong,
  ].join(' ').toLowerCase();
  
  return userKeywords.filter(keyword => {
    const normalized = normalizeKeyword(keyword);
    return allMetadata.includes(normalized);
  });
}

/**
 * Calculate confidence score based on tier coverage
 * Higher confidence when Tier 1 keywords are placed prominently
 */
export function calculateConfidence(
  tieredKeywords: TieredKeywords,
  iosTitle: string,
  iosSubtitle: string
): number {
  const titleLower = iosTitle.toLowerCase();
  const subtitleLower = iosSubtitle.toLowerCase();
  
  let score = 0;
  const maxScore = 1.0;
  
  // Tier 1 keywords in title = highest value (0.4 max)
  const tier1InTitle = tieredKeywords.tier1.filter(k => 
    titleLower.includes(normalizeKeyword(k))
  ).length;
  score += Math.min(0.4, tier1InTitle * 0.2);
  
  // Tier 1 keywords in subtitle = high value (0.3 max)
  const tier1InSubtitle = tieredKeywords.tier1.filter(k => 
    subtitleLower.includes(normalizeKeyword(k))
  ).length;
  score += Math.min(0.3, tier1InSubtitle * 0.15);
  
  // Tier 2 keywords in title/subtitle = medium value (0.2 max)
  const tier2InTitleSubtitle = tieredKeywords.tier2.filter(k => {
    const norm = normalizeKeyword(k);
    return titleLower.includes(norm) || subtitleLower.includes(norm);
  }).length;
  score += Math.min(0.2, tier2InTitleSubtitle * 0.05);
  
  // Base score for having any metadata (0.1)
  if (iosTitle.length > 0 || iosSubtitle.length > 0) {
    score += 0.1;
  }
  
  return Math.min(maxScore, Math.round(score * 100) / 100);
}
