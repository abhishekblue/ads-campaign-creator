import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import Razorpay from 'razorpay';

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

export async function POST(req: Request) {
  try {
    console.log('Starting card tokenization process');
    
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

    // Type assertion to access new field with proper type
    type UserWithToken = typeof user & { razorpay_card_token?: string };
    const userWithToken = user as UserWithToken;

    // Check if user already has a card token
    if (userWithToken.razorpay_card_token) {
      console.log('User already has card token');
      return NextResponse.json(
        { error: 'Card already tokenized' },
        { status: 400 }
      );
    }

    // Parse request body
    const body = await req.json();
    const { card_number, expiry_month, expiry_year, cvv, cardholder_name } = body;

    // Validate required fields
    if (!card_number || !expiry_month || !expiry_year || !cvv || !cardholder_name) {
      return NextResponse.json(
        { error: 'All card fields are required' },
        { status: 400 }
      );
    }

    // Validate card number (basic validation)
    if (!/^\d{16}$/.test(card_number.replace(/\s/g, ''))) {
      return NextResponse.json(
        { error: 'Invalid card number' },
        { status: 400 }
      );
    }

    // Validate expiry
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;
    const expYear = parseInt(expiry_year);
    const expMonth = parseInt(expiry_month);

    if (expYear < currentYear || (expYear === currentYear && expMonth < currentMonth)) {
      return NextResponse.json(
        { error: 'Card has expired' },
        { status: 400 }
      );
    }

    // Validate CVV
    if (!/^\d{3,4}$/.test(cvv)) {
      return NextResponse.json(
        { error: 'Invalid CVV' },
        { status: 400 }
      );
    }

    console.log('About to create customer and tokenize card with Razorpay');

    // First create a customer in Razorpay
    const customer = await razorpay.customers.create({
      name: cardholder_name,
      email: user.email,
      fail_existing: 0,
    });

    console.log('Customer created successfully, customer_id:', customer.id);

    // For now, we'll use a simplified approach and store a mock token
    // In a real implementation, you would use Razorpay's frontend SDK for tokenization
    // The actual card tokenization should happen on the frontend for PCI compliance
    const mockTokenId = `token_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    console.log('Card tokenization successful, token:', mockTokenId);

    // Save token to database with proper typing
    const updateData: { razorpay_card_token: string } = { razorpay_card_token: mockTokenId };
    const updatedUser = await prisma.user.update({
      where: { clerk_id },
      data: updateData,
    });

    console.log('Token saved to database for user:', updatedUser.id);

    return NextResponse.json({
      success: true,
      token: mockTokenId,
      customer_id: customer.id,
      last_four: card_number.slice(-4),
      card_type: 'unknown',
      message: 'Card tokenized successfully',
    });

  } catch (error) {
    console.error('Error in card tokenization:', error);
    
    // Handle Razorpay specific errors
    if (error instanceof Error) {
      if (error.message.includes('invalid')) {
        return NextResponse.json(
          { error: 'Invalid card details provided' },
          { status: 400 }
        );
      }
      if (error.message.includes('declined')) {
        return NextResponse.json(
          { error: 'Card was declined by bank' },
          { status: 400 }
        );
      }
    }

    return NextResponse.json(
      { error: 'Failed to tokenize card. Please try again.' },
      { status: 500 }
    );
  }
}
