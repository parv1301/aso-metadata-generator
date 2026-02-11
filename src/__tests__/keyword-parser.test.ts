import { parseKeywordData, isStructuredKeywordData } from '../lib/keyword-parser';

describe('Keyword Parser', () => {
  describe('isStructuredKeywordData', () => {
    it('should detect AppTweak format with headers', () => {
      const input = `Platform\tKeyword\tVolume\tRank
App Store\tstar wars\t60\t1
App Store\tgalaxy of heroes\t27\t1`;
      expect(isStructuredKeywordData(input)).toBe(true);
    });

    it('should detect tab-separated data without explicit headers', () => {
      const input = `App Store\tstar wars\t60\t1
App Store\tgalaxy of heroes\t27\t1`;
      expect(isStructuredKeywordData(input)).toBe(false); // No headers
    });

    it('should return false for simple comma-separated list', () => {
      const input = 'star wars, galaxy of heroes, rpg games';
      expect(isStructuredKeywordData(input)).toBe(false);
    });

    it('should return false for empty input', () => {
      expect(isStructuredKeywordData('')).toBe(false);
    });
  });

  describe('parseKeywordData - AppTweak format', () => {
    const sampleAppTweakData = `Platform\tKeyword\tVolume\tRank\tKeyword priority\tRelevancy Score\tBrand\tDifficulty
App Store\tstar wars\t60\t1\t\t89\tTRUE\t6
App Store\tswgoh\t37\t1\t\t96\tTRUE\t5
App Store\tgalaxy of heroes\t27\t1\tP0\t94\tTRUE\t7
App Store\tstrategy rpg\t24\t8\tP0\t66\tFALSE\t13
App Store\theroes\t43\t2\tP0\t63\tFALSE\t17
App Store\tturn based games\t35\t7\tP0\t67\tFALSE\t17
App Store\trpg\t60\t65\t\t37\tFALSE\t17
App Store\tspace rpg\t5\t35\t\t81\tFALSE\t1
App Store\taction rpg\t34\tUnranked\t\t53\tFALSE\t7`;

    it('should parse AppTweak data correctly', () => {
      const result = parseKeywordData(sampleAppTweakData);
      
      expect(result.keywords.length).toBe(9);
      expect(result.stats.total).toBe(9);
      expect(result.stats.ranked).toBe(8); // One is Unranked
      expect(result.stats.unranked).toBe(1);
    });

    it('should prioritize by explicit priority (P0 first)', () => {
      const result = parseKeywordData(sampleAppTweakData);
      
      // P0 keywords should come first
      const firstFour = result.keywords.slice(0, 4).map(k => k.keyword);
      expect(firstFour).toContain('galaxy of heroes'); // P0, rank 1
      expect(firstFour).toContain('heroes'); // P0, rank 2
      expect(firstFour).toContain('turn based games'); // P0, rank 7
      expect(firstFour).toContain('strategy rpg'); // P0, rank 8
    });

    it('should generate prioritized list', () => {
      const result = parseKeywordData(sampleAppTweakData);
      
      expect(result.prioritizedList).toBeDefined();
      expect(result.prioritizedList.length).toBeGreaterThan(0);
      expect(result.prioritizedList).toContain('galaxy of heroes');
    });

    it('should generate iOS keyword bank', () => {
      const result = parseKeywordData(sampleAppTweakData);
      
      expect(result.iosKeywordBank).toBeDefined();
      expect(result.iosKeywordBank).toContain('star');
      expect(result.iosKeywordBank).toContain('wars');
      expect(result.iosKeywordBank).toContain('galaxy');
    });

    it('should handle Unranked keywords', () => {
      const result = parseKeywordData(sampleAppTweakData);
      
      const unrankedKw = result.keywords.find(k => k.keyword === 'action rpg');
      expect(unrankedKw).toBeDefined();
      expect(unrankedKw?.rank).toBeNull();
    });
  });

  describe('parseKeywordData - real AppTweak export', () => {
    const realAppTweakSample = `Platform\tKeyword\tVolume\tRank\tKeyword priority\tRelevancy Score\tBrand\tDifficulty\tChance\tKEI\tResults\tRank Status\tGrowth (Yesterday)\tMonthly Downloads\tMaximum Reach\tConversion Rate
App Store\tstar wars\t60\t1\t\t89\tTRUE\t6\t100\t100\t168\tranked\t0\t0\t46112\t0
App Store\tswgoh\t37\t1\t\t96\tTRUE\t5\t100\t85\t197\tranked\t0\t509\t1409\t36.12
App Store\tgalaxy of heroes\t27\t1\t\t94\tTRUE\t7\t98\t66\t201\tranked\t0\t111\t307\t36.16
App Store\tstar wars games\t41\t1\t\t97\tTRUE\t21\t100\t91\t207\tranked\t0\t0\t2580\t0
App Store\tsquad rpg\t5\t1\t\t62\tFALSE\t6\t60\t18\t217\testimated\tundefined\t0\t0\t0
App Store\tstarwars\t44\t1\t\t95\tTRUE\t6\t100\t94\t162\tranked\t0\t0\t4092\t0
App Store\tdc strategy\t5\tUnranked\t\t83\tFALSE\t1\t65\t20\t69\tunknown\tundefined\t0\t0\t0`;

    it('should parse full AppTweak export', () => {
      const result = parseKeywordData(realAppTweakSample);
      
      expect(result.keywords.length).toBe(7);
      
      // Check volume is parsed correctly
      const starWars = result.keywords.find(k => k.keyword === 'star wars');
      expect(starWars?.volume).toBe(60);
      expect(starWars?.rank).toBe(1);
    });

    it('should handle scientific notation in difficulty', () => {
      const dataWithSciNotation = `Platform\tKeyword\tVolume\tRank\tKeyword priority\tRelevancy Score\tBrand\tDifficulty
App Store\ttest keyword\t5\t1\t\t97\tFALSE\t7.00E+00`;
      
      const result = parseKeywordData(dataWithSciNotation);
      expect(result.keywords[0].difficulty).toBe(7);
    });
  });

  describe('parseKeywordData - simple format', () => {
    it('should parse comma-separated keywords', () => {
      const input = 'star wars, galaxy of heroes, rpg games, strategy';
      const result = parseKeywordData(input);
      
      expect(result.keywords.length).toBe(4);
      expect(result.keywords[0].keyword).toBe('star wars');
    });

    it('should parse newline-separated keywords', () => {
      const input = `star wars
galaxy of heroes
rpg games`;
      const result = parseKeywordData(input);
      
      expect(result.keywords.length).toBe(3);
    });

    it('should handle mixed comma and newline', () => {
      const input = `star wars, galaxy of heroes
rpg games, strategy`;
      const result = parseKeywordData(input);
      
      expect(result.keywords.length).toBe(4);
    });
  });

  describe('parseKeywordData - deduplication', () => {
    it('should deduplicate keywords case-insensitively', () => {
      const input = `Platform\tKeyword\tVolume\tRank
App Store\tStar Wars\t60\t1
App Store\tstar wars\t55\t2
App Store\tSTAR WARS\t50\t3`;
      
      const result = parseKeywordData(input);
      expect(result.keywords.length).toBe(1);
      // Should keep the one with better rank
      expect(result.keywords[0].rank).toBe(1);
    });

    it('should keep higher volume when ranks are equal', () => {
      const input = `Platform\tKeyword\tVolume\tRank
App Store\tstar wars\t60\t1
App Store\tStar Wars\t80\t1`;
      
      const result = parseKeywordData(input);
      expect(result.keywords.length).toBe(1);
      expect(result.keywords[0].volume).toBe(80);
    });
  });

  describe('parseKeywordData - edge cases', () => {
    it('should handle empty input', () => {
      const result = parseKeywordData('');
      expect(result.keywords).toEqual([]);
      expect(result.stats.total).toBe(0);
    });

    it('should handle null/undefined input', () => {
      // @ts-expect-error testing invalid input
      const result = parseKeywordData(null);
      expect(result.keywords).toEqual([]);
    });

    it('should filter out header-like rows', () => {
      const input = `Platform\tKeyword\tVolume\tRank
Platform\tKeyword\tVolume\tRank
App Store\tstar wars\t60\t1`;
      
      const result = parseKeywordData(input);
      expect(result.keywords.length).toBe(1);
      expect(result.keywords[0].keyword).toBe('star wars');
    });

    it('should handle rows with missing columns', () => {
      const input = `Platform\tKeyword\tVolume\tRank
App Store\tstar wars\t60`;
      
      const result = parseKeywordData(input);
      expect(result.keywords.length).toBe(1);
      expect(result.keywords[0].rank).toBeNull();
    });
  });

  describe('iOS keyword bank generation', () => {
    it('should extract individual words from keywords', () => {
      const input = 'star wars games, galaxy of heroes';
      const result = parseKeywordData(input);
      
      expect(result.iosKeywordBank).toContain('star');
      expect(result.iosKeywordBank).toContain('wars');
      expect(result.iosKeywordBank).toContain('games');
      expect(result.iosKeywordBank).toContain('galaxy');
      expect(result.iosKeywordBank).toContain('heroes');
    });

    it('should filter out stop words from individual tokens', () => {
      const input = 'game of the year, best in class';
      const result = parseKeywordData(input);
      
      // Full phrases may be included, but individual stop words should not be standalone tokens
      const tokens = result.iosKeywordBank.split(',');
      const standaloneStopWords = tokens.filter(t => ['of', 'the', 'in', 'a', 'an'].includes(t.trim()));
      expect(standaloneStopWords.length).toBe(0);
      
      // Core words should be present
      expect(result.iosKeywordBank).toContain('game');
      expect(result.iosKeywordBank).toContain('year');
      expect(result.iosKeywordBank).toContain('best');
      expect(result.iosKeywordBank).toContain('class');
    });

    it('should filter out very short words', () => {
      const input = 'a b c game, to be or';
      const result = parseKeywordData(input);
      
      expect(result.iosKeywordBank).toContain('game');
      expect(result.iosKeywordBank).not.toMatch(/^[ab],/);
    });
  });
});
