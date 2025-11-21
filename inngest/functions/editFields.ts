import { z } from 'zod';
import { inngest } from '../client';
import { GeneratedAdCopy } from './generateAdCopy';

// Define the schema for function input
const EditFieldsSchema = z.object({
  generatedCopies: z.array(z.object({
    headlines: z.array(z.string()),
    descriptions: z.array(z.string()),
    productName: z.string(),
    targetAudience: z.string(),
    budget: z.string(),
  })),
});

// Define the type for validated ad copy
export interface ValidatedAdCopy {
  headlines: string[]; // At least 3 valid headlines
  descriptions: string[]; // At least 2 valid descriptions
  productName: string;
  targetAudience: string;
  budget: string;
  isValid: boolean;
  validationErrors: string[];
}

// Helper function to validate a single ad copy
function validateAdCopy(copy: GeneratedAdCopy): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Check minimum counts
  if (!copy.headlines || copy.headlines.length < 3) {
    errors.push(`Must have at least 3 headlines (found ${copy.headlines?.length || 0})`);
  }

  if (!copy.descriptions || copy.descriptions.length < 2) {
    errors.push(`Must have at least 2 descriptions (found ${copy.descriptions?.length || 0})`);
  }

  // Validate each headline
  if (copy.headlines) {
    copy.headlines.forEach((headline, index) => {
      if (typeof headline !== 'string') {
        errors.push(`Headline at index ${index} is not a string`);
      } else if (headline.length > 30) {
        errors.push(`Headline ${index + 1} exceeds 30 characters (${headline.length})`);
      } else if (!headline.trim()) {
        errors.push(`Headline ${index + 1} cannot be empty`);
      }
    });
  }

  // Validate each description
  if (copy.descriptions) {
    copy.descriptions.forEach((description, index) => {
      if (typeof description !== 'string') {
        errors.push(`Description at index ${index} is not a string`);
      } else if (description.length > 90) {
        errors.push(`Description ${index + 1} exceeds 90 characters (${description.length})`);
      } else if (!description.trim()) {
        errors.push(`Description ${index + 1} cannot be empty`);
      }
    });
  }

  // Validate required fields
  if (!copy.productName.trim()) {
    errors.push('Product name cannot be empty');
  }

  if (!copy.targetAudience.trim()) {
    errors.push('Target audience cannot be empty');
  }

  if (!copy.budget.trim()) {
    errors.push('Budget cannot be empty');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

// Helper function to generate new ad copy with explicit constraints
function generateConstrainedAdCopy(originalCopy: GeneratedAdCopy): GeneratedAdCopy {
  // Create ad copy with explicit constraints for regeneration
  const headlinesPool = [
    `Premium ${originalCopy.productName}`,
    `Best ${originalCopy.productName}`,
    `${originalCopy.productName} Sale`,
    `Quality ${originalCopy.productName}`,
    `New ${originalCopy.productName}`,
    `Top ${originalCopy.productName}`,
    `${originalCopy.productName} Special`
  ];

  const descriptionsPool = [
    `Perfect for ${originalCopy.targetAudience.toLowerCase()}. Great value with budget ${originalCopy.budget}.`,
    `Designed for ${originalCopy.targetAudience.toLowerCase()}. Affordable at ${originalCopy.budget}.`,
    `Ideal choice for ${originalCopy.targetAudience.toLowerCase()}. Budget: ${originalCopy.budget}.`,
    `Targeted for ${originalCopy.targetAudience.toLowerCase()}. Cost: ${originalCopy.budget}.`,
    `Made for ${originalCopy.targetAudience.toLowerCase()}. Price: ${originalCopy.budget}.`,
    `Excellent ${originalCopy.productName} for ${originalCopy.targetAudience.toLowerCase()}. Within budget ${originalCopy.budget}.`,
    `Premium quality ${originalCopy.productName} perfect for ${originalCopy.targetAudience.toLowerCase()}. Budget friendly at ${originalCopy.budget}.`
  ];

  // Generate at least 3 headlines and 2 descriptions with character limits
  const headlines = headlinesPool.slice(0, Math.max(3, headlinesPool.length)).map(h => h.substring(0, 30));
  const descriptions = descriptionsPool.slice(0, Math.max(2, descriptionsPool.length)).map(d => d.substring(0, 90));

  return {
    headlines,
    descriptions,
    productName: originalCopy.productName,
    targetAudience: originalCopy.targetAudience,
    budget: originalCopy.budget
  };
}

// Create the Inngest function
export const editFieldsFunction = inngest.createFunction(
  { 
    id: 'edit-fields',
    name: 'Validate and Edit Fields' 
  },
  { 
    event: 'fields/edit' 
  },
  async ({ event, step }) => {
    // Validate input data
    const { generatedCopies } = EditFieldsSchema.parse(event.data);

    return await step.run('validate-fields', async () => {
      console.log('Validating fields...');
      console.log(`Validating ${generatedCopies.length} ad copies`);

      const validatedCopies: ValidatedAdCopy[] = [];
      
      for (let i = 0; i < generatedCopies.length; i++) {
        const copy = generatedCopies[i];
        const validation = validateAdCopy(copy);
        const validationErrors = validation.errors;
        const isValid = validation.isValid;

        // If validation fails, throw an error immediately (no retries)
        if (!isValid) {
          const errorMessage = `Validation failed for "${copy.productName}". The ad copy does not meet minimum requirements or has invalid content. Errors: ${validationErrors.join(', ')}`;
          console.error(errorMessage);
          throw new Error(errorMessage);
        }

        console.log(`Successfully validated ad copy for "${copy.productName}": ${copy.headlines.length} headlines, ${copy.descriptions.length} descriptions`);

        validatedCopies.push({
          headlines: copy.headlines,
          descriptions: copy.descriptions,
          productName: copy.productName,
          targetAudience: copy.targetAudience,
          budget: copy.budget,
          isValid: true,
          validationErrors: []
        });
      }
      
      console.log(`Validation complete: all ${validatedCopies.length} copies are valid`);
      
      return {
        validatedCopies,
        summary: {
          total: validatedCopies.length,
          valid: validatedCopies.length,
          fixed: 0, // All are now valid after retries
          hasErrors: false
        }
      };
    });
  }
);
