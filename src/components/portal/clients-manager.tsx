"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Plus, Search } from "lucide-react";
import { FormField } from "@/components/forms/form-field";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { PortalOrganisationRow } from "@/lib/portal/phase3-queries";
import {
  ORG_STATUSES,
  SERVICE_PILLARS,
  type OrganisationStatus,
  type ServicePillar,
} from "@/lib/validations/portal-phase3";

interface ClientsManagerProps {
  organisations: PortalOrganisationRow[];
  canCreate: boolean;
  viewerRoleLabel: string;
}

const ORG_STATUS_STYLES: Record<OrganisationStatus, string> = {
  onboarding: "border-amber-300 bg-amber-50 text-amber-950",
  active: "border-emerald-300 bg-emerald-50 text-emerald-900",
  paused: "border-slate-300 bg-slate-100 text-slate-800",
  archived: "border-slate-300 bg-slate-200 text-slate-800",
};

export function ClientsManager({
  organisations,
  canCreate,
  viewerRoleLabel,
}: ClientsManagerProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | OrganisationStatus>("all");
  const [showCreateForm, setShowCreateForm] = React.useState(false);

  const [name, setName] = React.useState("");
  const [country, setCountry] = React.useState("");
  const [timezone, setTimezone] = React.useState("UTC");
  const [fiscalYearEnd, setFiscalYearEnd] = React.useState("");
  const [services, setServices] = React.useState<ServicePillar[]>(["books"]);
  const [status, setStatus] = React.useState<OrganisationStatus>("onboarding");
  const [internalNotes, setInternalNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const filteredOrgs = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return organisations.filter((org) => {
      if (statusFilter !== "all" && org.status !== statusFilter) return false;
      if (!query) return true;
      return (
        org.name.toLowerCase().includes(query) ||
        org.country.toLowerCase().includes(query) ||
        org.timezone.toLowerCase().includes(query)
      );
    });
  }, [organisations, searchQuery, statusFilter]);

  function toggleService(pillar: ServicePillar) {
    setServices((prev) =>
      prev.includes(pillar) ? prev.filter((item) => item !== pillar) : [...prev, pillar]
    );
  }

  async function handleCreateSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    if (services.length === 0) {
      setErrorMessage("Select at least one service pillar.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/portal/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          country,
          timezone,
          fiscalYearEnd,
          services,
          status,
          internalNotes,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        organisation?: { id: string };
      };
      if (!res.ok || !json.organisation) {
        setErrorMessage(json.error ?? "Failed creating client organisation.");
        return;
      }

      setShowCreateForm(false);
      router.push(`/portal/clients/${json.organisation.id}`);
      router.refresh();
    } catch {
      setErrorMessage("Network error while creating client organisation.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            {viewerRoleLabel === "Client Member"
              ? "My Client Organisation"
              : "Client Organisations"}
          </h1>
          <p className="mt-1 text-sm text-muted-ink">
            Nonprofit profiles, fiscal year details, service scope, and onboarding progress scoped strictly by your portal role.
          </p>
        </div>
        {canCreate && (
          <Button
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className="w-fit"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showCreateForm ? "Close form" : "Add client organisation"}
          </Button>
        )}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-900"
        >
          {errorMessage}
        </div>
      )}

      {showCreateForm && canCreate && (
        <Card className="border-blue/35 bg-white">
          <CardHeader>
            <CardTitle className="font-heading text-xl font-bold text-navy">
              Create client organisation
            </CardTitle>
            <CardDescription>
              Initializes the 5-step onboarding checklist. You can add contacts, portal members, and assigned team members on the next screen.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField id="client-create-name" label="Organisation name" required className="sm:col-span-2">
                  <Input
                    id="client-create-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Example Harbor Youth Commons"
                  />
                </FormField>
                <FormField id="client-create-country" label="Country" required>
                  <Input
                    id="client-create-country"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="Canada"
                  />
                </FormField>
                <FormField id="client-create-timezone" label="Time zone (IANA)" required>
                  <Input
                    id="client-create-timezone"
                    required
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <FormField id="client-create-fye" label="Fiscal year end">
                  <Input
                    id="client-create-fye"
                    value={fiscalYearEnd}
                    onChange={(e) => setFiscalYearEnd(e.target.value)}
                    placeholder="March 31"
                  />
                </FormField>
                <FormField id="client-create-status" label="Status">
                  <Select
                    id="client-create-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as OrganisationStatus)}
                  >
                    {ORG_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <fieldset className="space-y-1.5">
                  <legend className="text-sm font-medium text-navy">Services</legend>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {SERVICE_PILLARS.map((pillar) => (
                      <label
                        key={pillar}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-soft px-2.5 py-2 text-xs capitalize text-ink hover:bg-mist"
                      >
                        <input
                          type="checkbox"
                          checked={services.includes(pillar)}
                          onChange={() => toggleService(pillar)}
                        />
                        {pillar}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>

              <FormField id="client-create-notes" label="Internal delivery notes (admin/staff only)">
                <Textarea
                  id="client-create-notes"
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                />
              </FormField>

              <Button type="submit" disabled={submitting}>
                {submitting ? "Creating..." : "Create client workspace"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="border-border-soft bg-white">
        <CardHeader>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter clients by status">
              {(["all", ...ORG_STATUSES] as const).map((s) => {
                const count =
                  s === "all"
                    ? organisations.length
                    : organisations.filter((o) => o.status === s).length;
                return (
                  <Button
                    key={s}
                    type="button"
                    size="sm"
                    variant={statusFilter === s ? "primary" : "secondary"}
                    onClick={() => setStatusFilter(s)}
                    className="capitalize"
                  >
                    {s} ({count})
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
                placeholder="Search name, country, timezone"
                aria-label="Search client organisations"
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {filteredOrgs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-soft bg-mist/40 p-8 text-center text-sm text-muted-ink">
              No client organisations match this filter.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredOrgs.map((org) => {
                const done = org.onboarding_checklist.filter((c) => c.completed).length;
                const total = org.onboarding_checklist.length;
                return (
                  <article
                    key={org.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-border-soft bg-white p-5"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <Building2
                            className="mt-1 h-5 w-5 shrink-0 text-blue-strong"
                            aria-hidden="true"
                          />
                          <div>
                            <h2 className="font-heading text-lg font-bold text-navy">
                              {org.name}
                            </h2>
                            <p className="text-xs text-muted-ink">
                              {org.country} • {org.timezone}
                              {org.fiscal_year_end
                                ? ` • FYE ${org.fiscal_year_end}`
                                : ""}
                            </p>
                          </div>
                        </div>
                        <Badge className={`capitalize ${ORG_STATUS_STYLES[org.status]}`}>
                          {org.status}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {org.services.map((srv) => (
                          <Badge key={srv} variant="mist" className="capitalize">
                            {srv}
                          </Badge>
                        ))}
                      </div>

                      <p className="text-xs font-medium text-muted-ink">
                        Onboarding checklist: {done}/{total} completed
                      </p>
                    </div>

                    <Link
                      href={`/portal/clients/${org.id}`}
                      prefetch={false}
                      className={buttonVariants({
                        variant: "secondary",
                        size: "sm",
                        className: "w-full justify-between",
                      })}
                    >
                      Open organisation workspace
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
