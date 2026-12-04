import { Lead } from '@/types';

const SHEET_HEADERS = [
  'Date',
  'Business Name',
  'Owner Name',
  'Website',
  'Email',
  'Contact Page',
  'Phone',
  'Proper Address',
  'City',
  'State',
  'Category',
  'Google Rating',
  'Google Reviews',
  'Google Maps URL',
  'Instagram URL',
  'Instagram Followers',
  'Facebook URL',
  'LinkedIn URL',
  'Lead Score',
  'Status',
  'Priority',
  'Remark (Issues to Fix)',
  'Services to Pitch',
];

// Runtime store for webhook URL (also reads GOOGLE_SHEETS_WEBHOOK_URL env var)
let runtimeWebhookUrl: string | null = null;

export class GoogleSheetsService {
  static getWebhookUrl(): string | null {
    return runtimeWebhookUrl || process.env.GOOGLE_SHEETS_WEBHOOK_URL || null;
  }

  static setWebhookUrl(url: string | null): void {
    runtimeWebhookUrl = url ? url.trim() : null;
  }

  static formatLeadRow(lead: Lead): (string | number)[] {
    const social = lead.social_presence;
    const services = (lead.recommended_services || []).join(' | ');
    const dateStr = lead.created_at
      ? new Date(lead.created_at).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];

    return [
      dateStr,
      lead.business_name || '',
      lead.owner_name || '',
      lead.website || '',
      lead.email || '',
      lead.contact_page_url || '',
      lead.phone || '',
      lead.address || [lead.city, lead.state, lead.country].filter(Boolean).join(', '),
      lead.city || '',
      lead.state || '',
      lead.category || '',
      social?.google?.rating || '',
      social?.google?.reviewsCount || '',
      social?.google?.placeUrl || '',
      social?.instagram?.url || '',
      social?.instagram?.followers || '',
      social?.facebook?.url || '',
      social?.linkedin?.url || '',
      lead.lead_score ?? 0,
      lead.lead_status || 'New',
      lead.priority ? `${lead.priority} Priority` : 'Normal',
      lead.remark || '',
      services,
    ];
  }

  static async pushLeads(
    leads: Lead[],
    overrideWebhookUrl?: string | null
  ): Promise<{ success: boolean; added: number; error?: string }> {
    const targetUrl = (overrideWebhookUrl || this.getWebhookUrl() || '').trim();
    if (!targetUrl) {
      return {
        success: false,
        added: 0,
        error: 'Google Sheets Webhook URL is not configured. Please add it in Settings.',
      };
    }

    if (!targetUrl.startsWith('https://script.google.com/')) {
      return {
        success: false,
        added: 0,
        error: 'Invalid Google Apps Script URL. It must start with https://script.google.com/',
      };
    }

    if (leads.length === 0) {
      return { success: true, added: 0 };
    }

    const rows = leads.map((l) => this.formatLeadRow(l));

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const response = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          headers: SHEET_HEADERS,
          rows,
        }),
        signal: controller.signal,
        redirect: 'follow',
      });

      clearTimeout(timeoutId);

      const text = await response.text();
      if (!response.ok) {
        return {
          success: false,
          added: 0,
          error: `Google Sheets returned HTTP ${response.status}: ${text.slice(0, 150)}`,
        };
      }

      try {
        const parsed = JSON.parse(text) as { success?: boolean; added?: number; error?: string };
        if (parsed.success === false) {
          return { success: false, added: 0, error: parsed.error || 'Apps Script error' };
        }
        return { success: true, added: parsed.added ?? rows.length };
      } catch {
        // Apps Script sometimes redirects to HTML on success if deployed with different permissions
        return { success: true, added: rows.length };
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to connect to Google Sheets';
      return { success: false, added: 0, error: msg };
    }
  }
}
