import { NextResponse } from 'next/server';
import { inngest } from '../../../inngest/client';
import { GoogleAdsCredentials, CampaignInput } from '../../../inngest/services/googleAds/types';

export async function GET() {
  console.log('Test Google Ads route called');

  try {
    // Read Google Ads credentials from environment variables
    const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN;
    const clientId = process.env.GOOGLE_ADS_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_ADS_CLIENT_SECRET;
    const refreshToken = process.env.GOOGLE_ADS_REFRESH_TOKEN;
    const customerId = process.env.GOOGLE_ADS_CUSTOMER_ID;

    // Check if all credentials exist
    if (!developerToken || !clientId || !clientSecret || !refreshToken || !customerId) {
      console.log('Missing Google Ads credentials');
      return NextResponse.json(
        { success: false, error: 'Missing Google Ads credentials in environment variables' },
        { status: 400 }
      );
    }

    console.log('Credentials found, preparing test campaign data');

    const credentials: GoogleAdsCredentials = {
      developerToken,
      clientId,
      clientSecret,
      refreshToken,
      customerId,
    };

    const campaignData: CampaignInput = {
      campaignName: 'Test Campaign 1',
      adGroupName: 'Test Ad Group',
      budget: 5, // $5 in dollars
      headlines: [
        'Test Headline 1',
        'Test Headline 2',
        'Test Headline 3',
      ],
      descriptions: [
        'Test description for the ad campaign',
        'Another description to test functionality',
      ],
      finalUrl: 'https://lf.media',
      keywords: [
        'test keyword',
        'another keyword',
        'third keyword',
      ],
      locationId: '2840', // United States
    };

    console.log('Sending test campaign creation event to Inngest');

    // Use inngest.send to trigger the "google-ads/create-campaign" event
    const result = await inngest.send({
      name: 'google-ads/create-campaign',
      data: {
        credentials,
        campaignData,
      },
    });

    console.log('Event sent successfully, Event ID:', result?.ids?.[0]);

    return NextResponse.json({
      success: true,
      message: 'Test Google Ads campaign creation initiated',
      eventId: result?.ids?.[0],
    });

  } catch (error) {
    console.error('Error in test Google Ads route:', error);
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 500 }
    );
  }
}
