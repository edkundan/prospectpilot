import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabase/auth-helper';
import { createLeadSchema, leadQuerySchema } from '@/lib/validators/lead';
import { LeadService } from '@/services/leads/lead.service';

export async function GET(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    const searchParams = request.nextUrl.searchParams;

    const rawQuery = {
      page: searchParams.get('page') || undefined,
      pageSize: searchParams.get('pageSize') || undefined,
      search: searchParams.get('search') || undefined,
      campaign_id: searchParams.get('campaign_id') || undefined,
      lead_status: searchParams.get('lead_status') || undefined,
      min_score: searchParams.get('min_score') || undefined,
      sortBy: searchParams.get('sortBy') || undefined,
      sortOrder: searchParams.get('sortOrder') || undefined,
    };

    const parseResult = leadQuerySchema.safeParse(rawQuery);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid query parameters',
          issues: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await LeadService.getLeads(userId, parseResult.data);

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch leads';
    console.error('GET /api/leads error:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    const body = await request.json();

    const parseResult = createLeadSchema.safeParse(body);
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

    const lead = await LeadService.createLead(userId, parseResult.data);

    return NextResponse.json(
      {
        success: true,
        data: lead,
        message: 'Lead created successfully',
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create lead';
    console.error('POST /api/leads error:', error);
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

export async function DELETE(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    const body = await request.json();
    const { ids, all, campaign_id } = body;

    if (all) {
      const deletedCount = await LeadService.deleteAllLeads(campaign_id, userId);
      return NextResponse.json({
        success: true,
        count: deletedCount,
        message: 'All leads deleted successfully',
      });
    }

    if (Array.isArray(ids) && ids.length > 0) {
      const count = await LeadService.deleteLeads(ids, userId);
      return NextResponse.json({
        success: true,
        count,
        message: `Successfully deleted ${count} leads`,
      });
    }

    return NextResponse.json(
      { success: false, error: 'Please specify an array of lead IDs to delete, or all: true' },
      { status: 400 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete leads';
    console.error('DELETE /api/leads error:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
