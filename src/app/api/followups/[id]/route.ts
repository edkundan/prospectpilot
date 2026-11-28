import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { FollowUpService } from '@/services/followups/followup.service';

const updateSchema = z.object({
  status: z.enum(['pending', 'completed', 'cancelled', 'snoozed']),
  notes: z.string().optional(),
  rescheduleDate: z.string().optional(),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const userId = await getAuthenticatedUserId();
    const body = await request.json();

    const parseResult = updateSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const updated = await FollowUpService.updateFollowUp(
      id,
      parseResult.data.status,
      parseResult.data.notes,
      parseResult.data.rescheduleDate,
      userId
    );

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update follow-up';
    console.error('PATCH /api/followups/[id] error:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
