import { Inngest } from 'inngest';

// Check if Inngest environment variables are configured
const inngestEventKey = process.env.INNGEST_EVENT_KEY;
const inngestApiUrl = process.env.INNGEST_API_URL;
const isDev = process.env.NODE_ENV === 'development';

// Use dev mode configuration if no keys are provided in development
const useDevMode = isDev && !inngestEventKey;

if (useDevMode) {
  console.log('🔧 Inngest Dev Mode: Using local development server at http://localhost:8288');
} else if (!inngestEventKey) {
  console.warn('⚠️ INNGEST_EVENT_KEY environment variable is not set. Inngest functions will not work.');
}

// Create a new Inngest client with the app name 'ai-ads-saas'
export const inngest = new Inngest({ 
  id: 'ai-ads-saas',
  name: 'AI Ads SaaS',
  eventKey: useDevMode ? 'local-dev-key' : inngestEventKey,
  baseUrl: useDevMode ? 'http://localhost:8288' : (inngestApiUrl || 'https://api.inngest.com'),
  // Add connection options for dev mode
  fetch: useDevMode ? (url, options) => {
    console.log('📡 Inngest Dev Request:', url);
    return fetch(url, {
      ...options,
      // Increase timeout for dev mode
      signal: AbortSignal.timeout(30000),
    });
  } : undefined,
});
