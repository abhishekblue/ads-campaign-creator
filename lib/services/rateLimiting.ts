import { prisma } from '../prisma';

export interface RateLimitResult {
  allowed: boolean;
  retryAfter?: number;
}

export async function checkRateLimit(userId: string): Promise<RateLimitResult> {
  try {
    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60 * 1000);

    // Fetch or create RateLimitTracking record for user
    let rateLimitRecord = await prisma.rateLimitTracking.findFirst({
      where: { userId },
    });

    if (!rateLimitRecord) {
      // Create new record if it doesn't exist
      rateLimitRecord = await prisma.rateLimitTracking.create({
        data: {
          userId,
          action: 'api_request', // Default action
          request_count: 1,
          window_start: now,
        },
      });
      return { allowed: true };
    }

    // Check if window has expired (older than 1 minute)
    if (rateLimitRecord.window_start < oneMinuteAgo) {
      // Reset window
      await prisma.rateLimitTracking.update({
        where: { id: rateLimitRecord.id },
        data: {
          request_count: 1,
          window_start: now,
        },
      });
      return { allowed: true };
    }

    // Check if request count exceeds limit (100 requests per minute)
    if (rateLimitRecord.request_count >= 100) {
      // Calculate seconds until window resets
      const windowEnd = new Date(rateLimitRecord.window_start.getTime() + 60 * 1000);
      const retryAfter = Math.ceil((windowEnd.getTime() - now.getTime()) / 1000);
      return { allowed: false, retryAfter };
    }

    // Increment request count
    await prisma.rateLimitTracking.update({
      where: { id: rateLimitRecord.id },
      data: {
        request_count: rateLimitRecord.request_count + 1,
      },
    });

    return { allowed: true };
  } catch (error) {
    console.error('Error checking rate limit:', error);
    throw new Error('Failed to check rate limit');
  }
}

export async function resetRateLimit(userId: string): Promise<void> {
  try {
    const now = new Date();

    // Find existing record
    const existingRecord = await prisma.rateLimitTracking.findFirst({
      where: { userId },
    });

    if (existingRecord) {
      // Update existing record
      await prisma.rateLimitTracking.update({
        where: { id: existingRecord.id },
        data: {
          request_count: 0,
          window_start: now,
        },
      });
    } else {
      // Create new record if it doesn't exist
      await prisma.rateLimitTracking.create({
        data: {
          userId,
          action: 'api_request',
          request_count: 0,
          window_start: now,
        },
      });
    }
  } catch (error) {
    console.error('Error resetting rate limit:', error);
    throw new Error('Failed to reset rate limit');
  }
}
