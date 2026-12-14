/**
 * Client-side card preview formatting and validation helpers.
 * Raw card values are validated locally only for preview UX and never sent to our backend.
 */

export function detectCardBrand(rawDigits) {
  const digits = String(rawDigits || "").replace(/\D/g, "");
  if (/^3[47]/.test(digits)) {
    return { id: "amex", label: "Amex", cvcLength: 4, maxDigits: 15 };
  }
  if (/^4/.test(digits)) {
    return { id: "visa", label: "Visa", cvcLength: 3, maxDigits: 16 };
  }
  if (/^(5[1-5]|2[2-7])/.test(digits)) {
    return { id: "mastercard", label: "Mastercard", cvcLength: 3, maxDigits: 16 };
  }
  return { id: "card", label: "Card", cvcLength: 3, maxDigits: 16 };
}

export function formatCardNumber(value) {
  const rawDigits = String(value || "").replace(/\D/g, "");
  const brand = detectCardBrand(rawDigits);
  const clipped = rawDigits.slice(0, brand.maxDigits);
  if (brand.id === "amex") {
    const p1 = clipped.slice(0, 4);
    const p2 = clipped.slice(4, 10);
    const p3 = clipped.slice(10, 15);
    return [p1, p2, p3].filter(Boolean).join(" ");
  }
  return clipped.replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function luhnCheck(rawDigits) {
  const digits = String(rawDigits || "").replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function formatExpiryInput(value) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function validateExpiry(mmYy, now = new Date()) {
  const match = String(mmYy || "").trim().match(/^(\d{2})\/(\d{2})$/);
  if (!match) return "Enter expiry as MM/YY";
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return "Enter a valid month (01-12)";
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return "This card has expired";
  }
  return null;
}

export function validateCardPreview({ number, name, expiry, cvc }) {
  const digits = String(number || "").replace(/\D/g, "");
  const brand = detectCardBrand(digits);
  const errors = {};

  if (!digits) {
    errors.number = "Enter a card number";
  } else if (!luhnCheck(digits)) {
    errors.number = "Enter a valid card number";
  }

  if (!String(name || "").trim() || String(name || "").trim().length < 2) {
    errors.name = "Enter the name shown on the card";
  }

  const expiryError = validateExpiry(expiry);
  if (expiryError) {
    errors.expiry = expiryError;
  }

  const cvcDigits = String(cvc || "").replace(/\D/g, "");
  const expectedMin = brand.id === "amex" ? 4 : 3;
  if (cvcDigits.length < expectedMin || cvcDigits.length > 4) {
    errors.cvc = `Enter a ${expectedMin}-digit security code`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    brand,
  };
}
