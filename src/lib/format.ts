export function formatVNDShort(amount?: number): string {
  if (!amount) return "";
  if (amount >= 1_000_000_000) {
    const ty = amount / 1_000_000_000;
    return `${Number.isInteger(ty) ? ty : ty.toFixed(1)} Tỷ`;
  }
  if (amount >= 1_000_000) {
    const tr = amount / 1_000_000;
    return `${Number.isInteger(tr) ? tr : tr.toFixed(1)} Tr`;
  }
  return `${(amount / 1_000).toFixed(0)} K`;
}

export function formatVNDFull(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(amount) + " ₫";
}