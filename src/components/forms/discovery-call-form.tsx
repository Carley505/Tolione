"use client";

import * as React from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { FormField } from "@/components/forms/form-field";
import { useFormToken } from "@/components/forms/use-form-token";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ANNUAL_BUDGET_OPTIONS,
  discoveryCallSchema,
  ORGANISATION_TYPE_OPTIONS,
  SERVICE_INTEREST_OPTIONS,
  type DiscoveryCallInput,
} from "@/lib/validations/forms";

interface SubmitFeedback {
  type: "success" | "error";
  message: string;
  referenceId?: string;
}

export function DiscoveryCallForm() {
  const { token, refreshToken } = useFormToken();
  const [feedback, setFeedback] = React.useState<SubmitFeedback | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DiscoveryCallInput>({
    resolver: zodResolver(discoveryCallSchema),
    defaultValues: {
      contactName: "",
      organisationName: "",
      email: "",
      phone: "",
      country: "",
      timezone: "",
      organisationType: "nonprofit",
      annualBudgetRange: "",
      servicesInterested: ["books"],
      message: "",
      consentAccepted: undefined as unknown as true,
      website: "",
      formToken: "",
    },
  });

  const selectedServices = useWatch({ control, name: "servicesInterested" });

  function toggleService(serviceId: "books" | "grants" | "management") {
    const current = selectedServices ?? [];
    const next = current.includes(serviceId)
      ? current.filter((item) => item !== serviceId)
      : [...current, serviceId];
    setValue("servicesInterested", next, { shouldValidate: true });
  }

  async function onSubmit(values: DiscoveryCallInput) {
    setFeedback(null);

    try {
      const response = await fetch("/api/leads", {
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
            "We could not submit your request right now. Please review your details and try again.",
        });
        return;
      }

      setFeedback({
        type: "success",
        referenceId: body.id,
        message: body.emailSent
          ? "Thank you. We have received your message and sent a confirmation email. We aim to reply within one business day."
          : "Thank you. We have received your message and aim to reply within one business day.",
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
              Discovery call request received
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
              Submit another enquiry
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
      aria-label="Discovery call request form"
    >
      {/* Hidden honeypot field for automated bot filtering */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="lead-website">Website</label>
        <input
          id="lead-website"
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
          id="contactName"
          label="Your name"
          required
          error={errors.contactName?.message}
        >
          <Input
            id="contactName"
            autoComplete="name"
            aria-invalid={Boolean(errors.contactName)}
            aria-describedby={errors.contactName ? "contactName-error" : undefined}
            {...register("contactName")}
          />
        </FormField>

        <FormField
          id="organisationName"
          label="Organisation name"
          required
          error={errors.organisationName?.message}
        >
          <Input
            id="organisationName"
            autoComplete="organization"
            aria-invalid={Boolean(errors.organisationName)}
            aria-describedby={
              errors.organisationName ? "organisationName-error" : undefined
            }
            {...register("organisationName")}
          />
        </FormField>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="email"
          label="Work email"
          required
          error={errors.email?.message}
        >
          <Input
            id="email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
            {...register("email")}
          />
        </FormField>

        <FormField
          id="phone"
          label="Phone (optional)"
          error={errors.phone?.message}
        >
          <Input
            id="phone"
            type="tel"
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "phone-error" : undefined}
            {...register("phone")}
          />
        </FormField>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="country"
          label="Country"
          required
          error={errors.country?.message}
        >
          <Input
            id="country"
            placeholder="e.g. United States, Canada, Kenya"
            autoComplete="country-name"
            aria-invalid={Boolean(errors.country)}
            aria-describedby={errors.country ? "country-error" : undefined}
            {...register("country")}
          />
        </FormField>

        <FormField
          id="timezone"
          label="Time zone (optional)"
          error={errors.timezone?.message}
        >
          <Input
            id="timezone"
            placeholder="e.g. EST, MST, EAT"
            aria-invalid={Boolean(errors.timezone)}
            aria-describedby={errors.timezone ? "timezone-error" : undefined}
            {...register("timezone")}
          />
        </FormField>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="organisationType"
          label="Organisation type"
          required
          error={errors.organisationType?.message}
        >
          <Select
            id="organisationType"
            aria-invalid={Boolean(errors.organisationType)}
            aria-describedby={
              errors.organisationType ? "organisationType-error" : undefined
            }
            {...register("organisationType")}
          >
            {ORGANISATION_TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          id="annualBudgetRange"
          label="Annual budget range (optional)"
          error={errors.annualBudgetRange?.message}
        >
          <Select
            id="annualBudgetRange"
            aria-invalid={Boolean(errors.annualBudgetRange)}
            aria-describedby={
              errors.annualBudgetRange ? "annualBudgetRange-error" : undefined
            }
            {...register("annualBudgetRange")}
          >
            <option value="">Prefer not to say / not sure</option>
            {ANNUAL_BUDGET_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <fieldset className="space-y-2.5">
        <legend className="text-sm font-medium text-navy">
          How can we support your team?{" "}
          <span className="text-blue-strong" aria-hidden="true">
            *
          </span>
        </legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {SERVICE_INTEREST_OPTIONS.map((option) => {
            const checked = selectedServices?.includes(option.id) ?? false;
            return (
              <label
                key={option.id}
                className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg border border-border-soft bg-mist/50 px-3.5 py-2.5 text-sm text-ink transition-colors hover:border-blue-strong/50"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleService(option.id)}
                  className="mt-0.5 h-4 w-4 rounded border-navy/40 text-blue-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong"
                />
                <span>{option.label}</span>
              </label>
            );
          })}
        </div>
        {errors.servicesInterested?.message && (
          <p role="alert" className="text-xs font-medium text-red-700">
            {errors.servicesInterested.message}
          </p>
        )}
      </fieldset>

      <FormField
        id="message"
        label="What are your top priorities or upcoming deadlines?"
        required
        hint="Share your current accounting software, grant goals, or preferred call times."
        error={errors.message?.message}
      >
        <Textarea
          id="message"
          rows={5}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={
            errors.message ? "message-hint message-error" : "message-hint"
          }
          {...register("message")}
        />
      </FormField>

      <div className="space-y-1.5">
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-muted-ink">
          <input
            type="checkbox"
            aria-invalid={Boolean(errors.consentAccepted)}
            aria-describedby={
              errors.consentAccepted ? "lead-consent-error" : undefined
            }
            className="mt-1 h-4 w-4 rounded border-navy/40 text-blue-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong"
            {...register("consentAccepted")}
          />
          <span>
            I acknowledge that my contact details will be used to respond to this
            discovery-call request in line with the{" "}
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
            id="lead-consent-error"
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
        {isSubmitting ? "Submitting request..." : "Request discovery call"}
      </Button>
    </form>
  );
}
