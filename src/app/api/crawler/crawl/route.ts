import { NextRequest, NextResponse } from 'next/server';
import { EmailCrawlerService } from '@/services/crawler/email-crawler.service';
import { LeadService } from '@/services/leads/lead.service';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { url, leadId, businessName } = body;

    if (!url) {
      return NextResponse.json(
        { success: false, error: 'url parameter is required' },
        { status: 400 }
      );
    }

    const result = await EmailCrawlerService.crawlWebsite(url, businessName || 'Contractor');

    // If leadId is provided, auto-update lead record with extracted email and socials
    if (leadId && result.primaryEmail) {
      try {
        const lead = await LeadService.getLeadById(leadId, '00000000-0000-0000-0000-000000000001');
        if (lead) {
          const updatePayload: { email: string; notes?: string } = {
            email: result.primaryEmail,
          };
          if (result.emails.length > 1) {
            updatePayload.notes = `Additional crawled emails: ${result.emails.slice(1).join(', ')}`;
          }
          await LeadService.updateLead(leadId, '00000000-0000-0000-0000-000000000001', updatePayload);
        }
      } catch (leadUpdateErr) {
        console.warn('Failed to auto-update lead with crawled email:', leadUpdateErr);
      }
    }

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Crawler execution failed';
    console.error('Error in /api/crawler/crawl:', err);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
