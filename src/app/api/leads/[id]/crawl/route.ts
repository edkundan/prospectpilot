import { NextRequest, NextResponse } from 'next/server';
import { EmailCrawlerService } from '@/services/crawler/email-crawler.service';
import { LeadService } from '@/services/leads/lead.service';
import { mergeRealDataIntoNotes } from '@/lib/utils/lead-enrichment';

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

    const crawlResult = await EmailCrawlerService.crawlWebsite(
      lead.website,
      lead.business_name,
      { disableFallback: true }
    );

    let updatedLead = lead;
    const hasSocials = crawlResult.socialLinks && Object.keys(crawlResult.socialLinks).length > 0;
    if (crawlResult.primaryEmail || crawlResult.contactPageUrl || crawlResult.ownerName || hasSocials) {
      try {
        const mergedNotes = mergeRealDataIntoNotes(lead.notes, {
          ...(crawlResult.primaryEmail
            ? { email: crawlResult.primaryEmail }
            : lead.email
            ? { email: lead.email }
            : {}),
          ...(crawlResult.contactPageUrl
            ? { contactPageUrl: crawlResult.contactPageUrl }
            : lead.contact_page_url
            ? { contactPageUrl: lead.contact_page_url }
            : {}),
          ...(crawlResult.ownerName
            ? { ownerName: crawlResult.ownerName }
            : lead.owner_name
            ? { ownerName: lead.owner_name }
            : {}),
          ...(lead.priority ? { priority: lead.priority } : {}),
          ...(lead.remark ? { remark: lead.remark } : {}),
          ...(lead.social_presence?.google
            ? {
                googleRating: lead.social_presence.google.rating,
                googleReviewsCount: lead.social_presence.google.reviewsCount,
                googlePlaceUrl: lead.social_presence.google.placeUrl,
              }
            : {}),
          ...(lead.social_presence?.instagram?.followers
            ? {
                instagramFollowers: lead.social_presence.instagram.followers,
              }
            : {}),
          socialLinks: {
            ...(lead.social_presence?.facebook?.url
              ? { facebook: lead.social_presence.facebook.url }
              : {}),
            ...(lead.social_presence?.instagram?.url
              ? { instagram: lead.social_presence.instagram.url }
              : {}),
            ...(lead.social_presence?.linkedin?.url
              ? { linkedin: lead.social_presence.linkedin.url }
              : {}),
            ...crawlResult.socialLinks,
          },
        });

        updatedLead = await LeadService.updateLead(id, userId, {
          ...(crawlResult.primaryEmail ? { email: crawlResult.primaryEmail } : {}),
          notes: mergedNotes,
        });
      } catch (updErr) {
        console.warn('Could not persist updated crawl data to lead:', updErr);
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
