import { NextRequest } from 'next/server';

jest.mock('@clerk/nextjs/server', () => ({
  auth: jest.fn(),
  currentUser: jest.fn(),
}));

const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
  },
};

jest.mock('@/lib/prisma', () => ({
  prisma: mockPrisma,
}));

import { POST } from '../route';
import { auth, currentUser } from '@clerk/nextjs/server';

describe('POST /api/auth/sync-user', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should create a new user and usage record if the user does not exist', async () => {
    (auth as unknown as jest.Mock).mockResolvedValue({ userId: 'test_clerk_id' });
    (currentUser as jest.Mock).mockResolvedValue({
      emailAddresses: [{ emailAddress: 'test@example.com' }],
    });
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockResolvedValue({
      id: 'test_user_id',
      email: 'test@example.com',
      plan: 'Trial',
      subscription_status: 'Trial',
    });

    const req = new NextRequest('http://localhost/api/auth/sync-user', {
      method: 'POST',
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({
      id: 'test_user_id',
      email: 'test@example.com',
      plan: 'Trial',
      subscription_status: 'Trial',
    });
    expect(mockPrisma.user.create).toHaveBeenCalledWith({
      data: {
        clerk_id: 'test_clerk_id',
        email: 'test@example.com',
        plan: 'Trial',
        subscription_status: 'Trial',
        usages: {
          create: {
            trial_start_date: expect.any(Date),
            trial_end_date: expect.any(Date),
            is_trial_active: true,
            campaigns_count: 0,
          },
        },
      },
      include: {
        usages: true,
      },
    });
  });

  it('should return the existing user if the user already exists', async () => {
    (auth as unknown as jest.Mock).mockResolvedValue({ userId: 'test_clerk_id' });
    (currentUser as jest.Mock).mockResolvedValue({
      emailAddresses: [{ emailAddress: 'test@example.com' }],
    });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'existing_user_id',
      email: 'test@example.com',
      plan: 'Pro',
      subscription_status: 'Active',
    });

    const req = new NextRequest('http://localhost/api/auth/sync-user', {
      method: 'POST',
    });

    const response = await POST(req);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({
      id: 'existing_user_id',
      email: 'test@example.com',
      plan: 'Pro',
      subscription_status: 'Active',
    });
    expect(mockPrisma.user.create).not.toHaveBeenCalled();
  });

  it('should return a 401 error if auth is invalid', async () => {
    (auth as unknown as jest.Mock).mockResolvedValue({ userId: null });
    (currentUser as jest.Mock).mockResolvedValue(null);

    const req = new NextRequest('http://localhost/api/auth/sync-user', {
      method: 'POST',
    });

    const response = await POST(req);

    expect(response.status).toBe(401);
  });
});
