import { sendDiscoveryCallEmails } from "@/lib/email/resend";
import { handlePublicFormSubmission } from "@/lib/forms/submit-handler";
import { saveLeadRecord } from "@/lib/supabase/server";
import {
  discoveryCallSchema,
  getAnnualBudgetLabel,
} from "@/lib/validations/forms";

export async function POST(request: Request) {
  return handlePublicFormSubmission({
    request,
    rateLimitPrefix: "leads",
    schema: discoveryCallSchema,
    persist: (parsed) => {
      const budgetLabel = getAnnualBudgetLabel(parsed.annualBudgetRange);
      const formattedMessage = budgetLabel
        ? `Annual budget range: ${budgetLabel}\n\n${parsed.message}`
        : parsed.message;

      return saveLeadRecord({
        organisation_name: parsed.organisationName,
        contact_name: parsed.contactName,
        email: parsed.email,
        phone: parsed.phone || null,
        country: parsed.country,
        timezone: parsed.timezone || null,
        organisation_type: parsed.organisationType,
        services_interested: parsed.servicesInterested,
        message: formattedMessage,
        stage: "new",
        source: "website_contact",
      });
    },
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
        annualBudgetRange: getAnnualBudgetLabel(parsed.annualBudgetRange),
        servicesInterested: parsed.servicesInterested,
        message: parsed.message,
      }),
  });
}
