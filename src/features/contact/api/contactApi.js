import { emailField } from "@/lib/validation";

/**
 * Validates and submits a customer enquiry with .then().catch() error handling.
 */
export function submitContactInquiry(payload) {
  const emailCheck = emailField.safeParse(payload.email ?? "");
  if (!payload.name?.trim() || !payload.message?.trim()) {
    return Promise.resolve({
      success: false,
      message: "Please complete your name, email, and message.",
    });
  }
  if (!emailCheck.success) {
    return Promise.resolve({
      success: false,
      message: emailCheck.error.issues[0]?.message ?? "Please enter a valid email address.",
    });
  }

  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        success: true,
        message: "Message sent — we'll be in touch within 24 hours.",
      });
    }, 550);
  })
    .then((result) => result)
    .catch((error) => ({
      success: false,
      message: error?.message || "Unable to send your enquiry right now.",
    }));
}
