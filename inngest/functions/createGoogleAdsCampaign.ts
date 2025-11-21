import { z } from 'zod';
import { inngest } from '../client';
import { GoogleAdsCredentials, CampaignInput } from '../services/googleAds/types';
import { initGoogleAdsClient } from '../services/googleAds/client';
import { createCampaignBudget, createCampaign } from '../services/googleAds/campaignService';
import { createAdGroup } from '../services/googleAds/adGroupService';
import { createKeywords } from '../services/googleAds/keywordService';
import { cleanupResources } from '../services/googleAds/cleanup';
import { createResponsiveSearchAd } from '../services/googleAds/adCreator';

const CreateGoogleAdsCampaignSchema = z.object({
  credentials: z.custom<GoogleAdsCredentials>(),
  campaignData: z.custom<CampaignInput>(),
});

// Define the type for Google Ads campaign object
export interface GoogleAdsCampaign {
  campaignId: string;
  status: 'ENABLED' | 'PAUSED' | 'REMOVED';
  createdAt: string;
  name: string;
  budget: string;
  targetAudience: string;
  adGroups: AdGroup[];
}

// Define the type for ad group
export interface AdGroup {
  adGroupId: string;
  name: string;
  ads: Ad[];
}

// Define the type for ad
export interface Ad {
  adId: string;
  headline: string;
  description: string;
  status: 'ENABLED' | 'PAUSED' | 'REMOVED';
}

// Define the type for campaign creation result
export interface CampaignCreationResult {
  success: boolean;
  campaigns: GoogleAdsCampaign[];
  totalCampaigns: number;
  createdAt: string;
  errors?: string[];
}

// Create the Inngest function
export const createGoogleAdsCampaignFunction = inngest.createFunction(
  { 
    id: 'create-google-ads-campaign',
    name: 'Create Google Ads Campaign' 
  },
  { 
    event: 'google-ads/create-campaign' 
  },
  async ({ event, step }) => {
    // Validate input data
    const { credentials, campaignData } = CreateGoogleAdsCampaignSchema.parse(event.data);

    let budgetResource = '';
    let campaignResource = '';
    let adGroupResource = '';

    try {
      console.log(`Creating Google Ads campaign: ${campaignData.campaignName}`);

      budgetResource = await step.run('create-campaign-budget', async () => {
        const client = await initGoogleAdsClient(credentials);
        // Use budgetMicros directly from workflow input (no conversion needed)
        return await createCampaignBudget(client, `${campaignData.campaignName} Budget`, campaignData.budgetMicros);
      });

      campaignResource = await step.run('create-campaign', async () => {
        const client = await initGoogleAdsClient(credentials);
        // Use locationIds array from workflow input for campaign targeting
        return await createCampaign(client, campaignData.campaignName, budgetResource, 'PAUSED', campaignData.locationIds);
      });

      adGroupResource = await step.run('create-ad-group', async () => {
        const client = await initGoogleAdsClient(credentials);
        return await createAdGroup(client, campaignData.adGroupName, campaignResource, 1000000); // Default CPC bid of $1.00
      });

      const adResource = await step.run('create-responsive-search-ad', async () => {
        const client = await initGoogleAdsClient(credentials);
        return await createResponsiveSearchAd(client, adGroupResource, campaignData.headlines, campaignData.descriptions, campaignData.finalUrl, campaignData.path1, campaignData.path2);
      });
      console.log(`Ad creation completed - resource returned: ${adResource}`);

      const keywordResources = await step.run('create-keywords', async () => {
        const client = await initGoogleAdsClient(credentials);
        // Use keywordMatchType from workflow input for all keywords
        return await createKeywords(client, adGroupResource, campaignData.keywords, campaignData.keywordMatchType);
      });

      console.log(`Successfully created Google Ads campaign resources`);
      return {
        success: true,
        campaignResourceName: campaignResource,
        budgetResourceName: budgetResource,
        adGroupResourceName: adGroupResource,
        adResourceName: adResource,
        keywordResourceNames: keywordResources
      };
    } catch (error) {
      console.error('Error creating Google Ads campaign:', error);

      // Cleanup any created resources - initialize client for cleanup
      try {
        const client = await initGoogleAdsClient(credentials);
        await cleanupResources(client, {
          adGroupResourceName: adGroupResource || undefined,
          campaignResourceName: campaignResource || undefined,
          budgetResourceName: budgetResource || undefined
        });
      } catch (cleanupError) {
        console.error('Error during cleanup:', cleanupError);
      }

      return {
        success: false,
        error: (error as Error).message
      };
    }
  }
);
