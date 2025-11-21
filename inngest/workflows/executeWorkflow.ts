import { z } from 'zod';
import { inngest } from '../client';
import { checkTrialStatus, incrementCampaignCount } from '../../lib/services/usageTracking';

// Import all the step functions
import { fetchGoogleSheetsFunction } from '../functions/fetchGoogleSheets';
import { generateAdCopyFunction } from '../functions/generateAdCopy';
import { editFieldsFunction } from '../functions/editFields';
import { appendToSheetFunction } from '../functions/appendToSheet';
import { createGoogleAdsCampaignFunction } from '../functions/createGoogleAdsCampaign';
import { updateSheetFunction } from '../functions/updateSheet';

// Import types from step functions
import type { GoogleSheetsRow } from '../functions/fetchGoogleSheets';
import type { GeneratedAdCopy } from '../functions/generateAdCopy';
import type { ValidatedAdCopy } from '../functions/editFields';

// Define the schema for workflow input
const ExecuteWorkflowSchema = z.object({
  userId: z.string(),
  workflowId: z.string(),
  spreadsheetId: z.string(),
  sheetName: z.string(),
  budgetMicros: z.number().min(1, "Budget must be a positive number"),
  locationIds: z.array(z.string()).min(1, "At least one location ID is required"),
  keywordMatchType: z.enum(["EXACT", "PHRASE", "BROAD"]).refine((val) => ["EXACT", "PHRASE", "BROAD"].includes(val), {
    message: "Keyword match type must be EXACT, PHRASE, or BROAD"
  }),
  keywords: z.array(z.string()).min(1, "At least one keyword is required").default(['marketing', 'advertising']),
  finalUrl: z.string().url("Final URL must be a valid URL").default('https://example.com'),
  productData: z.object({
    category: z.string().optional(),
    brand: z.string().optional(),
    features: z.array(z.string()).optional(),
  }).optional(),
});

// Define interfaces for step results
interface FetchSheetsResult {
  rows: GoogleSheetsRow[];
  workflowId: string;
  userId: string;
}

interface GenerateCopyResult {
  generatedCopies: GeneratedAdCopy[];
  processedCount: number;
}

interface ValidateFieldsResult {
  validatedCopies: ValidatedAdCopy[];
  summary: {
    total: number;
    valid: number;
    fixed: number;
    hasErrors: boolean;
  };
}

interface AppendToSheetResult {
  success: boolean;
  totalRowsAppended: number;
  timestamp: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  results: any[]; // Inngest serializes this, so we use any for now
  sheetData: {
    spreadsheetId: string;
    sheetName: string;
    range: string;
  };
}

type CreateCampaignsResult =
  | {
      success: true;
      campaignResourceName: string;
      budgetResourceName: string;
      adGroupResourceName: string;
      adResourceName: string;
      keywordResourceNames: string[];
    }
  | {
      success: false;
      error: string;
    };

interface UpdateSheetResult {
  success: boolean;
  rowsUpdated: number;
  totalRows: number;
  timestamp: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  updatedRows: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sheetInfo: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  summary: any;
}

// Define the type for workflow result
export interface WorkflowResult {
  success: boolean;
  workflowId: string;
  userId: string;
  startedAt: string;
  completedAt: string;
  steps: {
    fetchSheets: {
      success: boolean;
      rows: number;
      data: FetchSheetsResult;
    };
    generateCopy: {
      success: boolean;
      copiesGenerated: number;
      data: GenerateCopyResult;
    };
    validateFields: {
      success: boolean;
      validCopies: number;
      fixedCopies: number;
      data: ValidateFieldsResult;
    };
    appendToSheet: {
      success: boolean;
      rowsAppended: number;
      data: AppendToSheetResult;
    };
    createCampaigns: {
      success: boolean;
      campaignsCreated: number;
      data: CreateCampaignsResult;
    };
    updateSheet: {
      success: boolean;
      rowsUpdated: number;
      data: UpdateSheetResult;
    };
  };
  summary: {
    totalProducts: number;
    totalCampaigns: number;
    totalRowsUpdated: number;
  };
}

// Create the main workflow function that chains all steps
export const executeWorkflowFunction = inngest.createFunction(
  { 
    id: 'execute-ai-ads-workflow',
    name: 'Execute AI Ads SaaS Workflow' 
  },
  { 
    event: 'workflow/execute' 
  },
  async ({ event, step }) => {
    let workflowResult: WorkflowResult;
    const startedAt = new Date().toISOString();

    // Extract workflowId and userId for error handling
    const workflowId = event.data?.workflowId || 'unknown';
    const userId = event.data?.userId || 'unknown';

    try {
      // Validate input data
      const { userId, workflowId, spreadsheetId, sheetName, productData, budgetMicros, locationIds, keywordMatchType, keywords, finalUrl } = ExecuteWorkflowSchema.parse(event.data);

      console.log(`Starting AI Ads workflow for user: ${userId}, workflow: ${workflowId}`);

      // Check trial status at the beginning of workflow execution
      console.log('Checking trial status for user:', userId);
      const trialStatus = await step.run('check-trial-status', async () => {
        try {
          return await checkTrialStatus(userId);
        } catch (error) {
          console.error('Error checking trial status:', error);
          throw new Error('Failed to check trial status');
        }
      });

      if (!trialStatus.canExecuteWorkflow) {
        const reason = trialStatus.campaignsRemaining === 0
          ? 'You have reached the maximum of 7 campaigns allowed during your trial'
          : 'Your 7-day trial period has expired';

        console.error(`Trial limit exceeded for user ${userId}: ${reason}`);
        throw new Error(`Trial limit exceeded: ${reason}`);
      }

      console.log(`Trial check passed for user ${userId}. Campaigns remaining: ${trialStatus.campaignsRemaining}`);

      // Increment campaign count before proceeding with workflow steps
      console.log('Incrementing campaign count for user:', userId);
      await step.run('increment-campaign-count', async () => {
        try {
          await incrementCampaignCount(userId);
        } catch (error) {
          console.error('Error incrementing campaign count:', error);
          throw new Error('Failed to increment campaign count');
        }
      });

      console.log(`Campaign count incremented for user ${userId}. Proceeding with workflow steps.`);

      // Step 1: Fetch Google Sheets data
      const sheetsResult = await step.invoke('fetch-google-sheets', {
        function: fetchGoogleSheetsFunction,
        data: {
          workflowId,
          userId,
          spreadsheetId,
          sheetName
        }
      });

      console.log('Step 1 completed: Fetched Google Sheets data');

      // Step 2: Generate ad copy
      const copyResult = await step.invoke('generate-ad-copy', {
        function: generateAdCopyFunction,
        data: {
          rows: sheetsResult.rows,
          productData: productData || {
            category: 'electronics',
            brand: 'AI Ads SaaS',
            features: ['AI-powered', 'Automated', 'Optimized']
          }
        }
      });

      console.log('Step 2 completed: Generated ad copy');

      // Step 3: Validate and edit fields
      const validationResult = await step.invoke('edit-fields', {
        function: editFieldsFunction,
        data: {
          generatedCopies: copyResult.generatedCopies
        }
      });

      console.log('Step 3 completed: Validated and edited fields');

      // Step 4: Append validated data to sheet
      const appendResult = await step.invoke('append-to-sheet', {
        function: appendToSheetFunction,
        data: {
          spreadsheetId,
          sheetName,
          validatedCopies: validationResult.validatedCopies
        }
      });

      console.log('Step 4 completed: Appended data to sheet');

      // Extract Google Ads credentials from environment variables
      const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN;
      const clientId = process.env.GOOGLE_ADS_CLIENT_ID;
      const clientSecret = process.env.GOOGLE_ADS_CLIENT_SECRET;
      const refreshToken = process.env.GOOGLE_ADS_REFRESH_TOKEN;
      const customerId = process.env.GOOGLE_ADS_CUSTOMER_ID;

      if (!developerToken || !clientId || !clientSecret || !refreshToken || !customerId) {
        console.error('Missing Google Ads credentials in environment variables');
        throw new Error('Missing Google Ads credentials');
      }

      // Check if we have validated copies
      if (validationResult.validatedCopies.length === 0) {
        throw new Error('No validated ad copies available for campaign creation');
      }

      // Construct campaign name
      const campaignName = productData?.brand
        ? `${productData.brand} Campaign`
        : productData?.category
          ? `${productData.category} Campaign`
          : `AI Generated Campaign ${new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short' })} ${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}`;

      // Keywords are now provided by the user via dynamic input parameters

      // Get headlines and descriptions from all validated copies
      const allHeadlines = validationResult.validatedCopies.flatMap(copy => copy.headlines).slice(0, 3); // Max 3 headlines for Google Ads
      const allDescriptions = validationResult.validatedCopies.flatMap(copy => copy.descriptions).slice(0, 2); // Max 2 descriptions for Google Ads

      // Ensure minimum requirements are met
      if (allHeadlines.length < 3) {
        throw new Error(`Insufficient headlines for campaign creation: ${allHeadlines.length}/3 required`);
      }
      if (allDescriptions.length < 2) {
        throw new Error(`Insufficient descriptions for campaign creation: ${allDescriptions.length}/2 required`);
      }

      // Construct campaign credentials and data
      const credentials = {
        developerToken,
        clientId,
        clientSecret,
        refreshToken,
        customerId,
        ...(process.env.GOOGLE_ADS_MANAGER_CUSTOMER_ID && {
          managerCustomerId: process.env.GOOGLE_ADS_MANAGER_CUSTOMER_ID
        }),
      };

      const campaignData = {
        campaignName,
        adGroupName: `${campaignName} Ad Group`,
        budgetMicros,
        headlines: allHeadlines,
        descriptions: allDescriptions,
        finalUrl: finalUrl,
        keywords,
        locationIds,
        keywordMatchType,
      };

      console.log('Constructed campaign data:', {
        campaignName,
        adGroupName: campaignData.adGroupName,
        headlines: campaignData.headlines,
        descriptions: campaignData.descriptions,
        finalUrl: campaignData.finalUrl,
        keywords: campaignData.keywords,
      });

      // Step 5: Create Google Ads campaigns
      const campaignResult = await step.invoke('create-google-ads-campaign', {
        function: createGoogleAdsCampaignFunction,
        data: {
          credentials,
          campaignData,
        }
      }) as CreateCampaignsResult;

      console.log('Step 5 completed: Created Google Ads campaigns');

      // Step 6: Update sheet with campaign results
      const updateResult = await step.invoke('update-sheet', {
        function: updateSheetFunction,
        data: {
          spreadsheetId,
          sheetName,
          campaignResults: campaignResult.success ? [{
            rowNumber: 2, // Assuming data starts at row 2 (row 1 is header)
            campaignId: campaignResult.campaignResourceName,
            status: 'success'
          }] : [],
          accountInfo: {
            customerId: customerId,
            accountName: `Google Ads Account ${customerId}` // Use actual customer ID from credentials
          }
        }
      });

      console.log('Step 6 completed: Updated sheet with campaign results');

      const completedAt = new Date().toISOString();

      // Compile final workflow result
      workflowResult = {
        success: true,
        workflowId,
        userId,
        startedAt,
        completedAt,
        steps: {
          fetchSheets: {
            success: true,
            rows: sheetsResult.rows.length,
            data: sheetsResult
          },
          generateCopy: {
            success: true,
            copiesGenerated: copyResult.generatedCopies.length,
            data: copyResult
          },
          validateFields: {
            success: true,
            validCopies: validationResult.summary.valid,
            fixedCopies: validationResult.summary.fixed,
            data: validationResult
          },
          appendToSheet: {
            success: true,
            rowsAppended: appendResult.totalRowsAppended,
            data: appendResult
          },
          createCampaigns: {
            success: true,
            campaignsCreated: campaignResult.success ? 1 : 0,
            data: campaignResult
          },
          updateSheet: {
            success: true,
            rowsUpdated: updateResult.rowsUpdated,
            data: updateResult
          }
        },
        summary: {
          totalProducts: sheetsResult.rows.length,
          totalCampaigns: campaignResult.success ? 1 : 0,
          totalRowsUpdated: updateResult.rowsUpdated
        }
      };

      console.log(`AI Ads workflow completed successfully for workflow: ${workflowId}`);
      console.log(`Summary: ${workflowResult.summary.totalProducts} products -> ${workflowResult.summary.totalCampaigns} campaigns -> ${workflowResult.summary.totalRowsUpdated} updated rows`);

    } catch (error) {
      const completedAt = new Date().toISOString();
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';

      console.error(`AI Ads workflow failed for workflow: ${workflowId}`, error);

      // Return error result
      workflowResult = {
        success: false,
        workflowId,
        userId,
        startedAt,
        completedAt,
        steps: {
          fetchSheets: { success: false, rows: 0, data: {} as FetchSheetsResult },
          generateCopy: { success: false, copiesGenerated: 0, data: {} as GenerateCopyResult },
          validateFields: { success: false, validCopies: 0, fixedCopies: 0, data: {} as ValidateFieldsResult },
          appendToSheet: { success: false, rowsAppended: 0, data: {} as AppendToSheetResult },
          createCampaigns: { success: false, campaignsCreated: 0, data: {} as CreateCampaignsResult },
          updateSheet: { success: false, rowsUpdated: 0, data: {} as UpdateSheetResult }
        },
        summary: {
          totalProducts: 0,
          totalCampaigns: 0,
          totalRowsUpdated: 0
        }
      };

      // Re-throw the error so Inngest can handle retries
      throw new Error(`Workflow execution failed: ${errorMessage}`);
    }

    return workflowResult;
  }
);
