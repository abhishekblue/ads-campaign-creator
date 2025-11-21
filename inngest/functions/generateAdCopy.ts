import { z } from 'zod';
import { inngest } from '../client';
import { GoogleSheetsRow } from './fetchGoogleSheets';
import OpenAI from 'openai';

// Define the schema for function input
const GenerateAdCopySchema = z.object({
  rows: z.array(z.object({
    productName: z.string(),
    targetAudience: z.string(),
    budget: z.string(),
  })),
  productData: z.object({
    category: z.string().optional(),
    brand: z.string().optional(),
    features: z.array(z.string()).optional(),
  }).optional(),
});

// Define the type for generated ad copy
export interface GeneratedAdCopy {
  headlines: string[]; // At least 3 headlines, each max 30 chars
  descriptions: string[]; // At least 2 descriptions, each max 90 chars
  productName: string;
  targetAudience: string;
  budget: string;
}

// Create the Inngest function
export const generateAdCopyFunction = inngest.createFunction(
  { 
    id: 'generate-ad-copy',
    name: 'Generate Ad Copy' 
  },
  { 
    event: 'ad-copy/generate' 
  },
  async ({ event, step }) => {
    // Validate input data
    const { rows, productData } = GenerateAdCopySchema.parse(event.data);

    return await step.run('generate-copy', async () => {
      console.log('Generating ad copy...');
      console.log(`Processing ${rows.length} products`);

      const useMock = process.env.USE_MOCK_LLM === 'true';

      if (useMock) {
        // Use productData if provided, otherwise use defaults
        const brand = productData?.brand || 'Generic Brand';

        // Generate ad copy for each row
        const generatedCopies: GeneratedAdCopy[] = rows.map((row: GoogleSheetsRow) => {
          // Mock ad copy generation with character limits and product data integration
          const headlinesPool = [
            `${brand} ${row.productName}`,
            `Premium ${row.productName}`,
            `Best ${row.productName}`,
            `${row.productName} Sale`,
            `Quality ${row.productName}`,
            `New ${row.productName}`
          ];

          const descriptionsPool = [
            `Perfect for ${row.targetAudience.toLowerCase()}. Great value with budget ${row.budget}.`,
            `Designed for ${row.targetAudience.toLowerCase()}. Affordable at ${row.budget}.`,
            `Ideal choice for ${row.targetAudience.toLowerCase()}. Budget: ${row.budget}.`,
            `Targeted for ${row.targetAudience.toLowerCase()}. Cost: ${row.budget}.`,
            `Made for ${row.targetAudience.toLowerCase()}. Price: ${row.budget}.`
          ];

          // Generate at least 3 headlines and 2 descriptions with character limits
          const headlines = headlinesPool.slice(0, 3).map(h => h.substring(0, 30));
          const descriptions = descriptionsPool.slice(0, 2).map(d => d.substring(0, 90));

          return {
            headlines,
            descriptions,
            productName: row.productName,
            targetAudience: row.targetAudience,
            budget: row.budget
          };
        });

        console.log(`Successfully generated mock ad copy for ${generatedCopies.length} products`);

        return {
          generatedCopies,
          processedCount: generatedCopies.length
        };
      } else {
        // Initialize OpenAI client for OpenRouter
        const client = new OpenAI({
          baseURL: 'https://openrouter.ai/api/v1',
          apiKey: process.env.OPENROUTER_API_KEY,
        });

        const model = process.env.LLM_MODEL || 'google/gemini-flash-1.5';

        const generatedCopies: GeneratedAdCopy[] = [];

        for (const row of rows) {
          let attempts = 0;
          let success = false;
          let adCopy: { headlines: string[]; descriptions: string[] } | null = null;

          while (attempts < 2 && !success) {
            try {
              const completion = await client.chat.completions.create({
                model,
                messages: [
                  {
                    role: 'system',
                    content: 'You are an expert Google Ads copywriter. Generate diverse, relevant ad copy with strict character limits: each headline max 30 chars, each description max 90 chars. Always generate at least 3 distinct headlines and 2 distinct descriptions. Never generate fewer than the minimum required counts.'
                  },
                  {
                    role: 'user',
                    content: `Product: ${row.productName}, Target Audience: ${row.targetAudience}, Budget: ${row.budget}. Return ONLY valid JSON: {"headlines": ["headline1", "headline2", "headline3"], "descriptions": ["description1", "description2"]}`
                  }
                ],
                max_tokens: 400,
                temperature: 0.7,
              });

              const response = completion.choices[0]?.message?.content;
              if (response) {
                adCopy = JSON.parse(response);
                if (adCopy && Array.isArray(adCopy.headlines) && Array.isArray(adCopy.descriptions) &&
                    adCopy.headlines.length >= 3 && adCopy.descriptions.length >= 2 &&
                    adCopy.headlines.every(h => typeof h === 'string') &&
                    adCopy.descriptions.every(d => typeof d === 'string')) {
                  success = true;
                }
              }
            } catch (error) {
              console.error(`Error generating ad copy for ${row.productName} (attempt ${attempts + 1}):`, error);
              attempts++;
            }
          }

          if (adCopy) {
            generatedCopies.push({
              headlines: adCopy.headlines.map(h => h.substring(0, 30)),
              descriptions: adCopy.descriptions.map(d => d.substring(0, 90)),
              productName: row.productName,
              targetAudience: row.targetAudience,
              budget: row.budget
            });
          } else {
            // Fallback to basic arrays if API fails
            console.warn(`Failed to generate ad copy for ${row.productName}, using fallback`);
            const headlines = [`${row.productName} Sale`, `Premium ${row.productName}`, `Best ${row.productName}`];
            const descriptions = [`Perfect for ${row.targetAudience.toLowerCase()}. Budget: ${row.budget}.`, `Ideal choice for ${row.targetAudience.toLowerCase()}. Affordable at ${row.budget}.`];
            generatedCopies.push({
              headlines: headlines.map(h => h.substring(0, 30)),
              descriptions: descriptions.map(d => d.substring(0, 90)),
              productName: row.productName,
              targetAudience: row.targetAudience,
              budget: row.budget
            });
          }
        }

        console.log(`Successfully generated ad copy for ${generatedCopies.length} products`);

        return {
          generatedCopies,
          processedCount: generatedCopies.length
        };
      }
    });
  }
);
