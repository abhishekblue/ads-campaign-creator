'use client';

import { useState } from 'react';

interface ApiResponse {
  success: boolean;
  message: string;
  eventId: string;
}

export default function TestGoogleAdsPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [response, setResponse] = useState<ApiResponse | null>(null);
  const [error, setError] = useState<string>('');

  const handleCreateTestCampaign = async () => {
    setIsLoading(true);
    setResponse(null);
    setError('');

    try {
      const res = await fetch('/api/test-google-ads');
      const data = await res.json();

      if (data.success) {
        setResponse(data);
      } else {
        setError(data.error || 'Unknown error occurred');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white shadow-lg rounded-lg p-8">
        <h1 className="text-2xl font-bold text-center mb-6 text-gray-800">
          Test Google Ads Integration
        </h1>

        <div className="space-y-4">
          <button
            onClick={handleCreateTestCampaign}
            disabled={isLoading}
            className={`w-full py-3 px-4 rounded-lg font-medium text-white ${
              isLoading
                ? 'bg-gray-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 focus:ring-2 focus:ring-blue-500'
            } transition-colors`}
          >
            {isLoading ? 'Creating...' : 'Create Test Campaign'}
          </button>

          {(response || error) && (
            <div className="mt-6">
              <h2 className="text-lg font-semibold mb-2">Result:</h2>
              <pre className={`p-4 rounded-lg text-sm overflow-x-auto ${
                error
                  ? 'bg-red-50 border border-red-200 text-red-800'
                  : 'bg-green-50 border border-green-200 text-green-800'
              }`}>
                {error ? `Error: ${error}` : JSON.stringify(response, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
