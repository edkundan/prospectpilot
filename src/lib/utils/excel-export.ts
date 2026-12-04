import * as XLSX from 'xlsx';
import { Lead } from '@/types';

export function formatLeadsForExport(leads: Lead[]) {
  return leads.map((lead) => {
    const social = lead.social_presence;
    const services = (lead.recommended_services || []).join('; ');

    return {
      'Business Name': lead.business_name || '',
      'Owner Name': lead.owner_name || '',
      'Category': lead.category || '',
      'Website': lead.website || '',
      'Domain': lead.normalized_domain || '',
      'Contact Email': lead.email || '',
      'Contact Page URL': lead.contact_page_url || '',
      'Phone Number': lead.phone || '',
      'Proper Address': lead.address || [lead.city, lead.state, lead.country].filter(Boolean).join(', '),
      'City': lead.city || '',
      'State': lead.state || '',
      'Country': lead.country || '',
      'Lead Score (0-100)': lead.lead_score ?? 0,
      'Priority': lead.priority ? `${lead.priority} Priority` : 'Normal',
      'Lead Status': lead.lead_status || 'New',
      'Remark (Issues to Fix)': lead.remark || '',
      'Campaign': lead.campaign?.name || 'Unassigned',
      'Facebook Followers': social?.facebook?.followers ?? '',
      'Facebook URL': social?.facebook?.url ?? '',
      'Instagram Followers': social?.instagram?.followers ?? '',
      'Instagram URL': social?.instagram?.url ?? '',
      'LinkedIn Followers': social?.linkedin?.followers ?? '',
      'LinkedIn URL': social?.linkedin?.url ?? '',
      'Google Rating (★)': social?.google?.rating ? `${social.google.rating} / 5.0` : '',
      'Google Reviews Count': social?.google?.reviewsCount ?? '',
      'Recommended Agency Services': services,
      'Date Discovered': lead.created_at ? new Date(lead.created_at).toISOString().split('T')[0] : '',
      'Notes': lead.notes || '',
    };
  });
}

export function generateExcelBuffer(leads: Lead[]): Buffer {
  const data = formatLeadsForExport(leads);
  const worksheet = XLSX.utils.json_to_sheet(data);

  // Set column widths for readability in Excel
  const colWidths = [
    { wch: 32 }, // Business Name
    { wch: 22 }, // Category
    { wch: 32 }, // Website
    { wch: 26 }, // Domain
    { wch: 30 }, // Contact Email
    { wch: 18 }, // Phone
    { wch: 16 }, // City
    { wch: 12 }, // State
    { wch: 14 }, // Country
    { wch: 30 }, // Full Address
    { wch: 16 }, // Lead Score
    { wch: 14 }, // Lead Status
    { wch: 22 }, // Campaign
    { wch: 18 }, // FB Followers
    { wch: 32 }, // FB URL
    { wch: 18 }, // IG Followers
    { wch: 32 }, // IG URL
    { wch: 18 }, // LI Followers
    { wch: 32 }, // LI URL
    { wch: 16 }, // Google Rating
    { wch: 18 }, // Google Reviews
    { wch: 50 }, // Services
    { wch: 16 }, // Date Discovered
    { wch: 30 }, // Notes
  ];
  worksheet['!cols'] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'ProspectPilot Leads');

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

export function generateCsvBuffer(leads: Lead[]): Buffer {
  const data = formatLeadsForExport(leads);
  const worksheet = XLSX.utils.json_to_sheet(data);
  const csv = XLSX.utils.sheet_to_csv(worksheet);

  // Add UTF-8 BOM so Excel opens accented/special characters correctly
  return Buffer.concat([Buffer.from('\uFEFF', 'utf-8'), Buffer.from(csv, 'utf-8')]);
}
