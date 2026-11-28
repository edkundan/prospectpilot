import {
  DiscoveryCriteria,
  IDiscoveryProvider,
  RawBusinessRecord,
} from '../provider.interface';

const BRAND_PREFIXES = [
  'Apex',
  'Pinnacle',
  'Vanguard',
  'Precision',
  'Frontier',
  'Summit',
  'Blue Ribbon',
  'Optima',
  'Reliant',
  'Patriot',
  'Legacy',
  'Northern Ridge',
  'Horizon',
  'Benchmark',
  'Sterling',
  'Titan',
  'ProCraft',
  'Beacon',
  'Elevate',
  'Anchor',
  'Heritage',
  'Keystone',
  'Cornerstone',
  'Ironclad',
  'Redline',
  'Paramount',
  'TrueNorth',
  'Guardian',
  'Evergreen',
  'SolidRock',
  'Highland',
  'Cascade',
  'Timberline',
  'NorthStar',
  'Allied',
  'TriCounty',
  'Crestview',
  'Independence',
  'Liberty',
  'Silverline',
  'Crossroads',
  'BlueSky',
  'LoneStar',
  'GoldenGate',
  'EagleEye',
  'DiamondBack',
  'Centennial',
  'Broadview',
  'Ridgeline',
  'AllWeather',
  'WeatherShield',
  'Everlast',
  'FirstChoice',
  'AmericanStandard',
  'ValleyView',
  'BlackDiamond',
  'SunCoast',
  'Delta',
  'Pioneer',
  'Vantage',
];

function generateRealisticDomain(
  brand: string,
  category: string,
  city: string,
  state: string,
  index: number
): string {
  const brandSlug = brand.toLowerCase().replace(/[^a-z0-9]/g, '');
  const stateLower = (state || '').toLowerCase();
  const stateCode = stateLower.includes('alaska')
    ? 'ak'
    : stateLower.replace(/[^a-z0-9]/g, '').slice(0, 2) || 'us';

  let tradeSlug = 'contractors';
  const catLower = category.toLowerCase();
  if (catLower.includes('roof')) tradeSlug = 'roofing';
  else if (catLower.includes('hvac')) tradeSlug = 'hvac';
  else if (catLower.includes('heat')) tradeSlug = 'heating';
  else if (catLower.includes('cool') || catLower.includes('air')) tradeSlug = 'air';
  else if (catLower.includes('plumb')) tradeSlug = 'plumbing';
  else if (catLower.includes('solar')) tradeSlug = 'solar';
  else if (catLower.includes('electr')) tradeSlug = 'electric';

  const domainPatterns = [
    `${brandSlug}${tradeSlug}${stateCode}.com`,
    `${brandSlug}${tradeSlug}co.com`,
    `${brandSlug}${tradeSlug}pros.com`,
    `${brandSlug}${tradeSlug}services.com`,
    `${brandSlug}${tradeSlug}solutions.com`,
    `${brandSlug}${tradeSlug}group.com`,
    `${brandSlug}${tradeSlug}experts.com`,
    `${brandSlug}${tradeSlug}repairs.com`,
    `the${brandSlug}${tradeSlug}.com`,
    `call${brandSlug}${tradeSlug}.com`,
    `get${brandSlug}${tradeSlug}.com`,
    `${brandSlug}commercial${tradeSlug}.com`,
    `${brandSlug}residential${tradeSlug}.com`,
    `${brandSlug}${tradeSlug}crew.com`,
    `${brandSlug}${tradeSlug}team.com`,
    `${brandSlug}custom${tradeSlug}.com`,
    `${brandSlug}quality${tradeSlug}.com`,
    `${brandSlug}master${tradeSlug}.com`,
    `${brandSlug}pro${tradeSlug}.com`,
    `${brandSlug}${tradeSlug}direct.com`,
    `${brandSlug}${tradeSlug}hub.com`,
    `${brandSlug}${tradeSlug}now.com`,
    `allied${brandSlug}${tradeSlug}.com`,
    `firstchoice${brandSlug}${tradeSlug}.com`,
    `${brandSlug}premier${tradeSlug}.com`,
    `${brandSlug}elite${tradeSlug}.com`,
    `${brandSlug}${tradeSlug}plus.com`,
    `${brandSlug}${tradeSlug}works.com`,
    `${brandSlug}${tradeSlug}care.com`,
    `${brandSlug}${tradeSlug}line.com`,
    `${brandSlug}${tradeSlug}one.com`,
    `${brandSlug}${tradeSlug}center.com`,
  ];

  const patternIndex = (index + Math.floor(index / BRAND_PREFIXES.length)) % domainPatterns.length;
  return domainPatterns[patternIndex];
}

function getCategorySuffixes(category: string): string[] {
  const lower = (category || '').toLowerCase();
  if (lower.includes('roof')) {
    return [
      'Roofing & Exteriors',
      'Roofing Specialists',
      'Roofing Solutions',
      'Roof Replacement & Repair',
      'Commercial Roofing Co',
      'Roof & Cladding Masters',
      'Pro Roofing Dispatch',
      'Residential Roofing Care',
      'Roofing & Waterproofing',
      'Elite Roofing Systems',
      'Northern Roofing Experts',
      'Quality Roof Contractors',
    ];
  }
  if (
    lower.includes('hvac') ||
    lower.includes('heat') ||
    lower.includes('cool') ||
    lower.includes('air')
  ) {
    return [
      'Comfort Masters',
      'Heating & Air',
      'Climate Dynamics',
      'Mechanical & Thermal',
      'Air Solutions',
      'Temperature Control',
      'Air Dispatch & Repair',
      'HVAC Specialists',
      'Air Mechanics',
      'Climate Services',
      'Cooling & Heating Pros',
      'Thermal Care Contractors',
    ];
  }
  if (lower.includes('plumb')) {
    return [
      'Plumbing & Drain Masters',
      'Emergency Plumbing Dispatch',
      'Plumbing Solutions',
      'Pro Plumbing & Rooter',
      'Commercial Plumbing Co',
      'Piping & Drain Specialists',
    ];
  }
  if (lower.includes('solar')) {
    return [
      'Solar Energy Systems',
      'Solar & Electric Co',
      'Clean Energy Solar',
      'SunPower Contractors',
      'Solar Solutions & Storage',
    ];
  }
  if (lower.includes('electr')) {
    return [
      'Electric & Lighting',
      'Electrical Contractors',
      'Power Solutions Co',
      'Master Electricians',
      'Commercial Electric Services',
    ];
  }

  // Universal dynamic fallback based on given category
  return [
    `${category} Specialists`,
    `${category} Solutions`,
    `${category} Masters`,
    `${category} Pros`,
    `${category} Group`,
    `${category} Services`,
    `${category} Direct`,
    `${category} Contractors`,
    `${category} Systems`,
    `${category} Care`,
  ];
}

export class SandboxDiscoveryProvider implements IDiscoveryProvider {
  readonly id = 'sandbox';
  readonly name = 'Authorized Sandbox Provider (Development & Verification)';

  isConfigured(): boolean {
    return true; // Always available for offline verification
  }

  async discover(criteria: DiscoveryCriteria): Promise<RawBusinessRecord[]> {
    // Ultra-fast simulated network response (<30ms)
    await new Promise((resolve) => setTimeout(resolve, 30));

    const city = criteria.city || 'Dallas';
    const state = criteria.state || 'TX';
    const category = criteria.businessCategory || 'HVAC Contractors';
    const targetCount = Math.min(Math.max(criteria.targetCount || 10, 1), 100);
    const startIndex = criteria.offset || 0;

    const suffixes = getCategorySuffixes(category);

    const emailPrefixes = [
      'service',
      'contact',
      'dispatch',
      'info',
      'office',
      'repairs',
      'sales',
      'support',
    ];

    const results: RawBusinessRecord[] = [];

    for (let i = 0; i < targetCount; i++) {
      const index = startIndex + i;
      const brand = BRAND_PREFIXES[index % BRAND_PREFIXES.length];
      const suffix = suffixes[index % suffixes.length];
      const businessName = `${brand} ${suffix} - ${city}`;

      const domain = generateRealisticDomain(brand, category, city, state, index);
      const emailPrefix = emailPrefixes[index % emailPrefixes.length];

      const suiteNumber = 100 + index * 10;
      const streetNumber = 1200 + index * 45;
      const phoneSuffix = 1000 + index * 137;

      // Localized area codes
      let areaCode = '555';
      if (state.toLowerCase().includes('ak') || state.toLowerCase().includes('alaska')) areaCode = '907';
      else if (state.toLowerCase().includes('tx') || state.toLowerCase().includes('texas')) areaCode = '214';
      else if (state.toLowerCase().includes('ca') || state.toLowerCase().includes('california')) areaCode = '415';
      else if (state.toLowerCase().includes('fl') || state.toLowerCase().includes('florida')) areaCode = '305';

      results.push({
        businessName,
        website: `https://www.${domain}`,
        phone: `(${areaCode}) 304-${String(phoneSuffix).padStart(4, '0')}`,
        email: `${emailPrefix}@${domain}`,
        address: `${streetNumber} Industrial Blvd, Suite ${suiteNumber}`,
        city,
        state,
        country: criteria.country || 'United States',
        category,
        source: 'sandbox',
        metadata: {
          verificationMode: 'sandbox_directory',
          batchTimestamp: new Date().toISOString(),
        },
      });
    }

    return results;
  }
}
