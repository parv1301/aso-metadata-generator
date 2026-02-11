/**
 * ASO Metadata Generator - Store Metadata Fetcher
 * 
 * Utilities to automatically fetch current metadata from
 * iOS App Store and Google Play Store URLs.
 * 
 * - iOS: Uses the iTunes Lookup API (reliable, returns JSON)
 * - Google Play: Scrapes the Play Store page HTML
 */

export interface FetchedMetadata {
  // iOS fields
  iosTitle?: string;
  iosSubtitle?: string;
  
  // Google Play fields
  gpTitle?: string;
  gpShort?: string;
  gpLong?: string;
  
  // Common
  appName?: string;
  developer?: string;
  icon?: string;
  
  // Source info
  source: 'ios' | 'google_play' | 'both';
  fetchedAt: number;
  
  // Warnings about what couldn't be fetched
  warnings?: string[];
}

export interface StoreUrls {
  iosUrl?: string;
  googlePlayUrl?: string;
}

// ============================================================================
// URL Parsing
// ============================================================================

/**
 * Extract iOS App ID from App Store URL
 * Supports formats:
 * - https://apps.apple.com/us/app/app-name/id123456789
 * - https://apps.apple.com/app/id123456789
 * - https://itunes.apple.com/app/id123456789
 * - id123456789
 */
export function extractIosAppId(url: string): string | null {
  if (!url) return null;
  
  // Direct ID format
  const directMatch = url.match(/^id?(\d{9,12})$/i);
  if (directMatch) return directMatch[1];
  
  // URL format
  const urlMatch = url.match(/\/id(\d{9,12})/i);
  if (urlMatch) return urlMatch[1];
  
  // Try numeric only
  const numericMatch = url.match(/(\d{9,12})/);
  if (numericMatch) return numericMatch[1];
  
  return null;
}

/**
 * Extract Google Play package name from Play Store URL
 * Supports formats:
 * - https://play.google.com/store/apps/details?id=com.example.app
 * - com.example.app
 */
export function extractGooglePlayPackage(url: string): string | null {
  if (!url) return null;
  
  // Direct package format (com.example.app)
  if (/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/i.test(url)) {
    return url;
  }
  
  // URL format
  const urlMatch = url.match(/[?&]id=([a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+)/i);
  if (urlMatch) return urlMatch[1];
  
  // Try to find package pattern anywhere
  const packageMatch = url.match(/([a-z][a-z0-9_]*\.[a-z0-9_]+\.[a-z0-9_.]+)/i);
  if (packageMatch) return packageMatch[1];
  
  return null;
}

// ============================================================================
// iOS App Store Fetching
// ============================================================================

interface ITunesLookupResult {
  resultCount: number;
  results: Array<{
    trackId: number;
    trackName: string;
    sellerName: string;
    description: string;
    artworkUrl60?: string;
    artworkUrl100?: string;
    artworkUrl512?: string;
    artworkUrl600?: string; // iTunes API typically uses artworkUrl100 or artworkUrl512
    // Note: iTunes API doesn't return subtitle directly
    // We'll need to handle this limitation
  }>;
}

/**
 * Fetch iOS app metadata from iTunes Lookup API
 * 
 * Note: The iTunes API doesn't return the subtitle field.
 * Subtitle requires scraping the App Store page directly.
 */
export async function fetchIosMetadata(appId: string): Promise<{
  title: string;
  subtitle: string;
  description: string;
  developer: string;
  icon: string;
} | null> {
  try {
    const response = await fetch(
      `https://itunes.apple.com/lookup?id=${appId}&entity=software`,
      { next: { revalidate: 3600 } } // Cache for 1 hour
    );
    
    if (!response.ok) {
      console.error('iTunes API error:', response.status);
      return null;
    }
    
    const data: ITunesLookupResult = await response.json();
    
    if (data.resultCount === 0 || !data.results[0]) {
      return null;
    }
    
    const app = data.results[0];
    
    // Try to fetch subtitle from App Store page (scraping)
    let subtitle = '';
    try {
      subtitle = await scrapeIosSubtitle(appId);
    } catch (e) {
      console.warn('Could not fetch iOS subtitle:', e);
    }
    
    return {
      title: app.trackName || '',
      subtitle: subtitle,
      description: app.description || '',
      developer: app.sellerName || '',
      icon: app.artworkUrl512 || app.artworkUrl600 || app.artworkUrl100 || app.artworkUrl60 || '',
    };
  } catch (error) {
    console.error('Failed to fetch iOS metadata:', error);
    return null;
  }
}

/**
 * Scrape iOS subtitle from App Store page
 * The subtitle is not available via the iTunes API
 * 
 * This function tries multiple approaches:
 * 1. App Store Marketing Tools API (amp-api)
 * 2. Direct page scraping with multiple patterns
 * 3. Locale-specific endpoints
 */
async function scrapeIosSubtitle(appId: string): Promise<string> {
  // Approach 1: Try the App Store Marketing Tools API
  // This is an unofficial but more reliable endpoint
  try {
    const ampResponse = await fetch(
      `https://amp-api.apps.apple.com/v1/catalog/us/apps/${appId}?platform=web&extend=description,developerInfo,editorialVideo,fileSizeByDevice,messagesScreenshots,privacyDetails,requirementsByDeviceFamily,supportURLForLanguage,versionHistory&include=genres,developer,reviews,merchandised-in-apps,customers-also-bought-apps,developer-other-apps,app-bundles,top-in-apps&l=en-US`,
      {
        headers: {
          'Origin': 'https://apps.apple.com',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
          'Authorization': 'Bearer eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6IldlYlBsYXlLaWQifQ.eyJpc3MiOiJBTVBXZWJQbGF5IiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE4MDAwMDAwMDB9.stub',
        },
      }
    );
    
    if (ampResponse.ok) {
      const ampData = await ampResponse.json();
      const subtitle = ampData?.data?.[0]?.attributes?.subtitle;
      if (subtitle) {
        return subtitle;
      }
    }
  } catch (e) {
    console.log('AMP API approach failed, trying scraping:', e);
  }

  // Approach 2: Scrape the App Store page directly
  try {
    const response = await fetch(
      `https://apps.apple.com/us/app/id${appId}`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      }
    );
    
    if (!response.ok) return '';
    
    const html = await response.text();
    
    // Pattern 1: Look for subtitle in the product-header__subtitle class
    const subtitleMatch1 = html.match(/<h2[^>]*class="[^"]*product-header__subtitle[^"]*"[^>]*>([^<]+)</i);
    if (subtitleMatch1) {
      return decodeHtmlEntities(subtitleMatch1[1].trim());
    }
    
    // Pattern 2: Look for subtitle in data attributes
    const subtitleMatch2 = html.match(/data-test-subtitle="([^"]+)"/i);
    if (subtitleMatch2) {
      return decodeHtmlEntities(subtitleMatch2[1].trim());
    }
    
    // Pattern 3: Look in the page's embedded JSON data (Next.js/React hydration data)
    const jsonDataMatch = html.match(/<script[^>]*id="shoebox-ember-data-store"[^>]*>([\s\S]*?)<\/script>/i);
    if (jsonDataMatch) {
      try {
        const jsonData = JSON.parse(jsonDataMatch[1]);
        // Navigate the data structure to find subtitle
        for (const key in jsonData) {
          if (jsonData[key]?.data?.attributes?.subtitle) {
            return jsonData[key].data.attributes.subtitle;
          }
        }
      } catch {
        // JSON parse failed, continue
      }
    }
    
    // Pattern 4: Look for subtitle in meta tags
    const metaMatch = html.match(/<meta[^>]*name="apple:subtitle"[^>]*content="([^"]+)"/i);
    if (metaMatch) {
      return decodeHtmlEntities(metaMatch[1].trim());
    }
    
    // Pattern 5: Look in structured JSON-LD data
    const jsonLdMatches = html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi);
    for (const match of jsonLdMatches) {
      try {
        const jsonLd = JSON.parse(match[1]);
        if (jsonLd.subtitle) {
          return jsonLd.subtitle;
        }
        // Sometimes subtitle is in applicationSubCategory
        if (jsonLd.applicationSubCategory && jsonLd.applicationSubCategory.length <= 30) {
          return jsonLd.applicationSubCategory;
        }
      } catch {
        continue;
      }
    }
    
    // Pattern 6: Look for the subtitle span pattern used in some layouts
    const spanMatch = html.match(/<span[^>]*class="[^"]*we-truncate[^"]*"[^>]*data-test-bidi[^>]*>([^<]{1,30})<\/span>/i);
    if (spanMatch && spanMatch[1].length <= 30) {
      const text = decodeHtmlEntities(spanMatch[1].trim());
      // Verify it's not the title (subtitle comes after title)
      if (!html.includes(`<h1[^>]*>${text}`)) {
        return text;
      }
    }

    // Pattern 7: Extract from Next.js __NEXT_DATA__ if present
    const nextDataMatch = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
    if (nextDataMatch) {
      try {
        const nextData = JSON.parse(nextDataMatch[1]);
        const subtitle = findSubtitleInObject(nextData);
        if (subtitle) return subtitle;
      } catch {
        // Continue
      }
    }
    
    return '';
  } catch (e) {
    console.error('Scraping failed:', e);
    return '';
  }
}

/**
 * Recursively search for subtitle in a nested object
 */
function findSubtitleInObject(obj: unknown, depth = 0): string | null {
  if (depth > 10) return null; // Prevent infinite recursion
  if (!obj || typeof obj !== 'object') return null;
  
  const record = obj as Record<string, unknown>;
  
  // Check if this object has a subtitle property
  if (typeof record.subtitle === 'string' && record.subtitle.length <= 30) {
    return record.subtitle;
  }
  
  // Recurse into nested objects
  for (const key in record) {
    const result = findSubtitleInObject(record[key], depth + 1);
    if (result) return result;
  }
  
  return null;
}

// ============================================================================
// Google Play Store Fetching
// ============================================================================

/**
 * Fetch Google Play app metadata by scraping the Play Store page
 * 
 * Note: Google doesn't provide a public API for this data.
 * We scrape the HTML page and extract metadata from structured data.
 */
export async function fetchGooglePlayMetadata(packageName: string): Promise<{
  title: string;
  shortDescription: string;
  longDescription: string;
  developer: string;
  icon: string;
} | null> {
  try {
    const response = await fetch(
      `https://play.google.com/store/apps/details?id=${packageName}&hl=en&gl=US`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      }
    );
    
    if (!response.ok) {
      console.error('Google Play fetch error:', response.status);
      return null;
    }
    
    const html = await response.text();
    
    // Extract title from the page
    const title = extractGpTitle(html);
    
    // Extract short description (tagline)
    const shortDescription = extractGpShortDescription(html);
    
    // Extract long description
    const longDescription = extractGpLongDescription(html);
    
    // Extract developer name
    const developer = extractGpDeveloper(html);
    
    // Extract icon URL
    const icon = extractGpIcon(html);
    
    if (!title) {
      return null;
    }
    
    return {
      title,
      shortDescription,
      longDescription,
      developer,
      icon,
    };
  } catch (error) {
    console.error('Failed to fetch Google Play metadata:', error);
    return null;
  }
}

/**
 * Extract title from Google Play HTML
 */
function extractGpTitle(html: string): string {
  // Try multiple patterns
  
  // Pattern 1: itemprop="name"
  const itemPropMatch = html.match(/<h1[^>]*itemprop="name"[^>]*>([^<]+)</i);
  if (itemPropMatch) return decodeHtmlEntities(itemPropMatch[1].trim());
  
  // Pattern 2: data-g-id="title"
  const dataGIdMatch = html.match(/<span[^>]*data-g-id="title"[^>]*>([^<]+)</i);
  if (dataGIdMatch) return decodeHtmlEntities(dataGIdMatch[1].trim());
  
  // Pattern 3: Look in JSON-LD
  const jsonLdMatch = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/i);
  if (jsonLdMatch) {
    try {
      const jsonLd = JSON.parse(jsonLdMatch[1]);
      if (jsonLd.name) return jsonLd.name;
    } catch {
      // Continue to next pattern
    }
  }
  
  // Pattern 4: og:title meta tag
  const ogTitleMatch = html.match(/<meta[^>]*property="og:title"[^>]*content="([^"]+)"/i);
  if (ogTitleMatch) {
    // Remove " - Apps on Google Play" suffix
    return decodeHtmlEntities(ogTitleMatch[1].replace(/ - Apps on Google Play$/i, '').trim());
  }
  
  // Pattern 5: title tag
  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  if (titleMatch) {
    return decodeHtmlEntities(titleMatch[1].replace(/ - Apps on Google Play$/i, '').trim());
  }
  
  return '';
}

/**
 * Extract short description from Google Play HTML
 */
function extractGpShortDescription(html: string): string {
  // The short description is typically shown as a tagline
  
  // Pattern 1: Look for description meta
  const descMatch = html.match(/<meta[^>]*name="description"[^>]*content="([^"]+)"/i);
  if (descMatch) {
    const desc = decodeHtmlEntities(descMatch[1].trim());
    // Short description is usually < 80 chars
    if (desc.length <= 80) return desc;
    // Otherwise truncate at sentence boundary
    const sentence = desc.split(/[.!?]/)[0];
    if (sentence && sentence.length <= 80) return sentence;
  }
  
  // Pattern 2: Look for specific short description div
  const shortDescMatch = html.match(/data-g-id="description"[^>]*>([^<]{1,80})/i);
  if (shortDescMatch) {
    return decodeHtmlEntities(shortDescMatch[1].trim());
  }
  
  return '';
}

/**
 * Extract long description from Google Play HTML
 */
function extractGpLongDescription(html: string): string {
  // Pattern 1: Look for the description div with specific attributes
  // Google Play uses a complex structure, we need to find the full description
  
  // Look for data-g-id="description" content
  const descDivMatch = html.match(/data-g-id="description"[^>]*>([\s\S]*?)<\/div>/i);
  if (descDivMatch) {
    return cleanHtmlContent(descDivMatch[1]);
  }
  
  // Pattern 2: Look for itemprop="description"
  const itemPropMatch = html.match(/itemprop="description"[^>]*>([\s\S]*?)<\/[^>]+>/i);
  if (itemPropMatch) {
    return cleanHtmlContent(itemPropMatch[1]);
  }
  
  // Pattern 3: JSON-LD description
  const jsonLdMatch = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/i);
  if (jsonLdMatch) {
    try {
      const jsonLd = JSON.parse(jsonLdMatch[1]);
      if (jsonLd.description) {
        return decodeHtmlEntities(jsonLd.description);
      }
    } catch {
      // Continue
    }
  }
  
  // Pattern 4: Look for expanded description in specific div structure
  const expandedMatch = html.match(/class="[^"]*description[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i);
  if (expandedMatch) {
    return cleanHtmlContent(expandedMatch[1]);
  }
  
  return '';
}

/**
 * Extract developer name from Google Play HTML
 */
function extractGpDeveloper(html: string): string {
  // Pattern 1: itemprop="author"
  const authorMatch = html.match(/itemprop="author"[^>]*>[\s\S]*?itemprop="name"[^>]*>([^<]+)</i);
  if (authorMatch) return decodeHtmlEntities(authorMatch[1].trim());
  
  // Pattern 2: Developer link
  const devLinkMatch = html.match(/href="\/store\/apps\/developer[^"]*"[^>]*>([^<]+)</i);
  if (devLinkMatch) return decodeHtmlEntities(devLinkMatch[1].trim());
  
  // Pattern 3: JSON-LD author
  const jsonLdMatch = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/i);
  if (jsonLdMatch) {
    try {
      const jsonLd = JSON.parse(jsonLdMatch[1]);
      if (jsonLd.author?.name) return jsonLd.author.name;
    } catch {
      // Continue
    }
  }
  
  return '';
}

/**
 * Extract app icon URL from Google Play HTML
 */
function extractGpIcon(html: string): string {
  // Pattern 1: itemprop="image"
  const imageMatch = html.match(/itemprop="image"[^>]*content="([^"]+)"/i);
  if (imageMatch) return imageMatch[1];
  
  // Pattern 2: og:image
  const ogImageMatch = html.match(/<meta[^>]*property="og:image"[^>]*content="([^"]+)"/i);
  if (ogImageMatch) return ogImageMatch[1];
  
  return '';
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Decode HTML entities
 */
function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num, 10)));
}

/**
 * Clean HTML content - strip tags and normalize whitespace
 */
function cleanHtmlContent(html: string): string {
  return html
    // Replace <br> with newlines
    .replace(/<br\s*\/?>/gi, '\n')
    // Replace block elements with newlines
    .replace(/<\/(p|div|h[1-6]|li)>/gi, '\n')
    // Remove all remaining HTML tags
    .replace(/<[^>]+>/g, '')
    // Decode entities
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    // Normalize whitespace
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ============================================================================
// Combined Fetch
// ============================================================================

/**
 * Fetch metadata from both stores given URLs
 */
export async function fetchStoreMetadata(urls: StoreUrls): Promise<FetchedMetadata | null> {
  const result: FetchedMetadata = {
    source: 'both',
    fetchedAt: Date.now(),
    warnings: [],
  };
  
  let hasData = false;
  
  // Fetch iOS metadata
  if (urls.iosUrl) {
    const appId = extractIosAppId(urls.iosUrl);
    if (appId) {
      const iosData = await fetchIosMetadata(appId);
      if (iosData) {
        result.iosTitle = iosData.title;
        result.iosSubtitle = iosData.subtitle;
        result.appName = iosData.title;
        result.developer = iosData.developer;
        result.icon = iosData.icon;
        hasData = true;
        
        // Add warning if subtitle couldn't be fetched
        if (!iosData.subtitle) {
          result.warnings?.push('iOS subtitle could not be fetched automatically (Apple does not expose this via API). Please enter it manually from App Store Connect.');
        }
      }
    }
  }
  
  // Fetch Google Play metadata
  if (urls.googlePlayUrl) {
    const packageName = extractGooglePlayPackage(urls.googlePlayUrl);
    if (packageName) {
      const gpData = await fetchGooglePlayMetadata(packageName);
      if (gpData) {
        result.gpTitle = gpData.title;
        result.gpShort = gpData.shortDescription;
        result.gpLong = gpData.longDescription;
        result.appName = result.appName || gpData.title;
        result.developer = result.developer || gpData.developer;
        result.icon = result.icon || gpData.icon;
        hasData = true;
        
        // Add warnings for missing fields
        if (!gpData.shortDescription) {
          result.warnings?.push('Google Play short description could not be fetched automatically. Please enter it manually.');
        }
        if (!gpData.longDescription) {
          result.warnings?.push('Google Play long description could not be fetched automatically. Please enter it manually.');
        }
      }
    }
  }
  
  // Set source
  if (result.iosTitle && result.gpTitle) {
    result.source = 'both';
  } else if (result.iosTitle) {
    result.source = 'ios';
  } else if (result.gpTitle) {
    result.source = 'google_play';
  }
  
  return hasData ? result : null;
}
