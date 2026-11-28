import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { OutreachService } from '@/services/outreach/outreach.service';

const updateDraftSchema = z.object({
  subject: z.string().min(1).optional(),
  body: z.string().min(1).optional(),
  status: z.enum(['draft', 'approved', 'rejected', 'sent']).optional(),
  human_reviewer_notes: z.string().optional(),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const userId = await getAuthenticatedUserId();
    const body = await request.json();

    const parseResult = updateDraftSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const updated = await OutreachService.updateDraft(id, parseResult.data, userId);

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update outreach draft';
    console.error('PATCH /api/outreach/[id] error:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    await OutreachService.deleteDraft(id);

    return NextResponse.json({
      success: true,
      message: 'Draft deleted',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete draft';
    console.error('DELETE /api/outreach/[id] error:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
