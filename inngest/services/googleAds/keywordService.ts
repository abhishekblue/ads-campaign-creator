import { Customer } from "google-ads-api";

/**
 * @function createKeywords
 * @description Creates new keywords within a specified ad group in Google Ads.
 * @param {Customer} customer - The Google Ads Customer client.
 * @param {string} adGroupResourceName - The resource name of the ad group to which the keywords will belong.
 * @param {string[]} keywords - An array of keyword strings to be created.
 * @returns {Promise<string[]>} A promise that resolves to an array of resource names of the created keywords.
 * @throws {Error} If the keyword creation fails.
 */
export async function createKeywords(
  customer: Customer,
  adGroupResourceName: string,
  keywords: string[]
): Promise<string[]> {
  try {
    const operations = keywords.map((keyword) => ({
      ad_group: adGroupResourceName,
      status: "PAUSED",
      keyword: {
        text: keyword,
        match_type: "EXACT",
      },
    }));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const results = await customer.adGroupCriteria.create(operations as any);

    const keywordResourceNames: string[] = [];
    for (const result of results.results) {
      if (result.resource_name) {
        keywordResourceNames.push(result.resource_name);
      } else {
        console.warn("Keyword creation did not return a resource name for one or more keywords.");
      }
    }

    if (keywordResourceNames.length === 0 && keywords.length > 0) {
      throw new Error("Failed to create any keywords: No resource names returned.");
    }

    return keywordResourceNames;
  } catch (error) {
    console.error("Failed to create keywords:", error);
    throw error;
  }
}
