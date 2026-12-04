"use client";

import * as React from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { FormField } from "@/components/forms/form-field";
import { useFormToken } from "@/components/forms/use-form-token";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  AVAILABILITY_OPTIONS,
  CONTRACTOR_TRACK_OPTIONS,
  contractorApplicationSchema,
  type ContractorApplicationInput,
} from "@/lib/validations/forms";

interface SubmitFeedback {
  type: "success" | "error";
  message: string;
  referenceId?: string;
}

export function ContractorApplicationForm() {
  const { token, refreshToken } = useFormToken();
  const [feedback, setFeedback] = React.useState<SubmitFeedback | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContractorApplicationInput>({
    resolver: zodResolver(contractorApplicationSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      country: "",
      timezone: "",
      primaryTrack: "grants",
      yearsExperience: "",
      skillsText: "",
      availability: "10_to_20",
      portfolioUrl: "",
      coverNote: "",
      consentAccepted: undefined as unknown as true,
      website: "",
      formToken: "",
    },
  });

  async function onSubmit(values: ContractorApplicationInput) {
    setFeedback(null);

    try {
      const response = await fetch("/api/contractor-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          formToken: token,
        }),
      });

      const body = (await response.json()) as {
        ok?: boolean;
        id?: string;
        emailSent?: boolean;
        error?: string;
      };

      if (!response.ok || !body.ok) {
        setFeedback({
          type: "error",
          message:
            body.error ||
            "We could not submit your application right now. Please review your details and try again.",
        });
        return;
      }

      setFeedback({
        type: "success",
        referenceId: body.id,
        message: body.emailSent
          ? "Thank you for applying. Your contractor application has been recorded and a confirmation email has been sent."
          : "Thank you for applying. Your contractor application has been recorded for review.",
      });
      reset();
      void refreshToken();
    } catch {
      setFeedback({
        type: "error",
        message: "A network error occurred. Please check your connection and try again.",
      });
    }
  }

  if (feedback?.type === "success") {
    return (
      <div
        role="status"
        className="rounded-xl border border-blue/30 bg-mist p-8 text-ink"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="mt-0.5 h-6 w-6 shrink-0 text-blue-strong"
            aria-hidden="true"
          />
          <div>
            <h3 className="font-heading text-xl font-semibold text-navy">
              Application submitted
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-ink">
              {feedback.message}
            </p>
            {feedback.referenceId && (
              <p className="mt-3 text-xs font-medium text-navy">
                Reference ID: <code>{feedback.referenceId}</code>
              </p>
            )}
            <Button
              variant="secondary"
              size="sm"
              className="mt-6"
              onClick={() => setFeedback(null)}
            >
              Submit another application
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-6"
      aria-label="Contractor application form"
    >
      <div className="hidden" aria-hidden="true">
        <label htmlFor="contractor-website">Website</label>
        <input
          id="contractor-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          {...register("website")}
        />
      </div>

      {feedback?.type === "error" && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {feedback.message}
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="fullName"
          label="Full name"
          required
          error={errors.fullName?.message}
        >
          <Input
            id="fullName"
            autoComplete="name"
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? "fullName-error" : undefined}
            {...register("fullName")}
          />
        </FormField>

        <FormField
          id="contractor-email"
          label="Email address"
          required
          error={errors.email?.message}
        >
          <Input
            id="contractor-email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "contractor-email-error" : undefined}
            {...register("email")}
          />
        </FormField>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <FormField
          id="contractor-phone"
          label="Phone (optional)"
          error={errors.phone?.message}
        >
          <Input
            id="contractor-phone"
            type="tel"
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "contractor-phone-error" : undefined}
            {...register("phone")}
          />
        </FormField>

        <FormField
          id="contractor-country"
          label="Country"
          required
          error={errors.country?.message}
        >
          <Input
            id="contractor-country"
            placeholder="e.g. Kenya, Canada, United States"
            autoComplete="country-name"
            aria-invalid={Boolean(errors.country)}
            aria-describedby={
              errors.country ? "contractor-country-error" : undefined
            }
            {...register("country")}
          />
        </FormField>

        <FormField
          id="contractor-timezone"
          label="Time zone (optional)"
          error={errors.timezone?.message}
        >
          <Input
            id="contractor-timezone"
            placeholder="e.g. EAT, EST"
            aria-invalid={Boolean(errors.timezone)}
            aria-describedby={
              errors.timezone ? "contractor-timezone-error" : undefined
            }
            {...register("timezone")}
          />
        </FormField>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <FormField
          id="primaryTrack"
          label="Primary practice track"
          required
          error={errors.primaryTrack?.message}
        >
          <Select
            id="primaryTrack"
            aria-invalid={Boolean(errors.primaryTrack)}
            aria-describedby={
              errors.primaryTrack ? "primaryTrack-error" : undefined
            }
            {...register("primaryTrack")}
          >
            {CONTRACTOR_TRACK_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          id="availability"
          label="Weekly availability"
          required
          error={errors.availability?.message}
        >
          <Select
            id="availability"
            aria-invalid={Boolean(errors.availability)}
            aria-describedby={
              errors.availability ? "availability-error" : undefined
            }
            {...register("availability")}
          >
            {AVAILABILITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          id="yearsExperience"
          label="Years of experience (optional)"
          error={errors.yearsExperience?.message}
        >
          <Input
            id="yearsExperience"
            placeholder="e.g. 1–2 years, Early career"
            aria-invalid={Boolean(errors.yearsExperience)}
            aria-describedby={
              errors.yearsExperience ? "yearsExperience-error" : undefined
            }
            {...register("yearsExperience")}
          />
        </FormField>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="skillsText"
          label="Relevant tools & skills (optional)"
          hint="Separate items with commas (e.g. QuickBooks Online, grant budgets, fund accounting)."
          error={errors.skillsText?.message}
        >
          <Input
            id="skillsText"
            placeholder="QuickBooks Online, Proposal writing, Excel"
            aria-invalid={Boolean(errors.skillsText)}
            aria-describedby={
              errors.skillsText
                ? "skillsText-hint skillsText-error"
                : "skillsText-hint"
            }
            {...register("skillsText")}
          />
        </FormField>

        <FormField
          id="portfolioUrl"
          label="LinkedIn or portfolio URL (optional)"
          error={errors.portfolioUrl?.message}
        >
          <Input
            id="portfolioUrl"
            type="url"
            placeholder="https://..."
            aria-invalid={Boolean(errors.portfolioUrl)}
            aria-describedby={
              errors.portfolioUrl ? "portfolioUrl-error" : undefined
            }
            {...register("portfolioUrl")}
          />
        </FormField>
      </div>

      <FormField
        id="coverNote"
        label="Tell us about your background and what you want to learn"
        required
        hint="Please do not include government ID, bank account, or sensitive personal numbers."
        error={errors.coverNote?.message}
      >
        <Textarea
          id="coverNote"
          rows={5}
          aria-invalid={Boolean(errors.coverNote)}
          aria-describedby={
            errors.coverNote
              ? "coverNote-hint coverNote-error"
              : "coverNote-hint"
          }
          {...register("coverNote")}
        />
      </FormField>

      <div className="space-y-1.5">
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-muted-ink">
          <input
            type="checkbox"
            aria-invalid={Boolean(errors.consentAccepted)}
            aria-describedby={
              errors.consentAccepted ? "contractor-consent-error" : undefined
            }
            className="mt-1 h-4 w-4 rounded border-navy/40 text-blue-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong"
            {...register("consentAccepted")}
          />
          <span>
            I acknowledge that my application details will be stored for
            recruitment and mentoring review under the{" "}
            <Link
              href="/privacy"
              className="font-medium text-blue-strong underline hover:text-navy"
            >
              draft Privacy Policy
            </Link>
            .
          </span>
        </label>
        {errors.consentAccepted?.message && (
          <p
            id="contractor-consent-error"
            role="alert"
            className="text-xs font-medium text-red-700"
          >
            {errors.consentAccepted.message}
          </p>
        )}
      </div>

      <Button type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting && (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        )}
        {isSubmitting ? "Submitting application..." : "Submit application"}
      </Button>
    </form>
  );
}
