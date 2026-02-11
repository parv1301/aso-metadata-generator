# ASO Metadata Generator

A production-ready MVP web tool for generating optimized iOS App Store and Google Play metadata using AI. Built with Next.js, React, Tailwind CSS, and OpenAI.

## Features

- **AI-Powered Generation**: Generates 3 optimized metadata candidates (A/B/C) using OpenAI
- **Cross-Platform Support**: Optimized for both iOS App Store and Google Play Store
- **Auto-Fetch Metadata**: Automatically fetch current metadata from App Store and Play Store URLs
- **Automatic Keyword Optimization**: 
  - Normalization and deduplication
  - Stop word removal
  - Title/subtitle exclusion
  - Combinability compression
- **Policy Compliance**: Built-in validation for store guidelines
- **Auto-Fix**: Automatic correction of trivial issues
- **Export Options**: CSV export and clipboard copy for easy upload
- **Run History**: LocalStorage-based history for previous generations

## Quick Start

### Prerequisites

- Node.js 18+ 
- npm or yarn
- OpenAI API key

### Installation

```bash
# Clone or navigate to the project
cd aso-metadata-generator

# Create environment file
cp .env.example .env.local

# Add your OpenAI API key to .env.local
# OPENAI_API_KEY=sk-your-api-key-here

# Install dependencies
npm install

# Start development server
npm run dev

# Open in browser
open http://localhost:3000
```

### Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch
```

## Usage Guide

### 1. Auto-Fetch Metadata (Optional)

Instead of manually entering your current metadata, you can automatically fetch it from the store:

1. Enter your **iOS App Store URL** (e.g., `https://apps.apple.com/app/id123456789`)
2. Enter your **Google Play URL** (e.g., `https://play.google.com/store/apps/details?id=com.example.app`)
3. Click **"Fetch Current Metadata"**

The tool will automatically populate:
- iOS: Title, Subtitle
- Google Play: Title, Short Description, Long Description
- App Name (auto-filled from fetched data)

**Supported URL formats:**

| Platform | URL Format |
|----------|------------|
| iOS | `https://apps.apple.com/us/app/app-name/id123456789` |
| iOS | `https://apps.apple.com/app/id123456789` |
| iOS | `id123456789` or just `123456789` |
| Google Play | `https://play.google.com/store/apps/details?id=com.example.app` |
| Google Play | `com.example.app` (package name directly) |

### 1b. Import Keywords from AppTweak (Optional)

The tool can automatically parse and prioritize keyword data exported from ASO tools like **AppTweak**, **Sensor Tower**, or similar platforms.

**How to use:**
1. Export your keyword data from AppTweak (TSV format)
2. Paste the entire export directly into the "Prioritized Keyword List" field
3. A dialog will appear showing:
   - Total keywords detected
   - Statistics (ranked/unranked, average volume)
   - Top prioritized keywords preview
   - Auto-generated iOS keyword bank
4. Click "Apply Parsed Keywords" to populate both fields

**Features:**
- Automatically extracts keywords from tab-separated data
- Deduplicates keywords (case-insensitive)
- Prioritizes by: Keyword Priority (P0 > P1 > P2...) → Rank → Volume → Relevancy → Difficulty
- Generates optimized iOS keyword bank (individual tokens, stop words filtered)
- Handles scientific notation and special values (Unranked, estimated, etc.)

**Supported columns:**
- `Keyword` (required)
- `Volume`, `Rank`, `Keyword priority`, `Relevancy Score`, `Difficulty`, `Platform`

### 2. Fill Out the Form (Manual or Edit Fetched Data)

Enter or modify your app's information:

- **Game Name**: Your app's name (required, auto-filled if fetched)
- **Locale**: Target language/region
- **Current iOS Metadata**: Existing title, subtitle (auto-filled if fetched)
- **Current Google Play Metadata**: Existing title, descriptions (auto-filled if fetched)
- **Keyword List**: Prioritized keywords (comma-separated, most important first)
- **iOS Keyword Bank**: Keywords for the iOS keyword field
- **Business Goal**: What you want to optimize for

### 2. Generate Candidates

Click "Generate Metadata" to create 3 optimized candidates:

- **Candidate A**: Conservative, brand-focused approach
- **Candidate B**: Keyword-optimized approach  
- **Candidate C**: Conversion-focused (benefit-driven) approach

### 3. Review & Export

- Compare candidates side-by-side
- Check validation warnings
- Export selected candidate as CSV
- Copy to clipboard for manual upload

## Keyword Deduplication Algorithm

The tool implements a sophisticated keyword processing pipeline based on ASO best practices:

### Step 1: Normalization

```
Input: "  Strategy Game  " → "strategy game"
- Lowercase conversion
- Whitespace trimming
- NFKC Unicode normalization
- Leading/trailing punctuation removal
```

### Step 2: Token Canonicalization

```
Input: "games" → "game" (plural → singular)
Input: "player vs player" → "pvp" (synonym resolution)
```

Simple stemming rules handle plurals without heavy NLP dependencies:
- Remove trailing 's' for basic plurals
- Handle '-es' endings (matches → match)
- Handle '-ies' endings (zombies → zombie)

### Step 3: Source Exclusion

**Critical Rule**: Keywords from title/subtitle should NOT appear in the iOS keyword field.

> "Do NOT repeat keywords from title or subtitle in the keyword field." 
> — iOS ASO Best Practices

The algorithm:
1. Extracts all tokens from iOS title and subtitle
2. Removes any keyword that overlaps with these tokens
3. Ensures no wasted character space on already-indexed terms

### Step 4: Deduplication

- Remove exact duplicates (keep highest priority)
- When singular and plural exist, keep singular
- Resolve synonyms to canonical form (keep highest priority)

### Step 5: Combinability Compression

Greedy selection algorithm prioritizes longer multi-word keywords:

> "Prefer longer multiword tokens that create combinable long-tail matches 
> (e.g., 'battle royale' preferred over 'battle' and 'royale' separately)"

The algorithm:
1. Sort by priority, then by length (longer first)
2. Add tokens that fit within 100-char limit
3. Avoid single-word overlaps with already-selected keywords

### Step 6: Output Formatting

```
Final: "strategy,rpg,multiplayer,action" (no spaces after commas)
```

## Character Limits & Policy Rules

### iOS App Store

| Field | Limit | Notes |
|-------|-------|-------|
| Title | 30 chars | Include 1-2 primary keywords |
| Subtitle | 30 chars | Complementary keywords |
| Keywords | 100 chars | Comma-separated, no spaces |

### Google Play Store

| Field | Limit | Notes |
|-------|-------|-------|
| Title | 30 chars | Match iOS when possible |
| Short Description | 80 chars | Reinforce primary keywords |
| Long Description | 4000 chars | First 3 lines most important |

### Banned Content (Google Play)

The tool automatically checks for and warns about:
- Superlatives: "best", "#1", "top", "leading"
- Call-to-actions: "download now", "install now"
- Emojis in title/short description
- Excessive punctuation (!!!, ???)
- ALL CAPS words

## API Reference

### POST /api/generate

Generate metadata candidates.

**Request:**
```json
{
  "input": {
    "gameName": "Star Squad",
    "locale": "en-US",
    "currentIosTitle": "Star Squad",
    "currentIosSubtitle": "Space Battle Game",
    "currentGpTitle": "Star Squad",
    "currentGpShort": "Epic space battles",
    "currentGpLong": "...",
    "keywordList": "strategy game, space battle, pvp, multiplayer",
    "iosKeywordBank": "strategy,space,battle,pvp,multiplayer,online,free",
    "businessGoal": "increase_impressions",
    "autoFix": true
  }
}
```

**Response:**
```json
{
  "candidates": [
    {
      "id": "A",
      "ios_title": "Star Squad: Strategy",
      "ios_title_chars": 20,
      "ios_subtitle": "Space Battle & PvP",
      "ios_subtitle_chars": 18,
      "ios_keyword_field": "strategy,pvp,multiplayer,online,free",
      "ios_keyword_field_chars": 35,
      "gp_title": "Star Squad: Strategy",
      "gp_title_chars": 20,
      "gp_short": "Epic strategy space battles with PvP multiplayer!",
      "gp_short_chars": 50,
      "gp_long_preview": "...",
      "covered_keywords": ["strategy", "pvp", "multiplayer"],
      "estimated_coverage_lift": "Expected +15% impressions...",
      "confidence": 0.85,
      "risk": "None identified"
    }
  ],
  "validation_warnings": [],
  "processing_stats": {
    "keywordsProcessed": 5,
    "keywordsExcluded": 2,
    "generationTimeMs": 3500
  }
}
```

## Project Structure

```
aso-metadata-generator/
├── src/
│   ├── app/
│   │   ├── api/generate/route.ts   # API endpoint
│   │   ├── layout.tsx              # App layout
│   │   ├── page.tsx                # Home page
│   │   └── globals.css             # Global styles
│   ├── components/
│   │   ├── MetadataForm.tsx        # Input form
│   │   ├── ResultsModal.tsx        # Results display
│   │   ├── CandidateCard.tsx       # Candidate display
│   │   ├── ValidationWarnings.tsx  # Warning display
│   │   └── HistoryPanel.tsx        # History sidebar
│   ├── lib/
│   │   ├── types.ts                # TypeScript types
│   │   ├── constants.ts            # Limits & config
│   │   ├── keywords.ts             # Keyword processing
│   │   ├── validators.ts           # Policy checks
│   │   ├── openai.ts               # LLM integration
│   │   └── export.ts               # Export utilities
│   └── __tests__/
│       └── keywords.test.ts        # Unit tests
├── package.json
├── tailwind.config.ts
├── tsconfig.json
├── jest.config.js
└── README.md
```

## Troubleshooting

### Common Issues

**"OPENAI_API_KEY environment variable is not set"**
- Ensure you've created `.env.local` with your API key
- Restart the dev server after adding the key

**"Failed to generate metadata candidates"**
- Check your OpenAI API key is valid
- Ensure you have API credits available
- Check the console for detailed error messages

**Candidates exceeding character limits**
- Enable "Auto-fix" to automatically trim content
- Review and manually shorten if needed

**Keywords appearing in keyword field that are in title**
- This is a bug - please report it
- The algorithm should automatically exclude these

### LLM Response Issues

If the LLM returns malformed JSON or unexpected content:
1. Try regenerating (LLM responses can vary)
2. Check if prompts are being sent correctly in console
3. Consider adjusting temperature in `src/lib/constants.ts`

## Future Enhancements

### App Store Connect / Play Console API Integration

To directly upload metadata:

1. **iOS (App Store Connect API)**
   - Requires App Store Connect API key
   - Use `appStoreVersionLocalizations` endpoint
   - Implement JWT authentication

2. **Google Play (Android Publisher API)**
   - Requires Google Cloud project with API enabled
   - Use `edits.listings` endpoint
   - Implement OAuth2 authentication

### Suggested A/B Testing Steps

After selecting a candidate:

1. **Week 1-2**: Deploy new metadata
2. **Week 3-4**: Monitor impression and conversion changes
3. **Week 5+**: Iterate based on data

Track these metrics:
- Impressions (search + browse)
- Product page views
- Conversion rate (views → installs)
- Keyword rankings

## Citations & References

This tool implements best practices from ASO industry standards:

> "iOS keyword field best-practices: separate by commas, not spaces; 
> do not duplicate tokens; do not repeat title/subtitle keywords; max 100 chars."

> "Google Play title & metadata policies: title length change to 30 chars; 
> avoid 'best', 'top', 'download now', emojis, repeated punctuation."

> "Google Play long description indexing & keyword density: first lines and 
> density matter more than raw length; keep first 3 lines descriptive."

> "Metadata weight & indexing: title more visible than subtitle and keyword field; 
> early placement increases relevance."

## Deployment to Vercel

### One-Click Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/YOUR_USERNAME/aso-metadata-generator&env=OPENAI_API_KEY&envDescription=Your%20OpenAI%20API%20key%20for%20metadata%20generation)

### Manual Deployment

1. **Push to GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/aso-metadata-generator.git
   git push -u origin main
   ```

2. **Deploy to Vercel:**
   - Go to [vercel.com](https://vercel.com) and sign in with GitHub
   - Click "New Project"
   - Import your `aso-metadata-generator` repository
   - Add Environment Variable:
     - Name: `OPENAI_API_KEY`
     - Value: Your OpenAI API key
   - Click "Deploy"

3. **Custom Domain (Optional):**
   - In Vercel dashboard, go to Project Settings → Domains
   - Add your custom domain (e.g., `aso.yoursite.com`)
   - Update DNS records as instructed

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENAI_API_KEY` | Yes | Your OpenAI API key for metadata generation |

## License

MIT License - See LICENSE file for details.

---

Built with Next.js, React, Tailwind CSS, and OpenAI.
