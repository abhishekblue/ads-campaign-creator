# Inngest Workflow Engine

This directory contains the workflow orchestration for the AI Ads SaaS application using the Inngest event-driven framework.

## Overview

Inngest enables serverless, event-driven workflows that run in response to events. This project uses Inngest to automate the AI-powered Google Ads campaign creation process from Google Sheets data.

## Directory Structure

```
inngest/
├── client.ts          # Inngest client configuration with dev mode support
├── index.ts           # Central export file for all functions and workflows
├── functions/         # Individual workflow step functions
│   ├── fetchGoogleSheets.ts
│   ├── generateAdCopy.ts
│   ├── editFields.ts
│   ├── appendToSheet.ts
│   ├── createGoogleAdsCampaign.ts
│   └── updateSheet.ts
├── workflows/
│   └── executeWorkflow.ts  # Main workflow orchestrator
└── services/
    └── googleAds/     # Google Ads API integration services
```

## Main Workflow: Execute AI Ads Workflow

The core workflow (`execute-workflow`) orchestrates a 6-step process to transform Google Sheets product data into live Google Ads campaigns with AI-generated content:

1. **Fetch Google Sheets Data** (`fetch-google-sheets`)
   - Retrieves product data from a specified Google Sheet
   - Validates sheet access and data format

2. **Generate Ad Copy** (`generate-ad-copy`)
   - Uses AI (OpenRouter API) to create compelling ad copy for each product
   - Incorporates product features, brand information, and optimization best practices

3. **Edit and Validate Fields** (`edit-fields`)
   - Validates AI-generated content against Google Ads policies
   - Corrects any violations and ensures compliance
   - Provides summary of validation results

4. **Append Data to Sheet** (`append-to-sheet`)
   - Writes the validated ad copy back to the Google Sheet
   - Updates the sheet with AI-generated content for review

5. **Create Google Ads Campaigns** (`create-google-ads-campaign`)
   - Creates live Google Ads campaigns for each validated product
   - Sets up ad groups, keywords, and targeting
   - Returns campaign IDs and performance tracking setup

6. **Update Sheet with Results** (`update-sheet`)
   - Updates the original sheet with campaign creation results
   - Links each row to its corresponding Google Ads campaign
   - Provides status tracking and campaign IDs

## Configuration

The Inngest client (`client.ts`) supports both production and development modes:
- **Development mode**: Uses local Inngest dev server (requires `INNGEST_DEV=1`)
- **Production mode**: Uses cloud Inngest service (requires `INNGEST_EVENT_KEY`)

## Input Schema

Workflow execution expects an event with the following data structure:
```typescript
{
  userId: string,
  workflowId: string,
  spreadsheetId: string,
  sheetName: string,
  productData?: {
    category?: string,
    brand?: string,
    features?: string[]
  }
}
```

## Error Handling

The workflow includes comprehensive error handling:
- Each step can fail independently
- Failed steps are logged with detailed error messages
- Workflow returns structured results indicating success/failure of each step
- Errors are propagated to allow Inngest's retry mechanisms

## Services Layer

The `services/googleAds/` directory contains specialized services for Google Ads API integration:
- **Client setup**: Authentication and API connection
- **Campaign management**: Campaign creation and configuration
- **Ad group handling**: Ad group setup and optimization
- **Keyword management**: Keyword suggestion and bid management
- **Data validation**: Input validation and error checking

## Development

To run the workflows locally:
1. Set `INNGEST_DEV=1` in your `.env.local`
2. Start the Inngest dev server: `npx inngest dev`
3. Trigger workflows through the application frontend or API endpoints

For production deployment, ensure `INNGEST_EVENT_KEY` and `INNGEST_API_KEY` are configured.
