import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import type { User, Usage } from '@prisma/client';
import ExecuteWorkflowButton from './components/ExecuteWorkflowButton';

// Type definitions
interface DashboardData {
  user_info: {
    id: string;
    email: string;
    plan: string;
    subscription_status: string;
  };
  usage_info: {
    trial_start_date: string;
    trial_end_date: string;
    campaigns_count: number;
    is_trial_active: boolean;
    days_remaining: number;
    trial_status: string;
  };
  system_info: {
    current_date: string;
    database_sync_status: string;
  };
}

interface FetchResult {
  data?: DashboardData;
  user?: User & { usages: Usage[] };
  usage?: Usage;
  daysRemaining?: number;
  error?: string;
}

// Data fetching function
async function getDashboardData(clerk_id: string): Promise<FetchResult> {
  // Find user by clerk_id
  const user = await prisma.user.findUnique({
    where: { clerk_id: clerk_id },
    include: {
      usages: true, // Include related Usage records
    },
  });

  if (!user) {
    return { error: 'User not found in database. Please sign out and sign in again.' };
  }

  // Get the first (and should be only) Usage record
  const usage = user.usages[0];

  if (!usage) {
    return { error: 'No usage record found. User sync may be incomplete.' };
  }

  // Calculate days remaining in trial
  const currentDate = new Date();
  const trialEndDate = new Date(usage.trial_end_date);
  const timeDiff = trialEndDate.getTime() - currentDate.getTime();
  const daysRemaining = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));

  // Prepare the dashboard data
  const dashboardData: DashboardData = {
    user_info: {
      id: user.id,
      email: user.email,
      plan: user.plan,
      subscription_status: user.subscription_status,
    },
    usage_info: {
      trial_start_date: usage.trial_start_date.toISOString(),
      trial_end_date: usage.trial_end_date.toISOString(),
      campaigns_count: usage.campaigns_count,
      is_trial_active: usage.is_trial_active,
      days_remaining: daysRemaining > 0 ? daysRemaining : 0,
      trial_status: daysRemaining > 0 && usage.is_trial_active ? 'Active' : 'Expired',
    },
    system_info: {
      current_date: currentDate.toISOString(),
      database_sync_status: 'Connected',
    },
  };

  return { data: dashboardData, user, usage, daysRemaining };
}

// Error component
function ErrorComponent({ message }: { message: string }) {
  return (
    <div>
      <h1>Dashboard Error</h1>
      <p>{message}</p>
    </div>
  );
}

// Success component
function DashboardContent({ 
  dashboardData, 
  user, 
  usage, 
  daysRemaining 
}: {
  dashboardData: DashboardData;
  user: User & { usages: Usage[] };
  usage: Usage;
  daysRemaining: number;
}) {
  return (
    <div style={{ fontFamily: 'monospace', padding: '20px', whiteSpace: 'pre-wrap' }}>
      <h1>Dashboard - User Usage Information</h1>
      <hr />
      <br />
      
      <h2>Raw Data (JSON Format):</h2>
      {JSON.stringify(dashboardData, null, 2)}
      
      <br />
      <hr />
      <br />
      
      <h2>Formatted Summary:</h2>
      <p><strong>Email:</strong> {user.email}</p>
      <p><strong>Plan:</strong> {user.plan}</p>
      <p><strong>Subscription Status:</strong> {user.subscription_status}</p>
      <p><strong>Trial Start Date:</strong> {usage.trial_start_date.toLocaleDateString()}</p>
      <p><strong>Trial End Date:</strong> {usage.trial_end_date.toLocaleDateString()}</p>
      <p><strong>Campaigns Count:</strong> {usage.campaigns_count}</p>
      <p><strong>Is Trial Active:</strong> {usage.is_trial_active ? 'Yes' : 'No'}</p>
      <p><strong>Days Remaining:</strong> {daysRemaining > 0 ? daysRemaining : 0} days</p>
      <p><strong>Trial Status:</strong> {daysRemaining > 0 && usage.is_trial_active ? 'Active' : 'Expired'}</p>
      
      <br />
      <hr />
      <br />
      
      <h2>Workflow Actions:</h2>
      <div style={{ fontFamily: 'Arial, sans-serif', whiteSpace: 'normal' }}>
        <p>Execute your AI Ads workflow to create and manage advertising campaigns:</p>
        <ExecuteWorkflowButton workflowId={`workflow-${user.id}-main`} />
      </div>
      
      <br />
      <hr />
      <br />
      
      <h2>Validation Status:</h2>
      <p>✅ Clerk Authentication: Working</p>
      <p>✅ Database Connection: Working</p>
      <p>✅ User Record Found: Yes</p>
      <p>✅ Usage Record Found: Yes</p>
      <p>✅ Data Flow: Auth → Database → Frontend Complete</p>
    </div>
  );
}

export default async function DashboardPage() {
  // Get current authenticated user
  const { userId: clerk_id } = await auth();

  // Redirect to sign-in if not authenticated
  if (!clerk_id) {
    redirect('/sign-in');
  }

  let result: FetchResult;
  
  try {
    result = await getDashboardData(clerk_id);
  } catch (error) {
    console.error('Dashboard error:', error);
    return (
      <div>
        <h1>Dashboard Error</h1>
        <p>An error occurred while fetching your data:</p>
        <pre style={{ background: '#f5f5f5', padding: '10px' }}>
          {error instanceof Error ? error.message : 'Unknown error'}
        </pre>
      </div>
    );
  }

  // Handle error cases
  if (result.error) {
    return <ErrorComponent message={result.error} />;
  }

  // Ensure all required data is present before rendering
  if (!result.data || !result.user || !result.usage || result.daysRemaining === undefined) {
    return <ErrorComponent message="Incomplete data received from server." />;
  }

  // Render success case
  return (
    <DashboardContent 
      dashboardData={result.data}
      user={result.user}
      usage={result.usage}
      daysRemaining={result.daysRemaining}
    />
  );
}
