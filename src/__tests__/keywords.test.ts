/**
 * ASO Metadata Generator - Keyword Processing Tests
 * 
 * Unit tests for the keyword normalization, deduplication, and
 * optimization algorithms.
 */

import {
  normalizeKeyword,
  parseKeywords,
  simpleStem,
  canonicalizeToken,
  isStopWord,
  extractTitleSubtitleTokens,
  shouldExcludeFromKeywordField,
  deduplicateTokens,
  greedyKeywordSelection,
  formatKeywordField,
  processKeywords,
  tierKeywords,
  calculateCoveredKeywords,
  calculateConfidence,
} from '../lib/keywords';

describe('Keyword Normalization', () => {
  describe('normalizeKeyword', () => {
    it('should lowercase and trim whitespace', () => {
      expect(normalizeKeyword('  Strategy Game  ')).toBe('strategy game');
      expect(normalizeKeyword('BATTLE ROYALE')).toBe('battle royale');
    });

    it('should remove leading/trailing punctuation', () => {
      expect(normalizeKeyword('...strategy...')).toBe('strategy');
      expect(normalizeKeyword('!!game!!')).toBe('game');
      expect(normalizeKeyword('"rpg"')).toBe('rpg');
    });

    it('should normalize unicode (NFKC)', () => {
      // Full-width characters to ASCII
      expect(normalizeKeyword('ｇａｍｅ')).toBe('game');
    });

    it('should handle empty input', () => {
      expect(normalizeKeyword('')).toBe('');
      expect(normalizeKeyword('   ')).toBe('');
    });
  });

  describe('parseKeywords', () => {
    it('should split comma-separated keywords', () => {
      expect(parseKeywords('strategy, game, battle')).toEqual(['strategy', 'game', 'battle']);
    });

    it('should filter empty tokens', () => {
      expect(parseKeywords('strategy,,game,,')).toEqual(['strategy', 'game']);
    });

    it('should handle various input types', () => {
      expect(parseKeywords('')).toEqual([]);
      expect(parseKeywords(null as unknown as string)).toEqual([]);
      expect(parseKeywords(undefined as unknown as string)).toEqual([]);
    });
  });
});

describe('Token Canonicalization', () => {
  describe('simpleStem', () => {
    it('should remove trailing s for plurals', () => {
      expect(simpleStem('games')).toBe('game');
      expect(simpleStem('battles')).toBe('battle');
      expect(simpleStem('strategies')).toBe('strategy');
    });

    it('should handle -es plurals', () => {
      expect(simpleStem('matches')).toBe('match');
      expect(simpleStem('boxes')).toBe('box');
    });

    it('should handle -ies plurals', () => {
      expect(simpleStem('zombies')).toBe('zombie');
      expect(simpleStem('armies')).toBe('army');
    });

    it('should not stem words that naturally end in s', () => {
      expect(simpleStem('boss')).toBe('boss');
      expect(simpleStem('chess')).toBe('chess');
      expect(simpleStem('business')).toBe('business');
    });

    it('should handle short words', () => {
      expect(simpleStem('us')).toBe('us');
      expect(simpleStem('is')).toBe('is');
    });
  });

  describe('canonicalizeToken', () => {
    it('should resolve synonyms to canonical form', () => {
      expect(canonicalizeToken('player vs player')).toBe('pvp');
      expect(canonicalizeToken('multi-player')).toBe('multiplayer');
      expect(canonicalizeToken('role playing game')).toBe('rpg');
    });

    it('should apply stemming to multi-word tokens', () => {
      const result = canonicalizeToken('epic battles');
      expect(result).toBe('epic battle');
    });
  });

  describe('isStopWord', () => {
    it('should identify stop words', () => {
      expect(isStopWord('the')).toBe(true);
      expect(isStopWord('and')).toBe(true);
      expect(isStopWord('for')).toBe(true);
      expect(isStopWord('a')).toBe(true);
    });

    it('should not flag regular words as stop words', () => {
      expect(isStopWord('game')).toBe(false);
      expect(isStopWord('battle')).toBe(false);
      expect(isStopWord('strategy')).toBe(false);
    });
  });
});

describe('Source Exclusion', () => {
  describe('extractTitleSubtitleTokens', () => {
    it('should extract tokens from title and subtitle', () => {
      const tokens = extractTitleSubtitleTokens('Star Squad', 'Epic Space Battle');
      expect(tokens.has('star')).toBe(true);
      expect(tokens.has('squad')).toBe(true);
      expect(tokens.has('epic')).toBe(true);
      expect(tokens.has('space')).toBe(true);
      expect(tokens.has('battle')).toBe(true);
    });

    it('should split on punctuation', () => {
      const tokens = extractTitleSubtitleTokens('Star-Squad: The Game', '');
      expect(tokens.has('star')).toBe(true);
      expect(tokens.has('squad')).toBe(true);
      expect(tokens.has('the')).toBe(true);
      expect(tokens.has('game')).toBe(true);
    });
  });

  describe('shouldExcludeFromKeywordField', () => {
    it('should exclude exact matches', () => {
      const tokens = new Set(['star', 'squad', 'game']);
      expect(shouldExcludeFromKeywordField('star', tokens)).toBe(true);
      expect(shouldExcludeFromKeywordField('squad', tokens)).toBe(true);
    });

    it('should exclude keywords containing title tokens', () => {
      const tokens = new Set(['star', 'squad']);
      expect(shouldExcludeFromKeywordField('star wars', tokens)).toBe(true);
      expect(shouldExcludeFromKeywordField('squad game', tokens)).toBe(true);
    });

    it('should not exclude unrelated keywords', () => {
      const tokens = new Set(['star', 'squad']);
      expect(shouldExcludeFromKeywordField('battle royale', tokens)).toBe(false);
      expect(shouldExcludeFromKeywordField('rpg', tokens)).toBe(false);
    });
  });
});

describe('Deduplication', () => {
  describe('deduplicateTokens', () => {
    it('should remove exact duplicates', () => {
      const input = [
        { token: 'game', priority: 0 },
        { token: 'game', priority: 1 },
        { token: 'battle', priority: 2 },
      ];
      const result = deduplicateTokens(input);
      expect(result.length).toBe(2);
      expect(result.find(t => t.token === 'game')?.priority).toBe(0);
    });

    it('should keep singular over plural', () => {
      const input = [
        { token: 'games', priority: 0 },
        { token: 'game', priority: 1 },
        { token: 'battle', priority: 2 },
      ];
      const result = deduplicateTokens(input);
      expect(result.find(t => t.token === 'game' || t.token === 'games')?.token).toBe('game');
    });

    it('should prefer higher priority when same stem', () => {
      const input = [
        { token: 'strategies', priority: 0 },
        { token: 'strategy', priority: 1 },
      ];
      const result = deduplicateTokens(input);
      // Should keep 'strategy' because it's shorter (singular)
      expect(result.find(t => t.token === 'strategy')).toBeTruthy();
    });
  });
});

describe('Combinability Compression', () => {
  describe('greedyKeywordSelection', () => {
    it('should select keywords within character limit', () => {
      const keywords = [
        { token: 'strategy game', priority: 0 },
        { token: 'battle royale', priority: 1 },
        { token: 'rpg', priority: 2 },
        { token: 'action', priority: 3 },
      ];
      const result = greedyKeywordSelection(keywords, 30);
      const totalChars = result.join(',').length;
      expect(totalChars).toBeLessThanOrEqual(30);
    });

    it('should prioritize by priority order', () => {
      const keywords = [
        { token: 'a', priority: 2 },
        { token: 'b', priority: 0 },
        { token: 'c', priority: 1 },
      ];
      const result = greedyKeywordSelection(keywords, 100);
      expect(result[0]).toBe('b');
    });

    it('should avoid word overlap for single-word tokens', () => {
      const keywords = [
        { token: 'battle royale', priority: 0 },
        { token: 'battle', priority: 1 },
        { token: 'game', priority: 2 },
      ];
      const result = greedyKeywordSelection(keywords, 100);
      expect(result).toContain('battle royale');
      expect(result).not.toContain('battle');
    });
  });

  describe('formatKeywordField', () => {
    it('should join with commas without spaces', () => {
      expect(formatKeywordField(['game', 'battle', 'rpg'])).toBe('game,battle,rpg');
    });

    it('should handle empty array', () => {
      expect(formatKeywordField([])).toBe('');
    });
  });
});

describe('Complete Processing Pipeline', () => {
  describe('processKeywords', () => {
    it('should process keywords end-to-end', () => {
      const result = processKeywords(
        'strategy, game, battle, rpg, action, multiplayer, pvp, online',
        'Star Squad',
        'Epic Battle Game'
      );

      // Should have a formatted field
      expect(result.formattedField.length).toBeGreaterThan(0);
      
      // Should be under 100 chars
      expect(result.charCount).toBeLessThanOrEqual(100);
      
      // Should exclude title/subtitle keywords
      expect(result.excludedFromTitle).toContain('battle');
      expect(result.excludedFromTitle).toContain('game');
      
      // Keywords from title should not be in final field
      expect(result.formattedField).not.toContain('battle');
      expect(result.formattedField).not.toContain('game');
    });

    it('should remove stop words', () => {
      const result = processKeywords(
        'the, game, and, battle, for',
        'Test App',
        'Test Subtitle'
      );
      expect(result.removedStopWords).toContain('the');
      expect(result.removedStopWords).toContain('and');
      expect(result.removedStopWords).toContain('for');
    });

    it('should handle empty input', () => {
      const result = processKeywords('', 'Title', 'Subtitle');
      expect(result.finalKeywords).toEqual([]);
      expect(result.formattedField).toBe('');
    });
  });
});

describe('Keyword Tiering', () => {
  describe('tierKeywords', () => {
    it('should separate keywords into tiers', () => {
      const input = 'a,b,c,d,e,f,g,h,i,j,k,l';
      const result = tierKeywords(input);
      
      expect(result.tier1).toEqual(['a', 'b', 'c']);
      expect(result.tier2).toEqual(['d', 'e', 'f', 'g', 'h', 'i', 'j']);
      expect(result.tier3).toEqual(['k', 'l']);
    });

    it('should handle fewer than 10 keywords', () => {
      const result = tierKeywords('a,b');
      expect(result.tier1).toEqual(['a', 'b']);
      expect(result.tier2).toEqual([]);
      expect(result.tier3).toEqual([]);
    });
  });
});

describe('Coverage Analysis', () => {
  describe('calculateCoveredKeywords', () => {
    it('should find keywords present in metadata', () => {
      const covered = calculateCoveredKeywords(
        ['strategy', 'battle', 'rpg', 'action'],
        'Star Squad: Strategy',
        'Epic Battle Game',
        'rpg,adventure,multiplayer',
        'Star Squad: Strategy',
        'Epic strategy battle game',
        'Long description with strategy and battle keywords'
      );
      
      expect(covered).toContain('strategy');
      expect(covered).toContain('battle');
      expect(covered).toContain('rpg');
      expect(covered).not.toContain('action');
    });
  });

  describe('calculateConfidence', () => {
    it('should give high confidence for Tier 1 keywords in title', () => {
      const tiered = {
        tier1: ['strategy', 'battle', 'game'],
        tier2: ['rpg', 'action'],
        tier3: ['online'],
      };
      
      const confidence = calculateConfidence(
        tiered,
        'Epic Strategy Battle',
        'Best Game Ever'
      );
      
      expect(confidence).toBeGreaterThan(0.5);
    });

    it('should give lower confidence when Tier 1 keywords are missing', () => {
      const tiered = {
        tier1: ['strategy', 'battle', 'game'],
        tier2: ['rpg', 'action'],
        tier3: ['online'],
      };
      
      const confidence = calculateConfidence(
        tiered,
        'Star Squad',
        'Fun App'
      );
      
      expect(confidence).toBeLessThan(0.5);
    });
  });
});

describe('Character Counting', () => {
  it('should correctly count iOS keyword field characters', () => {
    const result = processKeywords(
      'strategy,game,battle,rpg,action,multiplayer,pvp,online,adventure,quest',
      'Test',
      'Subtitle'
    );
    
    // Verify character count matches actual string length
    expect(result.charCount).toBe(result.formattedField.length);
  });

  it('should respect 100 character limit', () => {
    // Create a long keyword list that exceeds 100 chars
    const longKeywords = Array(20).fill(0).map((_, i) => `keyword${i}`).join(',');
    const result = processKeywords(longKeywords, 'Title', 'Subtitle');
    
    expect(result.charCount).toBeLessThanOrEqual(100);
  });
});
