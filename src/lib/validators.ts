/**
 * ASO Metadata Generator - Validators & Policy Checks
 * 
 * Implements validation rules for iOS App Store and Google Play Store
 * metadata based on official guidelines and ASO best practices.
 * 
 * References:
 * - iOS App Store Review Guidelines
 * - Google Play Developer Policy Center
 * - Phiture's "The Advanced ASO Book"
 * 
 * Validation categories:
 * 1. Character limits (hard requirements)
 * 2. Policy compliance (banned phrases, formatting)
 * 3. ASO best practices (keyword placement, duplication)
 */

import { 
  MetadataCandidate, 
  FieldValidation, 
  PolicyViolation, 
  CandidateValidation 
} from './types';
import { 
  IOS_LIMITS, 
  GP_LIMITS, 
  GP_BANNED_PHRASES, 
  GP_BANNED_PATTERNS 
} from './constants';
import { 
  normalizeKeyword, 
  extractTitleSubtitleTokens, 
  parseKeywords 
} from './keywords';

// ============================================================================
// Character Limit Validation
// ============================================================================

/**
 * Validate iOS title length
 * Max 30 characters
 */
export function validateIosTitle(title: string): FieldValidation {
  const chars = title.length;
  const isValid = chars <= IOS_LIMITS.TITLE;
  
  return {
    field: 'iOS Title',
    isValid,
    currentValue: chars,
    maxAllowed: IOS_LIMITS.TITLE,
    message: isValid 
      ? `iOS Title: ${chars}/${IOS_LIMITS.TITLE} chars`
      : `iOS Title exceeds limit: ${chars}/${IOS_LIMITS.TITLE} chars`,
    suggestedFix: isValid 
      ? undefined 
      : `Shorten to ${IOS_LIMITS.TITLE} chars (remove ${chars - IOS_LIMITS.TITLE} chars)`,
    severity: isValid ? 'info' : 'error',
  };
}

/**
 * Validate iOS subtitle length
 * Max 30 characters
 */
export function validateIosSubtitle(subtitle: string): FieldValidation {
  const chars = subtitle.length;
  const isValid = chars <= IOS_LIMITS.SUBTITLE;
  
  return {
    field: 'iOS Subtitle',
    isValid,
    currentValue: chars,
    maxAllowed: IOS_LIMITS.SUBTITLE,
    message: isValid 
      ? `iOS Subtitle: ${chars}/${IOS_LIMITS.SUBTITLE} chars`
      : `iOS Subtitle exceeds limit: ${chars}/${IOS_LIMITS.SUBTITLE} chars`,
    suggestedFix: isValid 
      ? undefined 
      : `Shorten to ${IOS_LIMITS.SUBTITLE} chars (remove ${chars - IOS_LIMITS.SUBTITLE} chars)`,
    severity: isValid ? 'info' : 'error',
  };
}

/**
 * Validate iOS keyword field length
 * Max 100 characters, comma-separated
 * 
 * Book citation: "iOS keyword field: comma separated; no duplicates; 
 * no token from Title/Subtitle; max 100 chars"
 */
export function validateIosKeywordField(keywordField: string): FieldValidation {
  const chars = keywordField.length;
  const isValid = chars <= IOS_LIMITS.KEYWORD_FIELD;
  
  return {
    field: 'iOS Keyword Field',
    isValid,
    currentValue: chars,
    maxAllowed: IOS_LIMITS.KEYWORD_FIELD,
    message: isValid 
      ? `iOS Keywords: ${chars}/${IOS_LIMITS.KEYWORD_FIELD} chars`
      : `iOS Keywords exceeds limit: ${chars}/${IOS_LIMITS.KEYWORD_FIELD} chars`,
    suggestedFix: isValid 
      ? undefined 
      : `Remove lowest-priority keywords to reach ${IOS_LIMITS.KEYWORD_FIELD} chars`,
    severity: isValid ? 'info' : 'error',
  };
}

/**
 * Validate Google Play title length
 * Max 30 characters (reduced from previous 50)
 * 
 * Book citation: "Google Play title length change to 30 chars"
 */
export function validateGpTitle(title: string): FieldValidation {
  const chars = title.length;
  const isValid = chars <= GP_LIMITS.TITLE;
  
  return {
    field: 'Google Play Title',
    isValid,
    currentValue: chars,
    maxAllowed: GP_LIMITS.TITLE,
    message: isValid 
      ? `GP Title: ${chars}/${GP_LIMITS.TITLE} chars`
      : `GP Title exceeds limit: ${chars}/${GP_LIMITS.TITLE} chars`,
    suggestedFix: isValid 
      ? undefined 
      : `Shorten to ${GP_LIMITS.TITLE} chars (remove ${chars - GP_LIMITS.TITLE} chars)`,
    severity: isValid ? 'info' : 'error',
  };
}

/**
 * Validate Google Play short description length
 * Max 80 characters
 */
export function validateGpShort(shortDesc: string): FieldValidation {
  const chars = shortDesc.length;
  const isValid = chars <= GP_LIMITS.SHORT_DESC;
  
  return {
    field: 'Google Play Short Description',
    isValid,
    currentValue: chars,
    maxAllowed: GP_LIMITS.SHORT_DESC,
    message: isValid 
      ? `GP Short: ${chars}/${GP_LIMITS.SHORT_DESC} chars`
      : `GP Short exceeds limit: ${chars}/${GP_LIMITS.SHORT_DESC} chars`,
    suggestedFix: isValid 
      ? undefined 
      : `Shorten to ${GP_LIMITS.SHORT_DESC} chars`,
    severity: isValid ? 'info' : 'error',
  };
}

/**
 * Validate Google Play long description length
 * Max 4000 characters
 */
export function validateGpLong(longDesc: string): FieldValidation {
  const chars = longDesc.length;
  const isValid = chars <= GP_LIMITS.LONG_DESC;
  
  return {
    field: 'Google Play Long Description',
    isValid,
    currentValue: chars,
    maxAllowed: GP_LIMITS.LONG_DESC,
    message: isValid 
      ? `GP Long: ${chars}/${GP_LIMITS.LONG_DESC} chars`
      : `GP Long exceeds limit: ${chars}/${GP_LIMITS.LONG_DESC} chars`,
    suggestedFix: isValid 
      ? undefined 
      : `Shorten to ${GP_LIMITS.LONG_DESC} chars`,
    severity: isValid ? 'info' : 'error',
  };
}

// ============================================================================
// Policy Compliance Validation
// ============================================================================

/**
 * Check for banned phrases in Google Play content
 * 
 * Book citation: "Google Play title & metadata policies: avoid 'best', 'top', 
 * 'download now', emojis, repeated punctuation"
 */
export function checkBannedPhrases(text: string): PolicyViolation[] {
  const violations: PolicyViolation[] = [];
  const textLower = text.toLowerCase();
  
  // Check banned phrases
  for (const phrase of GP_BANNED_PHRASES) {
    if (textLower.includes(phrase.toLowerCase())) {
      violations.push({
        field: 'Google Play Content',
        violation: `Contains banned phrase: "${phrase}"`,
        detectedPhrase: phrase,
        rule: 'Google Play prohibits superlatives, rankings, and promotional phrases',
        suggestedFix: `Remove or replace "${phrase}" with descriptive language`,
      });
    }
  }
  
  // Check banned patterns
  for (const pattern of GP_BANNED_PATTERNS) {
    if (pattern.test(text)) {
      const match = text.match(pattern);
      violations.push({
        field: 'Google Play Content',
        violation: `Contains prohibited pattern: ${match?.[0] || 'formatting violation'}`,
        detectedPhrase: match?.[0],
        rule: 'Google Play prohibits emojis, excessive punctuation, and ALL CAPS',
        suggestedFix: 'Remove emojis, reduce punctuation, use sentence case',
      });
    }
  }
  
  return violations;
}

/**
 * Check if iOS keyword field contains tokens from title/subtitle
 * This is a policy violation - keywords should not be duplicated
 * 
 * Book citation: "Do NOT repeat keywords from title or subtitle in the keyword field"
 */
export function checkKeywordDuplication(
  keywordField: string,
  iosTitle: string,
  iosSubtitle: string
): PolicyViolation[] {
  const violations: PolicyViolation[] = [];
  const titleSubtitleTokens = extractTitleSubtitleTokens(iosTitle, iosSubtitle);
  const keywords = parseKeywords(keywordField);
  
  for (const keyword of keywords) {
    const normalized = normalizeKeyword(keyword);
    const keywordWords = normalized.split(' ');
    
    for (const word of keywordWords) {
      if (word.length > 2 && titleSubtitleTokens.has(word)) {
        violations.push({
          field: 'iOS Keyword Field',
          violation: `Keyword "${keyword}" duplicates word "${word}" from title/subtitle`,
          detectedPhrase: word,
          rule: 'iOS keyword field should not repeat words from title or subtitle',
          suggestedFix: `Remove "${keyword}" from keyword field - it's already indexed via title/subtitle`,
        });
        break; // Only report once per keyword
      }
    }
  }
  
  return violations;
}

/**
 * Check for duplicate tokens within keyword field
 */
export function checkKeywordFieldDuplicates(keywordField: string): PolicyViolation[] {
  const violations: PolicyViolation[] = [];
  const keywords = parseKeywords(keywordField);
  const seen = new Set<string>();
  
  for (const keyword of keywords) {
    const normalized = normalizeKeyword(keyword);
    if (seen.has(normalized)) {
      violations.push({
        field: 'iOS Keyword Field',
        violation: `Duplicate keyword: "${keyword}"`,
        detectedPhrase: keyword,
        rule: 'iOS keyword field should not contain duplicate tokens',
        suggestedFix: `Remove duplicate "${keyword}" to save characters`,
      });
    }
    seen.add(normalized);
  }
  
  return violations;
}

// ============================================================================
// Complete Candidate Validation
// ============================================================================

/**
 * Validate a complete metadata candidate
 */
export function validateCandidate(
  candidate: MetadataCandidate,
  iosTitle: string = candidate.ios_title,
  iosSubtitle: string = candidate.ios_subtitle
): CandidateValidation {
  const fieldValidations: FieldValidation[] = [
    validateIosTitle(candidate.ios_title),
    validateIosSubtitle(candidate.ios_subtitle),
    validateIosKeywordField(candidate.ios_keyword_field),
    validateGpTitle(candidate.gp_title),
    validateGpShort(candidate.gp_short),
    validateGpLong(candidate.gp_long_preview),
  ];
  
  const policyViolations: PolicyViolation[] = [
    ...checkBannedPhrases(candidate.gp_title),
    ...checkBannedPhrases(candidate.gp_short),
    ...checkKeywordDuplication(candidate.ios_keyword_field, iosTitle, iosSubtitle),
    ...checkKeywordFieldDuplicates(candidate.ios_keyword_field),
  ];
  
  const isValid = fieldValidations.every(v => v.isValid) && policyViolations.length === 0;
  
  // Generate warnings
  const warnings: string[] = [];
  
  // Character limit warnings
  fieldValidations.forEach(v => {
    if (!v.isValid) {
      warnings.push(`Candidate ${candidate.id} — ${v.message} — ${v.suggestedFix}`);
    } else if (v.currentValue > v.maxAllowed * 0.9) {
      warnings.push(`Candidate ${candidate.id} — ${v.field} at ${Math.round(v.currentValue / v.maxAllowed * 100)}% capacity — consider shortening`);
    }
  });
  
  // Policy violation warnings
  policyViolations.forEach(pv => {
    warnings.push(`Candidate ${candidate.id} — ${pv.violation} — ${pv.suggestedFix}`);
  });
  
  return {
    candidateId: candidate.id,
    isValid,
    fieldValidations,
    policyViolations,
    warnings,
  };
}

// ============================================================================
// Auto-Fix Functions
// ============================================================================

/**
 * Attempt to auto-fix trivial issues in a candidate
 * Returns the fixed candidate and a list of changes made
 */
export function autoFixCandidate(
  candidate: MetadataCandidate
): { candidate: MetadataCandidate; changes: string[] } {
  const changes: string[] = [];
  const fixed = { ...candidate };
  
  // Fix: Trim whitespace
  if (fixed.ios_title !== fixed.ios_title.trim()) {
    fixed.ios_title = fixed.ios_title.trim();
    changes.push('Trimmed whitespace from iOS title');
  }
  if (fixed.ios_subtitle !== fixed.ios_subtitle.trim()) {
    fixed.ios_subtitle = fixed.ios_subtitle.trim();
    changes.push('Trimmed whitespace from iOS subtitle');
  }
  if (fixed.gp_title !== fixed.gp_title.trim()) {
    fixed.gp_title = fixed.gp_title.trim();
    changes.push('Trimmed whitespace from GP title');
  }
  if (fixed.gp_short !== fixed.gp_short.trim()) {
    fixed.gp_short = fixed.gp_short.trim();
    changes.push('Trimmed whitespace from GP short description');
  }
  
  // Fix: Shorten iOS title if slightly over
  if (fixed.ios_title.length > IOS_LIMITS.TITLE && fixed.ios_title.length <= IOS_LIMITS.TITLE + 5) {
    // Try removing trailing punctuation or common words
    let shortened = fixed.ios_title.replace(/[.!?:;,]+$/, '').trim();
    if (shortened.length <= IOS_LIMITS.TITLE) {
      fixed.ios_title = shortened;
      changes.push('Removed trailing punctuation from iOS title');
    } else {
      // Try removing common suffix words
      shortened = shortened.replace(/\s+(the|a|an|game|app)$/i, '').trim();
      if (shortened.length <= IOS_LIMITS.TITLE) {
        fixed.ios_title = shortened;
        changes.push('Removed common suffix word from iOS title');
      }
    }
  }
  
  // Fix: Shorten iOS subtitle if slightly over
  if (fixed.ios_subtitle.length > IOS_LIMITS.SUBTITLE && fixed.ios_subtitle.length <= IOS_LIMITS.SUBTITLE + 5) {
    let shortened = fixed.ios_subtitle.replace(/[.!?:;,]+$/, '').trim();
    if (shortened.length <= IOS_LIMITS.SUBTITLE) {
      fixed.ios_subtitle = shortened;
      changes.push('Removed trailing punctuation from iOS subtitle');
    }
  }
  
  // Fix: Shorten GP title if slightly over
  if (fixed.gp_title.length > GP_LIMITS.TITLE && fixed.gp_title.length <= GP_LIMITS.TITLE + 5) {
    let shortened = fixed.gp_title.replace(/[.!?:;,]+$/, '').trim();
    if (shortened.length <= GP_LIMITS.TITLE) {
      fixed.gp_title = shortened;
      changes.push('Removed trailing punctuation from GP title');
    }
  }
  
  // Fix: Remove spaces after commas in keyword field
  if (fixed.ios_keyword_field.includes(', ')) {
    fixed.ios_keyword_field = fixed.ios_keyword_field.replace(/, +/g, ',');
    changes.push('Removed spaces after commas in iOS keyword field');
  }
  
  // Update character counts
  fixed.ios_title_chars = fixed.ios_title.length;
  fixed.ios_subtitle_chars = fixed.ios_subtitle.length;
  fixed.ios_keyword_field_chars = fixed.ios_keyword_field.length;
  fixed.gp_title_chars = fixed.gp_title.length;
  fixed.gp_short_chars = fixed.gp_short.length;
  
  if (changes.length > 0) {
    fixed.wasAutoFixed = true;
    fixed.autoFixChanges = changes;
  }
  
  return { candidate: fixed, changes };
}

// ============================================================================
// Input Validation
// ============================================================================

/**
 * Validate form input before processing
 */
export function validateFormInput(input: Record<string, unknown>): { 
  isValid: boolean; 
  errors: string[] 
} {
  const errors: string[] = [];
  
  // Required fields
  const requiredFields = ['gameName', 'locale', 'keywordList', 'businessGoal'];
  for (const field of requiredFields) {
    if (!input[field] || (typeof input[field] === 'string' && !input[field].toString().trim())) {
      errors.push(`${field} is required`);
    }
  }
  
  // At least one current metadata field should be provided
  const metadataFields = [
    'currentIosTitle', 
    'currentIosSubtitle', 
    'currentGpTitle', 
    'currentGpShort', 
    'currentGpLong'
  ];
  const hasAnyMetadata = metadataFields.some(f => 
    input[f] && typeof input[f] === 'string' && input[f].toString().trim()
  );
  
  if (!hasAnyMetadata) {
    errors.push('At least one current metadata field (iOS or Google Play) is required');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}
