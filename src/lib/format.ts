export function formatVNDShort(amount?: number): string {
  if (amount === undefined || amount === null) return "";
  if (amount === 0) return "0 ₫";

  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);

  if (abs >= 1_000_000_000) {
    const ty = abs / 1_000_000_000;
    return `${sign}${Number.isInteger(ty) ? ty : ty.toFixed(2).replace(/\.?0+$/, "")} Tỷ`;
  }
  if (abs >= 1_000_000) {
    const tr = abs / 1_000_000;
    return `${sign}${Number.isInteger(tr) ? tr : tr.toFixed(1).replace(/\.0$/, "")} Tr`;
  }
  return `${sign}${Math.round(abs / 1_000)} K`;
}

export function formatVNDFull(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(amount) + " ₫";
}
