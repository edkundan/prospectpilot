import { NextRequest, NextResponse } from 'next/server';
import { GoogleSheetsService } from '@/services/integrations/google-sheets.service';

export async function GET() {
  const url = GoogleSheetsService.getWebhookUrl();
  return NextResponse.json({
    success: true,
    data: {
      configured: Boolean(url),
      webhookUrl: url,
      hasEnvVar: Boolean(process.env.GOOGLE_SHEETS_WEBHOOK_URL),
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const webhookUrl = typeof body.webhookUrl === 'string' ? body.webhookUrl.trim() : '';

    if (!webhookUrl) {
      GoogleSheetsService.setWebhookUrl(null);
      return NextResponse.json({
        success: true,
        data: { configured: Boolean(process.env.GOOGLE_SHEETS_WEBHOOK_URL), message: 'Google Sheets webhook cleared.' },
      });
    }

    if (!webhookUrl.startsWith('https://script.google.com/')) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid URL. Google Apps Script Web App URLs must start with https://script.google.com/',
        },
        { status: 400 }
      );
    }

    GoogleSheetsService.setWebhookUrl(webhookUrl);

    if (body.test) {
      const testRes = await GoogleSheetsService.pushLeads(
        [
          {
            id: 'test-row',
            user_id: '00000000-0000-0000-0000-000000000001',
            campaign_id: null,
            business_name: 'ProspectPilot Connection Test',
            website: 'https://prospectpilot.ai',
            normalized_domain: 'prospectpilot.ai',
            phone: '+1 555-0199',
            email: 'test@prospectpilot.ai',
            address: null,
            city: 'Austin',
            state: 'TX',
            country: 'United States',
            category: 'HVAC Contractors',
            source: 'test',
            website_status: 'live',
            lead_score: 95,
            lead_status: 'New',
            notes: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            recommended_services: ['Connection Verified'],
          },
        ],
        webhookUrl
      );

      if (!testRes.success) {
        return NextResponse.json(
          { success: false, error: testRes.error || 'Failed to send test row to Google Sheets' },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        data: {
          configured: true,
          webhookUrl,
          message: 'Connected! A test row was added to your Google Sheet.',
        },
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        configured: true,
        webhookUrl,
        message: 'Google Sheets Webhook URL saved.',
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to configure Google Sheets';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
