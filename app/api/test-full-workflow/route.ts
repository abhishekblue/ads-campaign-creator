import { NextResponse } from 'next/server';
import { inngest } from '../../../inngest/client';

export async function POST() {
  try {
    const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;

    if (!spreadsheetId) {
      return NextResponse.json(
        { error: 'GOOGLE_SHEETS_SPREADSHEET_ID environment variable is not set.' },
        { status: 500 }
      );
    }

    const eventData = {
      userId: `test-user-${Date.now()}`,
      workflowId: `test-workflow-${Date.now()}`,
      spreadsheetId: spreadsheetId,
      sheetName: 'Sheet1',
    };

    console.log('Sending Inngest event with data:', eventData);

    const result = await inngest.send({
      name: 'workflow/execute',
      data: eventData,
    });

    console.log('Event sent successfully, Event ID:', result?.ids?.[0]);

    return NextResponse.json({
      message: 'Workflow event sent successfully',
      eventId: result?.ids?.[0],
    });
  } catch (error) {
    console.error('Failed to send workflow event:', error);
    return NextResponse.json(
      {
        error: 'Failed to send workflow event',
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    );
  }
}
