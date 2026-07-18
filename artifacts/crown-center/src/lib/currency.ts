export function formatPrice(price: number | string | null | undefined): string {
  if (price === null || price === undefined) return "";
  const num = typeof price === "string" ? parseFloat(price) : price;
  if (isNaN(num)) return "";
  return num.toLocaleString("en-US") + " د.ع";
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return "0";
  return value.toLocaleString("en-US");
}
