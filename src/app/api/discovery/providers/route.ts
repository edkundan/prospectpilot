import { NextResponse } from 'next/server';
import { DiscoveryService } from '@/services/discovery/discovery.service';

export async function GET() {
  try {
    const providers = DiscoveryService.listProviders();
    return NextResponse.json({
      success: true,
      data: providers,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to list providers';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
