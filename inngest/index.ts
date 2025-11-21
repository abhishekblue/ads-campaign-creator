// Export the Inngest client
export { inngest } from './client';

// Export all functions
export { fetchGoogleSheetsFunction } from './functions/fetchGoogleSheets';
export { generateAdCopyFunction } from './functions/generateAdCopy';
export { editFieldsFunction } from './functions/editFields';
export { appendToSheetFunction } from './functions/appendToSheet';
export { createGoogleAdsCampaignFunction } from './functions/createGoogleAdsCampaign';
export { updateSheetFunction } from './functions/updateSheet';

// Export workflow
export { executeWorkflowFunction } from './workflows/executeWorkflow';

// Export types
export type { GoogleSheetsRow } from './functions/fetchGoogleSheets';
export type { GeneratedAdCopy } from './functions/generateAdCopy';
export type { ValidatedAdCopy } from './functions/editFields';
export type { SheetAppendResult } from './functions/appendToSheet';
export type { GoogleAdsCampaign, CampaignCreationResult, AdGroup, Ad } from './functions/createGoogleAdsCampaign';
export type { SheetUpdateResult, UpdatedRow } from './functions/updateSheet';
export type { WorkflowResult } from './workflows/executeWorkflow';
