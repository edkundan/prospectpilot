import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { FollowUpService } from '@/services/followups/followup.service';
import { FollowUpStatus } from '@/types';

const scheduleSchema = z.object({
  leadId: z.string().uuid(),
  outreachDraftId: z.string().uuid().optional(),
  sequenceStep: z.number().int().min(1).default(1),
  title: z.string().min(1),
  scheduledAt: z.string(),
  notes: z.string().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const leadId = searchParams.get('leadId') || undefined;
    const status = (searchParams.get('status') as FollowUpStatus) || undefined;
    const overdueOnly = searchParams.get('overdue') === 'true';
    const limit = parseInt(searchParams.get('limit') || '50', 10);

    const tasks = await FollowUpService.getFollowUps({
      leadId,
      status,
      overdueOnly,
      limit,
    });

    return NextResponse.json({
      success: true,
      data: tasks,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch follow-ups';
    console.error('GET /api/followups error:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    const body = await request.json();

    const parseResult = scheduleSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const task = await FollowUpService.scheduleFollowUp({
      ...parseResult.data,
      userId,
    });

    return NextResponse.json({
      success: true,
      data: task,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to schedule follow-up';
    console.error('POST /api/followups error:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
