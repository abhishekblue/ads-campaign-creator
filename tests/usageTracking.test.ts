import { jest } from '@jest/globals';
import { mockDeep, DeepMockProxy } from 'jest-mock-extended';
import { SubscriptionStatus } from '@prisma/client';

jest.mock('../../../lib/prisma', () => ({
  prisma: mockDeep(),
}));

import { prisma } from '../../../lib/prisma';
import {
  initializeUsage,
  checkTrialStatus,
  incrementCampaignCount,
  getUsageStats,
} from '../usageTracking';

describe('initializeUsage', () => {
  const mockedPrisma = prisma as DeepMockProxy<typeof prisma>;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('for new user: creates record with 7-day trial, campaigns_count 0, status Trial', async () => {
    // Arrange
    const userId = 'user1';
    const now = new Date('2025-01-01T00:00:00Z');
    const trialEndDate = new Date('2025-01-08T00:00:00Z');

    jest.useFakeTimers().setSystemTime(now);

    mockedPrisma.usage.findFirst.mockResolvedValue(null);
    mockedPrisma.usage.create.mockResolvedValue({
      id: 'usage1',
      userId,
      trial_start_date: now,
      trial_end_date: trialEndDate,
      campaigns_count: 0,
      is_trial_active: true,
      subscription_status: SubscriptionStatus.Trial,
      last_workflow_executed_at: null,
      createdAt: now,
      updatedAt: now,
    });

    // Act
    const result = await initializeUsage(userId);

    // Assert
    expect(mockedPrisma.usage.findFirst).toHaveBeenCalledWith({
      where: { userId },
    });
    expect(mockedPrisma.usage.create).toHaveBeenCalledWith({
      data: {
        userId,
        trial_start_date: now,
        trial_end_date: trialEndDate,
        campaigns_count: 0,
        is_trial_active: true,
        subscription_status: SubscriptionStatus.Trial,
      },
    });
    expect(result.campaigns_count).toBe(0);
    expect(result.subscription_status).toBe(SubscriptionStatus.Trial);
    expect(result.is_trial_active).toBe(true);

    jest.useRealTimers();
  });

  it('for existing user: returns existing record without creating new one', async () => {
    // Arrange
    const userId = 'user1';
    const existingUsage = {
      id: 'usage1',
      userId,
      trial_start_date: new Date('2025-01-01T00:00:00Z'),
      trial_end_date: new Date('2025-01-08T00:00:00Z'),
      campaigns_count: 3,
      is_trial_active: true,
      subscription_status: SubscriptionStatus.Trial,
      last_workflow_executed_at: new Date('2025-01-02T00:00:00Z'),
      createdAt: new Date('2025-01-01T00:00:00Z'),
      updatedAt: new Date('2025-01-02T00:00:00Z'),
    };

    mockedPrisma.usage.findFirst.mockResolvedValue(existingUsage);

    // Act
    const result = await initializeUsage(userId);

    // Assert
    expect(mockedPrisma.usage.findFirst).toHaveBeenCalledWith({
      where: { userId },
    });
    expect(mockedPrisma.usage.create).not.toHaveBeenCalled();
    expect(result).toEqual(existingUsage);
  });
});

describe('checkTrialStatus', () => {
  const mockedPrisma = prisma as DeepMockProxy<typeof prisma>;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('when trial is active: returns isTrialActive true, canExecuteWorkflow true, correct campaigns remaining', async () => {
    // Arrange
    const userId = 'user1';
    const now = new Date('2025-01-03T00:00:00Z');
    const trialEndDate = new Date('2025-01-08T00:00:00Z');

    jest.useFakeTimers().setSystemTime(now);

    const usage = {
      id: 'usage1',
      userId,
      trial_start_date: new Date('2025-01-01T00:00:00Z'),
      trial_end_date: trialEndDate,
      campaigns_count: 2,
      is_trial_active: true,
      subscription_status: SubscriptionStatus.Trial,
      last_workflow_executed_at: new Date('2025-01-02T00:00:00Z'),
      createdAt: new Date('2025-01-01T00:00:00Z'),
      updatedAt: new Date('2025-01-02T00:00:00Z'),
    };

    mockedPrisma.usage.findFirst.mockResolvedValue(usage);

    // Act
    const result = await checkTrialStatus(userId);

    // Assert
    expect(result.isTrialActive).toBe(true);
    expect(result.canExecuteWorkflow).toBe(true);
    expect(result.campaignsRemaining).toBe(5); // 7 - 2
    expect(mockedPrisma.usage.update).not.toHaveBeenCalled();

    jest.useRealTimers();
  });

  it('when expired by time: updates subscription_status to Expired', async () => {
    // Arrange
    const userId = 'user1';
    const now = new Date('2025-01-10T00:00:00Z'); // After trial end
    const trialEndDate = new Date('2025-01-08T00:00:00Z');

    jest.useFakeTimers().setSystemTime(now);

    const usage = {
      id: 'usage1',
      userId,
      trial_start_date: new Date('2025-01-01T00:00:00Z'),
      trial_end_date: trialEndDate,
      campaigns_count: 2,
      is_trial_active: true,
      subscription_status: SubscriptionStatus.Trial,
      last_workflow_executed_at: new Date('2025-01-02T00:00:00Z'),
      createdAt: new Date('2025-01-01T00:00:00Z'),
      updatedAt: new Date('2025-01-02T00:00:00Z'),
    };

    mockedPrisma.usage.findFirst.mockResolvedValue(usage);
    mockedPrisma.usage.update.mockResolvedValue({
      ...usage,
      is_trial_active: false,
      subscription_status: SubscriptionStatus.Expired,
    });

    // Act
    const result = await checkTrialStatus(userId);

    // Assert
    expect(result.isTrialActive).toBe(false);
    expect(result.canExecuteWorkflow).toBe(false);
    expect(result.campaignsRemaining).toBe(5);
    expect(mockedPrisma.usage.update).toHaveBeenCalledWith({
      where: { id: usage.id },
      data: {
        is_trial_active: false,
        subscription_status: SubscriptionStatus.Expired,
      },
    });

    jest.useRealTimers();
  });

  it('when expired by campaign count: updates status to Expired when 7 campaigns reached', async () => {
    // Arrange
    const userId = 'user1';
    const now = new Date('2025-01-03T00:00:00Z');
    const trialEndDate = new Date('2025-01-08T00:00:00Z');

    jest.useFakeTimers().setSystemTime(now);

    const usage = {
      id: 'usage1',
      userId,
      trial_start_date: new Date('2025-01-01T00:00:00Z'),
      trial_end_date: trialEndDate,
      campaigns_count: 7,
      is_trial_active: true,
      subscription_status: SubscriptionStatus.Trial,
      last_workflow_executed_at: new Date('2025-01-02T00:00:00Z'),
      createdAt: new Date('2025-01-01T00:00:00Z'),
      updatedAt: new Date('2025-01-02T00:00:00Z'),
    };

    mockedPrisma.usage.findFirst.mockResolvedValue(usage);
    mockedPrisma.usage.update.mockResolvedValue({
      ...usage,
      is_trial_active: false,
      subscription_status: SubscriptionStatus.Expired,
    });

    // Act
    const result = await checkTrialStatus(userId);

    // Assert
    expect(result.isTrialActive).toBe(false);
    expect(result.canExecuteWorkflow).toBe(false);
    expect(result.campaignsRemaining).toBe(0);
    expect(mockedPrisma.usage.update).toHaveBeenCalledWith({
      where: { id: usage.id },
      data: {
        is_trial_active: false,
        subscription_status: SubscriptionStatus.Expired,
      },
    });

    jest.useRealTimers();
  });
});

describe('incrementCampaignCount', () => {
  const mockedPrisma = prisma as DeepMockProxy<typeof prisma>;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('increments count and updates last_workflow_executed_at timestamp', async () => {
    // Arrange
    const userId = 'user1';
    const now = new Date('2025-01-03T00:00:00Z');

    jest.useFakeTimers().setSystemTime(now);

    const usage = {
      id: 'usage1',
      userId,
      trial_start_date: new Date('2025-01-01T00:00:00Z'),
      trial_end_date: new Date('2025-01-08T00:00:00Z'),
      campaigns_count: 2,
      is_trial_active: true,
      subscription_status: SubscriptionStatus.Trial,
      last_workflow_executed_at: new Date('2025-01-02T00:00:00Z'),
      createdAt: new Date('2025-01-01T00:00:00Z'),
      updatedAt: new Date('2025-01-02T00:00:00Z'),
    };

    mockedPrisma.usage.findFirst.mockResolvedValue(usage);
    mockedPrisma.usage.update.mockResolvedValue({
      ...usage,
      campaigns_count: 3,
      last_workflow_executed_at: now,
      updatedAt: now,
    });

    // Act
    const result = await incrementCampaignCount(userId);

    // Assert
    expect(mockedPrisma.usage.findFirst).toHaveBeenCalledWith({
      where: { userId },
    });
    expect(mockedPrisma.usage.update).toHaveBeenCalledWith({
      where: { id: usage.id },
      data: {
        campaigns_count: 3,
        last_workflow_executed_at: now,
      },
    });
    expect(result.campaigns_count).toBe(3);
    expect(result.last_workflow_executed_at).toEqual(now);

    jest.useRealTimers();
  });
});

describe('getUsageStats', () => {
  const mockedPrisma = prisma as DeepMockProxy<typeof prisma>;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns all usage data fields', async () => {
    // Arrange
    const userId = 'user1';
    const usage = {
      id: 'usage1',
      userId,
      trial_start_date: new Date('2025-01-01T00:00:00Z'),
      trial_end_date: new Date('2025-01-08T00:00:00Z'),
      campaigns_count: 3,
      is_trial_active: true,
      subscription_status: SubscriptionStatus.Trial,
      last_workflow_executed_at: new Date('2025-01-02T00:00:00Z'),
      createdAt: new Date('2025-01-01T00:00:00Z'),
      updatedAt: new Date('2025-01-02T00:00:00Z'),
    };

    mockedPrisma.usage.findFirst.mockResolvedValue(usage);

    // Act
    const result = await getUsageStats(userId);

    // Assert
    expect(mockedPrisma.usage.findFirst).toHaveBeenCalledWith({
      where: { userId },
    });
    expect(result).toEqual(usage);
  });
});
