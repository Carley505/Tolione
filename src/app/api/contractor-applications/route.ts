import { sendContractorApplicationEmails } from "@/lib/email/resend";
import { handlePublicFormSubmission } from "@/lib/forms/submit-handler";
import { saveContractorApplicationRecord } from "@/lib/supabase/server";
import {
  contractorApplicationSchema,
  parseSkillsList,
} from "@/lib/validations/forms";

export async function POST(request: Request) {
  return handlePublicFormSubmission({
    request,
    rateLimitPrefix: "contractor_applications",
    schema: contractorApplicationSchema,
    persist: (parsed) =>
      saveContractorApplicationRecord({
        full_name: parsed.fullName,
        email: parsed.email,
        phone: parsed.phone || null,
        country: parsed.country,
        timezone: parsed.timezone || null,
        primary_track: parsed.primaryTrack,
        years_experience: parsed.yearsExperience || null,
        skills: parseSkillsList(parsed.skillsText),
        availability: parsed.availability,
        portfolio_url: parsed.portfolioUrl || null,
        cover_note: parsed.coverNote,
        status: "submitted",
      }),
    sendEmail: (parsed, recordId) =>
      sendContractorApplicationEmails({
        applicationId: recordId,
        fullName: parsed.fullName,
        email: parsed.email,
        phone: parsed.phone || undefined,
        country: parsed.country,
        timezone: parsed.timezone || undefined,
        primaryTrack: parsed.primaryTrack,
        yearsExperience: parsed.yearsExperience || undefined,
        skills: parseSkillsList(parsed.skillsText),
        availability: parsed.availability,
        portfolioUrl: parsed.portfolioUrl || undefined,
        coverNote: parsed.coverNote,
      }),
  });
}
