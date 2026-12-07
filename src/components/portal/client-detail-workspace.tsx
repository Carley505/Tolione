"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Trash2, UserPlus } from "lucide-react";
import { FormField } from "@/components/forms/form-field";
import { InviteBanner, type InviteFeedbackState } from "@/components/portal/invite-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { PortalRole } from "@/lib/auth/session-rules";
import type {
  PortalAssignmentRow,
  PortalContactRow,
  PortalMembershipRow,
  PortalOrganisationRow,
  PortalTeamOption,
} from "@/lib/portal/phase3-queries";
import {
  ASSIGNMENT_ROLES,
  ORG_STATUSES,
  SERVICE_PILLARS,
  type AssignmentRole,
  type OnboardingChecklistItem,
  type OrganisationStatus,
  type ServicePillar,
} from "@/lib/validations/portal-phase3";

interface ClientDetailWorkspaceProps {
  role: PortalRole;
  organisation: PortalOrganisationRow;
  initialInternalNotes: string;
  contacts: PortalContactRow[];
  memberships: PortalMembershipRow[];
  assignments: PortalAssignmentRow[];
  teamOptions: PortalTeamOption[];
}

export function ClientDetailWorkspace({
  role,
  organisation,
  initialInternalNotes,
  contacts,
  memberships,
  assignments,
  teamOptions,
}: ClientDetailWorkspaceProps) {
  const router = useRouter();
  const isAdmin = role === "admin";
  const canEditOrg = role === "admin" || role === "staff";

  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [inviteFeedback, setInviteFeedback] = React.useState<InviteFeedbackState | null>(
    null
  );

  // Organisation profile state
  const [name, setName] = React.useState(organisation.name);
  const [country, setCountry] = React.useState(organisation.country);
  const [timezone, setTimezone] = React.useState(organisation.timezone);
  const [fiscalYearEnd, setFiscalYearEnd] = React.useState(
    organisation.fiscal_year_end ?? ""
  );
  const [status, setStatus] = React.useState<OrganisationStatus>(organisation.status);
  const [services, setServices] = React.useState<ServicePillar[]>(organisation.services);
  const [checklist, setChecklist] = React.useState<OnboardingChecklistItem[]>(
    organisation.onboarding_checklist
  );
  const [internalNotes, setInternalNotes] = React.useState(initialInternalNotes);
  const [savingOrg, setSavingOrg] = React.useState(false);
  const [savingNotes, setSavingNotes] = React.useState(false);

  // Contacts form state (Admin)
  const [contactName, setContactName] = React.useState("");
  const [contactEmail, setContactEmail] = React.useState("");
  const [contactTitle, setContactTitle] = React.useState("");
  const [contactPhone, setContactPhone] = React.useState("");
  const [contactIsPrimary, setContactIsPrimary] = React.useState(false);
  const [addingContact, setAddingContact] = React.useState(false);

  // Invite client user state (Admin)
  const [memberName, setMemberName] = React.useState("");
  const [memberEmail, setMemberEmail] = React.useState("");
  const [memberTimezone, setMemberTimezone] = React.useState(organisation.timezone);
  const [invitingMember, setInvitingMember] = React.useState(false);

  // Team assignment state (Admin)
  const [assignProfileId, setAssignProfileId] = React.useState(teamOptions[0]?.id ?? "");
  const [assignRole, setAssignRole] = React.useState<AssignmentRole>("staff");
  const [assigning, setAssigning] = React.useState(false);

  function toggleService(pillar: ServicePillar) {
    setServices((prev) =>
      prev.includes(pillar) ? prev.filter((item) => item !== pillar) : [...prev, pillar]
    );
  }

  async function saveOrganisationPatch(
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    setErrorMessage(null);
    setStatusMessage(null);
    setSavingOrg(true);
    try {
      const res = await fetch(`/api/portal/clients/${organisation.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMessage(json.error ?? "Failed saving organisation updates.");
        return false;
      }
      setStatusMessage(successMsg);
      router.refresh();
      return true;
    } catch {
      setErrorMessage("Network error while saving organisation updates.");
      return false;
    } finally {
      setSavingOrg(false);
    }
  }

  async function handleToggleChecklistItem(itemId: string) {
    if (!canEditOrg) return;
    const nextChecklist = checklist.map((item) =>
      item.id === itemId
        ? {
            ...item,
            completed: !item.completed,
            updatedAt: new Date().toISOString(),
          }
        : item
    );
    setChecklist(nextChecklist);
    await saveOrganisationPatch(
      { onboardingChecklist: nextChecklist },
      "Onboarding checklist updated."
    );
  }

  async function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (services.length === 0) {
      setErrorMessage("Select at least one service pillar.");
      return;
    }
    await saveOrganisationPatch(
      {
        name,
        country,
        timezone,
        fiscalYearEnd: fiscalYearEnd || null,
        services,
        status,
      },
      "Organisation profile saved."
    );
  }

  async function handleSaveNotes(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setSavingNotes(true);
    try {
      const res = await fetch(`/api/portal/clients/${organisation.id}/notes`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ internalNotes }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMessage(json.error ?? "Failed saving internal notes.");
        return;
      }
      setStatusMessage("Internal delivery notes saved.");
      router.refresh();
    } catch {
      setErrorMessage("Network error while saving notes.");
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleAddContact(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setAddingContact(true);
    try {
      const res = await fetch(`/api/portal/clients/${organisation.id}/contacts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: contactName,
          email: contactEmail,
          title: contactTitle,
          phone: contactPhone,
          isPrimary: contactIsPrimary,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMessage(json.error ?? "Failed adding contact.");
        return;
      }
      setContactName("");
      setContactEmail("");
      setContactTitle("");
      setContactPhone("");
      setContactIsPrimary(false);
      setStatusMessage("Added organisation contact.");
      router.refresh();
    } catch {
      setErrorMessage("Network error while adding contact.");
    } finally {
      setAddingContact(false);
    }
  }

  async function handleDeleteContact(contactId: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/portal/clients/${organisation.id}/contacts`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactId, softDelete: true }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMessage(json.error ?? "Failed removing contact.");
        return;
      }
      setStatusMessage("Contact removed.");
      router.refresh();
    } catch {
      setErrorMessage("Network error while removing contact.");
    }
  }

  async function handleInviteMember(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setInviteFeedback(null);
    setInvitingMember(true);
    try {
      const res = await fetch(`/api/portal/clients/${organisation.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: memberName,
          email: memberEmail,
          timezone: memberTimezone,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        invite?: {
          inviteUrl: string;
          emailSent: boolean;
          emailReason?: string;
        };
      };
      if (!res.ok) {
        setErrorMessage(json.error ?? "Failed inviting client member.");
        return;
      }
      if (json.invite?.inviteUrl) {
        setInviteFeedback({
          recipientEmail: memberEmail,
          inviteUrl: json.invite.inviteUrl,
          emailSent: json.invite.emailSent,
          emailReason: json.invite.emailReason,
        });
      }
      setMemberName("");
      setMemberEmail("");
      setStatusMessage("Client portal membership provisioned.");
      router.refresh();
    } catch {
      setErrorMessage("Network error while inviting client user.");
    } finally {
      setInvitingMember(false);
    }
  }

  async function handleAddAssignment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assignProfileId) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setAssigning(true);
    try {
      const res = await fetch(`/api/portal/clients/${organisation.id}/assignments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId: assignProfileId,
          assignmentRole: assignRole,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMessage(json.error ?? "Failed assigning team member.");
        return;
      }
      setStatusMessage("Team assignment saved.");
      router.refresh();
    } catch {
      setErrorMessage("Network error while assigning team member.");
    } finally {
      setAssigning(false);
    }
  }

  async function handleRemoveAssignment(assignmentId: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/portal/clients/${organisation.id}/assignments`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMessage(json.error ?? "Failed removing assignment.");
        return;
      }
      setStatusMessage("Team assignment removed.");
      router.refresh();
    } catch {
      setErrorMessage("Network error while removing assignment.");
    }
  }

  async function handleArchiveOrganisation() {
    const ok = await saveOrganisationPatch(
      { softDelete: true },
      "Organisation archived."
    );
    if (ok) {
      router.push("/portal/clients");
      router.refresh();
    }
  }

  const completedCount = checklist.filter((i) => i.completed).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/portal/clients"
            prefetch={false}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-strong hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All organisations
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
              {organisation.name}
            </h1>
            <Badge variant="blue" className="capitalize">
              {status}
            </Badge>
          </div>
          <p className="text-sm text-muted-ink">
            {organisation.country} • {organisation.timezone}
            {organisation.fiscal_year_end
              ? ` • Fiscal year end: ${organisation.fiscal_year_end}`
              : ""}
          </p>
        </div>

        {isAdmin && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={savingOrg}
            onClick={() => void handleArchiveOrganisation()}
            className="w-fit text-red-700 hover:bg-red-50 hover:text-red-800"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Archive organisation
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border-soft bg-white">
          <CardHeader>
            <CardTitle className="font-heading text-lg font-bold text-navy">
              Organisation Profile
            </CardTitle>
            <CardDescription>
              {canEditOrg
                ? "Core nonprofit details and active Tolione GS service pillars."
                : "Your organisation settings and engaged Tolione GS service pillars."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {canEditOrg ? (
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <FormField id="org-name" label="Organisation name" required>
                  <Input
                    id="org-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </FormField>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField id="org-country" label="Country" required>
                    <Input
                      id="org-country"
                      required
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                    />
                  </FormField>
                  <FormField id="org-timezone" label="Time zone (IANA)" required>
                    <Input
                      id="org-timezone"
                      required
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                    />
                  </FormField>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField id="org-fye" label="Fiscal year end">
                    <Input
                      id="org-fye"
                      value={fiscalYearEnd}
                      onChange={(e) => setFiscalYearEnd(e.target.value)}
                      placeholder="December 31"
                    />
                  </FormField>
                  <FormField id="org-status" label="Status">
                    <Select
                      id="org-status"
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
                </div>

                <fieldset className="space-y-1.5">
                  <legend className="text-sm font-medium text-navy">Services</legend>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {SERVICE_PILLARS.map((pillar) => (
                      <label
                        key={pillar}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border-soft px-3 py-2 text-xs font-medium capitalize text-ink hover:bg-mist"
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

                <Button type="submit" disabled={savingOrg}>
                  {savingOrg ? "Saving..." : "Save organisation details"}
                </Button>
              </form>
            ) : (
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-ink">
                    Country &amp; Time Zone
                  </dt>
                  <dd className="text-ink">
                    {organisation.country} ({organisation.timezone})
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-ink">
                    Fiscal Year End
                  </dt>
                  <dd className="text-ink">{organisation.fiscal_year_end || "Not set"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-ink">
                    Active Services
                  </dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {organisation.services.map((s) => (
                      <Badge key={s} variant="mist" className="capitalize">
                        {s}
                      </Badge>
                    ))}
                  </dd>
                </div>
              </dl>
            )}
          </CardContent>
        </Card>

        <Card className="border-border-soft bg-white">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="font-heading text-lg font-bold text-navy">
                Onboarding Checklist
              </CardTitle>
              <Badge variant="mist">
                {completedCount}/{checklist.length} done
              </Badge>
            </div>
            <CardDescription>
              {canEditOrg
                ? "Toggle steps as onboarding documents and access items are completed."
                : "Track onboarding readiness items for your organisation."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5">
              {checklist.map((item) => (
                <li key={item.id}>
                  <label
                    className={`flex items-start gap-3 rounded-lg border border-border-soft p-3 text-sm ${
                      canEditOrg ? "cursor-pointer hover:bg-mist/60" : "bg-mist/30"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.completed}
                      disabled={!canEditOrg || savingOrg}
                      onChange={() => void handleToggleChecklistItem(item.id)}
                      className="mt-0.5 h-4 w-4 rounded border-border-soft text-blue-strong focus:ring-blue-strong"
                    />
                    <span className={item.completed ? "line-through text-muted-ink" : "text-ink"}>
                      {item.label}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {canEditOrg && (
        <Card className="border-border-soft bg-white">
          <CardHeader>
            <CardTitle className="font-heading text-lg font-bold text-navy">
              Internal Delivery Notes (Admin &amp; Assigned Staff Only)
            </CardTitle>
            <CardDescription>
              Stored in a separate table (`organisation_admin_notes`) and blocked from client portal views by Row Level Security.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveNotes} className="space-y-3">
              <FormField id="org-internal-notes" label="Delivery & onboarding notes">
                <Textarea
                  id="org-internal-notes"
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Key accounting workflows, funder reporting schedules, or internal handoff notes..."
                />
              </FormField>
              <Button type="submit" disabled={savingNotes}>
                {savingNotes ? "Saving notes..." : "Save internal notes"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border-soft bg-white">
          <CardHeader>
            <CardTitle className="font-heading text-lg font-bold text-navy">
              Organisation Contacts
            </CardTitle>
            <CardDescription>
              Primary decision-makers and accounting/grants points of contact.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {contacts.length === 0 ? (
              <p className="text-sm text-muted-ink">No contacts recorded yet.</p>
            ) : (
              <ul className="divide-y divide-border-soft rounded-xl border border-border-soft">
                {contacts.map((c) => (
                  <li
                    key={c.id}
                    className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-navy">{c.full_name}</p>
                        {c.is_primary && <Badge variant="blue">Primary</Badge>}
                      </div>
                      <p className="truncate text-xs text-muted-ink">
                        {c.title ? `${c.title} • ` : ""}
                        {c.email}
                        {c.phone ? ` • ${c.phone}` : ""}
                      </p>
                    </div>
                    {isAdmin && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleDeleteContact(c.id)}
                        className="w-fit text-red-700 hover:bg-red-50 hover:text-red-800"
                      >
                        Remove
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {isAdmin && (
              <form
                onSubmit={handleAddContact}
                className="space-y-3 border-t border-border-soft pt-4"
              >
                <p className="text-sm font-semibold text-navy">Add contact</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField id="contact-full-name" label="Full name" required>
                    <Input
                      id="contact-full-name"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                    />
                  </FormField>
                  <FormField id="contact-email" label="Email" required>
                    <Input
                      id="contact-email"
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                    />
                  </FormField>
                  <FormField id="contact-title" label="Title">
                    <Input
                      id="contact-title"
                      value={contactTitle}
                      onChange={(e) => setContactTitle(e.target.value)}
                    />
                  </FormField>
                  <FormField id="contact-phone" label="Phone">
                    <Input
                      id="contact-phone"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                    />
                  </FormField>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-navy">
                  <input
                    type="checkbox"
                    checked={contactIsPrimary}
                    onChange={(e) => setContactIsPrimary(e.target.checked)}
                  />
                  Mark as primary contact
                </label>
                <Button type="submit" size="sm" disabled={addingContact}>
                  {addingContact ? "Adding..." : "Add contact"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {isAdmin && (
          <Card className="border-border-soft bg-white">
            <CardHeader>
              <CardTitle className="font-heading text-lg font-bold text-navy">
                Client Portal Access &amp; Team Assignments
              </CardTitle>
              <CardDescription>
                Invite nonprofit client members and assign Tolione GS staff or contractors to this organisation.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-navy">
                  Active Client Memberships ({memberships.length})
                </h3>
                {memberships.length > 0 && (
                  <ul className="divide-y divide-border-soft rounded-xl border border-border-soft text-sm">
                    {memberships.map((m) => (
                      <li key={m.id} className="flex items-center justify-between px-3.5 py-2.5">
                        <div>
                          <p className="font-medium text-navy">{m.profile_name}</p>
                          <p className="text-xs text-muted-ink">{m.profile_email}</p>
                        </div>
                        <Badge variant="mist">{m.membership_role}</Badge>
                      </li>
                    ))}
                  </ul>
                )}

                <form onSubmit={handleInviteMember} className="space-y-3 rounded-xl bg-mist/50 p-3.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-navy">
                    Invite Client Member
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField id="invite-member-name" label="Full name" required>
                      <Input
                        id="invite-member-name"
                        required
                        value={memberName}
                        onChange={(e) => setMemberName(e.target.value)}
                      />
                    </FormField>
                    <FormField id="invite-member-email" label="Work email" required>
                      <Input
                        id="invite-member-email"
                        type="email"
                        required
                        value={memberEmail}
                        onChange={(e) => setMemberEmail(e.target.value)}
                      />
                    </FormField>
                  </div>
                  <FormField id="invite-member-tz" label="Time zone">
                    <Input
                      id="invite-member-tz"
                      value={memberTimezone}
                      onChange={(e) => setMemberTimezone(e.target.value)}
                    />
                  </FormField>
                  <Button type="submit" size="sm" disabled={invitingMember}>
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    {invitingMember ? "Sending invite..." : "Invite to client portal"}
                  </Button>
                </form>
              </div>

              <div className="space-y-3 border-t border-border-soft pt-4">
                <h3 className="text-sm font-semibold text-navy">
                  Assigned Staff &amp; Contractors ({assignments.length})
                </h3>
                {assignments.length > 0 && (
                  <ul className="divide-y divide-border-soft rounded-xl border border-border-soft text-sm">
                    {assignments.map((a) => (
                      <li
                        key={a.id}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-navy">{a.profile_name}</p>
                          <p className="truncate text-xs text-muted-ink">
                            {a.assignment_role} • {a.profile_email}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleRemoveAssignment(a.id)}
                          className="text-red-700 hover:bg-red-50 hover:text-red-800"
                        >
                          Unassign
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}

                {teamOptions.length === 0 ? (
                  <p className="text-xs text-muted-ink">
                    Invite staff or contractors first to assign them to this client.
                  </p>
                ) : (
                  <form onSubmit={handleAddAssignment} className="grid gap-3 sm:grid-cols-3">
                    <Select
                      aria-label="Select team member to assign"
                      value={assignProfileId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setAssignProfileId(nextId);
                        const match = teamOptions.find((t) => t.id === nextId);
                        if (match) setAssignRole(match.role);
                      }}
                      className="sm:col-span-2"
                    >
                      {teamOptions.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.full_name} ({opt.role})
                        </option>
                      ))}
                    </Select>
                    <Select
                      aria-label="Assignment role"
                      value={assignRole}
                      onChange={(e) => setAssignRole(e.target.value as AssignmentRole)}
                    >
                      {ASSIGNMENT_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </Select>
                    <Button type="submit" size="sm" disabled={assigning} className="sm:col-span-3 w-fit">
                      {assigning ? "Assigning..." : "Assign to client"}
                    </Button>
                  </form>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
