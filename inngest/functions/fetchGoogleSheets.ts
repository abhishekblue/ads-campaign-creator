/**
 * Google Sheets Integration for AI Ads SaaS
 *
 * This module fetches data from Google Sheets using the Google Sheets API.
 * It supports both real API calls and mock data for testing.
 *
 * Setup Instructions for Google Service Account:
 * 1. Go to the Google Cloud Console (https://console.cloud.google.com/)
 * 2. Create a new project or select an existing one
 * 3. Enable the Google Sheets API for your project
 * 4. Create a Service Account:
 *    - Go to "IAM & Admin" > "Service Accounts"
 *    - Click "Create Service Account"
 *    - Give it a name and description
 *    - Grant it the "Editor" role (or create a custom role with sheets access)
 * 5. Create a JSON key for the service account:
 *    - Click on the service account
 *    - Go to "Keys" tab
 *    - Click "Add Key" > "Create new key" > "JSON"
 *    - Download the JSON file
 * 6. Share your Google Sheet with the service account:
 *    - Open your Google Sheet
 *    - Click "Share"
 *    - Add the service account email (found in the JSON file as "client_email")
 *    - Give it "Viewer" permissions
 * 7. Set environment variables:
 *    - GOOGLE_SHEETS_CLIENT_EMAIL: The "client_email" from the JSON file
 *    - GOOGLE_SHEETS_PRIVATE_KEY: The "private_key" from the JSON file
 *    - USE_MOCK_SHEETS: Set to 'false' for real API, 'true' for mock data
 */

import { z } from 'zod';
import { google } from 'googleapis';
import { inngest } from '../client';

// Define the schema for the function input
const FetchGoogleSheetsSchema = z.object({
  workflowId: z.string(),
  userId: z.string(),
  spreadsheetId: z.string(),
  sheetName: z.string(),
});

// Define the type for Google Sheets row data
export interface GoogleSheetsRow {
  productName: string;
  targetAudience: string;
  budget: string;
}

// Create the Inngest function
export const fetchGoogleSheetsFunction = inngest.createFunction(
  { 
    id: 'fetch-google-sheets',
    name: 'Fetch Google Sheets Data' 
  },
  { 
    event: 'google-sheets/fetch' 
  },
  async ({ event, step }) => {
    // Validate input data
    const { workflowId, userId, spreadsheetId, sheetName } = FetchGoogleSheetsSchema.parse(event.data);

    return await step.run('fetch-sheets-data', async () => {
      console.log('Fetching Google Sheets...');
      console.log(`Workflow ID: ${workflowId}, User ID: ${userId}, Spreadsheet ID: ${spreadsheetId}, Sheet Name: ${sheetName}`);

      // Check if mock mode is enabled
      const useMock = process.env.USE_MOCK_SHEETS === 'true';

      if (useMock) {
        console.log('Using mock data for Google Sheets');
        // Mock data - 3 rows with product name, target audience, and budget
        const mockData: GoogleSheetsRow[] = [
          {
            productName: 'Premium Headphones 1',
            targetAudience: 'Audio enthusiasts aged 25-45',
            budget: '$5'
          },
          {
            productName: 'Smart Watch Pro 1',
            targetAudience: 'Fitness conscious professionals',
            budget: '$3'
          },
          {
            productName: 'Wireless Earbuds 1',
            targetAudience: 'Commuters and students',
            budget: '$2'
          }
        ];

        console.log(`Successfully fetched ${mockData.length} rows from mock Google Sheets`);

        return {
          rows: mockData,
          workflowId,
          userId
        };
      }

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
          scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
        });

        const sheets = google.sheets({ version: 'v4', auth });

        // Fetch all rows from the specified sheet
        const response = await sheets.spreadsheets.values.get({
          spreadsheetId,
          range: sheetName,
        });

        const rows = response.data.values;

        if (!rows || rows.length === 0) {
          console.log('No data found in Google Sheets');
          return {
            rows: [],
            workflowId,
            userId
          };
        }

        // Parse rows into objects, skipping the header row (row 1)
        const parsedRows: GoogleSheetsRow[] = rows.slice(1).map((row: string[]) => ({
          productName: row[0] || '',
          targetAudience: row[1] || '',
          budget: row[2] || '',
        }));

        console.log(`Successfully fetched ${parsedRows.length} rows from Google Sheets`);

        return {
          rows: parsedRows,
          workflowId,
          userId
        };

      } catch (error) {
        console.error('Error fetching data from Google Sheets:', error);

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
          throw new Error('Unknown error occurred while fetching Google Sheets data');
        }
      }
    });
  }
);
