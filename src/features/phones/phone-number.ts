// Phone numbers are stored in E.164 (+46701234567). Swedish input such as
// "070-123 45 67" or "0046 70 123 45 67" is converted; anything else returns null.
export function toE164(input: string): string | null {
  const compact = input.replace(/[\s\-()]/g, "");
  let candidate: string;
  if (compact.startsWith("+")) candidate = compact;
  else if (compact.startsWith("00")) candidate = `+${compact.slice(2)}`;
  else if (compact.startsWith("0")) candidate = `+46${compact.slice(1)}`;
  else return null;
  return /^\+[1-9]\d{6,14}$/.test(candidate) ? candidate : null;
}

// Shows Swedish mobile numbers the familiar way; other numbers stay in E.164.
export function formatPhoneNumber(e164: string): string {
  const match = /^\+46(7\d)(\d{3})(\d{2})(\d{2})$/.exec(e164);
  return match ? `0${match[1]}-${match[2]} ${match[3]} ${match[4]}` : e164;
}
