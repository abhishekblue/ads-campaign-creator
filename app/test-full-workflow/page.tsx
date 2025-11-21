"use client";

import { useState } from 'react';

export default function TestFullWorkflowPage() {
  const [loading, setLoading] = useState(false);
  const [responseMessage, setResponseMessage] = useState('');
  const [eventId, setEventId] = useState('');
  const [error, setError] = useState('');

  const handleClick = async () => {
    setLoading(true);
    setResponseMessage('');
    setEventId('');
    setError('');

    try {
      const response = await fetch('/api/test-full-workflow', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (response.ok) {
        setResponseMessage(data.message || 'Workflow triggered successfully');
        setEventId(data.eventId);
      } else {
        setError(data.error || 'Failed to trigger workflow');
      }
    } catch (err) {
      setError('Network error: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white shadow-lg rounded-lg p-8">
        <h1 className="text-2xl font-bold text-center mb-6">Test Full Workflow</h1>

        <button
          onClick={handleClick}
          disabled={loading}
          className={`w-full py-3 px-4 rounded-lg font-medium transition-colors ${
            loading
              ? 'bg-gray-400 cursor-not-allowed'
              : 'bg-blue-600 hover:bg-blue-700 text-white'
          }`}
        >
          {loading ? 'Running workflow...' : 'Test Full Workflow'}
        </button>

        {responseMessage && (
          <div className="mt-4 p-4 bg-green-100 border border-green-400 text-green-700 rounded-md">
            <p className="font-medium">Success!</p>
            <p className="mt-1">{responseMessage}</p>
            {eventId && (
              <p className="mt-2 text-sm">
                <span className="font-medium">Event ID:</span> {eventId}
              </p>
            )}
          </div>
        )}

        {error && (
          <div className="mt-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded-md">
            <p className="font-medium">Error</p>
            <p className="mt-1">{error}</p>
          </div>
        )}

        {eventId && (
          <div className="mt-4 text-center">
            <a
              href="http://localhost:8288"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block bg-gray-800 hover:bg-gray-900 text-white py-2 px-4 rounded-lg transition-colors"
            >
              View in Inngest Dashboard
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
