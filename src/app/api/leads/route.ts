import { sendDiscoveryCallEmails } from "@/lib/email/resend";
import { handlePublicFormSubmission } from "@/lib/forms/submit-handler";
import { saveLeadRecord } from "@/lib/supabase/server";
import { discoveryCallSchema } from "@/lib/validations/forms";

export async function POST(request: Request) {
  return handlePublicFormSubmission({
    request,
    rateLimitPrefix: "leads",
    schema: discoveryCallSchema,
    persist: (parsed) =>
      saveLeadRecord({
        organisation_name: parsed.organisationName,
        contact_name: parsed.contactName,
        email: parsed.email,
        phone: parsed.phone || null,
        country: parsed.country,
        timezone: parsed.timezone || null,
        organisation_type: parsed.organisationType,
        services_interested: parsed.servicesInterested,
        message: parsed.message,
        stage: "new",
        source: "website_contact",
      }),
    sendEmail: (parsed, recordId) =>
      sendDiscoveryCallEmails({
        leadId: recordId,
        contactName: parsed.contactName,
        organisationName: parsed.organisationName,
        email: parsed.email,
        phone: parsed.phone || undefined,
        country: parsed.country,
        timezone: parsed.timezone || undefined,
        organisationType: parsed.organisationType,
        servicesInterested: parsed.servicesInterested,
        message: parsed.message,
      }),
  });
}
