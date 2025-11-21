import { Customer } from "google-ads-api";

/**
 * @function createAdGroup
 * @description Creates a new ad group within a specified campaign in Google Ads.
 * @param {Customer} customer - The Google Ads Customer client.
 * @param {string} adGroupName - The name for the new ad group.
 * @param {string} campaignResourceName - The resource name of the campaign to which the ad group will belong.
 * @param {number} cpcBidMicros - The CPC bid amount in micros for the ad group.
 * @returns {Promise<string>} A promise that resolves to the resource name of the created ad group.
 * @throws {Error} If the ad group creation fails.
 */
export async function createAdGroup(
  customer: Customer,
  adGroupName: string,
  campaignResourceName: string,
  cpcBidMicros: number
): Promise<string> {
  try {
    const operation = {
      campaign: campaignResourceName,
      name: adGroupName,
      status: "PAUSED",
      type: "SEARCH_STANDARD",
      cpc_bid_micros: cpcBidMicros,
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const results = await customer.adGroups.create([operation as any]);

    if (!results.results || !results.results[0] || !results.results[0].resource_name) {
      throw new Error("Failed to create ad group: No resource name returned.");
    }

    return results.results[0].resource_name;
  } catch (error) {
    console.error("Failed to create ad group:", error);
    throw error;
  }
}
