export function formatQuantity(quantity: number, unit: string | null): string {
  const q = Number.isInteger(quantity) ? String(quantity) : String(Number(quantity.toFixed(3)));
  return unit ? `${q}${unit}` : q;
}

export function quantityToInput(quantity: number): string {
  return Number.isInteger(quantity) ? String(quantity) : String(quantity);
}

export function formatYen(amount: number): string {
  return '¥' + amount.toLocaleString('ja-JP');
}
