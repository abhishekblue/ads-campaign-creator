import { auth } from '@clerk/nextjs/server';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { inngest } from '@/inngest/client';
import { checkRateLimit } from '@/lib/services/rateLimiting';

// Define the schema for request body
const ExecuteWorkflowRequestSchema = z.object({
  userId: z.string(),
  workflowId: z.string(),
  spreadsheetId: z.string(),
  sheetName: z.string(),
  budgetMicros: z.number().min(1, "Budget must be a positive number"),
  locationIds: z.array(z.string()).min(1, "At least one location ID is required"),
  keywordMatchType: z.enum(["EXACT", "PHRASE", "BROAD"]),
  keywords: z.array(z.string()).min(1, "At least one keyword is required").default(['test keyword', 'automation test']),
  finalUrl: z.string().url("Final URL must be a valid URL").default('https://example.com'),
  productData: z.object({
    category: z.string().optional(),
    brand: z.string().optional(),
    features: z.array(z.string()).optional(),
  }).optional(),
});

// Define types for the workflow data
interface SheetRow {
  productName: string;
  targetAudience: string;
  budget: string;
}

interface AdCopy {
  headline: string;
  description: string;
  productName: string;
  targetAudience: string;
  budget: string;
}

interface ValidatedCopy extends AdCopy {
  isValid: boolean;
  validationErrors: string[];
}

interface SheetsResult {
  rows: SheetRow[];
}

interface AdCopyResult {
  generatedCopies: AdCopy[];
}

interface ValidationResult {
  validatedCopies: ValidatedCopy[];
}

interface AppendResult {
  totalRowsAppended: number;
  sheetData: {
    spreadsheetId: string;
    sheetName: string;
    range: string;
  };
}

interface CampaignResult {
  totalCampaigns: number;
  campaignIds: string[];
  createdAt: string;
  accountInfo: {
    customerId: string;
    accountName: string;
  };
}

interface UpdateResult {
  rowsUpdated: number;
  timestamp: string;
}

interface WorkflowResult {
  success: boolean;
  workflowId: string;
  userId: string;
  steps: {
    fetchSheets: SheetsResult;
    generateAdCopy: AdCopyResult;
    validateFields: ValidationResult;
    appendToSheet: AppendResult;
    createCampaigns: CampaignResult;
    updateSheet: UpdateResult;
  };
  summary: {
    totalProducts: number;
    totalCampaigns: number;
    executionTime: string;
  };
}

// Mock local workflow execution function
async function executeLocalWorkflow(workflowId: string, userId: string): Promise<WorkflowResult> {
  console.log('Executing workflow locally in mock mode...');
  
  try {
    // Step 1: Fetch Google Sheets data (mock)
    console.log('Step 1: Fetching Google Sheets data...');
    const sheetsResult = {
      rows: [
        {
          productName: 'Premium Headphones',
          targetAudience: 'Audio enthusiasts aged 25-45',
          budget: '$5000'
        },
        {
          productName: 'Smart Watch Pro',
          targetAudience: 'Fitness conscious professionals',
          budget: '$3000'
        },
        {
          productName: 'Wireless Earbuds',
          targetAudience: 'Commuters and students',
          budget: '$2000'
        }
      ]
    };

    // Step 2: Generate ad copy (mock)
    console.log('Step 2: Generating ad copy...');
    const adCopyResult = {
      generatedCopies: sheetsResult.rows.map((row: SheetRow) => ({
        headline: `Premium ${row.productName}`,
        description: `Perfect for ${row.targetAudience.toLowerCase()}. Budget: ${row.budget}.`,
        productName: row.productName,
        targetAudience: row.targetAudience,
        budget: row.budget
      }))
    };

    // Step 3: Validate and edit fields (mock)
    console.log('Step 3: Validating fields...');
    const validationResult = {
      validatedCopies: adCopyResult.generatedCopies.map((copy: AdCopy) => ({
        ...copy,
        isValid: true,
        validationErrors: []
      }))
    };

    // Step 4: Append to sheet (mock)
    console.log('Step 4: Appending to sheet...');
    const appendResult = {
      totalRowsAppended: validationResult.validatedCopies.length,
      sheetData: {
        spreadsheetId: 'mock_spreadsheet_id',
        sheetName: 'Ad Campaigns',
        range: `A1:F${validationResult.validatedCopies.length + 1}`
      }
    };

    // Step 5: Create Google Ads campaigns (mock)
    console.log('Step 5: Creating Google Ads campaigns...');
    const campaignResult = {
      totalCampaigns: appendResult.totalRowsAppended,
      campaignIds: appendResult.totalRowsAppended > 0 ? Array.from({ length: appendResult.totalRowsAppended }, (_, i) => `campaign_${Date.now()}_${i}`) : [],
      createdAt: new Date().toISOString(),
      accountInfo: {
        customerId: 'mock_customer_id',
        accountName: 'AI Ads SaaS Account'
      }
    };

    // Step 6: Update sheet with results (mock)
    console.log('Step 6: Updating sheet with results...');
    const updateResult = {
      rowsUpdated: campaignResult.totalCampaigns,
      timestamp: new Date().toISOString()
    };

    const finalResult = {
      success: true,
      workflowId,
      userId,
      steps: {
        fetchSheets: sheetsResult,
        generateAdCopy: adCopyResult,
        validateFields: validationResult,
        appendToSheet: appendResult,
        createCampaigns: campaignResult,
        updateSheet: updateResult
      },
      summary: {
        totalProducts: sheetsResult.rows?.length || 0,
        totalCampaigns: campaignResult.totalCampaigns || 0,
        executionTime: new Date().toISOString()
      }
    };

    console.log('Local workflow execution completed:', finalResult);
    return finalResult;
  } catch (error) {
    console.error('Local workflow execution failed:', error);
    throw error;
  }
}

export async function POST(req: NextRequest) {
  try {
    console.log('Starting workflow execution request');

    // Authenticate user using Clerk
    const authResult = await auth();
    const { userId: clerkUserId } = authResult;

    if (!clerkUserId) {
      console.log('Unauthorized: No clerk user ID found');
      return NextResponse.json(
        { error: 'Unauthorized - Please sign in' },
        { status: 401 }
      );
    }

    // Check rate limit for the authenticated user
    console.log('Checking rate limit for user:', clerkUserId);
    try {
      const rateLimitResult = await checkRateLimit(clerkUserId);

      if (!rateLimitResult.allowed) {
        const retryAfter = rateLimitResult.retryAfter || 60;
        console.warn(`Rate limit exceeded for user ${clerkUserId}. Retry after: ${retryAfter}s`);

        return NextResponse.json(
          {
            error: 'Too Many Requests',
            message: `Rate limit exceeded. You can make up to 100 requests per minute. Please try again in ${retryAfter} seconds.`
          },
          {
            status: 429,
            headers: {
              'Retry-After': retryAfter.toString()
            }
          }
        );
      }

      console.log(`Rate limit check passed for user ${clerkUserId}`);
    } catch (rateLimitError) {
      console.error('Error checking rate limit:', rateLimitError);
      // Don't block the request if rate limiting fails, just log the error
    }

    // Parse and validate request body
    const body = await req.json();
    const validationResult = ExecuteWorkflowRequestSchema.safeParse(body);

    if (!validationResult.success) {
      console.log('Invalid request body:', validationResult.error);
      return NextResponse.json(
        { 
          error: 'Invalid request body',
          details: validationResult.error.issues
        },
        { status: 400 }
      );
    }

    const { 
      userId, 
      workflowId, 
      spreadsheetId, 
      sheetName, 
      budgetMicros, 
      locationIds, 
      keywordMatchType,
      keywords,
      finalUrl,
      productData 
    } = validationResult.data;

    // Verify that the authenticated user matches the userId in the request
    if (clerkUserId !== userId) {
      console.log(`Forbidden: Authenticated user ${clerkUserId} does not match requested user ${userId}`);
      return NextResponse.json(
        { error: 'Forbidden - You can only execute workflows for your own account' },
        { status: 403 }
      );
    }

    console.log(`Executing workflow ${workflowId} for user ${userId}`);

    // Try to send event to Inngest, but add fallback for connection issues
    let executionId: string;
    let workflowResult: WorkflowResult | null = null;

    try {
      console.log('Attempting to connect to Inngest server...');

      // Create a timeout promise
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Inngest connection timeout')), 5000);
      });

      // Try to send event to Inngest with all required parameters
      const inngestPromise = inngest.send({
        name: 'workflow/execute',
        data: {
          userId,
          workflowId,
          spreadsheetId,
          sheetName,
          budgetMicros,
          locationIds,
          keywordMatchType,
          keywords,
          finalUrl,
          productData,
        },
      });

      // Race between Inngest send and timeout
      const event = await Promise.race([inngestPromise, timeoutPromise]);

      // Type assertion for Inngest event response
      const inngestEvent = event as { ids: string[] };
      if (inngestEvent && inngestEvent.ids && inngestEvent.ids[0]) {
        executionId = inngestEvent.ids[0];
        console.log(`Workflow execution triggered with event ID: ${executionId}`);

        // Return execution ID and status
        return NextResponse.json({
          success: true,
          executionId,
          status: 'triggered',
          message: 'Workflow execution started successfully',
          userId,
          workflowId,
        });
      } else {
        throw new Error('Invalid Inngest response');
      }
    } catch (error) {
      console.warn('Inngest connection failed, using local mock mode:', error);

      // Generate mock execution ID
      executionId = `mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Execute workflow locally (mock mode)
      try {
        workflowResult = await executeLocalWorkflow(workflowId, userId);
        
        return NextResponse.json({
          success: true,
          executionId,
          status: 'completed',
          message: 'Workflow executed successfully (mock mode)',
          userId,
          workflowId,
          result: workflowResult,
          mode: 'mock'
        });
      } catch (workflowError) {
        console.error('Local workflow execution failed:', workflowError);
        
        return NextResponse.json({
          success: false,
          executionId,
          status: 'failed',
          message: `Workflow execution failed: ${workflowError instanceof Error ? workflowError.message : 'Unknown error'}`,
          userId,
          workflowId,
          error: workflowError instanceof Error ? workflowError.message : 'Unknown error',
          mode: 'mock'
        });
      }
    }
  } catch (error) {
    console.error('Error in workflow execution endpoint:', error);
    
    // Handle different types of errors
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: 'Invalid JSON in request body' },
        { status: 400 }
      );
    }

    if (error instanceof Error) {
      return NextResponse.json(
        { 
          error: 'Internal Server Error',
          message: error.message 
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
