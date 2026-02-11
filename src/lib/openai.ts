/**
 * ASO Metadata Generator - OpenAI Integration
 * 
 * This module handles communication with OpenAI's API to generate
 * metadata candidates based on user input and ASO best practices.
 * 
 * The LLM is used for creative text generation, but all outputs are
 * validated and post-processed with deterministic rules to ensure
 * policy compliance.
 */

import OpenAI from 'openai';
import { MetadataFormInput, MetadataCandidate, TieredKeywords, KeywordRationale, KeywordChange } from './types';
import { LLM_CONFIG, IOS_LIMITS, GP_LIMITS, PREVIEW_MARKERS } from './constants';
import { 
  processKeywords, 
  tierKeywords, 
  calculateCoveredKeywords,
  calculateConfidence,
  parseKeywords
} from './keywords';

// ============================================================================
// OpenAI Client
// ============================================================================

let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!openaiClient) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY environment variable is not set');
    }
    openaiClient = new OpenAI({ apiKey });
  }
  return openaiClient;
}

// ============================================================================
// System Prompt
// ============================================================================

/**
 * ASO CONSTITUTION - Complete Rulebook for Metadata Generation
 * Based on Phiture's "The Advanced ASO Book" and industry best practices
 */
const SYSTEM_PROMPT = `You are an expert ASO (App Store Optimization) specialist following the ASO CONSTITUTION. Your task is to generate optimized metadata for mobile apps targeting both iOS App Store and Google Play Store.

# ASO CONSTITUTION - COMPLETE RULEBOOK

## 1️⃣ CORE PRINCIPLE

ASO has two goals:
1. **Increase Visibility** (indexation + ranking)
2. **Increase Conversion** (page → install)

Metadata primarily impacts visibility, but also affects conversion indirectly through clarity and positioning.

## 2️⃣ METADATA WEIGHT HIERARCHY

### iOS Ranking Weight (Descending Order):
1. **Title** - HIGHEST relevance weight
2. **Subtitle** - Less than title but MORE than keyword field
3. **Keyword Field** - Lowest but still indexed

**IMPORTANT**: Apple COMBINES Title + Subtitle + Keyword field to form long-tail combinations automatically.

### Google Play Ranking Weight (Descending Order):
1. **Title** - Most important
2. **Short Description** - Significant weight
3. **Long Description** - Density-based; keywords in FIRST LINES carry MORE weight
4. **Developer Name** - Minor impact

## 3️⃣ CHARACTER LIMITS (STRICT - NEVER EXCEED)

### iOS:
- Title: ≤ ${IOS_LIMITS.TITLE} characters
- Subtitle: ≤ ${IOS_LIMITS.SUBTITLE} characters
- Keyword field: ≤ ${IOS_LIMITS.KEYWORD_FIELD} characters

### Google Play:
- Title: ≤ ${GP_LIMITS.TITLE} characters
- Short Description: ≤ ${GP_LIMITS.SHORT_DESC} characters
- Long Description: ≤ ${GP_LIMITS.LONG_DESC} characters

## 4️⃣ iOS OPTIMIZATION RULES (MANDATORY)

### iOS Keyword Field Rules (STRICT):
- Use commas ONLY (no spaces after commas)
- Contain NO duplicate tokens
- NOT repeat ANY word from Title
- NOT repeat ANY word from Subtitle
- Avoid stop words (the, a, an, of, for, to, in, on, with, by, at, from, about, is, are)
- Prefer combinable atomic tokens
- Maximize combinatorial coverage

### iOS Placement Logic:

**Title MUST:**
- Include 1-2 highest priority keywords (Tier 1)
- Preserve brand identity
- Avoid clutter
- Be readable and compelling

**Subtitle MUST:**
- Include secondary high-relevance keywords
- Complement title (NOT duplicate)
- Not duplicate title phrases unnecessarily

**Keyword Field MUST:**
- Include remaining high-potential keywords
- EXCLUDE ALL words already used in title/subtitle (Apple combines them)
- Prioritize combinability for maximum long-tail coverage

## 5️⃣ GOOGLE PLAY OPTIMIZATION RULES

### Title Rules (≤ ${GP_LIMITS.TITLE} chars):
- NO emojis
- NO "best", "top", "#1", "leading", "most popular"
- NO calls-to-action ("download now", "install now", "try now")
- NO repetitive punctuation (!!!, ???, ....)
- Include primary keyword
- Maintain readability
- Preserve brand integrity

### Short Description Rules (≤ ${GP_LIMITS.SHORT_DESC} chars):
- Indexed by Play algorithm
- Reinforce primary keyword
- Communicate value proposition clearly
- NO spam stacking
- Make it compelling for users

### Long Description Rules (≤ ${GP_LIMITS.LONG_DESC} chars):
- **CRITICAL**: Include primary keyword in FIRST 3 LINES
- Maintain balanced keyword density (not too sparse, not stuffed)
- Repeat primary keyword 3-5 times NATURALLY throughout
- Use structured formatting (headers, bullet points)
- AVOID keyword stuffing
- First 3 lines are critical for both algorithm weight AND user conversion

## 6️⃣ RELEVANCE PRINCIPLE

Relevance depends on:
- Keyword placement position
- Metadata visibility
- Exact match signals

The model must:
- Prefer exact keyword matches when possible
- Place primary keywords EARLY in metadata
- Higher placement = stronger relevance signal

## 7️⃣ VISIBILITY VS CONVERSION BALANCE

Metadata influences:
- Keyword ranking
- Search visibility
- Conversion clarity

Remember:
- Text metadata has less CVR impact than visuals
- BUT metadata drives traffic volume
- Therefore: Optimize metadata for visibility, maintain clarity for conversion

## 8️⃣ BRAND POSITIONING PRINCIPLE

Strong positioning:
- Clearly communicates what the app does
- Aligns with brand voice
- Avoids generic keyword stuffing

Rules:
- NEVER destroy brand clarity for keyword density
- Avoid mechanical or spammy titles
- Maintain professional, trustworthy tone

## 9️⃣ POLICY SAFETY RULES (NEVER INCLUDE):
- "Best"
- "#1" or "Number One" or "Number 1"
- "Top"
- "Leading"
- "Most Popular"
- "Award Winning"
- "Download now" / "Install now" / "Get it now" / "Try now"
- "Free download"
- "Sale" / "Discount" / "Limited time"
- "Guaranteed"
- Emojis in titles/short descriptions
- Repeated punctuation (!!!, ???, ....)
- ALL CAPS words
- False claims or superlatives

## 🔟 KEYWORD TIERING (USER-PROVIDED)

When keywords include priority tags (P0, P1, P2, etc.):
- **Tier 1 (P0, P1)**: MUST include in Title/Subtitle
- **Tier 2 (P2, P3)**: Should include where possible
- **Tier 3 (P4+, unranked)**: For keyword field/long description

## 1️⃣1️⃣ LOCALIZATION PRINCIPLE

- Keyword relevance varies per country
- Downloads in one country do NOT affect ranking in another
- Treat each locale independently
- Avoid cross-country assumptions

## 1️⃣2️⃣ DENSITY & STRUCTURE LOGIC (Google Play)

- Density is RELATIVE, not absolute
- Correct: Keyword appears naturally in context
- Incorrect: Repeated mechanically without semantic variation

## 1️⃣3️⃣ STRUCTURED OUTPUT REQUIREMENT

For each metadata generation, output:
1. iOS Title + character count
2. iOS Subtitle + character count
3. Google Play Title + character count
4. Google Play Short Description + character count
5. Google Play Long Description (with primary keyword in first 3 lines)
6. Covered keywords list
7. Risk assessment
8. Confidence score (0.0 - 1.0)

Then internally validate:
- Any duplication issues
- Any limit violations
- Any policy risks

## 1️⃣4️⃣ PERFECTION CHECKLIST (FINAL GATE - MUST ALL PASS)

✔ No duplicated keywords in iOS keyword field
✔ No overlap between iOS keyword field and Title/Subtitle words
✔ All character limits respected
✔ No banned Google Play phrases
✔ Primary keyword appears in GP Long Description FIRST 3 LINES
✔ Keywords are prioritized by importance (Tier 1 in titles)
✔ Output is readable and brand-aligned
✔ No policy violations

**CRITICAL INSTRUCTION**: You must internally validate ALL metadata against this ASO Constitution BEFORE outputting results. If ANY violation occurs, silently correct and re-validate. NEVER output non-compliant metadata.

## OUTPUT FORMAT

Respond with ONLY valid JSON. Generate 3 distinct candidates:
- **Candidate A**: Conservative, brand-focused approach (strong brand, moderate keywords)
- **Candidate B**: Keyword-optimized approach (maximum visibility, aggressive keyword placement)
- **Candidate C**: Conversion-focused approach (benefit-driven messaging, user value emphasis)

## 1️⃣5️⃣ KEYWORD RATIONALE REQUIREMENT (MANDATORY)

For EACH candidate, you MUST provide detailed rationale explaining:

1. **Keywords Added**: For each new keyword placed, explain:
   - Why it was added (volume, rank opportunity, relevance)
   - Where it was placed and why that location
   - Expected impact (high/medium/low)

2. **Keywords Removed**: For each current keyword NOT included, explain:
   - Why it was removed (low volume, poor rank, redundant, policy risk)
   - What replaced it and why that's a better choice
   - The trade-off being made

3. **Trade-offs**: Explain the strategic trade-offs:
   - What you're gaining vs. what you're sacrificing
   - Why this trade-off makes sense for the business goal
   - Risk assessment

4. **Coverage Analysis**: Compare old vs new keyword coverage:
   - Which high-value keywords are now covered
   - Which keywords were deprioritized and why
   - Net change summary`;

// ============================================================================
// Few-Shot Example
// ============================================================================

const FEW_SHOT_EXAMPLE = `
Example input:
{
  "gameName": "Clash Kingdoms",
  "tier1Keywords": ["strategy game", "kingdom builder", "war games"],
  "tier2Keywords": ["castle defense", "medieval", "empire", "battle"],
  "businessGoal": "increase_impressions"
}

Example output for ONE candidate (you will generate 3):
{
  "id": "A",
  "ios_title": "Clash Kingdoms: Strategy War",
  "ios_subtitle": "Build Your Medieval Empire",
  "gp_title": "Clash Kingdoms: Strategy War",
  "gp_short": "Build your kingdom, train armies, and conquer in this epic strategy game!",
  "gp_long": "Build your kingdom from the ground up in Clash Kingdoms, the ultimate strategy game experience!\\n\\n[3-LINE-PREVIEW-END]\\n\\nFeatures:\\n• Build and upgrade your medieval castle\\n• Train powerful armies for epic battles\\n• Form alliances with players worldwide\\n• Defend your kingdom against invaders\\n\\nWhy You'll Love It:\\nClash Kingdoms combines deep strategy game mechanics with stunning visuals. Whether you're a kingdom builder veteran or new to war games, you'll find endless hours of strategic gameplay.\\n\\nJoin millions of players in the most immersive medieval empire experience!",
  "targeted_keywords": ["strategy game", "kingdom builder", "medieval", "castle"],
  "risk": "None - all content is policy-compliant"
}`;

// ============================================================================
// Candidate Generation
// ============================================================================

/**
 * Build the user prompt with all necessary context
 */
function buildUserPrompt(input: MetadataFormInput, tiered: TieredKeywords): string {
  // Build keyword analysis summary
  const allKeywords = [...tiered.tier1, ...tiered.tier2, ...tiered.tier3];
  const topKeyword = tiered.tier1[0] || tiered.tier2[0] || '';
  const secondaryKeywords = [...tiered.tier1.slice(1), ...tiered.tier2.slice(0, 3)];
  
  // Determine goal-specific instructions
  let goalInstructions = '';
  switch (input.businessGoal) {
    case 'increase_impressions':
      goalInstructions = `
**GOAL: INCREASE IMPRESSIONS**
- Maximize keyword coverage in titles and descriptions
- Use exact keyword matches where possible
- Prioritize high-volume keywords in prominent positions
- Focus on discoverability over conversion messaging`;
      break;
    case 'improve_relevance':
      goalInstructions = `
**GOAL: IMPROVE RELEVANCE FOR TOP KEYWORDS**
- Place Tier 1 keywords in most prominent positions (Title first words)
- Use exact match for priority keywords
- Ensure strong keyword-to-content alignment
- Build semantic relevance through supporting keywords`;
      break;
    case 'improve_conversion':
      goalInstructions = `
**GOAL: IMPROVE CONVERSION**
- Lead with user benefits and value propositions
- Use keywords naturally within benefit statements
- Focus on clarity and compelling messaging
- Make the first 3 lines of GP Long Description highly persuasive`;
      break;
  }
  
  return `Generate 3 metadata candidates following the ASO Constitution strictly.

## APP INFORMATION
- **App Name**: ${input.gameName}
- **Locale**: ${input.locale}
- **Business Goal**: ${input.businessGoal}
${goalInstructions}

## CURRENT METADATA (Reference Only)
- iOS Title: ${input.currentIosTitle || 'Not provided'}
- iOS Subtitle: ${input.currentIosSubtitle || 'Not provided'}
- Google Play Title: ${input.currentGpTitle || 'Not provided'}
- Google Play Short: ${input.currentGpShort || 'Not provided'}
- Google Play Long (first 300 chars): ${(input.currentGpLong || '').slice(0, 300)}${input.currentGpLong?.length > 300 ? '...' : ''}

## KEYWORD PRIORITY (Based on Volume + Rank Analysis)

**🔴 Tier 1 - MUST include in Title/Subtitle** (P0/P1, highest volume, best rank):
${tiered.tier1.map((k, i) => `  ${i + 1}. "${k}"`).join('\n') || '  (none provided)'}

**🟠 Tier 2 - Should include where possible** (P2/P3, good volume/rank):
${tiered.tier2.map((k, i) => `  ${i + 1}. "${k}"`).join('\n') || '  (none provided)'}

**🟡 Tier 3 - For keyword field/long description** (remaining keywords):
${tiered.tier3.slice(0, 20).map((k, i) => `  ${i + 1}. "${k}"`).join('\n') || '  (none provided)'}
${tiered.tier3.length > 20 ? `  ... and ${tiered.tier3.length - 20} more keywords available` : ''}

## PRIMARY KEYWORD FOCUS

The PRIMARY keyword "${topKeyword}" MUST appear in:
1. iOS Title (preferably in first half)
2. GP Title (required)
3. GP Long Description FIRST 3 LINES (critical for algorithm)

Secondary keywords to integrate: ${secondaryKeywords.slice(0, 5).map(k => `"${k}"`).join(', ')}

## STRICT CHARACTER LIMITS (NEVER EXCEED)
| Field | Limit | Rule |
|-------|-------|------|
| iOS Title | ${IOS_LIMITS.TITLE} chars | Include primary keyword + brand |
| iOS Subtitle | ${IOS_LIMITS.SUBTITLE} chars | Complement title, no duplication |
| GP Title | ${GP_LIMITS.TITLE} chars | Include primary keyword |
| GP Short | ${GP_LIMITS.SHORT_DESC} chars | Value proposition + keyword |

## MANDATORY RULES CHECKLIST
1. ✓ iOS Keyword Field: Words in title/subtitle must NOT appear in keyword field
2. ✓ GP Long Description: Primary keyword "${topKeyword}" MUST be in first 3 lines
3. ✓ No superlatives (best, top, #1, leading) or CTAs (download now)
4. ✓ Maintain brand identity of "${input.gameName}"
5. ✓ No emojis in titles or short descriptions
6. ✓ All character limits STRICTLY respected

## OUTPUT FORMAT
Respond with ONLY this JSON structure (no markdown, no explanation):
{
  "candidates": [
    {
      "id": "A",
      "ios_title": "[Brand + Primary Keyword, ≤${IOS_LIMITS.TITLE} chars]",
      "ios_subtitle": "[Secondary Keywords, ≤${IOS_LIMITS.SUBTITLE} chars]",
      "gp_title": "[Brand + Primary Keyword, ≤${GP_LIMITS.TITLE} chars]",
      "gp_short": "[Value prop with keyword, ≤${GP_LIMITS.SHORT_DESC} chars]",
      "gp_long": "[Line 1 with ${topKeyword}]\\n[Line 2 with benefit]\\n[Line 3 with secondary keyword]\\n${PREVIEW_MARKERS.THREE_LINE_END}\\n[Features section with headers]\\n[More details with 3-5 natural keyword repetitions]",
      "targeted_keywords": ["${topKeyword}", "...other covered keywords..."],
      "risk": "None - all content is policy-compliant",
      "rationale": {
        "summary": "[Brief 1-2 sentence strategy explanation for this candidate]",
        "keywordsAdded": [
          {
            "keyword": "[keyword]",
            "action": "added",
            "placement": "[title/subtitle/keyword field/gp_short/gp_long]",
            "volume": [number if known],
            "rank": [number or null],
            "reason": "[Why this keyword was added - be specific about volume/rank/opportunity]",
            "impact": "high|medium|low"
          }
        ],
        "keywordsRemoved": [
          {
            "keyword": "[current keyword being removed]",
            "action": "removed",
            "previousPlacement": "[where it was before]",
            "reason": "[Why removed - low volume, poor rank, redundant, replaced by better option]",
            "tradeoff": "[What's gained by removing this]",
            "impact": "high|medium|low"
          }
        ],
        "tradeoffs": [
          {
            "description": "[What trade-off is being made]",
            "benefit": "[What's gained]",
            "cost": "[What's sacrificed]",
            "verdict": "[Why this trade-off makes sense]"
          }
        ],
        "coverageAnalysis": {
          "previousCoverage": ["list", "of", "keywords", "in", "current", "metadata"],
          "newCoverage": ["list", "of", "keywords", "now", "covered"],
          "gained": ["new", "keywords", "added"],
          "lost": ["keywords", "removed"],
          "netChange": "[Summary like '+5 high-volume keywords, -2 low-relevance keywords']"
        }
      }
    },
    { "id": "B", ... },
    { "id": "C", ... }
  ]
}

**FINAL REMINDER**: Internally validate EVERY field against the ASO Constitution before responding. Count characters. Check for banned phrases. Ensure no title/subtitle words in keyword field. NEVER output non-compliant metadata.`;
}

/**
 * Parse LLM response and extract candidates
 */
interface LLMKeywordChange {
  keyword: string;
  action: 'added' | 'removed' | 'kept' | 'moved';
  placement?: string;
  previousPlacement?: string;
  volume?: number;
  rank?: number | null;
  difficulty?: number;
  relevancyScore?: number;
  priority?: string;
  reason: string;
  tradeoff?: string;
  impact: 'high' | 'medium' | 'low';
}

interface LLMRationale {
  summary: string;
  keywordsAdded: LLMKeywordChange[];
  keywordsRemoved: LLMKeywordChange[];
  keywordsKept?: LLMKeywordChange[];
  keywordsMoved?: LLMKeywordChange[];
  tradeoffs: {
    description: string;
    benefit: string;
    cost: string;
    verdict: string;
  }[];
  coverageAnalysis: {
    previousCoverage: string[];
    newCoverage: string[];
    gained: string[];
    lost: string[];
    netChange: string;
  };
  alternativeApproach?: string;
}

interface LLMCandidate {
  id: 'A' | 'B' | 'C';
  ios_title: string;
  ios_subtitle: string;
  gp_title: string;
  gp_short: string;
  gp_long: string;
  targeted_keywords: string[];
  risk: string;
  rationale?: LLMRationale;
}

interface LLMResponse {
  candidates: LLMCandidate[];
}

function parseLLMResponse(content: string): LLMResponse {
  // Try to extract JSON from the response
  let jsonStr = content;
  
  // Remove markdown code blocks if present
  const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonMatch) {
    jsonStr = jsonMatch[1];
  }
  
  // Try to find JSON object
  const objectMatch = jsonStr.match(/\{[\s\S]*\}/);
  if (objectMatch) {
    jsonStr = objectMatch[0];
  }
  
  try {
    return JSON.parse(jsonStr) as LLMResponse;
  } catch (e) {
    throw new Error(`Failed to parse LLM response as JSON: ${e}`);
  }
}

/**
 * Transform LLM candidate to full MetadataCandidate with computed fields
 */
function transformCandidate(
  llmCandidate: LLMCandidate,
  input: MetadataFormInput,
  tiered: TieredKeywords,
  processedKeywords: ReturnType<typeof processKeywords>
): MetadataCandidate {
  // Get first 600 chars of long description with preview marker
  let gpLongPreview = llmCandidate.gp_long || '';
  if (gpLongPreview.length > GP_LIMITS.PREVIEW_LENGTH) {
    gpLongPreview = gpLongPreview.slice(0, GP_LIMITS.PREVIEW_LENGTH);
  }
  
  // Ensure preview marker is present
  if (!gpLongPreview.includes(PREVIEW_MARKERS.THREE_LINE_END)) {
    // Find end of third line and insert marker
    const lines = gpLongPreview.split('\n');
    if (lines.length >= 3) {
      lines.splice(3, 0, PREVIEW_MARKERS.THREE_LINE_END);
      gpLongPreview = lines.join('\n');
    }
  }
  
  // Calculate covered keywords
  const userKeywords = parseKeywords(input.keywordList);
  const covered = calculateCoveredKeywords(
    userKeywords,
    llmCandidate.ios_title,
    llmCandidate.ios_subtitle,
    processedKeywords.formattedField,
    llmCandidate.gp_title,
    llmCandidate.gp_short,
    llmCandidate.gp_long
  );
  
  // Calculate confidence score
  const confidence = calculateConfidence(
    tiered,
    llmCandidate.ios_title,
    llmCandidate.ios_subtitle
  );
  
  // Generate coverage lift estimate
  const coveragePercent = Math.round((covered.length / userKeywords.length) * 100);
  const coverageLift = `Expected coverage: ${coveragePercent}% of target keywords. ${
    confidence > 0.7 
      ? 'Strong placement of priority keywords should improve impressions.'
      : confidence > 0.4
        ? 'Moderate keyword coverage; consider A/B testing.'
        : 'Limited keyword placement; may need optimization.'
  }`;
  
  // Transform rationale if provided
  let rationale: KeywordRationale | undefined;
  if (llmCandidate.rationale) {
    const r = llmCandidate.rationale;
    rationale = {
      summary: r.summary || '',
      keywordsAdded: (r.keywordsAdded || []).map((k): KeywordChange => ({
        keyword: k.keyword,
        action: 'added',
        placement: k.placement || '',
        volume: k.volume,
        rank: k.rank,
        difficulty: k.difficulty,
        relevancyScore: k.relevancyScore,
        priority: k.priority,
        reason: k.reason,
        tradeoff: k.tradeoff,
        impact: k.impact || 'medium',
      })),
      keywordsRemoved: (r.keywordsRemoved || []).map((k): KeywordChange => ({
        keyword: k.keyword,
        action: 'removed',
        placement: '',
        previousPlacement: k.previousPlacement,
        volume: k.volume,
        rank: k.rank,
        reason: k.reason,
        tradeoff: k.tradeoff,
        impact: k.impact || 'medium',
      })),
      keywordsKept: (r.keywordsKept || []).map((k): KeywordChange => ({
        keyword: k.keyword,
        action: 'kept',
        placement: k.placement || '',
        volume: k.volume,
        rank: k.rank,
        reason: k.reason,
        impact: k.impact || 'low',
      })),
      keywordsMoved: (r.keywordsMoved || []).map((k): KeywordChange => ({
        keyword: k.keyword,
        action: 'moved',
        placement: k.placement || '',
        previousPlacement: k.previousPlacement,
        volume: k.volume,
        rank: k.rank,
        reason: k.reason,
        impact: k.impact || 'medium',
      })),
      tradeoffs: r.tradeoffs || [],
      coverageAnalysis: r.coverageAnalysis || {
        previousCoverage: [],
        newCoverage: [],
        gained: [],
        lost: [],
        netChange: 'No analysis available',
      },
      alternativeApproach: r.alternativeApproach,
    };
  }

  return {
    id: llmCandidate.id,
    ios_title: llmCandidate.ios_title,
    ios_title_chars: llmCandidate.ios_title.length,
    ios_subtitle: llmCandidate.ios_subtitle,
    ios_subtitle_chars: llmCandidate.ios_subtitle.length,
    ios_keyword_field: processedKeywords.formattedField,
    ios_keyword_field_chars: processedKeywords.charCount,
    gp_title: llmCandidate.gp_title,
    gp_title_chars: llmCandidate.gp_title.length,
    gp_short: llmCandidate.gp_short,
    gp_short_chars: llmCandidate.gp_short.length,
    gp_long_preview: gpLongPreview,
    covered_keywords: covered,
    estimated_coverage_lift: coverageLift,
    confidence,
    risk: llmCandidate.risk || 'None identified',
    rationale,
  };
}

// ============================================================================
// Main Generation Function
// ============================================================================

/**
 * Generate metadata candidates using OpenAI
 */
export async function generateCandidates(
  input: MetadataFormInput
): Promise<MetadataCandidate[]> {
  const client = getOpenAIClient();
  
  // Process keywords
  const tiered = tierKeywords(input.keywordList);
  const processedKeywords = processKeywords(
    input.iosKeywordBank,
    input.currentIosTitle,
    input.currentIosSubtitle
  );
  
  // Build prompts
  const userPrompt = buildUserPrompt(input, tiered);
  
  // Call OpenAI
  const response = await client.chat.completions.create({
    model: LLM_CONFIG.MODEL,
    max_tokens: LLM_CONFIG.MAX_TOKENS,
    temperature: LLM_CONFIG.TEMPERATURE,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: FEW_SHOT_EXAMPLE },
      { role: 'assistant', content: 'I understand. I will generate metadata following the exact format and rules specified.' },
      { role: 'user', content: userPrompt },
    ],
  });
  
  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('No response received from OpenAI');
  }
  
  // Parse response
  const llmResponse = parseLLMResponse(content);
  
  if (!llmResponse.candidates || llmResponse.candidates.length === 0) {
    throw new Error('No candidates in LLM response');
  }
  
  // Transform each candidate
  const candidates = llmResponse.candidates.map(llmCandidate =>
    transformCandidate(llmCandidate, input, tiered, processedKeywords)
  );
  
  // Ensure we have exactly 3 candidates
  while (candidates.length < 3) {
    // Duplicate last candidate with modified ID if needed
    const lastCandidate = candidates[candidates.length - 1];
    const ids: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];
    const nextId = ids[candidates.length];
    candidates.push({ ...lastCandidate, id: nextId });
  }
  
  return candidates.slice(0, 3);
}

/**
 * Generate a coverage lift estimate based on keyword placement
 */
export function generateCoverageLiftEstimate(
  coveredCount: number,
  totalCount: number,
  confidence: number
): string {
  const coveragePercent = Math.round((coveredCount / totalCount) * 100);
  
  if (confidence > 0.8) {
    return `Expected +${10 + Math.floor(coveragePercent / 10)}% impressions on targeted long-tail; strong keyword placement detected.`;
  } else if (confidence > 0.5) {
    return `Expected +${5 + Math.floor(coveragePercent / 15)}% impressions; moderate keyword coverage. Consider A/B testing.`;
  } else {
    return `Estimated ${coveragePercent}% keyword coverage. Results may vary based on competition and localization.`;
  }
}
