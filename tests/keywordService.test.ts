import { createKeywords } from '../inngest/services/googleAds/keywordService';
import type { KeywordMatchType } from '../inngest/services/googleAds/types';

// Create a mock Customer instance
const mockCustomer = {
  adGroupCriteria: {
    create: jest.fn()
  }
};

// Type assertion to Customer
const customer = mockCustomer as unknown as { adGroupCriteria: { create: jest.MockedFunction<any> } };

describe('keywordService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation();
    jest.spyOn(console, 'error').mockImplementation();
    jest.spyOn(console, 'warn').mockImplementation();
  });

  afterEach(() => {
    (console.log as jest.Mock).mockRestore();
    (console.error as jest.Mock).mockRestore();
    (console.warn as jest.Mock).mockRestore();
  });

  describe('createKeywords', () => {
    const adGroupResourceName = 'customers/123456/adGroups/456';
    const testKeywords = ['test keyword 1', 'test keyword 2'];

    it('should create keywords with EXACT match type correctly', async () => {
      // Arrange: Set up mock response for successful keyword creation
      const expectedResourceNames = [
        'customers/123456/adGroupCriteria/789',
        'customers/123456/adGroupCriteria/790'
      ];
      mockCustomer.adGroupCriteria.create.mockResolvedValueOnce({
        results: [
          { resource_name: expectedResourceNames[0] },
          { resource_name: expectedResourceNames[1] }
        ]
      });

      const keywordMatchType: KeywordMatchType = 'EXACT';

      // Act: Call the function
      const result = await createKeywords(customer, adGroupResourceName, testKeywords, keywordMatchType);

      // Assert: Verify the API call was made with correct keyword operations
      expect(mockCustomer.adGroupCriteria.create).toHaveBeenCalledWith([
        {
          ad_group: adGroupResourceName,
          status: "PAUSED",
          keyword: {
            text: testKeywords[0],
            match_type: keywordMatchType,
          },
        },
        {
          ad_group: adGroupResourceName,
          status: "PAUSED",
          keyword: {
            text: testKeywords[1],
            match_type: keywordMatchType,
          },
        }
      ]);

      // Assert: Verify the result contains all resource names
      expect(result).toEqual(expectedResourceNames);

      // Assert: Verify console.log was called with correct message
      expect(console.log).toHaveBeenCalledWith(`Created ${expectedResourceNames.length} keywords with ${keywordMatchType} match type`);
    });

    it('should create keywords with PHRASE match type correctly', async () => {
      // Arrange: Set up mock response for successful keyword creation
      const expectedResourceNames = ['customers/123456/adGroupCriteria/791'];
      mockCustomer.adGroupCriteria.create.mockResolvedValueOnce({
        results: [{ resource_name: expectedResourceNames[0] }]
      });

      const keywordMatchType: KeywordMatchType = 'PHRASE';

      // Act: Call the function
      const result = await createKeywords(customer, adGroupResourceName, [testKeywords[0]], keywordMatchType);

      // Assert: Verify the API call was made with PHRASE match type
      expect(mockCustomer.adGroupCriteria.create).toHaveBeenCalledWith([
        expect.objectContaining({
          keyword: {
            text: testKeywords[0],
            match_type: keywordMatchType,
          },
        })
      ]);

      // Assert: Verify the result contains the resource name
      expect(result).toEqual(expectedResourceNames);

      // Assert: Verify console.log was called with correct message
      expect(console.log).toHaveBeenCalledWith(`Created ${expectedResourceNames.length} keywords with ${keywordMatchType} match type`);
    });

    it('should create keywords with BROAD match type correctly', async () => {
      // Arrange: Set up mock response for successful keyword creation
      const expectedResourceNames = [
        'customers/123456/adGroupCriteria/792',
        'customers/123456/adGroupCriteria/793',
        'customers/123456/adGroupCriteria/794'
      ];
      mockCustomer.adGroupCriteria.create.mockResolvedValueOnce({
        results: [
          { resource_name: expectedResourceNames[0] },
          { resource_name: expectedResourceNames[1] },
          { resource_name: expectedResourceNames[2] }
        ]
      });

      const keywordMatchType: KeywordMatchType = 'BROAD';

      // Act: Call the function
      const result = await createKeywords(customer, adGroupResourceName, testKeywords.concat('extra keyword'), keywordMatchType);

      // Assert: Verify the API call was made with BROAD match type
      const keywordOperations = mockCustomer.adGroupCriteria.create.mock.calls[0][0];
      expect(keywordOperations).toHaveLength(3); // 3 keywords total
      expect(keywordOperations[0].keyword.match_type).toBe(keywordMatchType);
      expect(keywordOperations[1].keyword.match_type).toBe(keywordMatchType);
      expect(keywordOperations[2].keyword.match_type).toBe(keywordMatchType);

      // Assert: Verify the result contains all resource names
      expect(result).toEqual(expectedResourceNames);

      // Assert: Verify console.log was called with correct message
      expect(console.log).toHaveBeenCalledWith(`Created ${expectedResourceNames.length} keywords with ${keywordMatchType} match type`);
    });

    it('should throw error when keywordMatchType is invalid', async () => {
      // Arrange: Invalid keyword match type
      const invalidMatchType = 'INVALID_TYPE' as unknown as KeywordMatchType; // Force invalid value for testing

      // Act & Assert: Verify the function throws appropriate error
      await expect(createKeywords(customer, adGroupResourceName, testKeywords, invalidMatchType))
        .rejects.toThrow('Invalid keyword match type: INVALID_TYPE. Must be EXACT, PHRASE, or BROAD');

      // Assert: Verify that API call was NOT made for invalid input
      expect(mockCustomer.adGroupCriteria.create).not.toHaveBeenCalled();
    });

    it('should return empty array when keywords array is empty', async () => {
      // Arrange: Empty keywords array and mock API response
      const emptyKeywords: string[] = [];
      const keywordMatchType: KeywordMatchType = 'EXACT';
      mockCustomer.adGroupCriteria.create.mockResolvedValueOnce({
        results: [] // Empty results for empty operations
      });

      // Act: Call the function
      const result = await createKeywords(customer, adGroupResourceName, emptyKeywords, keywordMatchType);

      // Assert: Verify empty array is returned
      expect(result).toEqual([]);

      // Assert: Verify API call was made with empty operations array
      expect(mockCustomer.adGroupCriteria.create).toHaveBeenCalledWith([]);

      // Assert: Verify console.log was called with 0 keywords
      expect(console.log).toHaveBeenCalledWith('Created 0 keywords with EXACT match type');
    });

    it('should throw error when API fails to return resource names for keywords', async () => {
      // Arrange: Set up mock response with missing resource names
      mockCustomer.adGroupCriteria.create.mockResolvedValueOnce({
        results: [
          {}, // Missing resource_name for first keyword
          {}  // Missing resource_name for second keyword
        ]
      });

      const keywordMatchType: KeywordMatchType = 'EXACT';

      // Act & Assert: Verify the function throws appropriate error
      await expect(createKeywords(customer, adGroupResourceName, testKeywords, keywordMatchType))
        .rejects.toThrow('Failed to create any keywords: No resource names returned.');

      // Assert: Verify console.warn was called for missing resource names
      expect(console.warn).toHaveBeenCalledWith('Keyword creation did not return a resource name for one or more keywords.');
    });

    it('should handle partial failures in keyword creation', async () => {
      // Arrange: Set up mock response with mixed success/failure results
      const expectedResourceNames = ['customers/123456/adGroupCriteria/795'];
      mockCustomer.adGroupCriteria.create.mockResolvedValueOnce({
        results: [
          { resource_name: expectedResourceNames[0] },
          {} // Missing resource_name for second keyword
        ]
      });

      const keywordMatchType: KeywordMatchType = 'EXACT';

      // Act: Call the function
      const result = await createKeywords(customer, adGroupResourceName, testKeywords, keywordMatchType);

      // Assert: Verify only successful resource names are returned
      expect(result).toEqual(expectedResourceNames);

      // Assert: Verify console.warn was called for missing resource name
      expect(console.warn).toHaveBeenCalledWith('Keyword creation did not return a resource name for one or more keywords.');

      // Assert: Verify console.log was called with correct count (1 successful keyword)
      expect(console.log).toHaveBeenCalledWith('Created 1 keywords with EXACT match type');
    });

    it('should handle API exceptions correctly', async () => {
      // Arrange: Set up mock to throw API error
      const apiError = new Error('Google Ads API Error');
      mockCustomer.adGroupCriteria.create.mockRejectedValueOnce(apiError);

      const keywordMatchType: KeywordMatchType = 'EXACT';

      // Act & Assert: Verify the function throws the API error
      await expect(createKeywords(customer, adGroupResourceName, testKeywords, keywordMatchType))
        .rejects.toThrow('Google Ads API Error');

      // Assert: Verify console.error was called with the error
      expect(console.error).toHaveBeenCalledWith('Failed to create keywords:', apiError);
    });
  });
});
