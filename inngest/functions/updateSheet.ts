import { z } from 'zod';
import { google } from 'googleapis';
import { inngest } from '../client';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { CampaignCreationResult } from './createGoogleAdsCampaign';

// Define the schema for the function input
const UpdateSheetSchema = z.object({
  spreadsheetId: z.string(),
  sheetName: z.string(),
  campaignResults: z.array(z.object({
    rowNumber: z.number(),
    campaignId: z.string(),
    status: z.string(),
  })),
  accountInfo: z.object({
    customerId: z.string(),
    accountName: z.string(),
  }),
});

// Define the type for sheet update result
export interface SheetUpdateResult {
  success: boolean;
  rowsUpdated: number;
  timestamp: string;
  updatedRows: UpdatedRow[];
  errors?: string[];
}

// Define the type for updated row info
export interface UpdatedRow {
  rowId: string;
  campaignId: string;
  status: 'UPDATED' | 'FAILED';
  timestamp: string;
  error?: string;
}

// Create the Inngest function
export const updateSheetFunction = inngest.createFunction(
  { 
    id: 'update-sheet',
    name: 'Update Sheet with Campaign Results' 
  },
  { 
    event: 'sheet/update' 
  },
  async ({ event, step }) => {
    // Validate input data
    const { spreadsheetId, sheetName, campaignResults, accountInfo } = UpdateSheetSchema.parse(event.data);

    return await step.run('update-sheet-with-results', async () => {
      console.log('Updating sheet with results...');
      console.log(`Updating sheet with ${campaignResults.length} campaign results`);

      const useMock = process.env.USE_MOCK_SHEETS === 'true';

      if (useMock) {
        const timestamp = new Date().toISOString();
        const updatedRows: UpdatedRow[] = [];

        // Mock updating Google Sheets with campaign results
        for (let i = 0; i < campaignResults.length; i++) {
          const result = campaignResults[i];
          const rowId = `row_${Date.now()}_${i}`;

          // Simulate API call to Google Sheets to update rows
          await new Promise(resolve => setTimeout(resolve, 150)); // Mock delay

          const updatedRow: UpdatedRow = {
            rowId,
            campaignId: result.campaignId,
            status: 'UPDATED',
            timestamp
          };

          console.log(`Successfully updated row "${rowId}" with campaign ID: ${result.campaignId}`);
          updatedRows.push(updatedRow);
        }

        const successfulUpdates = updatedRows.filter(row => row.status === 'UPDATED').length;
        const failedUpdates = updatedRows.filter(row => row.status === 'FAILED').length;

        console.log(`Sheet update complete: ${successfulUpdates} successful, ${failedUpdates} failed at ${timestamp}`);

        return {
          success: true,
          rowsUpdated: successfulUpdates,
          totalRows: updatedRows.length,
          timestamp,
          updatedRows,
          sheetInfo: {
            spreadsheetId: 'mock_spreadsheet_id',
            sheetName: 'Ad Campaigns',
            range: `A1:F${updatedRows.length + 1}`, // Assuming header row + data rows
            lastModified: timestamp,
            modifiedBy: accountInfo.accountName
          },
          summary: {
            successfulUpdates,
            failedUpdates,
            campaignIds: campaignResults.map(r => r.campaignId),
            accountId: accountInfo.customerId
          }
        };
      } else {
        try {
          // Authenticate with Google Sheets API using service account
          const clientEmail = process.env.GOOGLE_SHEETS_CLIENT_EMAIL;
          const privateKey = process.env.GOOGLE_SHEETS_PRIVATE_KEY;

          if (!clientEmail || !privateKey) {
            throw new Error('Google Sheets credentials not configured. Please set GOOGLE_SHEETS_CLIENT_EMAIL and GOOGLE_SHEETS_PRIVATE_KEY environment variables.');
          }

          const auth = new google.auth.GoogleAuth({
            credentials: {
              client_email: clientEmail,
              private_key: privateKey.replace(/\\n/g, '\n'),
            },
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
          });

          const sheets = google.sheets({ version: 'v4', auth });

          const timestamp = new Date().toISOString();
          const updatedRows: UpdatedRow[] = [];

          // Update each row with campaign results
          for (const result of campaignResults) {
            try {
              // Update the specific row with campaignId and status
              // Assuming campaignId goes in column E and status in column F
              const range = `${sheetName}!E${result.rowNumber}:F${result.rowNumber}`;
              const values = [[result.campaignId, result.status]];

              await sheets.spreadsheets.values.update({
                spreadsheetId,
                range,
                valueInputOption: 'RAW',
                requestBody: {
                  values,
                },
              });

              const updatedRow: UpdatedRow = {
                rowId: `row_${result.rowNumber}`,
                campaignId: result.campaignId,
                status: 'UPDATED',
                timestamp
              };

              console.log(`Successfully updated row ${result.rowNumber} with campaign ID: ${result.campaignId}`);
              updatedRows.push(updatedRow);

            } catch (rowError) {
              console.error(`Error updating row ${result.rowNumber}:`, rowError);

              const failedRow: UpdatedRow = {
                rowId: `row_${result.rowNumber}`,
                campaignId: result.campaignId,
                status: 'FAILED',
                timestamp,
                error: rowError instanceof Error ? rowError.message : 'Unknown error'
              };

              updatedRows.push(failedRow);
            }
          }

          const successfulUpdates = updatedRows.filter(row => row.status === 'UPDATED').length;
          const failedUpdates = updatedRows.filter(row => row.status === 'FAILED').length;

          console.log(`Sheet update complete: ${successfulUpdates} successful, ${failedUpdates} failed at ${timestamp}`);

          return {
            success: true,
            rowsUpdated: successfulUpdates,
            totalRows: updatedRows.length,
            timestamp,
            updatedRows,
            sheetInfo: {
              spreadsheetId,
              sheetName,
              range: `${sheetName}!E1:F${Math.max(...campaignResults.map(r => r.rowNumber))}`,
              lastModified: timestamp,
              modifiedBy: accountInfo.accountName
            },
            summary: {
              successfulUpdates,
              failedUpdates,
              campaignIds: campaignResults.map(r => r.campaignId),
              accountId: accountInfo.customerId
            }
          };

        } catch (error) {
          console.error('Error updating Google Sheets:', error);

          // Throw typed errors based on the error type
          if (error instanceof Error) {
            if (error.message.includes('invalid_grant') || error.message.includes('authentication')) {
              throw new Error(`Authentication failed: ${error.message}`);
            } else if (error.message.includes('spreadsheet') || error.message.includes('not found')) {
              throw new Error(`Invalid spreadsheet ID or sheet name: ${error.message}`);
            } else if (error.message.includes('network') || error.message.includes('timeout')) {
              throw new Error(`Network error: ${error.message}`);
            } else {
              throw new Error(`Google Sheets API error: ${error.message}`);
            }
          } else {
            throw new Error('Unknown error occurred while updating Google Sheets');
          }
        }
      }
    });
  }
);
