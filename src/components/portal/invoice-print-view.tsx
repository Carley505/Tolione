"use client";

import Link from "next/link";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatDateInTimezone, formatMoneyMinor } from "@/lib/formatters";
import type { PortalInvoiceRow } from "@/lib/portal/phase5-queries";
import { formatHundredths } from "@/lib/validations/portal-phase5";

interface InvoicePrintViewProps {
  invoice: PortalInvoiceRow;
  organisation: {
    id: string;
    name: string;
    country: string;
    timezone: string;
  } | null;
  viewerTimezone: string;
}

export function InvoicePrintView({
  invoice,
  organisation,
  viewerTimezone,
}: InvoicePrintViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/portal/billing"
          prefetch={false}
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Billing
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/portal/invoices/${invoice.id}/export`}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </a>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print / Save as PDF
          </Button>
        </div>
      </div>

      <article className="mx-auto max-w-3xl rounded-xl border border-border-soft bg-white p-6 shadow-sm sm:p-10 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-6 border-b border-border-soft pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <BrandLogo surface="light" />
            <p className="text-xs text-muted-ink">
              Tolione GS • Innovate • Deliver • Grow
            </p>
            <p className="text-xs text-muted-ink">
              [ADD BUSINESS REGISTERED ADDRESS &amp; TAX ID]
            </p>
          </div>

          <div className="space-y-1 text-left sm:text-right">
            <Badge variant="blue">{invoice.status.toUpperCase()}</Badge>
            <h1 className="font-heading text-2xl font-bold text-navy">
              Invoice {invoice.invoice_number}
            </h1>
            <p className="text-xs text-muted-ink">Currency: {invoice.currency_code}</p>
          </div>
        </header>

        <section className="grid gap-6 border-b border-border-soft py-6 text-sm sm:grid-cols-2">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-ink">
              Billed To
            </p>
            <p className="font-semibold text-navy">
              {organisation?.name ?? invoice.organisation_name}
            </p>
            {organisation && (
              <p className="text-xs text-muted-ink">
                {organisation.country} ({organisation.timezone})
              </p>
            )}
          </div>

          <div className="space-y-1 text-left text-xs text-ink sm:text-right">
            <p>
              <span className="font-semibold text-navy">Issued: </span>
              {formatDateInTimezone(invoice.issued_at ?? invoice.created_at, viewerTimezone)}
            </p>
            <p>
              <span className="font-semibold text-navy">Due Date: </span>
              {formatDateInTimezone(invoice.due_at, viewerTimezone)}
            </p>
            {invoice.paid_at && (
              <p>
                <span className="font-semibold text-navy">Paid: </span>
                {formatDateInTimezone(invoice.paid_at, viewerTimezone)}
              </p>
            )}
            {invoice.payment_reference && (
              <p>
                <span className="font-semibold text-navy">Payment Reference: </span>
                {invoice.payment_reference}
              </p>
            )}
          </div>
        </section>

        <section
          tabIndex={0}
          role="region"
          aria-label="Invoice line items table"
          className="overflow-x-auto py-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong"
        >
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border-soft text-xs font-semibold uppercase tracking-wide text-muted-ink">
                <th className="py-2 pr-4">Description</th>
                <th className="py-2 pr-4 text-right">Qty / Hrs</th>
                <th className="py-2 pr-4 text-right">Unit Amount</th>
                <th className="py-2 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-soft">
              {invoice.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 pr-4 text-ink">{item.description}</td>
                  <td className="py-3 pr-4 text-right text-ink">
                    {formatHundredths(item.quantity_hundredths)}
                  </td>
                  <td className="py-3 pr-4 text-right text-ink">
                    {formatMoneyMinor(item.unit_amount_minor, invoice.currency_code)}
                  </td>
                  <td className="py-3 text-right font-semibold text-navy">
                    {formatMoneyMinor(item.line_total_minor, invoice.currency_code)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="flex flex-col items-end gap-1 border-t border-border-soft pt-4 text-sm">
          <div className="flex w-full max-w-xs justify-between text-muted-ink">
            <span>Subtotal</span>
            <span>{formatMoneyMinor(invoice.subtotal_minor, invoice.currency_code)}</span>
          </div>
          <div className="flex w-full max-w-xs justify-between text-base font-bold text-navy">
            <span>Total ({invoice.currency_code})</span>
            <span>{formatMoneyMinor(invoice.total_minor, invoice.currency_code)}</span>
          </div>
        </section>

        {invoice.notes && (
          <section className="mt-6 rounded-lg bg-mist/60 p-4 text-xs text-ink">
            <p className="font-semibold text-navy">Notes &amp; Remittance Instructions</p>
            <p className="mt-1 whitespace-pre-wrap">{invoice.notes}</p>
          </section>
        )}
      </article>
    </div>
  );
}
