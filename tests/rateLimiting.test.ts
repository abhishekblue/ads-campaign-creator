import { jest } from '@jest/globals';

jest.mock('../../../lib/prisma', () => ({
  prisma: {
    rateLimitTracking: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  },
}));

import { prisma } from '../../../lib/prisma';
import { checkRateLimit, resetRateLimit } from '../rateLimiting';

describe('checkRateLimit', () => {
  const mockedPrisma = jest.mocked(prisma);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('under limit: User has 50 requests, should allow and increment to 51', async () => {
    // Arrange
    const now = new Date();
    mockedPrisma.rateLimitTracking.findFirst.mockResolvedValue({
      id: '1',
      userId: 'user1',
      action: 'api_request',
      timestamp: now,
      request_count: 50,
      window_start: now,
      last_request_at: now,
      createdAt: now,
      updatedAt: now,
    });
    mockedPrisma.rateLimitTracking.update.mockResolvedValue({
      id: '1',
      userId: 'user1',
      action: 'api_request',
      timestamp: now,
      request_count: 51,
      window_start: now,
      last_request_at: now,
      createdAt: now,
      updatedAt: now,
    });

    // Act
    const result = await checkRateLimit('user1');

    // Assert
    expect(result.allowed).toBe(true);
    expect(mockedPrisma.rateLimitTracking.update).toHaveBeenCalledWith({
      where: { id: '1' },
      data: { request_count: 51 },
    });
  });

  it('at limit: User has 100 requests, should block and return retryAfter seconds', async () => {
    // Arrange
    const now = new Date();
    const windowStart = new Date(now.getTime() - 30 * 1000); // 30 seconds ago
    mockedPrisma.rateLimitTracking.findFirst.mockResolvedValue({
      id: '1',
      userId: 'user1',
      action: 'api_request',
      timestamp: now,
      request_count: 100,
      window_start: windowStart,
      last_request_at: now,
      createdAt: now,
      updatedAt: now,
    });

    // Act
    const result = await checkRateLimit('user1');

    // Assert
    expect(result.allowed).toBe(false);
    expect(result.retryAfter).toBeGreaterThan(0);
    expect(mockedPrisma.rateLimitTracking.update).not.toHaveBeenCalled();
  });

  it('window expired: Window older than 1 minute, should reset to 1 request', async () => {
    // Arrange
    const now = new Date();
    const oldWindowStart = new Date(now.getTime() - 2 * 60 * 1000); // 2 minutes ago
    mockedPrisma.rateLimitTracking.findFirst.mockResolvedValue({
      id: '1',
      userId: 'user1',
      action: 'api_request',
      timestamp: now,
      request_count: 50,
      window_start: oldWindowStart,
      last_request_at: now,
      createdAt: now,
      updatedAt: now,
    });
    mockedPrisma.rateLimitTracking.update.mockResolvedValue({
      id: '1',
      userId: 'user1',
      action: 'api_request',
      timestamp: now,
      request_count: 1,
      window_start: now,
      last_request_at: now,
      createdAt: now,
      updatedAt: now,
    });

    // Act
    const result = await checkRateLimit('user1');

    // Assert
    expect(result.allowed).toBe(true);
    expect(mockedPrisma.rateLimitTracking.update).toHaveBeenCalledWith({
      where: { id: '1' },
      data: { request_count: 1, window_start: expect.any(Date) },
    });
  });

  it('new user: No record exists, should create with request_count = 1', async () => {
    // Arrange
    const now = new Date();
    mockedPrisma.rateLimitTracking.findFirst.mockResolvedValue(null);
    mockedPrisma.rateLimitTracking.create.mockResolvedValue({
      id: '1',
      userId: 'user1',
      action: 'api_request',
      timestamp: now,
      request_count: 1,
      window_start: now,
      last_request_at: now,
      createdAt: now,
      updatedAt: now,
    });

    // Act
    const result = await checkRateLimit('user1');

    // Assert
    expect(result.allowed).toBe(true);
    expect(mockedPrisma.rateLimitTracking.create).toHaveBeenCalledWith({
      data: {
        userId: 'user1',
        action: 'api_request',
        request_count: 1,
        window_start: expect.any(Date),
      },
    });
  });
});

describe('resetRateLimit', () => {
  const mockedPrisma = jest.mocked(prisma);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('success: Should reset count to 0 and update window_start', async () => {
    // Arrange
    const now = new Date();
    mockedPrisma.rateLimitTracking.findFirst.mockResolvedValue({
      id: '1',
      userId: 'user1',
      action: 'api_request',
      timestamp: now,
      request_count: 50,
      window_start: new Date(now.getTime() - 30 * 1000),
      last_request_at: now,
      createdAt: now,
      updatedAt: now,
    });
    mockedPrisma.rateLimitTracking.update.mockResolvedValue({
      id: '1',
      userId: 'user1',
      action: 'api_request',
      timestamp: now,
      request_count: 0,
      window_start: now,
      last_request_at: now,
      createdAt: now,
      updatedAt: now,
    });

    // Act
    await resetRateLimit('user1');

    // Assert
    expect(mockedPrisma.rateLimitTracking.update).toHaveBeenCalledWith({
      where: { id: '1' },
      data: { request_count: 0, window_start: expect.any(Date) },
    });
  });

  it('new user: No record exists, should create with request_count = 0', async () => {
    // Arrange
    const now = new Date();
    mockedPrisma.rateLimitTracking.findFirst.mockResolvedValue(null);
    mockedPrisma.rateLimitTracking.create.mockResolvedValue({
      id: '1',
      userId: 'user1',
      action: 'api_request',
      timestamp: now,
      request_count: 0,
      window_start: now,
      last_request_at: now,
      createdAt: now,
      updatedAt: now,
    });

    // Act
    await resetRateLimit('user1');

    // Assert
    expect(mockedPrisma.rateLimitTracking.create).toHaveBeenCalledWith({
      data: {
        userId: 'user1',
        action: 'api_request',
        request_count: 0,
        window_start: expect.any(Date),
      },
    });
  });
});
