"use client";

import { useState } from "react";
import { useAuth } from "@clerk/nextjs";

interface ExecuteWorkflowButtonProps {
  workflowId?: string;
}

export default function ExecuteWorkflowButton({ workflowId = "default-workflow-id" }: ExecuteWorkflowButtonProps) {
  const { isSignedIn, userId } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | ''; text: string }>({ type: '', text: '' });

  const handleExecuteWorkflow = async () => {
    if (!isSignedIn || !userId) {
      setMessage({
        type: 'error',
        text: 'Please sign in to execute workflows'
      });
      return;
    }

    setIsLoading(true);
    setMessage({ type: '', text: '' });

    try {
      console.log('Starting workflow execution for user:', userId, 'workflow:', workflowId);
      
      const response = await fetch('/api/workflows/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: userId,
          workflowId: workflowId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.error('Workflow execution failed:', response.status, data);
        setMessage({
          type: 'error',
          text: data.error || `Failed to execute workflow (${response.status})`
        });
        return;
      }

      console.log('Workflow execution successful:', data);
      console.log('Execution ID:', data.executionId);
      
      // Handle different response formats (Inngest vs mock mode)
      let successMessage = '';
      if (data.mode === 'mock') {
        successMessage = `Workflow completed successfully! (Mock Mode) Execution ID: ${data.executionId}`;
        if (data.result && data.result.summary) {
          successMessage += `\nProducts processed: ${data.result.summary.totalProducts}`;
          successMessage += `\nCampaigns created: ${data.result.summary.totalCampaigns}`;
        }
      } else {
        successMessage = `Workflow started successfully! Execution ID: ${data.executionId}`;
      }
      
      setMessage({
        type: 'success',
        text: successMessage
      });

    } catch (error) {
      console.error('Error executing workflow:', error);
      setMessage({
        type: 'error',
        text: 'An unexpected error occurred while executing the workflow'
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial, sans-serif' }}>
      <button
        onClick={handleExecuteWorkflow}
        disabled={isLoading || !isSignedIn}
        style={{
          padding: '12px 24px',
          fontSize: '16px',
          fontWeight: 'bold',
          backgroundColor: isLoading || !isSignedIn ? '#ccc' : '#007bff',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          cursor: isLoading || !isSignedIn ? 'not-allowed' : 'pointer',
          transition: 'background-color 0.2s',
        }}
        onMouseOver={(e) => {
          if (!isLoading && isSignedIn) {
            e.currentTarget.style.backgroundColor = '#0056b3';
          }
        }}
        onMouseOut={(e) => {
          if (!isLoading && isSignedIn) {
            e.currentTarget.style.backgroundColor = '#007bff';
          }
        }}
      >
        {isLoading ? 'Executing...' : 'Execute Workflow'}
      </button>

      {message.text && (
        <div
          style={{
            marginTop: '12px',
            padding: '12px',
            borderRadius: '6px',
            backgroundColor: message.type === 'success' ? '#d4edda' : '#f8d7da',
            border: `1px solid ${message.type === 'success' ? '#c3e6cb' : '#f5c6cb'}`,
            color: message.type === 'success' ? '#155724' : '#721c24',
          }}
        >
          {message.text}
        </div>
      )}

      {!isSignedIn && (
        <div
          style={{
            marginTop: '12px',
            padding: '12px',
            borderRadius: '6px',
            backgroundColor: '#fff3cd',
            border: '1px solid #ffeaa7',
            color: '#856404',
          }}
        >
          Please sign in to execute workflows
        </div>
      )}
    </div>
  );
}
