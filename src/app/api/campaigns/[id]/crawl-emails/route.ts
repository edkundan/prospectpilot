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

    // Fetch all leads for this campaign
    const result = await LeadService.getLeads(userId, {
      page: 1,
      pageSize: 100,
      sortBy: 'created_at',
      sortOrder: 'desc',
      campaign_id: id,
    });

    const leads = result.data;
    if (leads.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No leads found in this campaign',
        crawledCount: 0,
        updatedCount: 0,
      });
    }

    let crawledCount = 0;
    let updatedCount = 0;
    const crawlDetails: Array<{ leadId: string; businessName: string; email: string | null }> = [];

    // Crawl concurrently with a concurrency limit of 5
    const batchSize = 5;
    for (let i = 0; i < leads.length; i += batchSize) {
      const batch = leads.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (lead) => {
          if (!lead.website) return;
          try {
            crawledCount++;
            const crawlRes = await EmailCrawlerService.crawlWebsite(lead.website, lead.business_name);
            if (crawlRes.primaryEmail) {
              await LeadService.updateLead(lead.id, userId, {
                email: crawlRes.primaryEmail,
              });
              updatedCount++;
              crawlDetails.push({
                leadId: lead.id,
                businessName: lead.business_name,
                email: crawlRes.primaryEmail,
              });
            }
          } catch (crawlErr) {
            console.warn(`Crawler failed for ${lead.business_name}:`, crawlErr);
          }
        })
      );
    }

    return NextResponse.json({
      success: true,
      message: `Batch crawl completed. Scanned ${crawledCount} websites, discovered and updated ${updatedCount} real emails.`,
      crawledCount,
      updatedCount,
      details: crawlDetails,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Batch crawl failed';
    console.error('Error in batch email crawl:', err);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
