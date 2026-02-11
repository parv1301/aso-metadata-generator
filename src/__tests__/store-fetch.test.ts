/**
 * ASO Metadata Generator - Store Fetch Tests
 * 
 * Unit tests for URL parsing and metadata fetching utilities.
 */

import {
  extractIosAppId,
  extractGooglePlayPackage,
} from '../lib/store-fetch';

describe('URL Parsing', () => {
  describe('extractIosAppId', () => {
    it('should extract app ID from standard App Store URL', () => {
      expect(extractIosAppId('https://apps.apple.com/us/app/app-name/id123456789')).toBe('123456789');
      expect(extractIosAppId('https://apps.apple.com/app/id987654321')).toBe('987654321');
    });

    it('should extract app ID from iTunes URL', () => {
      expect(extractIosAppId('https://itunes.apple.com/app/id123456789')).toBe('123456789');
    });

    it('should extract app ID from direct ID format', () => {
      expect(extractIosAppId('id123456789')).toBe('123456789');
      expect(extractIosAppId('123456789')).toBe('123456789');
    });

    it('should handle URLs with query parameters', () => {
      expect(extractIosAppId('https://apps.apple.com/app/id123456789?mt=8')).toBe('123456789');
    });

    it('should return null for invalid URLs', () => {
      expect(extractIosAppId('')).toBeNull();
      expect(extractIosAppId('https://example.com')).toBeNull();
      expect(extractIosAppId('not a url')).toBeNull();
    });

    it('should handle various country codes', () => {
      expect(extractIosAppId('https://apps.apple.com/gb/app/app-name/id123456789')).toBe('123456789');
      expect(extractIosAppId('https://apps.apple.com/de/app/app-name/id123456789')).toBe('123456789');
      expect(extractIosAppId('https://apps.apple.com/jp/app/app-name/id123456789')).toBe('123456789');
    });
  });

  describe('extractGooglePlayPackage', () => {
    it('should extract package name from standard Play Store URL', () => {
      expect(extractGooglePlayPackage('https://play.google.com/store/apps/details?id=com.example.app')).toBe('com.example.app');
    });

    it('should extract package name from URL with additional parameters', () => {
      expect(extractGooglePlayPackage('https://play.google.com/store/apps/details?id=com.example.app&hl=en')).toBe('com.example.app');
    });

    it('should extract direct package name', () => {
      expect(extractGooglePlayPackage('com.example.app')).toBe('com.example.app');
      expect(extractGooglePlayPackage('com.supercell.clashofclans')).toBe('com.supercell.clashofclans');
    });

    it('should handle complex package names', () => {
      expect(extractGooglePlayPackage('https://play.google.com/store/apps/details?id=com.king.candycrushsaga')).toBe('com.king.candycrushsaga');
      expect(extractGooglePlayPackage('https://play.google.com/store/apps/details?id=com.mojang.minecraftpe')).toBe('com.mojang.minecraftpe');
    });

    it('should return null for invalid URLs', () => {
      expect(extractGooglePlayPackage('')).toBeNull();
      expect(extractGooglePlayPackage('https://example.com')).toBeNull();
      expect(extractGooglePlayPackage('not a package')).toBeNull();
    });

    it('should handle package names with underscores', () => {
      expect(extractGooglePlayPackage('com.example.my_app')).toBe('com.example.my_app');
    });
  });
});

describe('URL Validation', () => {
  it('should accept various valid iOS URL formats', () => {
    const validUrls = [
      'https://apps.apple.com/us/app/clash-of-clans/id529479190',
      'https://apps.apple.com/app/id529479190',
      'https://itunes.apple.com/us/app/clash-of-clans/id529479190',
      'id529479190',
      '529479190',
    ];

    validUrls.forEach(url => {
      expect(extractIosAppId(url)).not.toBeNull();
    });
  });

  it('should accept various valid Google Play URL formats', () => {
    const validUrls = [
      'https://play.google.com/store/apps/details?id=com.supercell.clashofclans',
      'https://play.google.com/store/apps/details?id=com.supercell.clashofclans&hl=en&gl=US',
      'com.supercell.clashofclans',
    ];

    validUrls.forEach(url => {
      expect(extractGooglePlayPackage(url)).not.toBeNull();
    });
  });
});
