import { Customer } from 'google-ads-api'

export async function createResponsiveSearchAd(
  customer: Customer,
  adGroupResourceName: string,
  headlines: string[],
  descriptions: string[],
  finalUrl: string,
  path1: string | undefined,
  path2: string | undefined,
): Promise<string> {
  // 1. Convert headlines array into objects with format: { text: "headline text" }
  const headlineAssets = headlines.map((text) => ({ text }));

  // 2. Convert descriptions array into objects with format: { text: "description text" }
  const descriptionAssets = descriptions.map((text) => ({ text }));

  // 3. Create an operation object
  const operation = {
    ad_group: adGroupResourceName,
    status: 'PAUSED',
    ad: {
			final_urls: [finalUrl],
      responsive_search_ad: {
        headlines: headlineAssets,
        descriptions: descriptionAssets,
        path1: path1,
        path2: path2,
      },
    },
  };

	console.log('🔍 Inside adCreator.ts - finalUrl received:', finalUrl);
	console.log('🔍 Headlines assets:', JSON.stringify(headlineAssets));
	console.log('🔍 Description assets:', JSON.stringify(descriptionAssets));
	console.log('🔍 Complete operation object:', JSON.stringify(operation, null, 2));

  try {
    console.log('🔍 About to call customer.adGroupAds.create with operation');

    // 4. Call: await customer.adGroupAds.create([operation])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const results = await customer.adGroupAds.create([operation as any]);

    console.log('🔍 API call results:', JSON.stringify(results, null, 2));

    // 5. Store result and check if results[0].resource_name exists
    // 6. If not, throw error: "Failed to create responsive search ad: No resource name returned."
    if (!results.results || !results.results[0] || !results.results[0].resource_name) {
      console.error('❌ No resource_name found in results. Results object:', results);
      throw new Error(`Failed to create responsive search ad: No resource name returned. Results: ${JSON.stringify(results)}`);
    }

    console.log('✅ Ad creation successful, resource name:', results.results[0].resource_name);
    // 7. Return the resource_name
    return results.results[0].resource_name;
  } catch (error) {
    console.error('❌ Detailed error creating responsive search ad:');
    console.error('Full error object:', error);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((error as any).errors && Array.isArray((error as any).errors)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      console.error('Error details from API:', JSON.stringify((error as any).errors, null, 2));
    }

    let errorMessage = 'Failed to create responsive search ad: An unknown error occurred.';

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((error as any).errors && Array.isArray((error as any).errors) && (error as any).errors.length > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const firstError = (error as any).errors[0];
      const fieldPath = firstError.location && firstError.location.field_path ? ` (Field: ${firstError.location.field_path})` : '';
      errorMessage = `Google Ads API Error: ${firstError.message}${fieldPath}`;
      console.error('Specific API error extracted:', firstError);
    }
    console.error('Final error message to throw:', errorMessage);
    throw new Error(errorMessage);
  }
}
