export function formatVNDShort(amount?: number): string {
  if (amount === undefined || amount === null) return "";
  if (amount === 0) return "0 ₫";

  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);

  if (abs >= 1_000_000_000) {
    const ty = abs / 1_000_000_000;
    const str = Number.isInteger(ty)
      ? String(ty)
      : ty.toFixed(2).replace(/\.?0+$/, "").replace(".", ",");
    return `${sign}${str} Tỷ`;
  }
  if (abs >= 1_000_000) {
    const tr = abs / 1_000_000;
    const str = Number.isInteger(tr)
      ? String(tr)
      : tr.toFixed(2).replace(/\.?0+$/, "").replace(".", ",");
    return `${sign}${str} Tr`;
  }
  return `${sign}${Math.round(abs / 1_000)} K`;
}

export function formatMoneyDelta(delta: number): string {
  if (delta === 0) return "";
  const prefix = delta > 0 ? "+" : "-";
  const clean = formatVNDShort(Math.abs(delta));
  return `${prefix}${clean}`;
}

export function formatVNDFull(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(amount) + " ₫";
}
