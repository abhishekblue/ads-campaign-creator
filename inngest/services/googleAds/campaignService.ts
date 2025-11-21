import { Customer, enums } from "google-ads-api";
import { CampaignStatus } from "./types";

/**
 * @function createCampaignBudget
 * @description Creates a new campaign budget in Google Ads.
 * @param {Customer} customer - The Google Ads Customer client.
 * @param {string} budgetName - The name for the new budget.
 * @param {number} budgetAmountMicros - The budget amount in micros.
 * @returns {Promise<string>} A promise that resolves to the resource name of the created budget.
 * @throws {Error} If the budget creation fails.
 */
export async function createCampaignBudget(
  customer: Customer,
  budgetName: string,
  budgetAmountMicros: number
): Promise<string> {
  try {
    const operation = {
      name: budgetName,
      amount_micros: budgetAmountMicros,
      delivery_method: "STANDARD",
      explicitly_shared: false,
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const results = await customer.campaignBudgets.create([operation as any]);

    if (!results.results || !results.results[0] || !results.results[0].resource_name) {
      throw new Error("Failed to create campaign budget: No resource name returned.");
    }

    return results.results[0].resource_name;
  } catch (error) {
    console.error("Failed to create campaign budget:", error);
    throw error;
  }
}

/**
 * @function createCampaign
 * @description Creates a new Google Ads campaign.
 * @param {Customer} customer - The Google Ads Customer client.
 * @param {string} campaignName - The name for the new campaign.
 * @param {string} budgetResourceName - The resource name of the campaign budget.
 * @param {CampaignStatus} campaignStatus - The desired status of the campaign.
 * @param {string} locationId - The ID of the target location.
 * @returns {Promise<string>} A promise that resolves to the resource name of the created campaign.
 * @throws {Error} If the campaign creation fails.
 */
export async function createCampaign(
  customer: Customer,
  campaignName: string,
  budgetResourceName: string,
  campaignStatus: CampaignStatus,
  locationId: string
): Promise<string> {
  try {
    const campaignOperation = {
      name: campaignName,
      advertising_channel_type: "SEARCH",
      status: campaignStatus,
      campaign_budget: budgetResourceName,
      network_settings: {
        target_google_search_network: true,
        target_search_network: false,
        target_content_network: false,
        target_partner_search_network: false,
      },
      contains_eu_political_advertising: enums.EuPoliticalAdvertisingStatus.DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING,
						target_spend: {
							cpc_bid_ceiling_micros: 3000000, // Maximum CPC of 3 units
						},
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const campaignResults = await customer.campaigns.create([campaignOperation as any]);

    if (!campaignResults.results || !campaignResults.results[0] || !campaignResults.results[0].resource_name) {
      throw new Error("Failed to create campaign: No resource name returned.");
    }

    const campaignResourceName = campaignResults.results[0].resource_name;

    // Add location targeting
    const criterionOperation = {
      campaign: campaignResourceName,
      location: {
        geo_target_constant: `geoTargetConstants/${locationId}`,
      },
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await customer.campaignCriteria.create([criterionOperation as any]);

    return campaignResourceName;
  } catch (error) {
    console.error("Failed to create campaign:", error);
    throw error;
  }
}
