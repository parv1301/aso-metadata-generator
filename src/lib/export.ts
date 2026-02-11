/**
 * ASO Metadata Generator - Export Utilities
 * 
 * Functions for exporting metadata candidates to various formats
 * compatible with App Store Connect and Google Play Console.
 */

import { MetadataCandidate, ExportRow } from './types';

/**
 * Convert a candidate to CSV format for App Store Connect / Play Console
 */
export function candidateToCSV(candidate: MetadataCandidate): string {
  const headers = [
    'Platform',
    'Title',
    'Subtitle',
    'Keywords',
    'Short Description',
    'Long Description (Preview)',
    'Title Chars',
    'Subtitle Chars',
    'Keywords Chars',
    'Short Desc Chars',
    'Confidence',
    'Risk',
  ];

  const iosRow = [
    'iOS',
    escapeCSV(candidate.ios_title),
    escapeCSV(candidate.ios_subtitle),
    escapeCSV(candidate.ios_keyword_field),
    '', // No short description for iOS
    '', // No long description for iOS
    candidate.ios_title_chars.toString(),
    candidate.ios_subtitle_chars.toString(),
    candidate.ios_keyword_field_chars.toString(),
    '',
    candidate.confidence.toFixed(2),
    escapeCSV(candidate.risk),
  ];

  const gpRow = [
    'Google Play',
    escapeCSV(candidate.gp_title),
    '', // No subtitle for GP
    '', // No keywords field for GP
    escapeCSV(candidate.gp_short),
    escapeCSV(candidate.gp_long_preview),
    candidate.gp_title_chars.toString(),
    '',
    '',
    candidate.gp_short_chars.toString(),
    candidate.confidence.toFixed(2),
    escapeCSV(candidate.risk),
  ];

  return [
    headers.join(','),
    iosRow.join(','),
    gpRow.join(','),
  ].join('\n');
}

/**
 * Escape a value for CSV (handle quotes and commas)
 */
function escapeCSV(value: string): string {
  if (!value) return '';
  // If value contains comma, newline, or quote, wrap in quotes and escape internal quotes
  if (value.includes(',') || value.includes('\n') || value.includes('"')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Export a candidate as a downloadable CSV file
 */
export function exportToCSV(candidate: MetadataCandidate): void {
  const csv = candidateToCSV(candidate);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = `aso-metadata-candidate-${candidate.id}-${Date.now()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Format candidate for clipboard (plain text format)
 */
export function candidateToText(candidate: MetadataCandidate): string {
  return `
ASO Metadata - Candidate ${candidate.id}
======================================

iOS APP STORE
-------------
Title (${candidate.ios_title_chars}/30):
${candidate.ios_title}

Subtitle (${candidate.ios_subtitle_chars}/30):
${candidate.ios_subtitle}

Keywords (${candidate.ios_keyword_field_chars}/100):
${candidate.ios_keyword_field}


GOOGLE PLAY STORE
-----------------
Title (${candidate.gp_title_chars}/30):
${candidate.gp_title}

Short Description (${candidate.gp_short_chars}/80):
${candidate.gp_short}

Long Description (preview):
${candidate.gp_long_preview}


ANALYSIS
--------
Covered Keywords: ${candidate.covered_keywords.join(', ')}
Coverage Estimate: ${candidate.estimated_coverage_lift}
Confidence Score: ${(candidate.confidence * 100).toFixed(0)}%
Risk: ${candidate.risk}
`.trim();
}

/**
 * Copy candidate to clipboard
 */
export async function copyToClipboard(candidate: MetadataCandidate): Promise<boolean> {
  try {
    const text = candidateToText(candidate);
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    console.error('Failed to copy to clipboard:', err);
    // Fallback for older browsers
    try {
      const textArea = document.createElement('textarea');
      textArea.value = candidateToText(candidate);
      textArea.style.position = 'fixed';
      textArea.style.left = '-9999px';
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      return true;
    } catch (fallbackErr) {
      console.error('Fallback copy failed:', fallbackErr);
      return false;
    }
  }
}

/**
 * Export rows for App Store Connect bulk upload format
 */
export function toAppStoreConnectFormat(candidate: MetadataCandidate, locale: string): ExportRow {
  return {
    platform: 'ios',
    locale,
    title: candidate.ios_title,
    subtitle: candidate.ios_subtitle,
    keywords: candidate.ios_keyword_field,
  };
}

/**
 * Export rows for Google Play Console bulk upload format
 */
export function toPlayConsoleFormat(candidate: MetadataCandidate, locale: string): ExportRow {
  return {
    platform: 'google_play',
    locale,
    title: candidate.gp_title,
    short_description: candidate.gp_short,
    long_description: candidate.gp_long_preview,
  };
}
