import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request) {
  try {
    console.log('Checking card token for user');
    
    // Authenticate the user
    const authResult = await auth();
    const { userId: clerk_id } = authResult;

    if (!clerk_id) {
      console.log('Unauthorized: missing clerk_id');
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { clerk_id },
    });

    if (!user) {
      console.log('User not found for clerk_id:', clerk_id);
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    console.log('Card token check completed for user:', clerk_id);

    // Type assertion to access new field with proper typing
    type UserWithToken = typeof user & { razorpay_card_token?: string };
    const userWithToken = user as UserWithToken;

    return NextResponse.json({
      hasToken: !!userWithToken.razorpay_card_token,
      token: userWithToken.razorpay_card_token,
    });

  } catch (error) {
    console.error('Error checking card token:', error);
    return NextResponse.json(
      { error: 'Failed to check card token' },
      { status: 500 }
    );
  }
}
