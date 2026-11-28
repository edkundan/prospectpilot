import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { FollowUpService } from '@/services/followups/followup.service';
import { ReplySentiment } from '@/types';

const recordReplySchema = z.object({
  leadId: z.string().uuid(),
  replyText: z.string().min(1),
  channel: z.string().default('email'),
  sentiment: z.enum(['interested', 'question', 'objection', 'not_interested', 'unsubscribe']).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const leadId = searchParams.get('leadId') || undefined;
    const sentiment = (searchParams.get('sentiment') as ReplySentiment) || undefined;
    const limit = parseInt(searchParams.get('limit') || '50', 10);

    const replies = await FollowUpService.getReplies({
      leadId,
      sentiment,
      limit,
    });

    return NextResponse.json({
      success: true,
      data: replies,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch replies';
    console.error('GET /api/replies error:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    const body = await request.json();

    const parseResult = recordReplySchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const reply = await FollowUpService.recordReply({
      ...parseResult.data,
      userId,
    });

    return NextResponse.json({
      success: true,
      data: reply,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to record reply';
    console.error('POST /api/replies error:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
