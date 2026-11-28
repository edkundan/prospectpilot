import { NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { updateLeadSchema } from '@/lib/validators/lead';
import { LeadService } from '@/services/leads/lead.service';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getAuthenticatedUserId();
    const lead = await LeadService.getLeadById(id, userId);

    if (!lead) {
      return NextResponse.json(
        { success: false, error: 'Lead not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: lead,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch lead';
    console.error('GET /api/leads/[id] error:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getAuthenticatedUserId();
    const body = await request.json();

    const parseResult = updateLeadSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Validation failed',
          issues: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const updated = await LeadService.updateLead(id, userId, parseResult.data);

    return NextResponse.json({
      success: true,
      data: updated,
      message: 'Lead updated successfully',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update lead';
    console.error('PATCH /api/leads/[id] error:', error);
    const isDuplicate = message.toLowerCase().includes('duplicate');
    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: isDuplicate ? 409 : 500 }
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const userId = await getAuthenticatedUserId();

    await LeadService.deleteLead(id, userId);

    return NextResponse.json({
      success: true,
      message: 'Lead deleted successfully',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete lead';
    console.error('DELETE /api/leads/[id] error:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
