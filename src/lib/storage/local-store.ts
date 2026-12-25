import fs from 'fs';
import path from 'path';
import {
  Campaign,
  FollowUpTask,
  Lead,
  LeadActivity,
  LeadAudit,
  LeadReply,
  OutreachDraft,
} from '@/types';

export interface PersistentStoreData {
  campaigns: Campaign[];
  leads: Lead[];
  activities: LeadActivity[];
  audits: LeadAudit[];
  outreachDrafts: OutreachDraft[];
  followUps: FollowUpTask[];
  replies: LeadReply[];
  googleSheetsWebhookUrl: string | null;
}

const DEFAULT_DATA: PersistentStoreData = {
  campaigns: [],
  leads: [],
  activities: [],
  audits: [],
  outreachDrafts: [],
  followUps: [],
  replies: [],
  googleSheetsWebhookUrl: null,
};

const DATA_DIR = path.join(process.cwd(), '.prospectpilot-data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

const globalForStore = globalThis as typeof globalThis & {
  __prospectPilotStore?: PersistentStoreData;
};

function isTestProcess(): boolean {
  return process.argv.some((arg) => arg.includes('test-milestone1'));
}

function loadStoreFromDisk(): PersistentStoreData {
  if (globalForStore.__prospectPilotStore) {
    return globalForStore.__prospectPilotStore;
  }

  if (!isTestProcess()) {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<PersistentStoreData>;
        const hydrated: PersistentStoreData = {
          campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
          leads: Array.isArray(parsed.leads) ? parsed.leads : [],
          activities: Array.isArray(parsed.activities) ? parsed.activities : [],
          audits: Array.isArray(parsed.audits) ? parsed.audits : [],
          outreachDrafts: Array.isArray(parsed.outreachDrafts) ? parsed.outreachDrafts : [],
          followUps: Array.isArray(parsed.followUps) ? parsed.followUps : [],
          replies: Array.isArray(parsed.replies) ? parsed.replies : [],
          googleSheetsWebhookUrl:
            typeof parsed.googleSheetsWebhookUrl === 'string'
              ? parsed.googleSheetsWebhookUrl
              : null,
        };
        globalForStore.__prospectPilotStore = hydrated;
        return hydrated;
      }
    } catch (err) {
      console.warn('Could not read local store from disk, starting fresh:', err);
    }
  }

  const fresh: PersistentStoreData = {
    campaigns: [],
    leads: [],
    activities: [],
    audits: [],
    outreachDrafts: [],
    followUps: [],
    replies: [],
    googleSheetsWebhookUrl: null,
  };
  globalForStore.__prospectPilotStore = fresh;
  return fresh;
}

export class LocalStore {
  static getData(): PersistentStoreData {
    return loadStoreFromDisk();
  }

  static save(): void {
    if (isTestProcess()) return;
    try {
      const data = loadStoreFromDisk();
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmpFile = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
      fs.renameSync(tmpFile, DATA_FILE);
    } catch (err) {
      console.warn('Could not persist local store to disk:', err);
    }
  }

  static setCampaigns(campaigns: Campaign[]): void {
    this.getData().campaigns = campaigns;
    this.save();
  }

  static setLeads(leads: Lead[]): void {
    this.getData().leads = leads;
    this.save();
  }

  static setOutreachDrafts(drafts: OutreachDraft[]): void {
    this.getData().outreachDrafts = drafts;
    this.save();
  }

  static setGoogleSheetsWebhookUrl(url: string | null): void {
    this.getData().googleSheetsWebhookUrl = url;
    this.save();
  }
}
