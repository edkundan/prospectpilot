import { NextResponse } from 'next/server';
import { DiscoveryService } from '@/services/discovery/discovery.service';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const status = DiscoveryService.getJobStatus(id);

    if (!status) {
      return NextResponse.json(
        { success: false, error: 'Discovery job not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: status,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch job status';
    console.error('GET /api/discovery/status/[id] error:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
