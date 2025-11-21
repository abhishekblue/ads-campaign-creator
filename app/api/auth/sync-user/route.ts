import { auth, currentUser } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    console.log('Starting user sync process');
    const authResult = await auth();
    console.log('auth() result:', authResult);

    const { userId: clerk_id } = authResult;
    const clerkUser = await currentUser();
    console.log('currentUser() result:', clerkUser);

    console.log('Extracted clerk_id:', clerk_id);
    console.log('Extracted email:', clerkUser?.emailAddresses?.[0]?.emailAddress);

    if (!clerk_id || !clerkUser?.emailAddresses?.[0]?.emailAddress) {
      console.log('Unauthorized: missing clerk_id or email');
      return new NextResponse('Unauthorized', { status: 401 });
    }

    const email = clerkUser.emailAddresses[0].emailAddress;

    console.log('About to query for existing user with clerk_id:', clerk_id);
    let user = await prisma.user.findUnique({
      where: { clerk_id: clerk_id },
    });
    console.log('User findUnique result:', user);

    if (user) {
      console.log('User exists, returning existing user');
      return NextResponse.json({
        id: user.id,
        email: user.email,
        plan: user.plan,
        subscription_status: user.subscription_status,
      });
    }

    // If user does not exist, create a new one
    console.log('User does not exist, creating new user');
    const trialStartDate = new Date();
    const trialEndDate = new Date();
    trialEndDate.setDate(trialStartDate.getDate() + 7); // 7 days from today

    console.log('About to create User record');
    user = await prisma.user.create({
      data: {
        clerk_id: clerk_id,
        email: email,
        plan: 'Trial',
        subscription_status: 'Trial',
        usages: {
          create: {
            trial_start_date: trialStartDate,
            trial_end_date: trialEndDate,
            is_trial_active: true,
            campaigns_count: 0,
          },
        },
      },
      include: {
        usages: true, // Include usages to confirm creation
      },
    });
    console.log('User creation result:', user);

    console.log('User sync completed successfully');
    return NextResponse.json({
      id: user.id,
      email: user.email,
      plan: user.plan,
      subscription_status: user.subscription_status,
    });
  } catch (error) {
    console.error('Full error in user sync:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
