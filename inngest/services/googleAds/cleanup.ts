import { Customer } from "google-ads-api";

/**
 * @function cleanupResources
 * @description Handles rollback and cleanup operations for Google Ads resources by setting their status to REMOVED.
 * @param {Customer} customer - The Google Ads Customer client.
 * @param {object} resourceNames - An object containing optional resource names to clean up.
 * @param {string} [resourceNames.adGroupResourceName] - The resource name of the ad group to remove.
 * @param {string} [resourceNames.campaignResourceName] - The resource name of the campaign to remove.
 * @param {string} [resourceNames.budgetResourceName] - The resource name of the campaign budget to remove.
 * @returns {Promise<void>} A promise that resolves when all cleanup attempts are complete.
 */
export async function cleanupResources(
  customer: Customer,
  resourceNames: {
    adGroupResourceName?: string;
    campaignResourceName?: string;
    budgetResourceName?: string;
  }
): Promise<void> {
  const { adGroupResourceName, campaignResourceName, budgetResourceName } = resourceNames;

  // Attempt to remove Ad Group first (reverse order of creation)
  if (adGroupResourceName) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await customer.adGroups.update([{ resource_name: adGroupResourceName, status: "REMOVED" }] as any);
      console.log(`Successfully removed Ad Group: ${adGroupResourceName}`);
    } catch (error) {
      console.error(`Failed to remove Ad Group ${adGroupResourceName}:`, error);
    }
  }

  // Attempt to remove Campaign
  if (campaignResourceName) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await customer.campaigns.update([{ resource_name: campaignResourceName, status: "REMOVED" }] as any);
      console.log(`Successfully removed Campaign: ${campaignResourceName}`);
    } catch (error) {
      console.error(`Failed to remove Campaign ${campaignResourceName}:`, error);
    }
  }

  // Attempt to remove Campaign Budget last
  if (budgetResourceName) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await customer.campaignBudgets.update([{ resource_name: budgetResourceName, status: "REMOVED" }] as any);
      console.log(`Successfully removed Campaign Budget: ${budgetResourceName}`);
    } catch (error) {
      console.error(`Failed to remove Campaign Budget ${budgetResourceName}:`, error);
    }
  }
}
