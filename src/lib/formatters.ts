export const SUPPORTED_CURRENCIES = ["USD", "CAD", "KES"] as const;
export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export function formatMoneyMinor(
  amountMinor: number | null | undefined,
  currencyCode: CurrencyCode | string | null | undefined = "USD"
): string {
  if (amountMinor === null || amountMinor === undefined || !Number.isFinite(amountMinor)) {
    return "—";
  }

  const normalizedCurrency = SUPPORTED_CURRENCIES.includes(currencyCode as CurrencyCode)
    ? (currencyCode as CurrencyCode)
    : "USD";

  const majorValue = amountMinor / 100;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: normalizedCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(majorValue);
  } catch {
    return `${normalizedCurrency} ${majorValue.toFixed(2)}`;
  }
}

/**
 * Exact integer-minor-unit parser from a decimal string (e.g. "85.50" -> 8550)
 * avoiding IEEE-754 floating-point precision drift.
 */
export function parseMajorToMinor(rawInput: string): number | null {
  const cleaned = rawInput.trim().replace(/,/g, "");
  if (!cleaned) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }

  const [wholePart, fracPart = ""] = cleaned.split(".");
  const wholeUnits = Number.parseInt(wholePart!, 10);
  const minorUnits = Number.parseInt(fracPart.padEnd(2, "0"), 10);

  if (!Number.isSafeInteger(wholeUnits) || !Number.isSafeInteger(minorUnits)) {
    return null;
  }

  const total = wholeUnits * 100 + minorUnits;
  return Number.isSafeInteger(total) ? total : null;
}

export function formatMinorInputValue(amountMinor: number | null | undefined): string {
  if (amountMinor === null || amountMinor === undefined || !Number.isFinite(amountMinor)) {
    return "";
  }
  return (amountMinor / 100).toFixed(2);
}

export function formatDateInTimezone(
  isoUtc: string | null | undefined,
  timeZone = "UTC",
  includeTime = false
): string {
  if (!isoUtc) return "—";
  const parsed = new Date(isoUtc);
  if (Number.isNaN(parsed.getTime())) return "—";

  const options: Intl.DateTimeFormatOptions = includeTime
    ? {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone,
      }
    : {
        dateStyle: "medium",
        timeZone,
      };

  try {
    return new Intl.DateTimeFormat("en-US", options).format(parsed);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      ...options,
      timeZone: "UTC",
    }).format(parsed);
  }
}

export function normalizeStringList(rawInput: string): string[] {
  const seen = new Set<string>();
  const items: string[] = [];
  for (const part of rawInput.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(trimmed);
  }
  return items;
}
