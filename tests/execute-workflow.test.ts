import { executeWorkflowFunction } from '../inngest/workflows/executeWorkflow';

// Mock all the step functions
jest.mock('../inngest/functions/fetchGoogleSheets', () => ({
  fetchGoogleSheetsFunction: jest.fn(),
}));

jest.mock('../inngest/functions/generateAdCopy', () => ({
  generateAdCopyFunction: jest.fn(),
}));

jest.mock('../inngest/functions/editFields', () => ({
  editFieldsFunction: jest.fn(),
}));

jest.mock('../inngest/functions/appendToSheet', () => ({
  appendToSheetFunction: jest.fn(),
}));

jest.mock('../inngest/functions/createGoogleAdsCampaign', () => ({
  createGoogleAdsCampaignFunction: jest.fn(),
}));

jest.mock('../inngest/functions/updateSheet', () => ({
  updateSheetFunction: jest.fn(),
}));

// Import the mocked functions
import { fetchGoogleSheetsFunction } from '../inngest/functions/fetchGoogleSheets';
import { generateAdCopyFunction } from '../inngest/functions/generateAdCopy';
import { editFieldsFunction } from '../inngest/functions/editFields';
import { appendToSheetFunction } from '../inngest/functions/appendToSheet';
import { createGoogleAdsCampaignFunction } from '../inngest/functions/createGoogleAdsCampaign';
import { updateSheetFunction } from '../inngest/functions/updateSheet';

describe('executeWorkflowFunction', () => {
  const mockStep = {
    invoke: jest.fn(),
  };

  const mockEvent = {
    data: {
      userId: 'test-user-123',
      workflowId: 'test-workflow-456',
      spreadsheetId: 'test-spreadsheet-id',
      sheetName: 'Test Sheet',
      budgetMicros: 1000000, // $10
      locationIds: ['2840'], // USA
      keywordMatchType: 'EXACT',
      productData: {
        category: 'electronics',
        brand: 'Test Brand',
        features: ['AI-powered', 'Custom'],
      },
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('successful workflow execution', () => {
    beforeEach(() => {
      // Mock successful responses for all steps
      (mockStep.invoke as jest.Mock)
        .mockResolvedValueOnce({
          rows: [
            {
              productName: 'Test Product 1',
              targetAudience: 'Tech enthusiasts',
              budget: '$1000',
            },
            {
              productName: 'Test Product 2',
              targetAudience: 'Students',
              budget: '$500',
            },
          ],
          workflowId: 'test-workflow-456',
          userId: 'test-user-123',
        })
        .mockResolvedValueOnce({
          generatedCopies: [
            {
              headline: 'Test Headline 1',
              description: 'Test description 1',
              productName: 'Test Product 1',
              targetAudience: 'Tech enthusiasts',
              budget: '$1000',
            },
            {
              headline: 'Test Headline 2',
              description: 'Test description 2',
              productName: 'Test Product 2',
              targetAudience: 'Students',
              budget: '$500',
            },
          ],
          processedCount: 2,
        })
        .mockResolvedValueOnce({
          validatedCopies: [
            {
              headline: 'Test Headline 1',
              description: 'Test description 1',
              productName: 'Test Product 1',
              targetAudience: 'Tech enthusiasts',
              budget: '$1000',
              isValid: true,
              validationErrors: [],
            },
            {
              headline: 'Test Headline 2',
              description: 'Test description 2',
              productName: 'Test Product 2',
              targetAudience: 'Students',
              budget: '$500',
              isValid: true,
              validationErrors: [],
            },
          ],
          summary: {
            total: 2,
            valid: 2,
            fixed: 0,
            hasErrors: false,
          },
        })
        .mockResolvedValueOnce({
          success: true,
          totalRowsAppended: 2,
          timestamp: '2025-01-01T00:00:00.000Z',
          results: [],
          sheetData: {
            spreadsheetId: 'test-spreadsheet-id',
            sheetName: 'Ad Campaigns',
            range: 'A1:F2',
          },
        })
        .mockResolvedValueOnce({
          success: true,
          campaigns: [
            {
              campaignId: 'campaign-1',
              status: 'ENABLED',
              createdAt: '2025-01-01T00:00:00.000Z',
              name: 'Test Campaign 1',
              budget: '$1000',
              targetAudience: 'Tech enthusiasts',
              adGroups: [],
            },
            {
              campaignId: 'campaign-2',
              status: 'ENABLED',
              createdAt: '2025-01-01T00:00:00.000Z',
              name: 'Test Campaign 2',
              budget: '$500',
              targetAudience: 'Students',
              adGroups: [],
            },
          ],
          totalCampaigns: 2,
          createdAt: '2025-01-01T00:00:00.000Z',
          campaignIds: ['campaign-1', 'campaign-2'],
          accountInfo: {
            customerId: 'test-customer-id',
            accountName: 'Test Account',
          },
        })
        .mockResolvedValueOnce({
          success: true,
          rowsUpdated: 2,
          totalRows: 2,
          timestamp: '2025-01-01T00:00:00.000Z',
          updatedRows: [],
          sheetInfo: {},
          summary: {},
        });
    });

    it('should execute the complete workflow successfully', async () => {
      // Access the function handler directly
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const handler = (executeWorkflowFunction as any).handler || (executeWorkflowFunction as any).fn;
      const result = await handler({ event: mockEvent, step: mockStep });

      expect(result.success).toBe(true);
      expect(result.workflowId).toBe('test-workflow-456');
      expect(result.userId).toBe('test-user-123');
      expect(result.startedAt).toBeDefined();
      expect(result.completedAt).toBeDefined();

      // Check that all steps were called with correct parameters
      expect(mockStep.invoke).toHaveBeenCalledTimes(6);

      // Step 1: fetch-google-sheets
      expect(mockStep.invoke).toHaveBeenNthCalledWith(1, 'fetch-google-sheets', {
        function: fetchGoogleSheetsFunction,
        data: {
          workflowId: 'test-workflow-456',
          userId: 'test-user-123',
        },
      });

      // Step 2: generate-ad-copy
      expect(mockStep.invoke).toHaveBeenNthCalledWith(2, 'generate-ad-copy', {
        function: generateAdCopyFunction,
        data: {
          rows: expect.any(Array),
          productData: {
            category: 'electronics',
            brand: 'Test Brand',
            features: ['AI-powered', 'Custom'],
          },
        },
      });

      // Step 3: edit-fields
      expect(mockStep.invoke).toHaveBeenNthCalledWith(3, 'edit-fields', {
        function: editFieldsFunction,
        data: {
          generatedCopies: expect.any(Array),
        },
      });

      // Step 4: append-to-sheet
      expect(mockStep.invoke).toHaveBeenNthCalledWith(4, 'append-to-sheet', {
        function: appendToSheetFunction,
        data: {
          validatedCopies: expect.any(Array),
        },
      });

      // Step 5: create-google-ads-campaign
      expect(mockStep.invoke).toHaveBeenNthCalledWith(5, 'create-google-ads-campaign', {
        function: createGoogleAdsCampaignFunction,
        data: {
          sheetData: expect.any(Object),
          totalRowsAppended: 2,
          timestamp: expect.any(String),
        },
      });

      // Step 6: update-sheet
      expect(mockStep.invoke).toHaveBeenNthCalledWith(6, 'update-sheet', {
        function: updateSheetFunction,
        data: {
          campaignIds: ['campaign-1', 'campaign-2'],
          totalCampaigns: 2,
          createdAt: expect.any(String),
          accountInfo: expect.any(Object),
        },
      });

      // Check final result structure
      expect(result.steps.fetchSheets.success).toBe(true);
      expect(result.steps.fetchSheets.rows).toBe(2);
      expect(result.steps.generateCopy.success).toBe(true);
      expect(result.steps.generateCopy.copiesGenerated).toBe(2);
      expect(result.steps.validateFields.success).toBe(true);
      expect(result.steps.validateFields.validCopies).toBe(2);
      expect(result.steps.appendToSheet.success).toBe(true);
      expect(result.steps.appendToSheet.rowsAppended).toBe(2);
      expect(result.steps.createCampaigns.success).toBe(true);
      expect(result.steps.createCampaigns.campaignsCreated).toBe(2);
      expect(result.steps.updateSheet.success).toBe(true);
      expect(result.steps.updateSheet.rowsUpdated).toBe(2);

      expect(result.summary.totalProducts).toBe(2);
      expect(result.summary.totalCampaigns).toBe(2);
      expect(result.summary.totalRowsUpdated).toBe(2);
    });

    it('should use default productData when not provided', async () => {
      const eventWithoutProductData = {
        data: {
          userId: 'test-user-123',
          workflowId: 'test-workflow-456',
          spreadsheetId: 'test-spreadsheet-id',
          sheetName: 'Test Sheet',
          budgetMicros: 1000000,
          locationIds: ['2840'],
          keywordMatchType: 'EXACT',
          // productData is optional, so not providing it
        },
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const handler = (executeWorkflowFunction as any).handler || (executeWorkflowFunction as any).fn;
      await handler({ event: eventWithoutProductData, step: mockStep });

      // Step 2 should use default productData
      expect(mockStep.invoke).toHaveBeenNthCalledWith(2, 'generate-ad-copy', {
        function: generateAdCopyFunction,
        data: {
          rows: expect.any(Array),
          productData: {
            category: 'electronics',
            brand: 'AI Ads SaaS',
            features: ['AI-powered', 'Automated', 'Optimized'],
          },
        },
      });
    });
  });

  describe('workflow execution with errors', () => {
    it('should handle errors in step execution and return failure result', async () => {
      // Mock the first step to succeed, but the second step to fail
      (mockStep.invoke as jest.Mock)
        .mockResolvedValueOnce({
          rows: [
            {
              productName: 'Test Product 1',
              targetAudience: 'Tech enthusiasts',
              budget: '$1000',
            },
          ],
          workflowId: 'test-workflow-456',
          userId: 'test-user-123',
        })
        .mockRejectedValueOnce(new Error('Ad copy generation failed'));

      // Mock console.error to avoid console output during tests
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const handler = (executeWorkflowFunction as any).handler || (executeWorkflowFunction as any).fn;

      // Execute the workflow and expect it to throw
      await expect(
        handler({ event: mockEvent, step: mockStep })
      ).rejects.toThrow('Workflow execution failed: Ad copy generation failed');

      // Verify console.error was called
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'AI Ads workflow failed for workflow: test-workflow-456',
        expect.any(Error)
      );

      consoleErrorSpy.mockRestore();
    });

    it('should handle validation errors in input data', async () => {
      const invalidEvent = {
        data: {
          // Missing required userId
          workflowId: 'test-workflow-456',
        },
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const handler = (executeWorkflowFunction as any).handler || (executeWorkflowFunction as any).fn;

      await expect(
        handler({ event: invalidEvent, step: mockStep })
      ).rejects.toThrow(); // Should throw due to Zod validation
    });

    it('should reject workflow with invalid budgetMicros (negative)', async () => {
      const invalidEvent = {
        data: {
          ...mockEvent.data,
          budgetMicros: -1000000, // Negative budget
        },
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const handler = (executeWorkflowFunction as any).handler || (executeWorkflowFunction as any).fn;

      await expect(
        handler({ event: invalidEvent, step: mockStep })
      ).rejects.toThrow('Budget must be a positive number'); // Should throw due to Zod validation
    });

    it('should reject workflow with invalid budgetMicros (zero)', async () => {
      const invalidEvent = {
        data: {
          ...mockEvent.data,
          budgetMicros: 0, // Zero budget
        },
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const handler = (executeWorkflowFunction as any).handler || (executeWorkflowFunction as any).fn;

      await expect(
        handler({ event: invalidEvent, step: mockStep })
      ).rejects.toThrow('Budget must be a positive number'); // Should throw due to Zod validation
    });

    it('should reject workflow with empty locationIds array', async () => {
      const invalidEvent = {
        data: {
          ...mockEvent.data,
          locationIds: [], // Empty array
        },
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const handler = (executeWorkflowFunction as any).handler || (executeWorkflowFunction as any).fn;

      await expect(
        handler({ event: invalidEvent, step: mockStep })
      ).rejects.toThrow('At least one location ID is required'); // Should throw due to Zod validation
    });

    it('should reject workflow with invalid keywordMatchType', async () => {
      const invalidEvent = {
        data: {
          ...mockEvent.data,
          keywordMatchType: 'INVALID_TYPE', // Invalid keyword match type
        },
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const handler = (executeWorkflowFunction as any).handler || (executeWorkflowFunction as any).fn;

      await expect(
        handler({ event: invalidEvent, step: mockStep })
      ).rejects.toThrow('Invalid enum value'); // Should throw due to Zod validation
    });
  });
});
