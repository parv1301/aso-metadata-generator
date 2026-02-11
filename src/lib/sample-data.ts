/**
 * Sample data for testing the ASO Metadata Generator
 * 
 * Example: "Star Squad" - A fictional mobile strategy game
 */

import { MetadataFormInput } from './types';

export const SAMPLE_INPUT: MetadataFormInput = {
  gameName: 'Star Squad',
  locale: 'en-US',
  currentIosTitle: 'Star Squad',
  currentIosSubtitle: 'Space Battle Game',
  currentGpTitle: 'Star Squad',
  currentGpShort: 'Epic space battles await!',
  currentGpLong: `Star Squad is the ultimate space strategy game! Build your fleet, recruit legendary commanders, and conquer the galaxy.

Features:
- Build and upgrade your space station
- Command powerful starships
- Form alliances with players worldwide
- Compete in PvP battles

Join millions of players in epic space warfare!`,
  keywordList: 'strategy game, space battle, pvp, multiplayer, sci-fi, commander, fleet, galaxy, starship, online game',
  iosKeywordBank: 'strategy,space,battle,pvp,multiplayer,sci-fi,commander,fleet,galaxy,starship,online,free,war,conquest,empire,alien',
  businessGoal: 'increase_impressions',
  autoFix: true,
};

/**
 * Expected output example for documentation
 */
export const SAMPLE_OUTPUT = {
  candidates: [
    {
      id: 'A' as const,
      ios_title: 'Star Squad: Strategy War',
      ios_title_chars: 23,
      ios_subtitle: 'PvP Space Fleet Battles',
      ios_subtitle_chars: 23,
      ios_keyword_field: 'multiplayer,sci-fi,commander,galaxy,starship,online,free,conquest,empire,alien',
      ios_keyword_field_chars: 79,
      gp_title: 'Star Squad: Strategy War',
      gp_title_chars: 23,
      gp_short: 'Build your fleet, command starships, and conquer the galaxy in epic PvP battles!',
      gp_short_chars: 80,
      gp_long_preview: `Star Squad is the ultimate space strategy game where you build your fleet and command legendary starships!

Join millions of commanders in epic galaxy conquest.

[3-LINE-PREVIEW-END]

Features:
• Build and upgrade your space station
• Command a fleet of powerful starships  
• Form alliances with players worldwide
• Compete in real-time PvP battles
• Conquer alien worlds

Why You'll Love Star Squad:
Star Squad combines deep strategy game mechanics with stunning sci-fi visuals.`,
      covered_keywords: ['strategy game', 'pvp', 'multiplayer', 'sci-fi', 'commander', 'fleet', 'galaxy', 'starship'],
      estimated_coverage_lift: 'Expected +12% impressions on targeted long-tail; strong keyword placement detected.',
      confidence: 0.85,
      risk: 'None - all content is policy-compliant',
    },
  ],
  validation_warnings: [],
  processing_stats: {
    keywordsProcessed: 10,
    keywordsExcluded: 6,
    generationTimeMs: 3200,
  },
};
