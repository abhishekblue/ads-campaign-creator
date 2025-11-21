import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";

// Import all functions and workflows
import { fetchGoogleSheetsFunction, generateAdCopyFunction, editFieldsFunction, appendToSheetFunction, createGoogleAdsCampaignFunction, updateSheetFunction } from "@/inngest";
import { executeWorkflowFunction } from "@/inngest/workflows/executeWorkflow";

// Create a new Inngest handler that serves your functions
export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    // Include all your functions here
    fetchGoogleSheetsFunction,
    generateAdCopyFunction,
    editFieldsFunction,
    appendToSheetFunction,
    createGoogleAdsCampaignFunction,
    updateSheetFunction,
    executeWorkflowFunction,
  ],
});
