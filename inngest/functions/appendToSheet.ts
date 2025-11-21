import { z } from 'zod';
import { google } from 'googleapis';
import { inngest } from '../client';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { ValidatedAdCopy } from './editFields';

// Define the schema for function input using ValidatedAdCopy structure
const AppendToSheetSchema = z.object({
  spreadsheetId: z.string(),
  sheetName: z.string(),
  validatedCopies: z.array(z.object({
    headlines: z.array(z.string()),
    descriptions: z.array(z.string()),
    productName: z.string(),
    targetAudience: z.string(),
    budget: z.string(),
    isValid: z.boolean(),
    validationErrors: z.array(z.string()),
  })),
});

// Define the type for validated copy that this function expects
interface ValidatedCopyInput {
  headlines: string[];
  descriptions: string[];
  productName: string;
  targetAudience: string;
  budget: string;
  isValid: boolean;
  validationErrors: string[];
}

// Define the type for sheet append result
export interface SheetAppendResult {
  success: boolean;
  rowId: string;
  timestamp: string;
  rowsAppended: number;
  errors?: string[];
}

// Create the Inngest function
export const appendToSheetFunction = inngest.createFunction(
  { 
    id: 'append-to-sheet',
    name: 'Append Validated Data to Sheet' 
  },
  { 
    event: 'sheet/append' 
  },
  async ({ event, step }) => {
    // Validate input data - type as ValidatedCopyInput[] to use the imported type
    const { spreadsheetId, sheetName, validatedCopies } = AppendToSheetSchema.parse(event.data);

    return await step.run('append-to-sheet', async () => {
      console.log('Appending to sheet...');
      console.log(`Appending ${validatedCopies.length} validated rows to Google Sheets`);

      const useMock = process.env.USE_MOCK_SHEETS === 'true';

      if (useMock) {
        // Mock appending to Google Sheets
        const timestamp = new Date().toISOString();
        const results: SheetAppendResult[] = [];

        for (let i = 0; i < validatedCopies.length; i++) {
          const copy: ValidatedCopyInput = validatedCopies[i];
          const rowId = `row_${Date.now()}_${i}`;

          // Simulate API call to Google Sheets
          await new Promise(resolve => setTimeout(resolve, 100)); // Mock delay

          const result: SheetAppendResult = {
            success: true,
            rowId,
            timestamp,
            rowsAppended: 1
          };

          console.log(`Successfully appended row "${rowId}" for product: ${copy.productName}`);
          results.push(result);
        }

        const totalRowsAppended = results.reduce((sum, result) => sum + result.rowsAppended, 0);

        console.log(`Successfully appended ${totalRowsAppended} rows to Google Sheets at ${timestamp}`);

        return {
          success: true,
          totalRowsAppended,
          timestamp,
          results,
          sheetData: {
            spreadsheetId: 'mock_spreadsheet_id',
            sheetName: 'Ad Campaigns',
            range: `A${totalRowsAppended}:F${totalRowsAppended + validatedCopies.length - 1}`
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

          // Prepare data to append
          const timestamp = new Date().toISOString();
          const values = validatedCopies.map((copy: ValidatedCopyInput) => [
            copy.productName,
            copy.headlines.join('; '), // Join multiple headlines with semicolon
            copy.descriptions.join('; '), // Join multiple descriptions with semicolon
            timestamp
          ]);

          // Append rows to the sheet
          const response = await sheets.spreadsheets.values.append({
            spreadsheetId,
            range: sheetName,
            valueInputOption: 'RAW',
            insertDataOption: 'INSERT_ROWS',
            requestBody: {
              values,
            },
          });

          const rowsAppended = response.data.updates?.updatedRows || 0;

          console.log(`Successfully appended ${rowsAppended} rows to Google Sheets at ${timestamp}`);

          return {
            success: true,
            totalRowsAppended: rowsAppended,
            timestamp,
            results: [],
            sheetData: {
              spreadsheetId,
              sheetName,
              range: response.data.updates?.updatedRange || `${sheetName}!A1:D${rowsAppended}`
            }
          };

        } catch (error) {
          console.error('Error appending data to Google Sheets:', error);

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
            throw new Error('Unknown error occurred while appending data to Google Sheets');
          }
        }
      }
    });
  }
);
