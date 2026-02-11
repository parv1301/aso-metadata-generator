/**
 * ASO Metadata Generator - Constants
 * 
 * Character limits, stop words, synonyms, and banned phrases based on
 * iOS App Store and Google Play Store guidelines.
 * 
 * References:
 * - iOS App Store Review Guidelines
 * - Google Play Developer Policy Center
 * - Phiture's "The Advanced ASO Book"
 */

// ============================================================================
// Character Limits
// ============================================================================

/**
 * iOS App Store character limits
 * Reference: Apple App Store Guidelines
 * 
 * Book citation: "iOS keyword field best-practices: separate by commas, not spaces;
 * do not duplicate tokens; do not repeat title/subtitle keywords; max 100 chars."
 */
export const IOS_LIMITS = {
  TITLE: 30,           // iOS app title max length
  SUBTITLE: 30,        // iOS app subtitle max length
  KEYWORD_FIELD: 100,  // iOS keyword field max length
} as const;

/**
 * Google Play Store character limits
 * Reference: Google Play Developer Policy
 * 
 * Book citation: "Google Play title & metadata policies: title length change to 30 chars;
 * avoid 'best', 'top', 'download now', emojis, repeated punctuation."
 */
export const GP_LIMITS = {
  TITLE: 30,           // Google Play title max length
  SHORT_DESC: 80,      // Google Play short description max length
  LONG_DESC: 4000,     // Google Play long description max length
  PREVIEW_LENGTH: 600, // First 600 chars shown in search results
} as const;

// ============================================================================
// Stop Words
// ============================================================================

/**
 * Stop words to remove from iOS keyword field
 * These words are common and don't add SEO value
 * 
 * Book citation: "Remove stop words from tokens list for the iOS keyword field"
 */
export const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'for', 'to', 'in', 'on', 
  'with', 'by', 'at', 'from', 'about', 'is', 'are'
]);

// ============================================================================
// Synonym Mappings
// ============================================================================

/**
 * Common synonym mappings for keyword normalization
 * When both exist, the higher-priority one is kept
 */
export const SYNONYMS: Record<string, string[]> = {
  'pvp': ['player vs player', 'player versus player'],
  'multiplayer': ['multi-player', 'multi player'],
  'co-op': ['coop', 'cooperative', 'co-operative'],
  'rpg': ['role playing game', 'role-playing game'],
  'mmo': ['massively multiplayer online', 'massively multiplayer'],
  'fps': ['first person shooter', 'first-person shooter'],
  'rts': ['real time strategy', 'real-time strategy'],
  'moba': ['multiplayer online battle arena'],
  '3d': ['three dimensional', '3-d'],
  '2d': ['two dimensional', '2-d'],
  'f2p': ['free to play', 'free-to-play', 'freetoplay'],
  'p2w': ['pay to win', 'pay-to-win'],
  'vr': ['virtual reality'],
  'ar': ['augmented reality'],
  'ai': ['artificial intelligence'],
  'npc': ['non player character', 'non-player character'],
  'xp': ['experience points'],
  'hp': ['health points', 'hit points'],
  'pvp battle': ['player vs player battle'],
  'battle royale': ['battleroyale'],
  'tower defense': ['tower defence', 'td'],
  'match 3': ['match-3', 'match three'],
  'idle': ['idle game', 'clicker'],
  'gacha': ['gatcha'],
  'roguelike': ['rogue-like', 'rogue like'],
  'metroidvania': ['metroid-vania'],
};

/**
 * Reverse synonym lookup - maps expanded forms back to canonical short form
 */
export const REVERSE_SYNONYMS: Record<string, string> = Object.entries(SYNONYMS).reduce(
  (acc, [canonical, synonymList]) => {
    synonymList.forEach(syn => {
      acc[syn.toLowerCase()] = canonical;
    });
    return acc;
  },
  {} as Record<string, string>
);

// ============================================================================
// Banned Phrases (Policy Violations)
// ============================================================================

/**
 * Phrases banned in Google Play titles and short descriptions
 * Reference: Google Play Developer Policy Center
 * 
 * Book citation: "Google Play title & metadata policies: avoid 'best', 'top', 
 * 'download now', emojis, repeated punctuation."
 */
export const GP_BANNED_PHRASES = [
  // Superlatives and rankings
  'best',
  '#1',
  'number one',
  'number 1',
  'top',
  'leading',
  'most popular',
  'award winning',
  'award-winning',
  
  // Call-to-action phrases
  'download now',
  'download free',
  'install now',
  'get it now',
  'try now',
  'play now',
  'free download',
  
  // Price/promotion claims
  'sale',
  'discount',
  'limited time',
  'special offer',
  'exclusive',
  
  // Misleading claims
  'guaranteed',
  'official',  // unless actually official
  '100%',
];

/**
 * Regex patterns for detecting policy violations
 */
export const GP_BANNED_PATTERNS = [
  /!{2,}/,           // Multiple exclamation marks
  /\?{2,}/,          // Multiple question marks
  /\.{4,}/,          // Excessive ellipsis
  /[\u{1F300}-\u{1F9FF}]/u,  // Emojis (Unicode emoji ranges)
  /[\u{2600}-\u{26FF}]/u,    // Miscellaneous symbols
  /[\u{2700}-\u{27BF}]/u,    // Dingbats
  /ALL\s*CAPS/i,     // ALL CAPS words (checking pattern)
];

// ============================================================================
// Supported Locales
// ============================================================================

export const SUPPORTED_LOCALES = [
  { value: 'en-US', label: 'English (US)' },
  { value: 'en-GB', label: 'English (UK)' },
  { value: 'es-ES', label: 'Spanish (Spain)' },
  { value: 'es-MX', label: 'Spanish (Mexico)' },
  { value: 'fr-FR', label: 'French (France)' },
  { value: 'de-DE', label: 'German (Germany)' },
  { value: 'it-IT', label: 'Italian (Italy)' },
  { value: 'pt-BR', label: 'Portuguese (Brazil)' },
  { value: 'ja-JP', label: 'Japanese (Japan)' },
  { value: 'ko-KR', label: 'Korean (Korea)' },
  { value: 'zh-CN', label: 'Chinese (Simplified)' },
  { value: 'zh-TW', label: 'Chinese (Traditional)' },
] as const;

// ============================================================================
// Business Goals
// ============================================================================

export const BUSINESS_GOALS = [
  { 
    value: 'increase_impressions', 
    label: 'Increase Impressions',
    description: 'Maximize visibility in search results'
  },
  { 
    value: 'improve_relevance', 
    label: 'Improve Relevance for Top Keywords',
    description: 'Better ranking for priority keywords'
  },
  { 
    value: 'improve_conversion', 
    label: 'Improve Conversion',
    description: 'Optimize for downloads from views'
  },
] as const;

// ============================================================================
// LLM Configuration
// ============================================================================

export const LLM_CONFIG = {
  MODEL: 'gpt-4-turbo-preview',
  MAX_TOKENS: 4000,
  TEMPERATURE: 0.7,  // Balance between creativity and consistency
} as const;

// ============================================================================
// Preview Markers
// ============================================================================

export const PREVIEW_MARKERS = {
  THREE_LINE_END: '[3-LINE-PREVIEW-END]',
} as const;

// ============================================================================
// ASO CONSTITUTION - Complete Rulebook
// Based on Phiture's "The Advanced ASO Book" and industry best practices
// ============================================================================

export const ASO_CONSTITUTION = {
  // Core principle
  CORE_GOALS: [
    'Increase Visibility (indexation + ranking)',
    'Increase Conversion (page → install)',
  ],

  // Metadata weight hierarchy for iOS (descending order)
  IOS_WEIGHT_HIERARCHY: [
    { field: 'Title', weight: 'Highest', description: 'Has highest relevance weight' },
    { field: 'Subtitle', weight: 'Medium', description: 'Less than title but more than keyword field' },
    { field: 'Keyword Field', weight: 'Lower', description: 'Apple combines Title + Subtitle + Keywords for long-tail combinations' },
  ],

  // Metadata weight hierarchy for Google Play (descending order)
  GP_WEIGHT_HIERARCHY: [
    { field: 'Title', weight: 'Highest', description: 'Most important for ranking' },
    { field: 'Short Description', weight: 'High', description: 'Significant weight, indexed by algorithm' },
    { field: 'Long Description', weight: 'Density-based', description: 'Keywords in first lines carry MORE weight' },
    { field: 'Developer Name', weight: 'Minor', description: 'Small impact on ranking' },
  ],

  // iOS Keyword Field Rules (STRICT)
  IOS_KEYWORD_RULES: [
    'Use commas only (no spaces after commas)',
    'Contain no duplicate tokens',
    'NOT repeat any word from Title',
    'NOT repeat any word from Subtitle',
    'Avoid stop words (the, a, an, of, for, etc.)',
    'Prefer combinable tokens for long-tail coverage',
    'Max 100 characters total',
  ],

  // iOS Placement Logic
  IOS_PLACEMENT: {
    title: [
      'Include 1-2 highest priority keywords',
      'Preserve brand identity',
      'Avoid clutter',
      'Max 30 characters',
    ],
    subtitle: [
      'Include secondary high-relevance keywords',
      'Complement title (not duplicate)',
      'Not duplicate title phrases unnecessarily',
      'Max 30 characters',
    ],
    keywordField: [
      'Include remaining high-potential keywords',
      'EXCLUDE all words already in title/subtitle',
      'Prioritize combinability',
      'Max 100 characters',
    ],
  },

  // Google Play Rules
  GP_RULES: {
    title: [
      '≤ 30 characters',
      'No emojis',
      'No "best", "top", "#1"',
      'No calls-to-action ("download now")',
      'No repetitive punctuation',
      'Include primary keyword',
      'Maintain readability and brand integrity',
    ],
    shortDescription: [
      '≤ 80 characters',
      'Indexed by Play algorithm',
      'Reinforce primary keyword',
      'Communicate value proposition',
      'No spam stacking',
    ],
    longDescription: [
      '≤ 4000 characters',
      'Include primary keyword in FIRST 3 LINES (critical!)',
      'Maintain balanced keyword density',
      'Repeat primary keyword 3-5 times naturally',
      'Use structured formatting (headers, bullets)',
      'AVOID keyword stuffing',
    ],
  },

  // Relevance Principle
  RELEVANCE_RULES: [
    'Prefer exact keyword matches when possible',
    'Place primary keywords EARLY in metadata',
    'Higher placement = higher relevance signal',
    'Keyword placement affects algorithm indexation',
  ],

  // Brand Positioning
  BRAND_RULES: [
    'Clearly communicate what the app does',
    'Align with brand voice',
    'NEVER destroy brand clarity for keyword density',
    'Avoid mechanical or spammy titles',
  ],

  // Localization Principle
  LOCALIZATION_RULES: [
    'Keyword relevance varies per country',
    'Downloads in one country do not affect ranking in another',
    'Treat each locale independently',
    'Avoid cross-country assumptions',
  ],

  // Density & Structure Logic for Google Play
  DENSITY_RULES: [
    'Density is relative, not absolute',
    'Keyword should appear naturally in context',
    'Avoid mechanical repetition without semantic variation',
    'First 3 lines are critical for algorithm weight',
  ],

  // Perfection Checklist
  VALIDATION_CHECKLIST: [
    'No duplicated keywords in iOS keyword field',
    'No overlap between iOS keyword field and Title/Subtitle',
    'All character limits respected',
    'No banned Play phrases',
    'Primary keyword appears in GP long description first 3 lines',
    'Keywords are prioritized by importance',
    'Output is readable and brand-aligned',
  ],
} as const;

// ============================================================================
// Keyword Tiering Configuration
// ============================================================================

export const KEYWORD_TIERS = {
  // Tier 1: Highest priority - must be in titles
  TIER1: {
    maxCount: 10,
    criteria: [
      'P0 or P1 priority',
      'Rank ≤ 5 with volume > 30',
      'Brand keywords with high relevancy',
    ],
    placement: ['iOS Title', 'iOS Subtitle', 'GP Title'],
  },
  
  // Tier 2: Secondary priority - titles and descriptions
  TIER2: {
    maxCount: 15,
    criteria: [
      'P2 or P3 priority',
      'Rank 6-20 with volume > 20',
      'High relevancy score (> 80)',
    ],
    placement: ['iOS Subtitle', 'GP Short Description', 'GP Long Description (early)'],
  },
  
  // Tier 3: Supporting keywords - keyword field and long description
  TIER3: {
    maxCount: 100,
    criteria: [
      'All remaining keywords',
      'Lower priority or unranked',
    ],
    placement: ['iOS Keyword Field', 'GP Long Description'],
  },
} as const;
