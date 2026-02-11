/**
 * ASO Metadata Generator - API Route: /api/generate
 * 
 * This endpoint handles metadata generation requests.
 * 
 * Flow:
 * 1. Validate input
 * 2. Process keywords (normalization, deduplication)
 * 3. Generate candidates via OpenAI
 * 4. Validate candidates against policy rules
 * 5. Apply auto-fixes if enabled
 * 6. Return candidates with validation warnings
 */

import { NextRequest, NextResponse } from 'next/server';
import { MetadataFormInput, GenerateResponse, MetadataCandidate } from '@/lib/types';
import { validateFormInput, validateCandidate, autoFixCandidate } from '@/lib/validators';
import { generateCandidates } from '@/lib/openai';
import { processKeywords, tierKeywords } from '@/lib/keywords';

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  
  try {
    // Parse request body
    const body = await request.json();
    const input = body.input as MetadataFormInput;
    
    // Step 1: Validate input
    const inputValidation = validateFormInput(input as unknown as Record<string, unknown>);
    if (!inputValidation.isValid) {
      return NextResponse.json(
        { 
          error: 'Invalid input', 
          details: inputValidation.errors.join('; ') 
        },
        { status: 400 }
      );
    }
    
    // Step 2: Process keywords
    const keywordResult = processKeywords(
      input.iosKeywordBank,
      input.currentIosTitle,
      input.currentIosSubtitle
    );
    
    const tiered = tierKeywords(input.keywordList);
    
    // Step 3: Generate candidates via OpenAI
    let candidates: MetadataCandidate[];
    try {
      candidates = await generateCandidates(input);
    } catch (openaiError) {
      console.error('OpenAI generation error:', openaiError);
      return NextResponse.json(
        { 
          error: 'Failed to generate metadata candidates',
          details: openaiError instanceof Error ? openaiError.message : 'Unknown error'
        },
        { status: 500 }
      );
    }
    
    // Step 4 & 5: Validate and optionally auto-fix candidates
    const validationWarnings: string[] = [];
    const processedCandidates: MetadataCandidate[] = [];
    
    for (let candidate of candidates) {
      // Update keyword field from our processed keywords
      candidate = {
        ...candidate,
        ios_keyword_field: keywordResult.formattedField,
        ios_keyword_field_chars: keywordResult.charCount,
      };
      
      // Validate
      const validation = validateCandidate(candidate);
      
      // Auto-fix if enabled
      if (input.autoFix && !validation.isValid) {
        const { candidate: fixedCandidate, changes } = autoFixCandidate(candidate);
        
        if (changes.length > 0) {
          // Re-validate after fix
          const revalidation = validateCandidate(fixedCandidate);
          
          // Add fix info to warnings
          validationWarnings.push(
            `Candidate ${candidate.id} — Auto-fixed: ${changes.join(', ')}`
          );
          
          // Use fixed version if it's better
          if (revalidation.isValid || revalidation.warnings.length < validation.warnings.length) {
            candidate = fixedCandidate;
          }
        }
      }
      
      // Add remaining validation warnings
      const finalValidation = validateCandidate(candidate);
      validationWarnings.push(...finalValidation.warnings);
      
      processedCandidates.push(candidate);
    }
    
    // Step 6: Build response
    const response: GenerateResponse = {
      candidates: processedCandidates,
      validation_warnings: Array.from(new Set(validationWarnings)), // Dedupe warnings
      processing_stats: {
        keywordsProcessed: keywordResult.finalKeywords.length,
        keywordsExcluded: keywordResult.excludedFromTitle.length + 
                         keywordResult.removedDuplicates.length + 
                         keywordResult.removedStopWords.length,
        generationTimeMs: Date.now() - startTime,
      },
    };
    
    return NextResponse.json(response);
    
  } catch (error) {
    console.error('Generate API error:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

// Health check endpoint
export async function GET() {
  return NextResponse.json({ 
    status: 'ok',
    service: 'ASO Metadata Generator API',
    timestamp: new Date().toISOString(),
  });
}
