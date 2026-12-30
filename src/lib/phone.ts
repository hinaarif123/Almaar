export function normalizePhone(input: string) {
  const compact = input.trim().replace(/[\s().-]/g, "");
  if (!compact) return "";
  let value = compact;
  if (value.startsWith("00")) value = `+${value.slice(2)}`;
  if (/^0\d{10}$/.test(value)) value = `+92${value.slice(1)}`;
  if (/^92\d{10}$/.test(value)) value = `+${value}`;
  if (!value.startsWith("+") && /^\d{8,15}$/.test(value)) value = `+${value}`;
  return value;
}

export function isValidPhone(input: string) {
  return /^\+[1-9]\d{7,14}$/.test(normalizePhone(input));
}
