import { GoogleAdsApi, Customer } from "google-ads-api";
import { GoogleAdsCredentials } from "./types";

/**
 * @function initGoogleAdsClient
 * @description Initializes and returns a Google Ads Customer client.
 * @param {GoogleAdsCredentials} credentials - The Google Ads API credentials.
 * @returns {Promise<Customer>} A promise that resolves to a configured Google Ads Customer client.
 * @throws {Error} If the client initialization fails.
 */
export async function initGoogleAdsClient(
  credentials: GoogleAdsCredentials
): Promise<Customer> {
  console.log("Initializing Google Ads client within service...");
  try {
    const googleAdsApi = new GoogleAdsApi({
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      developer_token: credentials.developerToken,
    });
    console.log("GoogleAdsApi instance created.");

    const customer = googleAdsApi.Customer({
      customer_id: credentials.customerId,
      refresh_token: credentials.refreshToken,
      ...(credentials.managerCustomerId && {
        login_customer_id: credentials.managerCustomerId
      }),
    });

    if (credentials.managerCustomerId) {
      console.log(`Using manager account authentication with login_customer_id: ${credentials.managerCustomerId}`);
    } else {
      console.log("Using standard client account authentication without manager account");
    }

    console.log("Customer instance created:", customer);

    if (!customer) {
      throw new Error("Customer object is undefined after initialization.");
    }

    return customer;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`Failed to initialize Google Ads client: ${errorMessage}`, error);
    throw new Error(`Google Ads client initialization failed: ${errorMessage}`);
  }
}
