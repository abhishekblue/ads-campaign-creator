import { validateAdData } from '../inngest/services/googleAds/dataValidator';
import type { KeywordMatchType } from '../inngest/services/googleAds/types';

describe('validateAdData', () => {
  const validCampaignName = 'Test Campaign';
  const validAdGroupName = 'Test Ad Group';
  const validHeadline = 'This is a test headline';
  const validDescription = 'This is a test description.';
  const validFinalUrl = 'https://example.com';
  const validHeadlines = [validHeadline, validHeadline, validHeadline];
  const validDescriptions = [validDescription, validDescription];

  describe('budgetMicros validation', () => {
    it('should pass validation with valid positive budgetMicros', () => {
      const budgetMicros = 1000000; // $10 in micros
      const locationIds = ['1', '2840'];
      const keywordMatchType: KeywordMatchType = 'EXACT';

      expect(() => {
        validateAdData(
          validCampaignName,
          validAdGroupName,
          budgetMicros,
          validHeadlines,
          validDescriptions,
          validFinalUrl,
          locationIds,
          keywordMatchType
        );
      }).not.toThrow();
    });

    it('should fail validation with zero budgetMicros', () => {
      const budgetMicros = 0;
      const locationIds = ['2840'];
      const keywordMatchType: KeywordMatchType = 'EXACT';

      expect(() => {
        validateAdData(
          validCampaignName,
          validAdGroupName,
          budgetMicros,
          validHeadlines,
          validDescriptions,
          validFinalUrl,
          locationIds,
          keywordMatchType
        );
      }).toThrow('Validation Error: Budget (micros) must be a positive number.');
    });

    it('should fail validation with negative budgetMicros', () => {
      const budgetMicros = -1000000;
      const locationIds = ['2840'];
      const keywordMatchType: KeywordMatchType = 'EXACT';

      expect(() => {
        validateAdData(
          validCampaignName,
          validAdGroupName,
          budgetMicros,
          validHeadlines,
          validDescriptions,
          validFinalUrl,
          locationIds,
          keywordMatchType
        );
      }).toThrow('Validation Error: Budget (micros) must be a positive number.');
    });
  });

  describe('locationIds validation', () => {
    it('should pass validation with non-empty locationIds array', () => {
      const budgetMicros = 1000000;
      const locationIds = ['2840', '2850'];
      const keywordMatchType: KeywordMatchType = 'EXACT';

      expect(() => {
        validateAdData(
          validCampaignName,
          validAdGroupName,
          budgetMicros,
          validHeadlines,
          validDescriptions,
          validFinalUrl,
          locationIds,
          keywordMatchType
        );
      }).not.toThrow();
    });

    it('should pass validation with single locationId', () => {
      const budgetMicros = 1000000;
      const locationIds = ['2840'];
      const keywordMatchType: KeywordMatchType = 'EXACT';

      expect(() => {
        validateAdData(
          validCampaignName,
          validAdGroupName,
          budgetMicros,
          validHeadlines,
          validDescriptions,
          validFinalUrl,
          locationIds,
          keywordMatchType
        );
      }).not.toThrow();
    });

    it('should fail validation with empty locationIds array', () => {
      const budgetMicros = 1000000;
      const locationIds: string[] = [];
      const keywordMatchType: KeywordMatchType = 'EXACT';

      expect(() => {
        validateAdData(
          validCampaignName,
          validAdGroupName,
          budgetMicros,
          validHeadlines,
          validDescriptions,
          validFinalUrl,
          locationIds,
          keywordMatchType
        );
      }).toThrow('Validation Error: At least one location ID is required.');
    });
  });

  describe('keywordMatchType validation', () => {
    it('should pass validation with EXACT keywordMatchType', () => {
      const budgetMicros = 1000000;
      const locationIds = ['2840'];
      const keywordMatchType: KeywordMatchType = 'EXACT';

      expect(() => {
        validateAdData(
          validCampaignName,
          validAdGroupName,
          budgetMicros,
          validHeadlines,
          validDescriptions,
          validFinalUrl,
          locationIds,
          keywordMatchType
        );
      }).not.toThrow();
    });

    it('should pass validation with PHRASE keywordMatchType', () => {
      const budgetMicros = 1000000;
      const locationIds = ['2840'];
      const keywordMatchType: KeywordMatchType = 'PHRASE';

      expect(() => {
        validateAdData(
          validCampaignName,
          validAdGroupName,
          budgetMicros,
          validHeadlines,
          validDescriptions,
          validFinalUrl,
          locationIds,
          keywordMatchType
        );
      }).not.toThrow();
    });

    it('should pass validation with BROAD keywordMatchType', () => {
      const budgetMicros = 1000000;
      const locationIds = ['2840'];
      const keywordMatchType: KeywordMatchType = 'BROAD';

      expect(() => {
        validateAdData(
          validCampaignName,
          validAdGroupName,
          budgetMicros,
          validHeadlines,
          validDescriptions,
          validFinalUrl,
          locationIds,
          keywordMatchType
        );
      }).not.toThrow();
    });

    it('should fail validation with invalid keywordMatchType', () => {
      const budgetMicros = 1000000;
      const locationIds = ['2840'];
      const keywordMatchType = 'INVALID_TYPE' as unknown as KeywordMatchType; // Type assertion for testing invalid inputs

      expect(() => {
        validateAdData(
          validCampaignName,
          validAdGroupName,
          budgetMicros,
          validHeadlines,
          validDescriptions,
          validFinalUrl,
          locationIds,
          keywordMatchType
        );
      }).toThrow('Validation Error: Keyword match type must be EXACT, PHRASE, or BROAD.');
    });
  });
});
