import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export class PersistenceConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PersistenceConfigError";
  }
}

export interface LeadInsertRow {
  organisation_name: string;
  contact_name: string;
  email: string;
  phone: string | null;
  country: string;
  timezone: string | null;
  organisation_type: string;
  services_interested: string[];
  message: string;
  stage: "new";
  source: string;
}

export interface ContractorApplicationInsertRow {
  full_name: string;
  email: string;
  phone: string | null;
  country: string;
  timezone: string | null;
  primary_track: string;
  years_experience: string | null;
  skills: string[];
  availability: string;
  portfolio_url: string | null;
  cover_note: string;
  status: "submitted";
}

function isPlaceholderValue(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return (
    trimmed.length === 0 ||
    trimmed.includes("your-project-ref") ||
    trimmed.includes("your-supabase-service-role-key")
  );
}

export function getSupabaseServiceClient(): SupabaseClient {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (isPlaceholderValue(url) || isPlaceholderValue(serviceRoleKey)) {
    throw new PersistenceConfigError(
      "Supabase server persistence is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  return createClient(url!, serviceRoleKey!, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function saveLeadRecord(
  row: LeadInsertRow,
  client: SupabaseClient = getSupabaseServiceClient()
): Promise<{ id: string }> {
  const { data, error } = await client
    .from("leads")
    .insert(row)
    .select("id")
    .single();

  if (error || !data?.id) {
    throw new Error(
      `Failed to persist lead record: ${error?.message ?? "No ID returned"}`
    );
  }

  return { id: data.id };
}

export async function saveContractorApplicationRecord(
  row: ContractorApplicationInsertRow,
  client: SupabaseClient = getSupabaseServiceClient()
): Promise<{ id: string }> {
  const { data, error } = await client
    .from("contractor_applications")
    .insert(row)
    .select("id")
    .single();

  if (error || !data?.id) {
    throw new Error(
      `Failed to persist contractor application: ${error?.message ?? "No ID returned"}`
    );
  }

  return { id: data.id };
}
