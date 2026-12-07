"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Search, Trash2, UserPlus } from "lucide-react";
import { FormField } from "@/components/forms/form-field";
import { InviteBanner, type InviteFeedbackState } from "@/components/portal/invite-banner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatDateInTimezone } from "@/lib/formatters";
import type { PortalLeadRow } from "@/lib/portal/phase3-queries";
import {
  LEAD_STAGES,
  SERVICE_PILLARS,
  type LeadStage,
  type ServicePillar,
} from "@/lib/validations/portal-phase3";

interface LeadsManagerProps {
  leads: PortalLeadRow[];
  viewerTimezone: string;
}

const STAGE_BADGE_STYLES: Record<LeadStage, string> = {
  new: "border-blue/30 bg-blue/10 text-blue-strong",
  contacted: "border-amber-300 bg-amber-50 text-amber-950",
  proposal: "border-indigo-300 bg-indigo-50 text-indigo-950",
  won: "border-emerald-300 bg-emerald-50 text-emerald-900",
  lost: "border-slate-300 bg-slate-100 text-slate-800",
};

export function LeadsManager({ leads, viewerTimezone }: LeadsManagerProps) {
  const router = useRouter();
  const [stageFilter, setStageFilter] = React.useState<"all" | LeadStage>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [inviteFeedback, setInviteFeedback] = React.useState<InviteFeedbackState | null>(
    null
  );

  // Convert-to-client inline modal/panel state
  const [convertingLead, setConvertingLead] = React.useState<PortalLeadRow | null>(null);
  const [orgName, setOrgName] = React.useState("");
  const [country, setCountry] = React.useState("");
  const [timezone, setTimezone] = React.useState("UTC");
  const [fiscalYearEnd, setFiscalYearEnd] = React.useState("");
  const [services, setServices] = React.useState<ServicePillar[]>(["books"]);
  const [internalNotes, setInternalNotes] = React.useState("");
  const [contactName, setContactName] = React.useState("");
  const [contactEmail, setContactEmail] = React.useState("");
  const [contactPhone, setContactPhone] = React.useState("");
  const [contactTitle, setContactTitle] = React.useState("");
  const [invitePrimaryContact, setInvitePrimaryContact] = React.useState(true);
  const [convertingSubmitting, setConvertingSubmitting] = React.useState(false);

  const filteredLeads = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      if (stageFilter !== "all" && lead.stage !== stageFilter) return false;
      if (!query) return true;
      return (
        lead.organisation_name.toLowerCase().includes(query) ||
        lead.contact_name.toLowerCase().includes(query) ||
        lead.email.toLowerCase().includes(query) ||
        lead.country.toLowerCase().includes(query)
      );
    });
  }, [leads, stageFilter, searchQuery]);

  function openConversionForm(lead: PortalLeadRow) {
    setErrorMessage(null);
    setStatusMessage(null);
    setConvertingLead(lead);
    setOrgName(lead.organisation_name);
    setCountry(lead.country);
    setTimezone(lead.timezone || "UTC");
    setFiscalYearEnd("");
    const validServices = lead.services_interested.filter((s): s is ServicePillar =>
      (SERVICE_PILLARS as readonly string[]).includes(s)
    );
    setServices(validServices.length > 0 ? validServices : ["books"]);
    setInternalNotes(`Converted from discovery call enquiry: ${lead.message}`);
    setContactName(lead.contact_name);
    setContactEmail(lead.email);
    setContactPhone(lead.phone ?? "");
    setContactTitle("");
    setInvitePrimaryContact(true);
  }

  async function handleStageChange(leadId: string, nextStage: LeadStage) {
    setBusyId(leadId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/portal/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: nextStage }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMessage(json.error ?? "Failed updating lead stage.");
        return;
      }
      setStatusMessage(`Lead stage updated to ${nextStage}.`);
      router.refresh();
    } catch {
      setErrorMessage("Network error while updating lead stage.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSoftDelete(leadId: string, orgLabel: string) {
    setBusyId(leadId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/portal/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ softDelete: true }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMessage(json.error ?? "Failed archiving lead.");
        return;
      }
      setStatusMessage(`Archived enquiry from ${orgLabel}.`);
      if (convertingLead?.id === leadId) setConvertingLead(null);
      router.refresh();
    } catch {
      setErrorMessage("Network error while archiving lead.");
    } finally {
      setBusyId(null);
    }
  }

  function toggleService(pillar: ServicePillar) {
    setServices((prev) =>
      prev.includes(pillar) ? prev.filter((item) => item !== pillar) : [...prev, pillar]
    );
  }

  async function handleConvertSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!convertingLead) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setInviteFeedback(null);

    if (services.length === 0) {
      setErrorMessage("Select at least one service pillar before converting.");
      return;
    }

    setConvertingSubmitting(true);
    try {
      const res = await fetch(`/api/portal/leads/${convertingLead.id}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organisationName: orgName,
          country,
          timezone,
          fiscalYearEnd,
          services,
          internalNotes,
          contactName,
          contactEmail,
          contactPhone,
          contactTitle,
          invitePrimaryContact,
        }),
      });

      const json = (await res.json()) as {
        error?: string;
        organisationId?: string;
        organisationName?: string;
        invite?: {
          inviteUrl: string;
          emailSent: boolean;
          emailReason?: string;
        } | null;
      };

      if (!res.ok) {
        setErrorMessage(json.error ?? "Failed converting lead to client.");
        return;
      }

      setStatusMessage(
        `Converted ${json.organisationName ?? orgName} to a client organisation.`
      );
      if (json.invite?.inviteUrl) {
        setInviteFeedback({
          recipientEmail: contactEmail,
          inviteUrl: json.invite.inviteUrl,
          emailSent: json.invite.emailSent,
          emailReason: json.invite.emailReason,
        });
      }
      setConvertingLead(null);
      router.refresh();
    } catch {
      setErrorMessage("Network error while converting lead.");
    } finally {
      setConvertingSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            Website Enquiries &amp; Leads
          </h1>
          <p className="mt-1 text-sm text-muted-ink">
            Track discovery call enquiries and convert qualified nonprofits directly into active client workspaces.
          </p>
        </div>
        <Badge variant="mist" className="w-fit">
          {leads.length} total leads
        </Badge>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-900"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-medium text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      <InviteBanner invite={inviteFeedback} onDismiss={() => setInviteFeedback(null)} />

      {convertingLead && (
        <Card className="border-blue/35 bg-white">
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="font-heading text-xl font-bold text-navy">
                Convert Lead to Client: {convertingLead.organisation_name}
              </CardTitle>
              <CardDescription>
                Creates the client organisation, seeds the 5-step onboarding checklist, adds the primary contact, and marks the lead Won.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConvertingLead(null)}
            >
              Cancel
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleConvertSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField id="convert-org-name" label="Organisation name" required className="sm:col-span-2">
                  <Input
                    id="convert-org-name"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                  />
                </FormField>
                <FormField id="convert-country" label="Country" required>
                  <Input
                    id="convert-country"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </FormField>
                <FormField id="convert-timezone" label="Time zone (IANA)" required>
                  <Input
                    id="convert-timezone"
                    required
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    placeholder="Africa/Nairobi"
                  />
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="convert-fye" label="Fiscal year end" hint="Optional (e.g. December 31 or March 31)">
                  <Input
                    id="convert-fye"
                    value={fiscalYearEnd}
                    onChange={(e) => setFiscalYearEnd(e.target.value)}
                    placeholder="December 31"
                  />
                </FormField>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium text-navy">
                    Services <span className="text-blue-strong">*</span>
                  </legend>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {SERVICE_PILLARS.map((pillar) => (
                      <label
                        key={pillar}
                        className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-border-soft px-3 py-2 text-sm capitalize text-ink hover:bg-mist"
                      >
                        <input
                          type="checkbox"
                          checked={services.includes(pillar)}
                          onChange={() => toggleService(pillar)}
                          className="h-4 w-4 rounded border-border-soft text-blue-strong focus:ring-blue-strong"
                        />
                        {pillar}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField id="convert-contact-name" label="Primary contact name" required>
                  <Input
                    id="convert-contact-name"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                  />
                </FormField>
                <FormField id="convert-contact-email" label="Primary contact email" required>
                  <Input
                    id="convert-contact-email"
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                  />
                </FormField>
                <FormField id="convert-contact-title" label="Role / Title">
                  <Input
                    id="convert-contact-title"
                    value={contactTitle}
                    onChange={(e) => setContactTitle(e.target.value)}
                    placeholder="Executive Director"
                  />
                </FormField>
                <FormField id="convert-contact-phone" label="Phone">
                  <Input
                    id="convert-contact-phone"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                  />
                </FormField>
              </div>

              <FormField id="convert-notes" label="Internal delivery notes (hidden from client)">
                <Textarea
                  id="convert-notes"
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                />
              </FormField>

              <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-navy">
                <input
                  type="checkbox"
                  checked={invitePrimaryContact}
                  onChange={(e) => setInvitePrimaryContact(e.target.checked)}
                  className="h-4 w-4 rounded border-border-soft text-blue-strong focus:ring-blue-strong"
                />
                Send Client Portal activation invite link to primary contact
              </label>

              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={convertingSubmitting}>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  {convertingSubmitting ? "Converting..." : "Create Client Organisation"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setConvertingLead(null)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="border-border-soft bg-white">
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter leads by stage">
              {(["all", ...LEAD_STAGES] as const).map((stage) => {
                const count =
                  stage === "all"
                    ? leads.length
                    : leads.filter((l) => l.stage === stage).length;
                const active = stageFilter === stage;
                return (
                  <Button
                    key={stage}
                    type="button"
                    size="sm"
                    variant={active ? "primary" : "secondary"}
                    onClick={() => setStageFilter(stage)}
                    className="capitalize"
                  >
                    {stage} ({count})
                  </Button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-ink"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search organisation, contact, country"
                aria-label="Search leads"
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {filteredLeads.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-soft bg-mist/40 p-8 text-center text-sm text-muted-ink">
              No enquiries match this filter.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredLeads.map((lead) => (
                <article
                  key={lead.id}
                  className="rounded-xl border border-border-soft bg-white p-4 transition-colors hover:border-blue/35 sm:p-5"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-heading text-lg font-bold text-navy">
                          {lead.organisation_name}
                        </h2>
                        <Badge className={STAGE_BADGE_STYLES[lead.stage]}>{lead.stage}</Badge>
                        {lead.converted_organisation_id && (
                          <Badge variant="mist">Converted</Badge>
                        )}
                      </div>

                      <p className="text-sm text-ink">
                        <span className="font-medium">{lead.contact_name}</span> •{" "}
                        <span className="text-muted-ink">{lead.email}</span>
                        {lead.phone ? ` • ${lead.phone}` : ""}
                      </p>

                      <p className="text-xs text-muted-ink">
                        {lead.country}
                        {lead.timezone ? ` (${lead.timezone})` : ""} • Type:{" "}
                        {lead.organisation_type} • Submitted:{" "}
                        {formatDateInTimezone(lead.created_at, viewerTimezone, true)}
                      </p>

                      {lead.services_interested.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {lead.services_interested.map((srv) => (
                            <Badge key={srv} variant="mist" className="capitalize">
                              {srv}
                            </Badge>
                          ))}
                        </div>
                      )}

                      <p className="rounded-lg bg-mist/60 p-3 text-sm leading-relaxed text-ink">
                        {lead.message}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row lg:w-64 lg:flex-col">
                      <Select
                        aria-label={`Stage for ${lead.organisation_name}`}
                        value={lead.stage}
                        disabled={busyId === lead.id}
                        onChange={(e) =>
                          void handleStageChange(lead.id, e.target.value as LeadStage)
                        }
                      >
                        {LEAD_STAGES.map((stageOption) => (
                          <option key={stageOption} value={stageOption}>
                            Stage: {stageOption}
                          </option>
                        ))}
                      </Select>

                      {lead.converted_organisation_id ? (
                        <Link
                          href={`/portal/clients/${lead.converted_organisation_id}`}
                          prefetch={false}
                          className={buttonVariants({
                            variant: "secondary",
                            size: "sm",
                            className: "w-full justify-between",
                          })}
                        >
                          Open client workspace
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => openConversionForm(lead)}
                          disabled={busyId === lead.id}
                          className="w-full"
                        >
                          <UserPlus className="h-4 w-4" aria-hidden="true" />
                          Convert to client
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busyId === lead.id}
                        onClick={() =>
                          void handleSoftDelete(lead.id, lead.organisation_name)
                        }
                        className="w-full text-red-700 hover:bg-red-50 hover:text-red-800"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Archive enquiry
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
