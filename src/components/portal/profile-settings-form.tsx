"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { FormField } from "@/components/forms/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatPortalRoleLabel, type PortalRole } from "@/lib/auth/session-rules";
import { normalizeStringList } from "@/lib/formatters";
import type { ContractorStatus, ContractorTrack } from "@/lib/validations/portal-phase3";

interface ProfileSettingsFormProps {
  profile: {
    id: string;
    full_name: string;
    email: string;
    role: PortalRole;
    timezone: string;
  };
  contractor: {
    id: string;
    primary_track: ContractorTrack;
    status: ContractorStatus;
    agreement_signed: boolean;
    confidentiality_signed: boolean;
    skills: string[];
    availability: string;
  } | null;
}

const TIMEZONE_SUGGESTIONS = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Toronto",
  "America/Los_Angeles",
  "Africa/Nairobi",
  "Africa/Kampala",
  "Europe/London",
];

export function ProfileSettingsForm({ profile, contractor }: ProfileSettingsFormProps) {
  const router = useRouter();
  const isContractor = profile.role === "contractor" && contractor !== null;

  const [fullName, setFullName] = React.useState(profile.full_name);
  const [timezone, setTimezone] = React.useState(profile.timezone);
  const [skillsText, setSkillsText] = React.useState(
    contractor ? contractor.skills.join(", ") : ""
  );
  const [availability, setAvailability] = React.useState(
    contractor ? contractor.availability : ""
  );

  const [saving, setSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const payloadBody = isContractor
        ? {
            fullName: fullName.trim(),
            timezone: timezone.trim(),
            skills: normalizeStringList(skillsText),
            availability: availability.trim(),
          }
        : {
            fullName: fullName.trim(),
            timezone: timezone.trim(),
          };

      const response = await fetch("/api/portal/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadBody),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(payload.error ?? "Failed saving profile settings.");
        return;
      }

      setStatusMessage("Profile settings updated.");
      router.refresh();
    } catch {
      setErrorMessage("Network error saving profile settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
          {isContractor ? "Profile & Onboarding" : "Profile Settings"}
        </h1>
        <p className="mt-1 text-sm text-muted-ink">
          Manage your display name and timezone used for portal timestamps
          {isContractor ? ", as well as your skills and weekly availability." : "."}
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="border-border-soft bg-white lg:col-span-2">
          <CardHeader>
            <CardTitle>Personal Preferences</CardTitle>
            <CardDescription>
              Signed in as {profile.email} ({formatPortalRoleLabel(profile.role)})
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <FormField id="profile-full-name" label="Full name" required>
                <Input
                  id="profile-full-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </FormField>

              <FormField
                id="profile-timezone"
                label="IANA Timezone"
                hint="Examples: America/New_York, America/Toronto, Africa/Nairobi, UTC"
                required
              >
                <Input
                  id="profile-timezone"
                  list="tolione-timezone-presets"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  required
                />
                <datalist id="tolione-timezone-presets">
                  {TIMEZONE_SUGGESTIONS.map((tz) => (
                    <option key={tz} value={tz} />
                  ))}
                </datalist>
              </FormField>

              {isContractor && (
                <>
                  <FormField
                    id="profile-contractor-skills"
                    label="Skills (comma-separated)"
                  >
                    <Input
                      id="profile-contractor-skills"
                      value={skillsText}
                      onChange={(e) => setSkillsText(e.target.value)}
                      placeholder="Grant budgeting, QuickBooks Online, Audit readiness"
                    />
                  </FormField>

                  <FormField id="profile-contractor-availability" label="Weekly availability">
                    <Input
                      id="profile-contractor-availability"
                      value={availability}
                      onChange={(e) => setAvailability(e.target.value)}
                      placeholder="15 hrs/week (Tuesday - Thursday)"
                    />
                  </FormField>
                </>
              )}

              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {isContractor && contractor && (
          <Card className="border-border-soft bg-white">
            <CardHeader>
              <CardTitle>Onboarding Status</CardTitle>
              <CardDescription>
                Compliance records are maintained by your Tolione administrator.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-border-soft pb-2">
                <span className="text-muted-ink">Primary track</span>
                <Badge variant="mist">{contractor.primary_track}</Badge>
              </div>
              <div className="flex items-center justify-between border-b border-border-soft pb-2">
                <span className="text-muted-ink">Status</span>
                <Badge variant="blue">{contractor.status}</Badge>
              </div>
              <div className="flex items-center justify-between border-b border-border-soft pb-2">
                <span className="text-muted-ink">Contractor agreement</span>
                <Badge
                  className={
                    contractor.agreement_signed
                      ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                      : "border-amber-300 bg-amber-50 text-amber-950"
                  }
                >
                  <ShieldCheck className="mr-1 h-3 w-3" aria-hidden="true" />
                  {contractor.agreement_signed ? "Signed" : "Pending"}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-ink">Confidentiality consent</span>
                <Badge
                  className={
                    contractor.confidentiality_signed
                      ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                      : "border-amber-300 bg-amber-50 text-amber-950"
                  }
                >
                  <ShieldCheck className="mr-1 h-3 w-3" aria-hidden="true" />
                  {contractor.confidentiality_signed ? "Signed" : "Pending"}
                </Badge>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
