/**
 * ASO Metadata Generator - Keyword Parser
 * 
 * Parses keyword data from various ASO tools like AppTweak, Sensor Tower, etc.
 * Supports tab-separated, comma-separated, and XLSX formats.
 * Can handle multiple file uploads and merge results.
 * 
 * Expected format columns:
 * Platform | Keyword | Volume | Rank | Keyword priority | Relevancy Score | Brand | 
 * Difficulty | Chance | KEI | Results | Rank Status | Growth | Monthly Downloads | 
 * Maximum Reach | Conversion Rate
 */

import * as XLSX from 'xlsx';
import { UploadedKeyword, KeywordFileParseResult, UploadedFile } from './types';

export interface ParsedKeyword {
  keyword: string;
  volume: number;
  rank: number | null;
  priority: string | null;
  relevancy: number | null;
  difficulty: number | null;
  chance: number | null;
  kei: number | null;
  platform: string;
  isBrand?: boolean;
  rankStatus?: string;
  source?: string; // Which file this came from
}

export interface ParseResult {
  keywords: ParsedKeyword[];
  prioritizedList: string;
  iosKeywordBank: string;
  stats: {
    total: number;
    ranked: number;
    unranked: number;
    avgVolume: number;
    topRanked: number; // Keywords in top 10
    highVolume: number; // Keywords with volume > 30
  };
  filesSummary?: {
    fileName: string;
    keywordCount: number;
  }[];
}

/**
 * Detect the format of the pasted data
 */
function detectFormat(input: string): 'apptweak' | 'csv' | 'simple' {
  const firstLine = input.split('\n')[0];
  
  // Check for AppTweak format (tab-separated with specific headers)
  if (firstLine.includes('Platform') && firstLine.includes('Keyword') && firstLine.includes('Volume')) {
    return 'apptweak';
  }
  
  // Check for tab-separated data
  if (firstLine.includes('\t')) {
    return 'apptweak'; // Treat any TSV as AppTweak-like format
  }
  
  // Check for CSV with headers
  if (firstLine.toLowerCase().includes('keyword') && firstLine.includes(',')) {
    return 'csv';
  }
  
  // Default to simple comma-separated list
  return 'simple';
}

/**
 * Parse AppTweak format (tab-separated)
 * 
 * Expected columns:
 * Platform | Keyword | Volume | Rank | Keyword priority | Relevancy Score | Brand | Difficulty | Chance | KEI | Results | Rank Status | Growth | Monthly Downloads | Maximum Reach | Conversion Rate
 */
function parseAppTweakFormat(input: string): ParsedKeyword[] {
  const lines = input.trim().split('\n');
  const keywords: ParsedKeyword[] = [];
  
  // Find header line and column indices
  let headerIndex = 0;
  let headers: string[] = [];
  
  for (let i = 0; i < Math.min(5, lines.length); i++) {
    const line = lines[i].toLowerCase();
    if (line.includes('keyword') && (line.includes('volume') || line.includes('rank'))) {
      headerIndex = i;
      headers = lines[i].split('\t').map(h => h.trim().toLowerCase());
      break;
    }
  }
  
  if (headers.length === 0) {
    // No header found, assume standard AppTweak column order
    headers = ['platform', 'keyword', 'volume', 'rank', 'keyword priority', 'relevancy score', 'brand', 'difficulty'];
  }
  
  // Find column indices
  const keywordIdx = headers.findIndex(h => h === 'keyword');
  const volumeIdx = headers.findIndex(h => h === 'volume');
  const rankIdx = headers.findIndex(h => h === 'rank');
  const priorityIdx = headers.findIndex(h => h.includes('priority'));
  const relevancyIdx = headers.findIndex(h => h.includes('relevancy') || h.includes('relevance'));
  const difficultyIdx = headers.findIndex(h => h === 'difficulty');
  const platformIdx = headers.findIndex(h => h === 'platform');
  
  // Parse data lines
  for (let i = headerIndex + 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    const cols = line.split('\t');
    
    // Get keyword (required)
    const keyword = cols[keywordIdx >= 0 ? keywordIdx : 1]?.trim();
    if (!keyword) continue;
    
    // Skip header-like rows that might have slipped through
    if (keyword.toLowerCase() === 'keyword') continue;
    
    // Parse numeric values
    const volume = parseNumericValue(cols[volumeIdx >= 0 ? volumeIdx : 2]);
    const rank = parseRankValue(cols[rankIdx >= 0 ? rankIdx : 3]);
    const priority = cols[priorityIdx]?.trim() || null;
    const relevancy = parseNumericValue(cols[relevancyIdx >= 0 ? relevancyIdx : 5]);
    const difficulty = parseNumericValue(cols[difficultyIdx >= 0 ? difficultyIdx : 7]);
    const platform = cols[platformIdx >= 0 ? platformIdx : 0]?.trim() || 'App Store';
    
    keywords.push({
      keyword,
      volume: volume || 0,
      rank,
      priority,
      relevancy,
      difficulty,
      chance: null,
      kei: null,
      platform,
    });
  }
  
  return keywords;
}

/**
 * Parse numeric value, handling various formats
 */
function parseNumericValue(value: string | undefined): number | null {
  if (!value) return null;
  
  const cleaned = value.trim().replace(/,/g, '');
  
  // Handle scientific notation (e.g., "7.00E+00")
  if (cleaned.includes('E') || cleaned.includes('e')) {
    const num = parseFloat(cleaned);
    return isNaN(num) ? null : num;
  }
  
  // Handle "null" or empty strings
  if (cleaned === 'null' || cleaned === '' || cleaned === 'undefined') {
    return null;
  }
  
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

/**
 * Parse rank value, handling "Unranked" and other special values
 */
function parseRankValue(value: string | undefined): number | null {
  if (!value) return null;
  
  const cleaned = value.trim().toLowerCase();
  
  if (cleaned === 'unranked' || cleaned === 'unknown' || cleaned === 'estimated' || cleaned === '') {
    return null;
  }
  
  const num = parseInt(cleaned, 10);
  return isNaN(num) ? null : num;
}

/**
 * Parse simple comma or newline separated keyword list
 */
function parseSimpleFormat(input: string): ParsedKeyword[] {
  // Split by comma or newline
  const keywords = input
    .split(/[,\n]/)
    .map(k => k.trim())
    .filter(k => k.length > 0 && k.length < 100); // Filter out headers/garbage
  
  return keywords.map((keyword, index) => ({
    keyword,
    volume: 0,
    rank: null,
    priority: null,
    relevancy: null,
    difficulty: null,
    chance: null,
    kei: null,
    platform: 'App Store',
  }));
}

/**
 * Sort and prioritize keywords based on various factors
 */
function prioritizeKeywords(keywords: ParsedKeyword[]): ParsedKeyword[] {
  return [...keywords].sort((a, b) => {
    // 1. First, prioritize by explicit priority (P0 > P1 > P2 > P3 > P4 > null)
    const priorityOrder: Record<string, number> = { 'P0': 0, 'P1': 1, 'P2': 2, 'P3': 3, 'P4': 4 };
    const aPriority = a.priority ? priorityOrder[a.priority] ?? 99 : 99;
    const bPriority = b.priority ? priorityOrder[b.priority] ?? 99 : 99;
    if (aPriority !== bPriority) return aPriority - bPriority;
    
    // 2. Then by rank (lower is better, null goes to end)
    if (a.rank !== null && b.rank !== null) {
      if (a.rank !== b.rank) return a.rank - b.rank;
    } else if (a.rank !== null) {
      return -1;
    } else if (b.rank !== null) {
      return 1;
    }
    
    // 3. Then by volume (higher is better)
    if (a.volume !== b.volume) return b.volume - a.volume;
    
    // 4. Then by relevancy (higher is better)
    if (a.relevancy !== null && b.relevancy !== null) {
      if (a.relevancy !== b.relevancy) return b.relevancy - a.relevancy;
    }
    
    // 5. Finally by difficulty (lower is better)
    if (a.difficulty !== null && b.difficulty !== null) {
      return a.difficulty - b.difficulty;
    }
    
    return 0;
  });
}

/**
 * Remove duplicate keywords, keeping the highest priority version
 */
function deduplicateKeywords(keywords: ParsedKeyword[]): ParsedKeyword[] {
  const seen = new Map<string, ParsedKeyword>();
  
  for (const kw of keywords) {
    const normalized = kw.keyword.toLowerCase().trim();
    
    if (!seen.has(normalized)) {
      seen.set(normalized, kw);
    } else {
      // Keep the one with better rank or higher volume
      const existing = seen.get(normalized)!;
      if ((kw.rank !== null && (existing.rank === null || kw.rank < existing.rank)) ||
          (kw.volume > existing.volume)) {
        seen.set(normalized, kw);
      }
    }
  }
  
  return Array.from(seen.values());
}

/**
 * Generate iOS keyword bank from parsed keywords
 * Extracts individual words and short phrases suitable for iOS keyword field
 */
function generateIosKeywordBank(keywords: ParsedKeyword[]): string {
  const tokens = new Set<string>();
  
  for (const kw of keywords) {
    // Add the full keyword if it's short enough
    if (kw.keyword.length <= 20) {
      tokens.add(kw.keyword.toLowerCase());
    }
    
    // Split into individual words
    const words = kw.keyword.toLowerCase().split(/\s+/);
    for (const word of words) {
      // Skip very short words and common stop words
      if (word.length >= 3 && !isStopWord(word)) {
        tokens.add(word);
      }
    }
  }
  
  // Sort by length (shorter first) and alphabetically
  const sorted = Array.from(tokens).sort((a, b) => {
    if (a.length !== b.length) return a.length - b.length;
    return a.localeCompare(b);
  });
  
  return sorted.join(',');
}

/**
 * Check if a word is a stop word
 */
function isStopWord(word: string): boolean {
  const stopWords = new Set([
    'a', 'an', 'the', 'and', 'or', 'of', 'for', 'to', 'in', 'on',
    'with', 'by', 'at', 'from', 'about', 'is', 'are', 'was', 'were',
    'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
    'will', 'would', 'could', 'should', 'may', 'might', 'must', 'can',
    'this', 'that', 'these', 'those', 'it', 'its',
  ]);
  return stopWords.has(word.toLowerCase());
}

/**
 * Main parser function - detects format and parses keyword data
 */
export function parseKeywordData(input: string): ParseResult {
  if (!input || typeof input !== 'string') {
    return {
      keywords: [],
      prioritizedList: '',
      iosKeywordBank: '',
      stats: { total: 0, ranked: 0, unranked: 0, avgVolume: 0, topRanked: 0, highVolume: 0 },
    };
  }
  
  const format = detectFormat(input);
  let keywords: ParsedKeyword[];
  
  switch (format) {
    case 'apptweak':
      keywords = parseAppTweakFormat(input);
      break;
    case 'csv':
      // For now, treat CSV similar to AppTweak but with comma separator
      keywords = parseAppTweakFormat(input.replace(/,/g, '\t'));
      break;
    case 'simple':
    default:
      keywords = parseSimpleFormat(input);
      break;
  }
  
  // Deduplicate
  keywords = deduplicateKeywords(keywords);
  
  // Sort/prioritize
  keywords = prioritizeKeywords(keywords);
  
  // Calculate stats
  const ranked = keywords.filter(k => k.rank !== null).length;
  const totalVolume = keywords.reduce((sum, k) => sum + k.volume, 0);
  
  // Generate outputs
  const prioritizedList = keywords.map(k => k.keyword).join(', ');
  const iosKeywordBank = generateIosKeywordBank(keywords);
  
  const topRanked = keywords.filter(k => k.rank !== null && k.rank <= 10).length;
  const highVolume = keywords.filter(k => k.volume > 30).length;
  
  return {
    keywords,
    prioritizedList,
    iosKeywordBank,
    stats: {
      total: keywords.length,
      ranked,
      unranked: keywords.length - ranked,
      avgVolume: keywords.length > 0 ? Math.round(totalVolume / keywords.length) : 0,
      topRanked,
      highVolume,
    },
  };
}

/**
 * Check if input looks like AppTweak/TSV data
 */
export function isStructuredKeywordData(input: string): boolean {
  if (!input) return false;
  
  const firstLine = input.split('\n')[0];
  
  // Check for tab-separated data with likely headers
  if (firstLine.includes('\t')) {
    const cols = firstLine.split('\t');
    if (cols.length >= 3) {
      const lowerFirst = firstLine.toLowerCase();
      return lowerFirst.includes('keyword') || 
             lowerFirst.includes('volume') || 
             lowerFirst.includes('rank') ||
             lowerFirst.includes('platform');
    }
  }
  
  return false;
}

// ============================================================================
// File Upload Parsing Functions
// ============================================================================

/**
 * Parse XLSX file content (as ArrayBuffer or base64)
 */
export function parseXlsxFile(data: ArrayBuffer | string, fileName?: string): UploadedKeyword[] {
  try {
    const workbook = XLSX.read(data, { type: data instanceof ArrayBuffer ? 'array' : 'base64' });
    
    // Get first sheet
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) return [];
    
    const sheet = workbook.Sheets[sheetName];
    
    // Convert to JSON with headers
    const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    
    if (jsonData.length === 0) return [];
    
    const keywords: UploadedKeyword[] = [];
    
    for (const row of jsonData) {
      // Normalize header keys (case-insensitive, remove spaces)
      const normalizedRow: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(row)) {
        const normalizedKey = key.toLowerCase().replace(/\s+/g, '').replace(/_/g, '');
        normalizedRow[normalizedKey] = value;
      }
      
      // Extract keyword (required)
      const keyword = String(normalizedRow['keyword'] || '').trim();
      if (!keyword || keyword.toLowerCase() === 'keyword') continue;
      
      // Extract all fields
      const platform = String(normalizedRow['platform'] || 'App Store').trim();
      const volume = parseNumericValue(String(normalizedRow['volume'] || '0')) || 0;
      const rank = parseRankValue(String(normalizedRow['rank'] || ''));
      const priority = normalizedRow['keywordpriority'] || normalizedRow['priority'] 
        ? String(normalizedRow['keywordpriority'] || normalizedRow['priority']).trim() || null 
        : null;
      const relevancy = parseNumericValue(String(normalizedRow['relevancyscore'] || normalizedRow['relevancy'] || ''));
      const brand = String(normalizedRow['brand'] || '').toUpperCase() === 'TRUE';
      const difficulty = parseNumericValue(String(normalizedRow['difficulty'] || ''));
      const chance = parseNumericValue(String(normalizedRow['chance'] || ''));
      const kei = parseNumericValue(String(normalizedRow['kei'] || ''));
      const results = parseNumericValue(String(normalizedRow['results'] || ''));
      const rankStatusRaw = String(normalizedRow['rankstatus'] || '').toLowerCase();
      const growth = parseNumericValue(String(normalizedRow['growth'] || normalizedRow['growthyesterday'] || ''));
      const monthlyDownloads = parseNumericValue(String(normalizedRow['monthlydownloads'] || ''));
      const maxReach = parseNumericValue(String(normalizedRow['maximumreach'] || ''));
      const conversionRate = parseNumericValue(String(normalizedRow['conversionrate'] || ''));
      
      // Normalize rank status
      let rankStatus: 'ranked' | 'unranked' | 'estimated' | 'unknown' = 'unknown';
      if (rankStatusRaw === 'ranked') rankStatus = 'ranked';
      else if (rankStatusRaw === 'unranked') rankStatus = 'unranked';
      else if (rankStatusRaw === 'estimated') rankStatus = 'estimated';
      
      keywords.push({
        platform,
        keyword,
        volume,
        rank,
        keywordPriority: priority,
        relevancyScore: relevancy,
        isBrand: brand,
        difficulty,
        chance,
        kei,
        results,
        rankStatus,
        growth,
        monthlyDownloads,
        maximumReach: maxReach,
        conversionRate,
      });
    }
    
    return keywords;
  } catch (error) {
    console.error('Error parsing XLSX file:', error);
    return [];
  }
}

/**
 * Parse a single uploaded keyword file (TSV/CSV format)
 * Handles the exact format: Platform | Keyword | Volume | Rank | Keyword priority | 
 * Relevancy Score | Brand | Difficulty | Chance | KEI | Results | Rank Status | 
 * Growth | Monthly Downloads | Maximum Reach | Conversion Rate
 */
export function parseKeywordFile(content: string, fileName?: string): UploadedKeyword[] {
  const lines = content.trim().split('\n');
  const keywords: UploadedKeyword[] = [];
  
  if (lines.length < 2) return keywords;
  
  // Parse header line to get column indices
  const headerLine = lines[0];
  const headers = headerLine.split('\t').map(h => h.trim().toLowerCase());
  
  // Map column names to indices
  const colMap: Record<string, number> = {};
  headers.forEach((header, idx) => {
    // Normalize header names
    const normalized = header
      .replace(/\s+/g, '')
      .replace('keyword_priority', 'keywordpriority')
      .replace('relevancy_score', 'relevancyscore')
      .replace('rank_status', 'rankstatus')
      .replace('monthly_downloads', 'monthlydownloads')
      .replace('maximum_reach', 'maximumreach')
      .replace('conversion_rate', 'conversionrate');
    colMap[normalized] = idx;
  });
  
  // Find indices for each column
  const platformIdx = colMap['platform'] ?? 0;
  const keywordIdx = colMap['keyword'] ?? 1;
  const volumeIdx = colMap['volume'] ?? 2;
  const rankIdx = colMap['rank'] ?? 3;
  const priorityIdx = colMap['keywordpriority'] ?? colMap['priority'] ?? -1;
  const relevancyIdx = colMap['relevancyscore'] ?? colMap['relevancy'] ?? -1;
  const brandIdx = colMap['brand'] ?? -1;
  const difficultyIdx = colMap['difficulty'] ?? -1;
  const chanceIdx = colMap['chance'] ?? -1;
  const keiIdx = colMap['kei'] ?? -1;
  const resultsIdx = colMap['results'] ?? -1;
  const rankStatusIdx = colMap['rankstatus'] ?? -1;
  const growthIdx = colMap['growth'] ?? colMap['growth(yesterday)'] ?? -1;
  const monthlyDownloadsIdx = colMap['monthlydownloads'] ?? -1;
  const maxReachIdx = colMap['maximumreach'] ?? -1;
  const conversionRateIdx = colMap['conversionrate'] ?? -1;
  
  // Parse data rows
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    const cols = line.split('\t');
    
    // Get keyword (required)
    const keyword = cols[keywordIdx]?.trim();
    if (!keyword || keyword.toLowerCase() === 'keyword') continue;
    
    // Parse all fields
    const platform = cols[platformIdx]?.trim() || 'App Store';
    const volume = parseNumericValue(cols[volumeIdx]) || 0;
    const rank = parseRankValue(cols[rankIdx]);
    const priority = priorityIdx >= 0 ? cols[priorityIdx]?.trim() || null : null;
    const relevancy = relevancyIdx >= 0 ? parseNumericValue(cols[relevancyIdx]) : null;
    const brand = brandIdx >= 0 ? (cols[brandIdx]?.trim().toUpperCase() === 'TRUE') : false;
    const difficulty = difficultyIdx >= 0 ? parseNumericValue(cols[difficultyIdx]) : null;
    const chance = chanceIdx >= 0 ? parseNumericValue(cols[chanceIdx]) : null;
    const kei = keiIdx >= 0 ? parseNumericValue(cols[keiIdx]) : null;
    const results = resultsIdx >= 0 ? parseNumericValue(cols[resultsIdx]) : null;
    const rankStatusRaw = rankStatusIdx >= 0 ? cols[rankStatusIdx]?.trim().toLowerCase() : 'unknown';
    const growth = growthIdx >= 0 ? parseNumericValue(cols[growthIdx]) : null;
    const monthlyDownloads = monthlyDownloadsIdx >= 0 ? parseNumericValue(cols[monthlyDownloadsIdx]) : null;
    const maxReach = maxReachIdx >= 0 ? parseNumericValue(cols[maxReachIdx]) : null;
    const conversionRate = conversionRateIdx >= 0 ? parseNumericValue(cols[conversionRateIdx]) : null;
    
    // Normalize rank status
    let rankStatus: 'ranked' | 'unranked' | 'estimated' | 'unknown' = 'unknown';
    if (rankStatusRaw === 'ranked') rankStatus = 'ranked';
    else if (rankStatusRaw === 'unranked') rankStatus = 'unranked';
    else if (rankStatusRaw === 'estimated') rankStatus = 'estimated';
    
    keywords.push({
      platform,
      keyword,
      volume,
      rank,
      keywordPriority: priority,
      relevancyScore: relevancy,
      isBrand: brand,
      difficulty,
      chance,
      kei,
      results,
      rankStatus,
      growth,
      monthlyDownloads,
      maximumReach: maxReach,
      conversionRate,
    });
  }
  
  return keywords;
}

/**
 * Parse multiple uploaded keyword files and merge results
 */
export function parseMultipleKeywordFiles(files: UploadedFile[]): KeywordFileParseResult {
  const allKeywords: UploadedKeyword[] = [];
  const filesSummary: { fileName: string; keywordCount: number }[] = [];
  
  for (const file of files) {
    const keywords = parseKeywordFile(file.content, file.name);
    allKeywords.push(...keywords);
    filesSummary.push({
      fileName: file.name,
      keywordCount: keywords.length,
    });
  }
  
  // Deduplicate keywords (keep highest priority/best rank version)
  const deduped = deduplicateUploadedKeywords(allKeywords);
  
  // Sort by priority
  const sorted = prioritizeUploadedKeywords(deduped);
  
  // Calculate stats
  const stats = calculateKeywordStats(sorted);
  
  // Generate prioritized list and iOS keyword bank
  const prioritizedList = sorted.map(k => k.keyword).join(', ');
  const iosKeywordBank = generateIosKeywordBankFromUploaded(sorted);
  
  return {
    keywords: sorted,
    prioritizedList,
    iosKeywordBank,
    stats,
    filesSummary,
  };
}

/**
 * Deduplicate uploaded keywords, keeping the best version
 */
function deduplicateUploadedKeywords(keywords: UploadedKeyword[]): UploadedKeyword[] {
  const seen = new Map<string, UploadedKeyword>();
  
  for (const kw of keywords) {
    const normalized = kw.keyword.toLowerCase().trim();
    
    if (!seen.has(normalized)) {
      seen.set(normalized, kw);
    } else {
      const existing = seen.get(normalized)!;
      // Keep the one with better priority, rank, or volume
      const existingPriority = getPriorityScore(existing.keywordPriority);
      const newPriority = getPriorityScore(kw.keywordPriority);
      
      if (newPriority < existingPriority ||
          (kw.rank !== null && (existing.rank === null || kw.rank < existing.rank)) ||
          kw.volume > existing.volume) {
        seen.set(normalized, kw);
      }
    }
  }
  
  return Array.from(seen.values());
}

/**
 * Get numeric priority score for sorting (lower is better)
 */
function getPriorityScore(priority: string | null): number {
  if (!priority) return 99;
  const scores: Record<string, number> = { 'P0': 0, 'P1': 1, 'P2': 2, 'P3': 3, 'P4': 4 };
  return scores[priority.toUpperCase()] ?? 99;
}

/**
 * Sort uploaded keywords by priority
 */
function prioritizeUploadedKeywords(keywords: UploadedKeyword[]): UploadedKeyword[] {
  return [...keywords].sort((a, b) => {
    // 1. By explicit priority (P0 > P1 > P2 > ...)
    const aPriority = getPriorityScore(a.keywordPriority);
    const bPriority = getPriorityScore(b.keywordPriority);
    if (aPriority !== bPriority) return aPriority - bPriority;
    
    // 2. By rank (lower is better, null goes to end)
    if (a.rank !== null && b.rank !== null) {
      if (a.rank !== b.rank) return a.rank - b.rank;
    } else if (a.rank !== null) {
      return -1;
    } else if (b.rank !== null) {
      return 1;
    }
    
    // 3. By volume (higher is better)
    if (a.volume !== b.volume) return b.volume - a.volume;
    
    // 4. By relevancy (higher is better)
    if (a.relevancyScore !== null && b.relevancyScore !== null) {
      if (a.relevancyScore !== b.relevancyScore) return b.relevancyScore - a.relevancyScore;
    }
    
    // 5. By chance (higher is better)
    if (a.chance !== null && b.chance !== null) {
      if (a.chance !== b.chance) return b.chance - a.chance;
    }
    
    // 6. By difficulty (lower is better)
    if (a.difficulty !== null && b.difficulty !== null) {
      return a.difficulty - b.difficulty;
    }
    
    return 0;
  });
}

/**
 * Calculate statistics for uploaded keywords
 */
function calculateKeywordStats(keywords: UploadedKeyword[]): KeywordFileParseResult['stats'] {
  const ranked = keywords.filter(k => k.rank !== null && k.rankStatus === 'ranked');
  const totalVolume = keywords.reduce((sum, k) => sum + k.volume, 0);
  const topRanked = keywords.filter(k => k.rank !== null && k.rank <= 10).length;
  const highVolume = keywords.filter(k => k.volume > 30).length;
  const brandKeywords = keywords.filter(k => k.isBrand).length;
  const p0Count = keywords.filter(k => k.keywordPriority === 'P0').length;
  const p1Count = keywords.filter(k => k.keywordPriority === 'P1').length;
  
  // Count by platform
  const byPlatform: Record<string, number> = {};
  for (const kw of keywords) {
    byPlatform[kw.platform] = (byPlatform[kw.platform] || 0) + 1;
  }
  
  return {
    total: keywords.length,
    ranked: ranked.length,
    unranked: keywords.length - ranked.length,
    avgVolume: keywords.length > 0 ? Math.round(totalVolume / keywords.length) : 0,
    topRanked,
    highVolume,
    brandKeywords,
    p0Count,
    p1Count,
    byPlatform,
  };
}

/**
 * Generate iOS keyword bank from uploaded keywords
 */
function generateIosKeywordBankFromUploaded(keywords: UploadedKeyword[]): string {
  const tokens = new Set<string>();
  
  for (const kw of keywords) {
    // Add full keyword if short enough
    if (kw.keyword.length <= 20) {
      tokens.add(kw.keyword.toLowerCase());
    }
    
    // Split into individual words
    const words = kw.keyword.toLowerCase().split(/\s+/);
    for (const word of words) {
      if (word.length >= 3 && !isStopWord(word)) {
        tokens.add(word);
      }
    }
  }
  
  // Sort by length (shorter first)
  const sorted = Array.from(tokens).sort((a, b) => {
    if (a.length !== b.length) return a.length - b.length;
    return a.localeCompare(b);
  });
  
  return sorted.join(',');
}

/**
 * Get tiered keywords from uploaded keywords for generation
 */
export function getTieredKeywordsFromUploaded(keywords: UploadedKeyword[]): {
  tier1: string[];
  tier2: string[];
  tier3: string[];
} {
  // Tier 1: P0, P1 priority or top 5 by rank (≤5) and high volume (>30)
  const tier1: string[] = [];
  // Tier 2: P2, P3 or rank 6-20 with volume > 20
  const tier2: string[] = [];
  // Tier 3: Everything else
  const tier3: string[] = [];
  
  for (const kw of keywords) {
    const priority = kw.keywordPriority?.toUpperCase();
    
    if (priority === 'P0' || priority === 'P1' || 
        (kw.rank !== null && kw.rank <= 5 && kw.volume > 30)) {
      if (tier1.length < 10) {
        tier1.push(kw.keyword);
      } else {
        tier2.push(kw.keyword);
      }
    } else if (priority === 'P2' || priority === 'P3' ||
               (kw.rank !== null && kw.rank <= 20 && kw.volume > 20)) {
      if (tier2.length < 15) {
        tier2.push(kw.keyword);
      } else {
        tier3.push(kw.keyword);
      }
    } else {
      tier3.push(kw.keyword);
    }
  }
  
  return { tier1, tier2, tier3 };
}
