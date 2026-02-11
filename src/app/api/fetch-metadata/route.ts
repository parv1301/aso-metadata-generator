/**
 * ASO Metadata Generator - API Route: /api/fetch-metadata
 * 
 * Fetches current metadata from iOS App Store and/or Google Play Store
 * given the app URLs.
 */

import { NextRequest, NextResponse } from 'next/server';
import { 
  fetchStoreMetadata, 
  extractIosAppId, 
  extractGooglePlayPackage,
  StoreUrls 
} from '@/lib/store-fetch';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { iosUrl, googlePlayUrl } = body as StoreUrls;
    
    // Validate at least one URL is provided
    if (!iosUrl && !googlePlayUrl) {
      return NextResponse.json(
        { error: 'At least one store URL is required' },
        { status: 400 }
      );
    }
    
    // Validate URL formats
    if (iosUrl && !extractIosAppId(iosUrl)) {
      return NextResponse.json(
        { error: 'Invalid iOS App Store URL. Expected format: https://apps.apple.com/app/id123456789' },
        { status: 400 }
      );
    }
    
    if (googlePlayUrl && !extractGooglePlayPackage(googlePlayUrl)) {
      return NextResponse.json(
        { error: 'Invalid Google Play URL. Expected format: https://play.google.com/store/apps/details?id=com.example.app' },
        { status: 400 }
      );
    }
    
    // Fetch metadata
    const metadata = await fetchStoreMetadata({ iosUrl, googlePlayUrl });
    
    if (!metadata) {
      return NextResponse.json(
        { error: 'Could not fetch metadata from the provided URLs. Please verify the URLs are correct and the apps are publicly available.' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({
      success: true,
      metadata,
    });
    
  } catch (error) {
    console.error('Fetch metadata error:', error);
    return NextResponse.json(
      { 
        error: 'Failed to fetch metadata',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

// Health check
export async function GET() {
  return NextResponse.json({ 
    status: 'ok',
    service: 'ASO Metadata Fetcher',
    capabilities: ['ios', 'google_play'],
  });
}
