/**
 * @interface GoogleAdsCredentials
 * @description Interface for Google Ads API credentials.
 */
export interface GoogleAdsCredentials {
  developerToken: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  customerId: string;
  managerCustomerId?: string; // For manager account authentication
}

/**
 * @typedef KeywordMatchType
 * @description Enum for keyword match types in Google Ads
 */
export type KeywordMatchType = "EXACT" | "PHRASE" | "BROAD";

/**
 * @interface CampaignInput
 * @description Interface for input parameters to create a Google Ads campaign.
 */
export interface CampaignInput {
  campaignName: string;
  adGroupName: string;
  budgetMicros: number;
  headlines: string[];
  descriptions: string[];
  finalUrl: string;
  path1?: string;
  path2?: string;
  keywords: string[];
  locationIds: string[];
  keywordMatchType: KeywordMatchType;
}

/**
 * @interface CampaignResult
 * @description Interface for the result of a Google Ads campaign creation operation.
 */
export interface CampaignResult {
  campaignResourceName: string;
  budgetResourceName: string;
  adGroupResourceName: string;
  adResourceName: string;
  keywordResourceNames: string[];
  success: boolean;
  error?: string;
}

/**
 * @typedef CampaignStatus
 * @description Type definition for the status of a Google Ads campaign.
 */
export type CampaignStatus = "ENABLED" | "PAUSED";
