import { createCampaignBudget, createCampaign } from '../inngest/services/googleAds/campaignService';
import { CampaignStatus } from '../inngest/services/googleAds/types';

// Mock the google-ads-api Customer class
jest.mock('google-ads-api', () => ({
  enums: {
    EuPoliticalAdvertisingStatus: {
      DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING: 'DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING'
    }
  }
}));

// Create a mock Customer instance
const mockCustomer = {
  campaignBudgets: {
    create: jest.fn()
  },
  campaigns: {
    create: jest.fn()
  },
  campaignCriteria: {
    create: jest.fn()
  }
};

// Type assertion to Customer
const customer = mockCustomer as any;

describe('campaignService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createCampaignBudget', () => {
    it('should create campaign budget with valid inputs and return resource name', async () => {
      // Arrange: Set up mock response for successful budget creation
      const expectedResourceName = 'customers/123456/campaignBudgets/789';
      mockCustomer.campaignBudgets.create.mockResolvedValueOnce({
        results: [{ resource_name: expectedResourceName }]
      });

      const budgetName = 'Test Campaign Budget';
      const budgetAmountMicros = 1000000; // $10.00

      // Act: Call the function
      const result = await createCampaignBudget(customer, budgetName, budgetAmountMicros);

      // Assert: Verify the budget was created with correct parameters
      expect(mockCustomer.campaignBudgets.create).toHaveBeenCalledWith([{
        name: budgetName,
        amount_micros: budgetAmountMicros,
        delivery_method: "STANDARD",
        explicitly_shared: false,
      }]);

      // Assert: Verify the function returns the correct resource name
      expect(result).toBe(expectedResourceName);
    });

    it('should throw error when budget creation fails to return resource name', async () => {
      // Arrange: Set up mock response with missing resource name
      mockCustomer.campaignBudgets.create.mockResolvedValueOnce({
        results: [{}] // Missing resource_name
      });

      const budgetName = 'Test Campaign Budget';
      const budgetAmountMicros = 1000000;

      // Act & Assert: Verify the function throws appropriate error
      await expect(createCampaignBudget(customer, budgetName, budgetAmountMicros))
        .rejects.toThrow('Failed to create campaign budget: No resource name returned.');
    });
  });

  describe('createCampaign', () => {
    const budgetResourceName = 'customers/123456/campaignBudgets/789';
    const campaignName = 'Test Campaign';
    const campaignStatus: CampaignStatus = 'PAUSED';

    it('should create campaign with valid inputs and single location ID', async () => {
      // Arrange: Set up mock responses for successful campaign creation
      const campaignResourceName = 'customers/123456/campaigns/101';
      mockCustomer.campaigns.create.mockResolvedValueOnce({
        results: [{ resource_name: campaignResourceName }]
      });
      mockCustomer.campaignCriteria.create.mockResolvedValueOnce({
        results: [{ resource_name: 'customers/123456/campaignCriteria/1' }]
      });

      const locationIds = ['2840']; // USA location ID

      // Act: Call the function
      const result = await createCampaign(customer, campaignName, budgetResourceName, campaignStatus, locationIds);

      // Assert: Verify campaign creation was called with correct parameters
      expect(mockCustomer.campaigns.create).toHaveBeenCalledWith([{
        name: campaignName,
        advertising_channel_type: "SEARCH",
        status: campaignStatus,
        campaign_budget: budgetResourceName,
        network_settings: {
          target_google_search_network: true,
          target_search_network: false,
          target_content_network: false,
          target_partner_search_network: false,
        },
        contains_eu_political_advertising: 'DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING',
        // Note: TARGET_SPEND bidding strategy without hardcoded CPC ceiling
        target_spend: {},
      }]);

      // Assert: Verify location targeting was created for the single location
      expect(mockCustomer.campaignCriteria.create).toHaveBeenCalledWith([{
        campaign: campaignResourceName,
        location: {
          geo_target_constant: 'geoTargetConstants/2840',
        },
      }]);

      // Assert: Verify the function returns the correct resource name
      expect(result).toBe(campaignResourceName);
    });

    it('should create campaign with valid inputs and multiple location IDs', async () => {
      // Arrange: Set up mock responses for successful campaign creation
      const campaignResourceName = 'customers/123456/campaigns/102';
      mockCustomer.campaigns.create.mockResolvedValueOnce({
        results: [{ resource_name: campaignResourceName }]
      });
      mockCustomer.campaignCriteria.create.mockResolvedValueOnce({
        results: [
          { resource_name: 'customers/123456/campaignCriteria/2' },
          { resource_name: 'customers/123456/campaignCriteria/3' }
        ]
      });

      const locationIds = ['2840', '2936']; // USA and UK location IDs

      // Act: Call the function
      const result = await createCampaign(customer, campaignName, budgetResourceName, campaignStatus, locationIds);

      // Assert: Verify campaign creation was called correctly
      expect(mockCustomer.campaigns.create).toHaveBeenCalledWith([expect.objectContaining({
        name: campaignName,
        campaign_budget: budgetResourceName,
        target_spend: {} // No hardcoded CPC ceiling
      })]);

      // Assert: Verify location targeting was created for both locations
      expect(mockCustomer.campaignCriteria.create).toHaveBeenCalledWith([
        {
          campaign: campaignResourceName,
          location: {
            geo_target_constant: 'geoTargetConstants/2840',
          },
        },
        {
          campaign: campaignResourceName,
          location: {
            geo_target_constant: 'geoTargetConstants/2936',
          },
        }
      ]);

      // Assert: Verify the function returns the correct resource name
      expect(result).toBe(campaignResourceName);
    });

    it('should throw error when locationIds array is empty', async () => {
      // Arrange: Empty location IDs array
      const emptyLocationIds: string[] = [];

      // Act & Assert: Verify the function throws appropriate error
      await expect(createCampaign(customer, campaignName, budgetResourceName, campaignStatus, emptyLocationIds))
        .rejects.toThrow('Location IDs array cannot be empty for campaign targeting');

      // Assert: Verify that campaign creation was NOT called
      expect(mockCustomer.campaigns.create).not.toHaveBeenCalled();
      expect(mockCustomer.campaignCriteria.create).not.toHaveBeenCalled();
    });

    it('should throw error when locationIds is undefined', async () => {
      // Act & Assert: Verify the function throws appropriate error for undefined locationIds
      await expect(createCampaign(customer, campaignName, budgetResourceName, campaignStatus, undefined!))
        .rejects.toThrow('Location IDs array cannot be empty for campaign targeting');

      // Assert: Verify that campaign creation was NOT called
      expect(mockCustomer.campaigns.create).not.toHaveBeenCalled();
      expect(mockCustomer.campaignCriteria.create).not.toHaveBeenCalled();
    });

    it('should throw error when locationIds is null', async () => {
      // Act & Assert: Verify the function throws appropriate error for null locationIds
      await expect(createCampaign(customer, campaignName, budgetResourceName, campaignStatus, null!))
        .rejects.toThrow('Location IDs array cannot be empty for campaign targeting');

      // Assert: Verify that campaign creation was NOT called
      expect(mockCustomer.campaigns.create).not.toHaveBeenCalled();
      expect(mockCustomer.campaignCriteria.create).not.toHaveBeenCalled();
    });

    it('should throw error when campaign creation fails to return resource name', async () => {
      // Arrange: Set up mock response with missing resource name
      mockCustomer.campaigns.create.mockResolvedValueOnce({
        results: [{}] // Missing resource_name for campaign
      });

      const locationIds = ['2840'];

      // Act & Assert: Verify the function throws appropriate error
      await expect(createCampaign(customer, campaignName, budgetResourceName, campaignStatus, locationIds))
        .rejects.toThrow('Failed to create campaign: No resource name returned.');

      // Assert: Verify location targeting was NOT attempted since campaign creation failed
      expect(mockCustomer.campaignCriteria.create).not.toHaveBeenCalled();
    });
  });
});
