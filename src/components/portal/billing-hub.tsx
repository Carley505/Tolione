"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  Plus,
  Printer,
  Receipt,
  Trash2,
  Wallet,
} from "lucide-react";
import { FormField } from "@/components/forms/form-field";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { PortalRole } from "@/lib/auth/session-rules";
import {
  SUPPORTED_CURRENCIES,
  formatDateInTimezone,
  formatMinorInputValue,
  formatMoneyMinor,
  parseMajorToMinor,
  type CurrencyCode,
} from "@/lib/formatters";
import type {
  AdminContractorPayoutSummary,
  PortalInvoiceRow,
  PortalPayoutRow,
} from "@/lib/portal/phase5-queries";
import {
  calculateInvoiceTotals,
  calculatePayoutAmountMinor,
  formatHundredths,
  formatMinutesAsHours,
  parseDecimalToHundredths,
  sumAmountsByCurrency,
  type InvoiceStatus,
  type PayoutStatus,
} from "@/lib/validations/portal-phase5";

interface BillingHubProps {
  role: PortalRole;
  viewerTimezone: string;
  organisations: Array<{ id: string; name: string }>;
  invoices: PortalInvoiceRow[];
  payouts: PortalPayoutRow[];
  contractorsForPayouts: AdminContractorPayoutSummary[];
}

const INV_STATUS_STYLES: Record<InvoiceStatus, string> = {
  draft: "border-slate-300 bg-slate-100 text-slate-900",
  sent: "border-blue/30 bg-blue/10 text-blue-strong",
  paid: "border-emerald-300 bg-emerald-50 text-emerald-900",
  overdue: "border-rose-300 bg-rose-50 text-rose-900",
  void: "border-slate-300 bg-slate-100 text-slate-700",
};

const PAYOUT_STATUS_STYLES: Record<PayoutStatus, string> = {
  pending: "border-slate-300 bg-slate-100 text-slate-900",
  approved: "border-blue/30 bg-blue/10 text-blue-strong",
  paid: "border-emerald-300 bg-emerald-50 text-emerald-900",
  cancelled: "border-rose-300 bg-rose-50 text-rose-900",
};

interface DraftLineItem {
  key: string;
  description: string;
  quantity: string;
  unitAmount: string;
}

function computePreviewInvoiceTotal(lineItems: DraftLineItem[]): number | null {
  try {
    const parsedItems = lineItems.map((li) => ({
      description: li.description || "Item",
      quantityHundredths: parseDecimalToHundredths(li.quantity) ?? 0,
      unitAmountMinor: parseMajorToMinor(li.unitAmount) ?? 0,
    }));
    if (parsedItems.some((p) => p.quantityHundredths <= 0)) return null;
    return calculateInvoiceTotals(parsedItems).totalMinor;
  } catch {
    return null;
  }
}

function computeEstimatedPayoutMinor(
  selectedContractor: AdminContractorPayoutSummary | undefined,
  selectedMinutes: number,
  payoutCurrency: CurrencyCode
): number | null {
  if (
    !selectedContractor ||
    selectedContractor.hourly_rate_minor === null ||
    selectedContractor.currency_code !== payoutCurrency ||
    selectedMinutes <= 0
  ) {
    return null;
  }
  return calculatePayoutAmountMinor(
    selectedMinutes,
    selectedContractor.hourly_rate_minor
  );
}

export function BillingHub({
  role,
  viewerTimezone,
  organisations,
  invoices,
  payouts,
  contractorsForPayouts,
}: BillingHubProps) {
  const router = useRouter();
  const isAdmin = role === "admin";
  const [activeTab, setActiveTab] = React.useState<"invoices" | "payouts">(
    "invoices"
  );
  const [showCreateInvoice, setShowCreateInvoice] = React.useState(false);
  const [showCreatePayout, setShowCreatePayout] = React.useState(false);

  // Invoice create form state
  const [invOrgId, setInvOrgId] = React.useState(organisations[0]?.id ?? "");
  const [invNumber, setInvNumber] = React.useState(
    () => `INV-${new Date().getUTCFullYear()}-${String(invoices.length + 101)}`
  );
  const [invCurrency, setInvCurrency] = React.useState<CurrencyCode>("USD");
  const [invDueDate, setInvDueDate] = React.useState("");
  const [invNotes, setInvNotes] = React.useState("");
  const [lineItems, setLineItems] = React.useState<DraftLineItem[]>([
    {
      key: "line-1",
      description: "Monthly bookkeeping & restricted fund close",
      quantity: "1.00",
      unitAmount: "1500.00",
    },
  ]);

  const [paymentRefDraft, setPaymentRefDraft] = React.useState<
    Record<string, string>
  >({});

  // Payout create form state (admin only)
  const [selectedContractorId, setSelectedContractorId] = React.useState(
    contractorsForPayouts[0]?.contractor_profile_id ?? ""
  );
  const [deselectedEntryIds, setDeselectedEntryIds] = React.useState<string[]>([]);
  const [payoutCurrency, setPayoutCurrency] = React.useState<CurrencyCode>(
    contractorsForPayouts[0]?.currency_code ?? "USD"
  );
  const [payoutAmountInput, setPayoutAmountInput] = React.useState("");
  const [periodStart, setPeriodStart] = React.useState("");
  const [periodEnd, setPeriodEnd] = React.useState("");
  const [payoutReferenceNote, setPayoutReferenceNote] = React.useState("");
  const [payoutStatusDraft, setPayoutStatusDraft] = React.useState<
    "pending" | "approved" | "paid"
  >("pending");
  const [payoutRefUpdates, setPayoutRefUpdates] = React.useState<
    Record<string, string>
  >({});

  const [busy, setBusy] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const unpaidTotals = sumAmountsByCurrency(
    invoices
      .filter((i) => i.status === "sent" || i.status === "overdue")
      .map((i) => ({ currency_code: i.currency_code, amount_minor: i.total_minor }))
  );

  const selectedContractor = contractorsForPayouts.find(
    (c) => c.contractor_profile_id === selectedContractorId
  );

  const selectedEntryIds = selectedContractor
    ? selectedContractor.unlinkedApprovedEntries
        .filter((e) => !deselectedEntryIds.includes(e.id))
        .map((e) => e.id)
    : [];

  const selectedMinutes = selectedContractor
    ? selectedContractor.unlinkedApprovedEntries
        .filter((e) => !deselectedEntryIds.includes(e.id))
        .reduce((acc, e) => acc + e.duration_minutes, 0)
    : 0;

  const estimatedPayoutMinor = computeEstimatedPayoutMinor(
    selectedContractor,
    selectedMinutes,
    payoutCurrency
  );

  const previewInvoiceTotal = computePreviewInvoiceTotal(lineItems);

  async function handleCreateInvoice(sendImmediately: boolean) {
    setErrorMessage(null);
    setStatusMessage(null);

    const parsedItems = [];
    for (const li of lineItems) {
      const qty = parseDecimalToHundredths(li.quantity);
      const unit = parseMajorToMinor(li.unitAmount);
      if (!li.description.trim() || qty === null || unit === null) {
        setErrorMessage(
          "Every invoice line item needs a description, positive quantity, and valid price."
        );
        return;
      }
      parsedItems.push({
        description: li.description.trim(),
        quantityHundredths: qty,
        unitAmountMinor: unit,
      });
    }

    setBusy(true);
    try {
      const response = await fetch("/api/portal/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organisationId: invOrgId,
          invoiceNumber: invNumber.trim(),
          currencyCode: invCurrency,
          status: sendImmediately ? "sent" : "draft",
          dueAt: invDueDate ? `${invDueDate}T23:59:59.000Z` : null,
          notes: invNotes.trim(),
          items: parsedItems,
        }),
      });
      const json = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(json.error ?? "Failed creating invoice.");
        return;
      }
      setShowCreateInvoice(false);
      setInvNumber(`INV-${new Date().getUTCFullYear()}-${invoices.length + 102}`);
      setInvNotes("");
      setStatusMessage(
        sendImmediately
          ? "Invoice created and sent to client portal."
          : "Draft invoice saved."
      );
      router.refresh();
    } catch {
      setErrorMessage("Network error creating invoice.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePatchInvoice(
    invoiceId: string,
    payload: Record<string, unknown>,
    notice: string
  ) {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch(`/api/portal/invoices/${invoiceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(json.error ?? "Failed updating invoice.");
        return;
      }
      setStatusMessage(notice);
      router.refresh();
    } catch {
      setErrorMessage("Network error updating invoice.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreatePayout(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    let explicitMinor: number | undefined;
    if (payoutAmountInput.trim()) {
      const parsed = parseMajorToMinor(payoutAmountInput);
      if (parsed === null) {
        setErrorMessage("Enter a valid payout amount (e.g. 600.00).");
        return;
      }
      explicitMinor = parsed;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/portal/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contractorProfileId: selectedContractorId,
          currencyCode: payoutCurrency,
          amountMinor: explicitMinor,
          periodStart: periodStart || null,
          periodEnd: periodEnd || null,
          status: payoutStatusDraft,
          referenceNote: payoutReferenceNote.trim(),
          timeEntryIds: selectedEntryIds,
        }),
      });
      const json = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(json.error ?? "Failed creating contractor payout.");
        return;
      }
      setPayoutAmountInput("");
      setPayoutReferenceNote("");
      setShowCreatePayout(false);
      setStatusMessage("Contractor payout recorded.");
      router.refresh();
    } catch {
      setErrorMessage("Network error recording payout.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePatchPayout(
    payoutId: string,
    payload: Record<string, unknown>,
    notice: string
  ) {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch(`/api/portal/payouts/${payoutId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(json.error ?? "Failed updating payout.");
        return;
      }
      setStatusMessage(notice);
      router.refresh();
    } catch {
      setErrorMessage("Network error updating payout.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            {isAdmin ? "Billing, Invoices & Contractor Payouts" : "Client Invoices & Statements"}
          </h1>
          <p className="mt-1 text-sm text-muted-ink">
            {isAdmin
              ? "Issue USD, CAD, and KES client invoices, record external payment receipts, and calculate contractor payouts from approved hours. Zero card or bank numbers are stored in v1."
              : "Review your organisation's issued invoices, download CSV breakdowns, or print official invoice statements."}
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-border-soft bg-white p-1">
              <Button
                type="button"
                size="sm"
                variant={activeTab === "invoices" ? "primary" : "ghost"}
                onClick={() => setActiveTab("invoices")}
              >
                <Receipt className="h-4 w-4" aria-hidden="true" />
                Client Invoices ({invoices.length})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={activeTab === "payouts" ? "primary" : "ghost"}
                onClick={() => setActiveTab("payouts")}
              >
                <Wallet className="h-4 w-4" aria-hidden="true" />
                Contractor Payouts ({payouts.length})
              </Button>
            </div>
          </div>
        )}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {errorMessage}
        </div>
      )}
      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          {statusMessage}
        </div>
      )}

      {/* Multi-currency Unpaid Balance Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        {SUPPORTED_CURRENCIES.map((code) => (
          <Card key={code} className="border-border-soft bg-white">
            <CardHeader className="pb-2">
              <CardDescription>Outstanding Balance ({code})</CardDescription>
              <CardTitle className="text-2xl">
                {formatMoneyMinor(unpaidTotals[code], code)}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      {activeTab === "invoices" && (
        <div className="space-y-6">
          {isAdmin && organisations.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-ink">
                Note: Record payment confirmation IDs only (check #, wire ref, or M-Pesa receipt). Never store bank accounts or card numbers.
              </p>
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => setShowCreateInvoice((prev) => !prev)}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New Invoice
              </Button>
            </div>
          )}

          {showCreateInvoice && isAdmin && (
            <Card className="border-blue/30 bg-white">
              <CardHeader>
                <CardTitle className="text-lg">Create Client Invoice</CardTitle>
                <CardDescription>
                  Server computes exact integer minor-unit totals across USD, CAD, or KES.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-4">
                  <FormField id="inv-org" label="Client Organisation" required>
                    <Select
                      id="inv-org"
                      value={invOrgId}
                      onChange={(e) => setInvOrgId(e.target.value)}
                    >
                      {organisations.map((org) => (
                        <option key={org.id} value={org.id}>
                          {org.name}
                        </option>
                      ))}
                    </Select>
                  </FormField>

                  <FormField id="inv-number" label="Invoice Number" required>
                    <Input
                      id="inv-number"
                      value={invNumber}
                      onChange={(e) => setInvNumber(e.target.value)}
                      required
                    />
                  </FormField>

                  <FormField id="inv-currency" label="Currency" required>
                    <Select
                      id="inv-currency"
                      value={invCurrency}
                      onChange={(e) => setInvCurrency(e.target.value as CurrencyCode)}
                    >
                      {SUPPORTED_CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </FormField>

                  <FormField id="inv-due" label="Due Date">
                    <Input
                      id="inv-due"
                      type="date"
                      value={invDueDate}
                      onChange={(e) => setInvDueDate(e.target.value)}
                    />
                  </FormField>
                </div>

                <div className="space-y-3 rounded-xl border border-border-soft bg-mist/40 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-navy">Line Items</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setLineItems((prev) => [
                          ...prev,
                          {
                            key: `line-${Date.now()}`,
                            description: "",
                            quantity: "1.00",
                            unitAmount: "0.00",
                          },
                        ])
                      }
                    >
                      Add Line
                    </Button>
                  </div>

                  {lineItems.map((li, idx) => (
                    <div
                      key={li.key}
                      className="grid gap-2 sm:grid-cols-12 sm:items-end"
                    >
                      <div className="sm:col-span-6">
                        <FormField id={`li-desc-${li.key}`} label={`Description #${idx + 1}`}>
                          <Input
                            id={`li-desc-${li.key}`}
                            value={li.description}
                            onChange={(e) =>
                              setLineItems((prev) =>
                                prev.map((row) =>
                                  row.key === li.key
                                    ? { ...row, description: e.target.value }
                                    : row
                                )
                              )
                            }
                            placeholder="Service or milestone description"
                          />
                        </FormField>
                      </div>
                      <div className="sm:col-span-2">
                        <FormField id={`li-qty-${li.key}`} label="Qty / Hrs">
                          <Input
                            id={`li-qty-${li.key}`}
                            value={li.quantity}
                            onChange={(e) =>
                              setLineItems((prev) =>
                                prev.map((row) =>
                                  row.key === li.key
                                    ? { ...row, quantity: e.target.value }
                                    : row
                                )
                              )
                            }
                          />
                        </FormField>
                      </div>
                      <div className="sm:col-span-3">
                        <FormField id={`li-unit-${li.key}`} label={`Unit (${invCurrency})`}>
                          <Input
                            id={`li-unit-${li.key}`}
                            value={li.unitAmount}
                            onChange={(e) =>
                              setLineItems((prev) =>
                                prev.map((row) =>
                                  row.key === li.key
                                    ? { ...row, unitAmount: e.target.value }
                                    : row
                                )
                              )
                            }
                          />
                        </FormField>
                      </div>
                      <div className="sm:col-span-1">
                        {lineItems.length > 1 && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label="Remove line item"
                            onClick={() =>
                              setLineItems((prev) =>
                                prev.filter((row) => row.key !== li.key)
                              )
                            }
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}

                  <p className="text-right text-sm font-bold text-navy">
                    Estimated Total:{" "}
                    {previewInvoiceTotal !== null
                      ? formatMoneyMinor(previewInvoiceTotal, invCurrency)
                      : "Enter valid quantities & unit prices"}
                  </p>
                </div>

                <FormField id="inv-notes" label="Invoice Notes / Remittance Instructions">
                  <Textarea
                    id="inv-notes"
                    rows={2}
                    value={invNotes}
                    onChange={(e) => setInvNotes(e.target.value)}
                    placeholder="Payment terms (e.g. Net 15 via EFT/wire or M-Pesa paybill confirmation)..."
                  />
                </FormField>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => void handleCreateInvoice(false)}
                  >
                    Save as Draft
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    disabled={busy}
                    onClick={() => void handleCreateInvoice(true)}
                  >
                    Save &amp; Send to Client
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {invoices.length === 0 ? (
            <Card className="border-border-soft bg-white">
              <CardContent className="py-10 text-center text-sm text-muted-ink">
                {isAdmin
                  ? "No client invoices have been created yet."
                  : "No issued invoices are available for your organisation yet."}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {invoices.map((inv) => (
                <Card key={inv.id} className="border-border-soft bg-white">
                  <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className={INV_STATUS_STYLES[inv.status]}>{inv.status}</Badge>
                        <Badge variant="mist">{inv.currency_code}</Badge>
                        <span className="font-heading text-lg font-bold text-navy">
                          {inv.invoice_number}
                        </span>
                      </div>
                      <CardDescription>
                        {inv.organisation_name} • Total:{" "}
                        <strong className="text-navy">
                          {formatMoneyMinor(inv.total_minor, inv.currency_code)}
                        </strong>{" "}
                        {inv.due_at
                          ? `• Due ${formatDateInTimezone(inv.due_at, viewerTimezone)}`
                          : ""}
                        {inv.paid_at
                          ? ` • Paid ${formatDateInTimezone(inv.paid_at, viewerTimezone)}`
                          : ""}
                      </CardDescription>
                      {inv.payment_reference && (
                        <p className="text-xs font-medium text-emerald-900">
                          Receipt Ref: {inv.payment_reference}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`/api/portal/invoices/${inv.id}/export`}
                        className={buttonVariants({ variant: "secondary", size: "sm" })}
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        CSV
                      </a>
                      <Link
                        href={`/portal/billing/invoices/${inv.id}`}
                        prefetch={false}
                        className={buttonVariants({ variant: "secondary", size: "sm" })}
                      >
                        <Printer className="h-4 w-4" aria-hidden="true" />
                        Statement / Print
                      </Link>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    {inv.items.length > 0 && (
                      <ul className="divide-y divide-border-soft rounded-lg border border-border-soft bg-mist/30 px-3 text-xs">
                        {inv.items.map((item) => (
                          <li
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2"
                          >
                            <span className="font-medium text-ink">
                              {item.description} ({formatHundredths(item.quantity_hundredths)} ×{" "}
                              {formatMoneyMinor(item.unit_amount_minor, inv.currency_code)})
                            </span>
                            <span className="font-semibold text-navy">
                              {formatMoneyMinor(item.line_total_minor, inv.currency_code)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {isAdmin && (
                      <div className="flex flex-wrap items-center gap-2 border-t border-border-soft pt-3">
                        {inv.status === "draft" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={busy}
                            onClick={() =>
                              void handlePatchInvoice(
                                inv.id,
                                { status: "sent" },
                                `Invoice ${inv.invoice_number} sent to client portal.`
                              )
                            }
                          >
                            Send Invoice
                          </Button>
                        )}
                        {(inv.status === "sent" || inv.status === "overdue") && (
                          <>
                            <Input
                              aria-label={`Payment confirmation reference for ${inv.invoice_number}`}
                              value={paymentRefDraft[inv.id] ?? ""}
                              onChange={(e) =>
                                setPaymentRefDraft((prev) => ({
                                  ...prev,
                                  [inv.id]: e.target.value,
                                }))
                              }
                              placeholder="Offline receipt code (e.g. EFT-9921)"
                              className="w-56"
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              disabled={busy}
                              onClick={() =>
                                void handlePatchInvoice(
                                  inv.id,
                                  {
                                    status: "paid",
                                    paymentReference: paymentRefDraft[inv.id] ?? "",
                                  },
                                  `Invoice ${inv.invoice_number} marked as paid.`
                                )
                              }
                            >
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              Mark Paid
                            </Button>
                            {inv.status === "sent" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                disabled={busy}
                                onClick={() =>
                                  void handlePatchInvoice(
                                    inv.id,
                                    { status: "overdue" },
                                    `Invoice ${inv.invoice_number} marked overdue.`
                                  )
                                }
                              >
                                Mark Overdue
                              </Button>
                            )}
                          </>
                        )}
                        {inv.status !== "paid" && inv.status !== "void" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() =>
                              void handlePatchInvoice(
                                inv.id,
                                { status: "void" },
                                `Invoice ${inv.invoice_number} voided.`
                              )
                            }
                          >
                            Void
                          </Button>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "payouts" && isAdmin && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-ink">
              Calculate contractor payouts from unlinked approved hours using Admin-only hourly rates, or enter a fixed retainer amount.
            </p>
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => setShowCreatePayout((prev) => !prev)}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Record Contractor Payout
            </Button>
          </div>

          {showCreatePayout && (
            <Card className="border-blue/30 bg-white">
              <CardHeader>
                <CardTitle className="text-lg">Generate Contractor Payout</CardTitle>
                <CardDescription>
                  Selected approved time entries are locked to this payout to prevent accidental double payment.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {contractorsForPayouts.length === 0 ? (
                  <p className="text-sm text-muted-ink">No active contractors found.</p>
                ) : (
                  <form
                    onSubmit={(e) => void handleCreatePayout(e)}
                    className="space-y-4"
                  >
                    <div className="grid gap-4 sm:grid-cols-3">
                      <FormField id="pay-contractor" label="Contractor" required>
                        <Select
                          id="pay-contractor"
                          value={selectedContractorId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setSelectedContractorId(nextId);
                            setDeselectedEntryIds([]);
                            const matched = contractorsForPayouts.find(
                              (c) => c.contractor_profile_id === nextId
                            );
                            if (matched?.currency_code) {
                              setPayoutCurrency(matched.currency_code);
                            }
                          }}
                        >
                          {contractorsForPayouts.map((c) => (
                            <option
                              key={c.contractor_profile_id}
                              value={c.contractor_profile_id}
                            >
                              {c.full_name} (
                              {c.hourly_rate_minor !== null && c.currency_code
                                ? `${formatMoneyMinor(c.hourly_rate_minor, c.currency_code)}/hr`
                                : "No hourly rate set"}
                              )
                            </option>
                          ))}
                        </Select>
                      </FormField>

                      <FormField id="pay-currency" label="Currency" required>
                        <Select
                          id="pay-currency"
                          value={payoutCurrency}
                          onChange={(e) =>
                            setPayoutCurrency(e.target.value as CurrencyCode)
                          }
                        >
                          {SUPPORTED_CURRENCIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </Select>
                      </FormField>

                      <FormField
                        id="pay-amount"
                        label="Payout Amount (Optional Override)"
                        hint={
                          estimatedPayoutMinor !== null
                            ? `Auto-estimated: ${formatMoneyMinor(estimatedPayoutMinor, payoutCurrency)} (${formatMinutesAsHours(selectedMinutes)} hrs)`
                            : "Enter explicit amount if hourly rate is unset"
                        }
                      >
                        <Input
                          id="pay-amount"
                          value={payoutAmountInput}
                          onChange={(e) => setPayoutAmountInput(e.target.value)}
                          placeholder={
                            estimatedPayoutMinor !== null
                              ? formatMinorInputValue(estimatedPayoutMinor)
                              : "e.g. 500.00"
                          }
                        />
                      </FormField>

                      <FormField id="pay-start" label="Period Start">
                        <Input
                          id="pay-start"
                          type="date"
                          value={periodStart}
                          onChange={(e) => setPeriodStart(e.target.value)}
                        />
                      </FormField>

                      <FormField id="pay-end" label="Period End">
                        <Input
                          id="pay-end"
                          type="date"
                          value={periodEnd}
                          onChange={(e) => setPeriodEnd(e.target.value)}
                        />
                      </FormField>

                      <FormField id="pay-status" label="Initial Status">
                        <Select
                          id="pay-status"
                          value={payoutStatusDraft}
                          onChange={(e) =>
                            setPayoutStatusDraft(
                              e.target.value as "pending" | "approved" | "paid"
                            )
                          }
                        >
                          <option value="pending">Pending</option>
                          <option value="approved">Approved</option>
                          <option value="paid">Paid</option>
                        </Select>
                      </FormField>
                    </div>

                    {selectedContractor &&
                      selectedContractor.unlinkedApprovedEntries.length > 0 && (
                        <div className="space-y-2 rounded-xl border border-border-soft bg-mist/40 p-4">
                          <p className="text-xs font-semibold uppercase tracking-wide text-navy">
                            Approved Unpaid Time Entries ({selectedMinutes} mins total selected)
                          </p>
                          <ul className="space-y-1.5 text-xs">
                            {selectedContractor.unlinkedApprovedEntries.map((entry) => {
                              const checked = selectedEntryIds.includes(entry.id);
                              return (
                                <li key={entry.id} className="flex items-center gap-2">
                                  <input
                                    id={`pe-${entry.id}`}
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setDeselectedEntryIds((prev) =>
                                        checked
                                          ? [...prev, entry.id]
                                          : prev.filter((id) => id !== entry.id)
                                      )
                                    }
                                    className="h-4 w-4 rounded border-border-soft text-blue-strong"
                                  />
                                  <label htmlFor={`pe-${entry.id}`} className="text-ink">
                                    {entry.work_date} • {entry.organisation_name} •{" "}
                                    {formatMinutesAsHours(entry.duration_minutes)} hrs (
                                    {entry.duration_minutes}m)
                                  </label>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}

                    <FormField
                      id="pay-ref"
                      label="Offline Remittance Reference Note (No Card/Bank Numbers)"
                    >
                      <Input
                        id="pay-ref"
                        value={payoutReferenceNote}
                        onChange={(e) => setPayoutReferenceNote(e.target.value)}
                        placeholder="e.g. M-Pesa receipt / wire transfer ref ID"
                      />
                    </FormField>

                    <Button type="submit" variant="primary" disabled={busy}>
                      Save Payout Schedule
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          )}

          {payouts.length === 0 ? (
            <Card className="border-border-soft bg-white">
              <CardContent className="py-10 text-center text-sm text-muted-ink">
                No contractor payouts recorded yet.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {payouts.map((payout) => (
                <Card key={payout.id} className="border-border-soft bg-white">
                  <CardContent className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className={PAYOUT_STATUS_STYLES[payout.status]}>
                          {payout.status}
                        </Badge>
                        <span className="font-heading text-lg font-bold text-navy">
                          {payout.contractor_name} —{" "}
                          {formatMoneyMinor(payout.amount_minor, payout.currency_code)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-ink">
                        Period:{" "}
                        {payout.period_start && payout.period_end
                          ? `${payout.period_start} to ${payout.period_end}`
                          : "Direct schedule"}
                        {payout.paid_at
                          ? ` • Paid ${formatDateInTimezone(payout.paid_at, viewerTimezone)}`
                          : ""}
                      </p>
                      {payout.reference_note && (
                        <p className="text-xs text-ink">Ref: {payout.reference_note}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {payout.status === "pending" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={() =>
                            void handlePatchPayout(
                              payout.id,
                              { status: "approved" },
                              "Payout marked approved."
                            )
                          }
                        >
                          Approve
                        </Button>
                      )}
                      {(payout.status === "pending" || payout.status === "approved") && (
                        <>
                          <Input
                            aria-label={`Receipt ref for ${payout.contractor_name}`}
                            value={payoutRefUpdates[payout.id] ?? ""}
                            onChange={(e) =>
                              setPayoutRefUpdates((prev) => ({
                                ...prev,
                                [payout.id]: e.target.value,
                              }))
                            }
                            placeholder="Confirmation code"
                            className="w-40"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={busy}
                            onClick={() =>
                              void handlePatchPayout(
                                payout.id,
                                {
                                  status: "paid",
                                  referenceNote: payoutRefUpdates[payout.id] ?? payout.reference_note,
                                },
                                "Payout marked paid."
                              )
                            }
                          >
                            Mark Paid
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() =>
                              void handlePatchPayout(
                                payout.id,
                                { status: "cancelled" },
                                "Payout cancelled and linked hours released."
                              )
                            }
                          >
                            Cancel
                          </Button>
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
