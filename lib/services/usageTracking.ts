import { prisma } from '../prisma';
import { Usage, SubscriptionStatus } from '@prisma/client';

export interface TrialStatus {
  isTrialActive: boolean;
  canExecuteWorkflow: boolean;
  campaignsRemaining: number;
}

export async function initializeUsage(userId: string): Promise<Usage> {
  try {
    // Check if Usage record exists for user
    let usage = await prisma.usage.findFirst({
      where: { userId },
    });

    if (!usage) {
      // Create new record with trial settings
      const now = new Date();
      const trialEndDate = new Date(now);
      trialEndDate.setDate(trialEndDate.getDate() + 7);

      usage = await prisma.usage.create({
        data: {
          userId,
          trial_start_date: now,
          trial_end_date: trialEndDate,
          campaigns_count: 0,
          is_trial_active: true,
          subscription_status: 'Trial',
        },
      });
    }

    return usage;
  } catch (error) {
    console.error('Error initializing usage:', error);
    throw new Error('Failed to initialize usage tracking');
  }
}

export async function checkTrialStatus(userId: string): Promise<TrialStatus> {
  try {
    const usage = await prisma.usage.findFirst({
      where: { userId },
    });

    if (!usage) {
      throw new Error('Usage record not found');
    }

    const now = new Date();
    const isExpired = usage.trial_end_date < now || usage.campaigns_count >= 7;

    if (isExpired && usage.is_trial_active) {
      // Update to expired status
      await prisma.usage.update({
        where: { id: usage.id },
        data: {
          is_trial_active: false,
          subscription_status: 'Expired',
        },
      });
    }

    const isTrialActive = !isExpired;
    const canExecuteWorkflow = isTrialActive && usage.campaigns_count < 7;
    const campaignsRemaining = Math.max(0, 7 - usage.campaigns_count);

    return {
      isTrialActive,
      canExecuteWorkflow,
      campaignsRemaining,
    };
  } catch (error) {
    console.error('Error checking trial status:', error);
    throw new Error('Failed to check trial status');
  }
}

export async function incrementCampaignCount(userId: string): Promise<Usage> {
  try {
    // First get the current usage
    const usage = await prisma.usage.findFirst({
      where: { userId },
    });

    if (!usage) {
      throw new Error('Usage record not found');
    }

    // Update with incremented count
    const updatedUsage = await prisma.usage.update({
      where: { id: usage.id },
      data: {
        campaigns_count: usage.campaigns_count + 1,
        last_workflow_executed_at: new Date(),
      },
    });

    return updatedUsage;
  } catch (error) {
    console.error('Error incrementing campaign count:', error);
    throw new Error('Failed to increment campaign count');
  }
}

export async function getUsageStats(userId: string): Promise<Usage | null> {
  try {
    const usage = await prisma.usage.findFirst({
      where: { userId },
    });

    return usage;
  } catch (error) {
    console.error('Error getting usage stats:', error);
    throw new Error('Failed to get usage stats');
  }
}
