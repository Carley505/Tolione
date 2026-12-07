import type { SupabaseClient } from "@supabase/supabase-js";
import { formatMoneyMinor } from "@/lib/formatters";
import { writeAuditEntry } from "@/lib/portal/audit";
import { emitPortalNotification } from "@/lib/portal/notifications";
import { PortalActionError } from "@/lib/portal/phase3-errors";
import type { PortalActor } from "@/lib/portal/phase3-leads";
import { sanitizeCsvCell } from "@/lib/portal/phase4-governance";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import {
  calculateInvoiceTotals,
  calculatePayoutAmountMinor,
  formatHundredths,
  type CreateInvoiceInput,
  type CreatePayoutInput,
  type UpdateInvoiceInput,
  type UpdatePayoutInput,
} from "@/lib/validations/portal-phase5";

async function notifyClientMembersForInvoice(params: {
  organisationId: string;
  invoiceId: string;
  title: string;
  origin: string;
}) {
  try {
    const serviceClient = getSupabaseServiceClient();
    const { data: memberships } = await serviceClient
      .from("memberships")
      .select("profile_id")
      .eq("organisation_id", params.organisationId)
      .eq("is_active", true)
      .is("deleted_at", null);

    for (const row of memberships ?? []) {
      await emitPortalNotification({
        recipientId: String(row.profile_id),
        type: "invoice_ready",
        title: params.title,
        targetPath: `/portal/billing/invoices/${params.invoiceId}`,
        origin: params.origin,
        sendEmail: true,
      });
    }
  } catch (err) {
    console.error(
      "Invoice notification skipped:",
      err instanceof Error ? err.message : "Unknown error"
    );
  }
}

export async function createInvoiceRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  input: CreateInvoiceInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, input, origin, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "Only administrators can create client invoices.",
      403
    );
  }

  let dueIso: string | null = null;
  if (input.dueAt && input.dueAt.trim()) {
    const d = new Date(input.dueAt);
    if (Number.isNaN(d.getTime())) {
      throw new PortalActionError("Enter a valid invoice due date.", 400);
    }
    dueIso = d.toISOString();
  }

  const { data: org } = await supabase
    .from("organisations")
    .select("id")
    .eq("id", input.organisationId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!org) {
    throw new PortalActionError("Client organisation not found.", 404);
  }

  const totals = calculateInvoiceTotals(input.items);
  const nowIso = new Date().toISOString();

  const { data: invoice, error: invErr } = await supabase
    .from("invoices")
    .insert({
      organisation_id: input.organisationId,
      invoice_number: input.invoiceNumber,
      currency_code: input.currencyCode,
      subtotal_minor: totals.subtotalMinor,
      total_minor: totals.totalMinor,
      status: input.status,
      issued_at: input.status === "sent" ? nowIso : null,
      due_at: dueIso,
      notes: input.notes,
    })
    .select(
      "id, organisation_id, invoice_number, currency_code, subtotal_minor, total_minor, status, issued_at, due_at, paid_at, notes, payment_reference, created_at"
    )
    .single();

  if (invErr || !invoice) {
    if (invErr?.code === "23505") {
      throw new PortalActionError(
        `Invoice number "${input.invoiceNumber}" already exists.`,
        409
      );
    }
    throw new PortalActionError(
      `Failed creating invoice: ${invErr?.message ?? "Access denied"}`,
      400
    );
  }

  const itemRows = input.items.map((item, idx) => ({
    invoice_id: invoice.id,
    description: item.description,
    quantity_hundredths: item.quantityHundredths,
    unit_amount_minor: item.unitAmountMinor,
    line_total_minor: totals.lineTotalsMinor[idx]!,
  }));

  const { data: insertedItems, error: itemsErr } = await supabase
    .from("invoice_items")
    .insert(itemRows)
    .select(
      "id, invoice_id, description, quantity_hundredths, unit_amount_minor, line_total_minor"
    );

  if (itemsErr) {
    await supabase.from("invoices").delete().eq("id", invoice.id);
    throw new PortalActionError(
      `Failed saving invoice line items: ${itemsErr.message}`,
      400
    );
  }

  if (invoice.status === "sent") {
    await notifyClientMembersForInvoice({
      organisationId: input.organisationId,
      invoiceId: invoice.id,
      title: "A new invoice is ready in your Tolione GS Portal.",
      origin,
    });
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "invoice_created",
    entityType: "invoice",
    entityId: invoice.id,
    metadata: {
      organisationId: input.organisationId,
      invoiceNumber: invoice.invoice_number,
      currencyCode: invoice.currency_code,
      totalMinor: invoice.total_minor,
      status: invoice.status,
    },
    ipAddress,
  });

  return { invoice, items: insertedItems ?? [] };
}

export async function updateInvoiceRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  invoiceId: string;
  input: UpdateInvoiceInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, invoiceId, input, origin, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "Only administrators can update or void invoices.",
      403
    );
  }

  const { data: existing } = await supabase
    .from("invoices")
    .select(
      "id, organisation_id, invoice_number, status, issued_at, paid_at"
    )
    .eq("id", invoiceId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    throw new PortalActionError("Invoice not found.", 404);
  }

  const nowIso = new Date().toISOString();

  if (input.softDelete) {
    if (existing.status !== "draft" && existing.status !== "void") {
      throw new PortalActionError(
        "Only draft or void invoices may be archived; void issued invoices instead.",
        409
      );
    }
    await supabase
      .from("invoice_items")
      .update({ deleted_at: nowIso })
      .eq("invoice_id", invoiceId)
      .is("deleted_at", null);

    const { data: archived, error: archErr } = await supabase
      .from("invoices")
      .update({ deleted_at: nowIso })
      .eq("id", invoiceId)
      .select("id, deleted_at")
      .single();

    if (archErr) {
      throw new PortalActionError(`Failed archiving invoice: ${archErr.message}`, 400);
    }

    await writeAuditEntry({
      actorId: actor.id,
      actorRole: actor.role,
      action: "invoice_deleted",
      entityType: "invoice",
      entityId: invoiceId,
      metadata: { invoiceNumber: existing.invoice_number },
      ipAddress,
    });

    return archived;
  }

  const updates: Record<string, unknown> = {};
  if (input.currencyCode !== undefined) updates.currency_code = input.currencyCode;
  if (input.notes !== undefined) updates.notes = input.notes;
  if (input.paymentReference !== undefined)
    updates.payment_reference = input.paymentReference;
  if (input.dueAt !== undefined) {
    if (input.dueAt && input.dueAt.trim()) {
      const d = new Date(input.dueAt);
      if (Number.isNaN(d.getTime())) {
        throw new PortalActionError("Enter a valid invoice due date.", 400);
      }
      updates.due_at = d.toISOString();
    } else {
      updates.due_at = null;
    }
  }

  if (input.items) {
    if (existing.status === "paid" || existing.status === "void") {
      throw new PortalActionError(
        "Line items cannot be edited after an invoice is paid or void.",
        409
      );
    }
    const totals = calculateInvoiceTotals(input.items);
    updates.subtotal_minor = totals.subtotalMinor;
    updates.total_minor = totals.totalMinor;

    await supabase
      .from("invoice_items")
      .update({ deleted_at: nowIso })
      .eq("invoice_id", invoiceId)
      .is("deleted_at", null);

    const { error: itemInsertErr } = await supabase.from("invoice_items").insert(
      input.items.map((item, idx) => ({
        invoice_id: invoiceId,
        description: item.description,
        quantity_hundredths: item.quantityHundredths,
        unit_amount_minor: item.unitAmountMinor,
        line_total_minor: totals.lineTotalsMinor[idx]!,
      }))
    );

    if (itemInsertErr) {
      throw new PortalActionError(
        `Failed updating line items: ${itemInsertErr.message}`,
        400
      );
    }
  }

  if (input.status !== undefined) {
    updates.status = input.status;
    if (input.status === "sent" && !existing.issued_at) {
      updates.issued_at = nowIso;
    }
    if (input.status === "paid" && !existing.paid_at) {
      updates.paid_at = nowIso;
    }
  }

  if (Object.keys(updates).length === 0) {
    throw new PortalActionError("No invoice updates supplied.", 400);
  }

  const { data: updated, error: updErr } = await supabase
    .from("invoices")
    .update(updates)
    .eq("id", invoiceId)
    .is("deleted_at", null)
    .select(
      "id, organisation_id, invoice_number, currency_code, subtotal_minor, total_minor, status, issued_at, due_at, paid_at, notes, payment_reference, updated_at"
    )
    .maybeSingle();

  if (updErr || !updated) {
    throw new PortalActionError(
      `Failed updating invoice: ${updErr?.message ?? "Not found"}`,
      400
    );
  }

  if (
    input.status &&
    input.status !== existing.status &&
    (input.status === "sent" || input.status === "overdue")
  ) {
    await notifyClientMembersForInvoice({
      organisationId: String(existing.organisation_id),
      invoiceId,
      title:
        input.status === "sent"
          ? "An invoice has been issued in your Tolione GS Portal."
          : "An invoice in your Tolione GS Portal is past due.",
      origin,
    });
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action:
      input.status && input.status !== existing.status
        ? "invoice_status_changed"
        : "invoice_updated",
    entityType: "invoice",
    entityId: invoiceId,
    metadata: {
      invoiceNumber: existing.invoice_number,
      previousStatus: existing.status,
      nextStatus: updated.status,
      updatedKeys: Object.keys(updates),
    },
    ipAddress,
  });

  return updated;
}

export async function exportSingleInvoiceCsv(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  invoiceId: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, invoiceId, ipAddress } = params;
  if (actor.role !== "admin" && actor.role !== "client") {
    throw new PortalActionError(
      "Invoice exports are limited to administrators and client organisation members.",
      403
    );
  }

  const { data: invoice, error: invErr } = await supabase
    .from("invoices")
    .select(
      "id, organisation_id, invoice_number, currency_code, subtotal_minor, total_minor, status, issued_at, due_at, paid_at, notes, payment_reference"
    )
    .eq("id", invoiceId)
    .is("deleted_at", null)
    .maybeSingle();

  if (invErr) {
    throw new PortalActionError(`Failed reading invoice: ${invErr.message}`, 403);
  }
  if (!invoice) {
    throw new PortalActionError("Invoice not found or access denied.", 404);
  }

  const [{ data: org }, { data: items }] = await Promise.all([
    supabase
      .from("organisations")
      .select("name")
      .eq("id", invoice.organisation_id)
      .maybeSingle(),
    supabase
      .from("invoice_items")
      .select("description, quantity_hundredths, unit_amount_minor, line_total_minor")
      .eq("invoice_id", invoiceId)
      .is("deleted_at", null)
      .order("created_at", { ascending: true }),
  ]);

  const header = [
    "invoice_number",
    "organisation",
    "status",
    "currency",
    "issued_at_utc",
    "due_at_utc",
    "paid_at_utc",
    "payment_reference",
    "line_description",
    "quantity",
    "unit_amount",
    "line_total",
    "invoice_total",
  ];

  const rows =
    items && items.length > 0
      ? items
      : [
          {
            description: "Invoice Summary",
            quantity_hundredths: 100,
            unit_amount_minor: invoice.total_minor,
            line_total_minor: invoice.total_minor,
          },
        ];

  const lines = [
    header.map(sanitizeCsvCell).join(","),
    ...rows.map((item) =>
      [
        invoice.invoice_number,
        org?.name ?? "Client Organisation",
        invoice.status,
        invoice.currency_code,
        invoice.issued_at ?? "",
        invoice.due_at ?? "",
        invoice.paid_at ?? "",
        invoice.payment_reference ?? "",
        item.description,
        formatHundredths(Number(item.quantity_hundredths)),
        formatMoneyMinor(Number(item.unit_amount_minor), String(invoice.currency_code)),
        formatMoneyMinor(Number(item.line_total_minor), String(invoice.currency_code)),
        formatMoneyMinor(Number(invoice.total_minor), String(invoice.currency_code)),
      ]
        .map(sanitizeCsvCell)
        .join(",")
    ),
  ];

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "invoice_exported",
    entityType: "invoice",
    entityId: invoiceId,
    metadata: { invoiceNumber: invoice.invoice_number },
    ipAddress,
  });

  return {
    filename: `${String(invoice.invoice_number).replace(/[^A-Za-z0-9._-]/g, "-")}.csv`,
    csv: lines.join("\r\n"),
  };
}

export async function createPayoutRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  input: CreatePayoutInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, input, origin, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "Only administrators can record contractor payouts.",
      403
    );
  }

  const { data: contractor } = await supabase
    .from("contractors")
    .select("id, profile_id, status")
    .eq("profile_id", input.contractorProfileId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!contractor) {
    throw new PortalActionError("Contractor record not found.", 404);
  }

  let totalMinutes = 0;
  if (input.timeEntryIds.length > 0) {
    const { data: entries, error: entErr } = await supabase
      .from("time_entries")
      .select("id, contractor_profile_id, status, duration_minutes, payout_id")
      .in("id", input.timeEntryIds)
      .is("deleted_at", null);

    if (entErr) {
      throw new PortalActionError(`Failed validating time entries: ${entErr.message}`, 400);
    }

    if (!entries || entries.length !== input.timeEntryIds.length) {
      throw new PortalActionError(
        "One or more selected time entries could not be found.",
        404
      );
    }

    for (const row of entries) {
      if (String(row.contractor_profile_id) !== input.contractorProfileId) {
        throw new PortalActionError(
          "Selected time entries must belong to the chosen contractor.",
          400
        );
      }
      if (row.status !== "approved") {
        throw new PortalActionError(
          "Only approved time entries can be linked to a payout.",
          409
        );
      }
      if (row.payout_id) {
        throw new PortalActionError(
          "One or more selected time entries are already linked to an active payout.",
          409
        );
      }
      totalMinutes += Number(row.duration_minutes ?? 0);
    }
  }

  let resolvedAmountMinor = input.amountMinor;
  if (resolvedAmountMinor === undefined) {
    if (totalMinutes <= 0) {
      throw new PortalActionError(
        "Enter an explicit payout amount or select approved time entries.",
        400
      );
    }
    const { data: adminRec } = await supabase
      .from("contractor_admin_records")
      .select("hourly_rate_minor, currency_code")
      .eq("contractor_id", contractor.id)
      .is("deleted_at", null)
      .maybeSingle();

    if (
      !adminRec ||
      adminRec.hourly_rate_minor === null ||
      adminRec.currency_code !== input.currencyCode
    ) {
      throw new PortalActionError(
        `Contractor hourly rate in ${input.currencyCode} is not configured; enter an explicit payout amount instead.`,
        400
      );
    }
    resolvedAmountMinor = calculatePayoutAmountMinor(
      totalMinutes,
      Number(adminRec.hourly_rate_minor)
    );
  }

  const nowIso = new Date().toISOString();
  const { data: payout, error: payErr } = await supabase
    .from("payouts")
    .insert({
      contractor_profile_id: input.contractorProfileId,
      currency_code: input.currencyCode,
      amount_minor: resolvedAmountMinor,
      period_start: input.periodStart ?? null,
      period_end: input.periodEnd ?? null,
      status: input.status,
      paid_at: input.status === "paid" ? nowIso : null,
      reference_note: input.referenceNote,
    })
    .select(
      "id, contractor_profile_id, currency_code, amount_minor, period_start, period_end, status, paid_at, reference_note, created_at"
    )
    .single();

  if (payErr || !payout) {
    throw new PortalActionError(
      `Failed creating payout: ${payErr?.message ?? "Access denied"}`,
      400
    );
  }

  if (input.timeEntryIds.length > 0) {
    const { data: linkedRows, error: linkErr } = await supabase
      .from("time_entries")
      .update({ payout_id: payout.id })
      .in("id", input.timeEntryIds)
      .is("payout_id", null)
      .eq("status", "approved")
      .select("id");

    if (linkErr || !linkedRows || linkedRows.length !== input.timeEntryIds.length) {
      await supabase.from("time_entries").update({ payout_id: null }).eq("payout_id", payout.id);
      await supabase.from("payouts").delete().eq("id", payout.id);
      throw new PortalActionError(
        "Time entries changed while generating payout; please refresh and retry.",
        409
      );
    }
  }

  if (input.contractorProfileId !== actor.id) {
    await emitPortalNotification({
      recipientId: input.contractorProfileId,
      type: "payout_recorded",
      title:
        payout.status === "paid"
          ? "A payout has been marked paid in your Tolione GS Portal."
          : "A contractor payout schedule has been recorded for your account.",
      targetPath: `/portal/time#payouts`,
      origin,
      sendEmail: false,
    });
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: "payout_created",
    entityType: "payout",
    entityId: payout.id,
    metadata: {
      contractorProfileId: input.contractorProfileId,
      currencyCode: payout.currency_code,
      amountMinor: payout.amount_minor,
      linkedTimeEntriesCount: input.timeEntryIds.length,
    },
    ipAddress,
  });

  return payout;
}

export async function updatePayoutRecord(params: {
  supabase: SupabaseClient;
  actor: PortalActor;
  payoutId: string;
  input: UpdatePayoutInput;
  origin: string;
  ipAddress: string | null;
}) {
  const { supabase, actor, payoutId, input, origin, ipAddress } = params;
  if (actor.role !== "admin") {
    throw new PortalActionError(
      "Only administrators can update contractor payouts.",
      403
    );
  }

  const { data: existing } = await supabase
    .from("payouts")
    .select("id, contractor_profile_id, status, paid_at")
    .eq("id", payoutId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!existing) {
    throw new PortalActionError("Payout record not found.", 404);
  }

  const nowIso = new Date().toISOString();
  const updates: Record<string, unknown> = {};
  if (input.referenceNote !== undefined) updates.reference_note = input.referenceNote;
  if (input.status !== undefined) {
    updates.status = input.status;
    if (input.status === "paid" && !existing.paid_at) {
      updates.paid_at = nowIso;
    }
  }
  if (input.softDelete) updates.deleted_at = nowIso;

  if (Object.keys(updates).length === 0) {
    throw new PortalActionError("No payout updates supplied.", 400);
  }

  const { data: updated, error } = await supabase
    .from("payouts")
    .update(updates)
    .eq("id", payoutId)
    .is("deleted_at", null)
    .select(
      "id, contractor_profile_id, currency_code, amount_minor, period_start, period_end, status, paid_at, reference_note, updated_at, deleted_at"
    )
    .maybeSingle();

  if (error || !updated) {
    throw new PortalActionError(
      `Failed updating payout: ${error?.message ?? "Not found"}`,
      400
    );
  }

  // Free approved time entries automatically if payout is cancelled or soft-deleted
  if (input.status === "cancelled" || input.softDelete) {
    await supabase
      .from("time_entries")
      .update({ payout_id: null })
      .eq("payout_id", payoutId);
  }

  if (
    input.status === "paid" &&
    existing.status !== "paid" &&
    String(existing.contractor_profile_id) !== actor.id
  ) {
    await emitPortalNotification({
      recipientId: String(existing.contractor_profile_id),
      type: "payout_paid",
      title: "Your contractor payout has been marked as paid.",
      targetPath: "/portal/time#payouts",
      origin,
      sendEmail: false,
    });
  }

  await writeAuditEntry({
    actorId: actor.id,
    actorRole: actor.role,
    action: input.softDelete
      ? "payout_deleted"
      : input.status && input.status !== existing.status
        ? "payout_status_changed"
        : "payout_updated",
    entityType: "payout",
    entityId: payoutId,
    metadata: {
      previousStatus: existing.status,
      nextStatus: updated.status,
      updatedKeys: Object.keys(updates),
    },
    ipAddress,
  });

  return updated;
}
