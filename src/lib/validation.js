import { z } from "zod";

/** Shared validation rules — used by both client forms and the Next.js auth BFF. */

const DISPOSABLE_DOMAINS = new Set([
  "10minutemail.com",
  "10minutemail.net",
  "20minutemail.com",
  "burnermail.io",
  "dispostable.com",
  "dropmail.me",
  "emailondeck.com",
  "fakeinbox.com",
  "fakemail.net",
  "getairmail.com",
  "getnada.com",
  "guerrillamail.biz",
  "guerrillamail.com",
  "guerrillamail.de",
  "guerrillamail.info",
  "guerrillamail.net",
  "guerrillamail.org",
  "inboxbear.com",
  "mailcatch.com",
  "maildrop.cc",
  "mailinator.com",
  "mailinator.net",
  "mailnesia.com",
  "mintemail.com",
  "mohmal.com",
  "mytemp.email",
  "nada.email",
  "sharklasers.com",
  "spamgourmet.com",
  "temp-mail.io",
  "temp-mail.org",
  "tempail.com",
  "tempmail.com",
  "tempmail.net",
  "tempmailo.com",
  "throwawaymail.com",
  "trashmail.com",
  "trashmail.net",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
]);

const BLOCKED_TEST_DOMAINS = new Set([
  "example.com",
  "example.net",
  "example.org",
  "invalid",
  "localhost",
  "test.com",
]);

const COMMON_DOMAIN_TYPOS = {
  "gamil.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "gmial.com": "gmail.com",
  "gmal.com": "gmail.com",
  "hotmai.com": "hotmail.com",
  "hotmal.com": "hotmail.com",
  "hotmial.com": "hotmail.com",
  "outlok.com": "outlook.com",
  "outllok.com": "outlook.com",
  "yaho.com": "yahoo.com",
  "yahoo.co": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yhoo.com": "yahoo.com",
};

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email address is required")
  .max(254, "Email address is too long")
  .email("Enter a valid email address")
  .superRefine((value, ctx) => {
    const domain = value.split("@")[1] || "";
    const typo = COMMON_DOMAIN_TYPOS[domain];
    if (typo) {
      ctx.addIssue({ code: "custom", message: `Did you mean @${typo}?` });
      return;
    }
    if (DISPOSABLE_DOMAINS.has(domain)) {
      ctx.addIssue({
        code: "custom",
        message: "Temporary or disposable emails are not allowed. Use a real email address.",
      });
      return;
    }
    if (BLOCKED_TEST_DOMAINS.has(domain) || domain.endsWith(".test") || domain.endsWith(".local")) {
      ctx.addIssue({
        code: "custom",
        message: "Please enter a real, active email address.",
      });
    }
  });

export const emailField = email;

export function sanitizePhoneInput(value = "") {
  const raw = String(value);
  const hasPlus = raw.startsWith("+");
  const digits = raw.replace(/\D/g, "");
  return hasPlus ? `+${digits.slice(0, 13)}` : digits.slice(0, 11);
}

export function sanitizeDigitsInput(value = "", maxLength = 10) {
  return String(value).replace(/\D/g, "").slice(0, maxLength);
}

export const bangladeshPhone = z
  .string()
  .trim()
  .transform((val) => val.replace(/[\s\-()]/g, ""))
  .refine((val) => val.length > 0, "Phone number is required")
  .refine((val) => !/[^\d+]/.test(val), "Phone number must contain digits only")
  .refine(
    (val) => /^(?:\+?880|0)1[3-9]\d{8}$/.test(val),
    "Enter a valid Bangladeshi phone number (e.g. 01712345678)"
  );

export const postalCodeField = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^\d{4,10}$/.test(val),
    "Postal code must contain 4 to 10 digits only"
  )
  .optional();

export const strongPassword = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(128, "Password is too long")
  .regex(/[A-Z]/, "Include at least one uppercase letter")
  .regex(/[a-z]/, "Include at least one lowercase letter")
  .regex(/\d/, "Include at least one number")
  .regex(/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/, "Include at least one special character");

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Email address is required")
    .email("Enter a valid email address"),
  password: z.string().min(1, "Password is required").max(128, "Password is too long"),
});

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Enter at least 2 characters")
      .max(60, "Name is too long")
      .regex(/^[\p{L}][\p{L}\s.'’-]*$/u, "Use letters, spaces, apostrophes or hyphens only"),
    email,
    phone: bangladeshPhone,
    password: strongPassword,
    confirmPassword: z.string().min(1, "Please confirm your password"),
    terms: z.boolean().refine((accepted) => accepted, {
      message: "Please accept the terms to continue",
    }),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const otpSchema = z.object({
  email,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit verification code"),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({
    password: strongPassword,
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export function firstIssue(error) {
  return error.issues[0]?.message ?? "Please check your details and try again.";
}
