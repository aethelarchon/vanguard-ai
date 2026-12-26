import { createClient } from "@supabase/supabase-js";

export type Status = "Drafted" | "Sent" | "Replied";
export type Audit = {
  businessName: string; extractedEmail: string; leadScore: number;
  auditFlags: { hasModernUI: boolean; hasAIChatbot: boolean; hasFastLeadCapture: boolean };
  weaknesses: string[]; emailSubject: string; emailBody: string; socialDM: string;
};
export type Lead = Audit & { id: string; email: string; website: string; niche: string; noWebsite: boolean; demo: boolean; status: Status; createdAt: string };

/** Server only. Returns null when Supabase is not configured. */
export function getSupabase() {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url?.startsWith("https://") || !key) return null;
  return createClient(url, key, { auth: { persistSession: false }, global: { fetch: (i, o) => fetch(i, { ...o, cache: "no-store" }) } });
}
