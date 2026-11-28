import { NextRequest, NextResponse } from 'next/server';
import { EmailCrawlerService } from '@/services/crawler/email-crawler.service';
import { LeadService } from '@/services/leads/lead.service';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(_req: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const userId = '00000000-0000-0000-0000-000000000001';

    const lead = await LeadService.getLeadById(id, userId);
    if (!lead) {
      return NextResponse.json({ success: false, error: 'Lead not found' }, { status: 404 });
    }

    if (!lead.website) {
      return NextResponse.json(
        { success: false, error: 'Lead does not have a website URL to crawl' },
        { status: 400 }
      );
    }

    const crawlResult = await EmailCrawlerService.crawlWebsite(lead.website, lead.business_name);

    let updatedLead = lead;
    if (crawlResult.primaryEmail) {
      try {
        updatedLead = await LeadService.updateLead(id, userId, {
          email: crawlResult.primaryEmail,
        });
      } catch (updErr) {
        console.warn('Could not persist updated email to lead:', updErr);
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        lead: updatedLead,
        crawler: crawlResult,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Crawler failed';
    console.error('Error crawling lead website:', err);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
