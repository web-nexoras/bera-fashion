"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Mail, Phone, RefreshCw, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/context/AuthContext.jsx";
import { GoogleAuthButton } from "@/features/auth/components/GoogleAuthButton.jsx";
import { resendOtp, verifyOtp } from "@/api/auth.js";
import { registerSchema, sanitizePhoneInput } from "@/lib/validation";

const passwordRules = [
  "At least 8 characters",
  "Uppercase and lowercase letters",
  "At least one number and special character",
];

function safeNext(value) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-48 animate-pulse rounded bg-ink-100" />
          <div className="h-4 w-64 animate-pulse rounded bg-ink-100" />
          <div className="h-12 animate-pulse rounded-xl bg-ink-100" />
          <div className="h-12 animate-pulse rounded-xl bg-ink-100" />
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const requiresCheckout = next === "/checkout";
  const { register: registerUser, login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);

  // OTP verification step state once signup email is sent
  const [pendingVerification, setPendingVerification] = useState(null);
  const [otp, setOtp] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      terms: false,
    },
    mode: "onBlur",
  });

  const password = useWatch({ control, name: "password" });
  const passwordMet = (ruleIndex) => {
    if (!password) return false;
    if (ruleIndex === 0) return password.length >= 8;
    if (ruleIndex === 1) return /[A-Z]/.test(password) && /[a-z]/.test(password);
    return /\d/.test(password) && /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(password);
  };

  const onSubmit = async (values) => {
    const result = await registerUser({
      name: values.name,
      email: values.email,
      phone: values.phone,
      password: values.password,
      confirmPassword: values.confirmPassword,
      terms: values.terms,
    });
    if (!result.ok) {
      toast.error(result.message ?? "We couldn't create your account. Please try again.");
      return;
    }

    toast.success(result.message ?? "Verification code sent to your email!");
    setPendingVerification({ email: values.email.trim().toLowerCase(), password: values.password });
    setCooldown(45);
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    const cleanedOtp = otp.replace(/\D/g, "");
    if (cleanedOtp.length !== 6) {
      toast.error("Please enter the 6-digit verification code.");
      return;
    }

    setVerifyingOtp(true);
    const verified = await verifyOtp({ email: pendingVerification.email, otp: cleanedOtp });
    if (!verified.success) {
      toast.error(verified.message ?? "Invalid or expired verification code.");
      setVerifyingOtp(false);
      return;
    }

    toast.success("Email verified! Signing you in…");
    const signedIn = await login(pendingVerification.email, pendingVerification.password);
    setVerifyingOtp(false);

    if (signedIn.ok) {
      router.push(next ?? "/account");
      router.refresh();
      return;
    }

    router.push(`/sign-in?verified=1${next ? `&next=${encodeURIComponent(next)}` : ""}`);
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending || !pendingVerification) return;
    setResending(true);
    const response = await resendOtp({ email: pendingVerification.email });
    setResending(false);
    if (!response.success) {
      toast.error(response.message ?? "Could not resend verification code.");
      return;
    }
    toast.success("A new 6-digit verification code has been sent to your email.");
    setCooldown(45);
  };

  if (pendingVerification) {
    return (
      <div className="animate-fade-up">
        <button
          type="button"
          onClick={() => setPendingVerification(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 transition-colors hover:text-brand-700"
        >
          <ArrowLeft className="size-3.5" /> Back to sign up
        </button>

        <div className="mt-5 flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <KeyRound className="size-6" />
        </div>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-ink-900">
          Verify your email
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-500">
          We sent a 6-digit verification code to{" "}
          <strong className="font-semibold text-ink-800">{pendingVerification.email}</strong>.
          Check your inbox (or spam folder if this is your first mail) and enter it below.
        </p>

        <form onSubmit={handleVerifyOtp} className="mt-7 space-y-5" noValidate>
          <Field label="6-digit verification code" required>
            <Input
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              className="text-center font-mono text-2xl font-bold tracking-[0.4em]"
              autoFocus
            />
          </Field>

          <Button type="submit" size="lg" loading={verifyingOtp} className="w-full">
            <CheckCircle2 className="size-4" /> Verify &amp; Continue
          </Button>
        </form>

        <div className="mt-6 flex items-center justify-between rounded-xl border border-ink-100 bg-ink-50/70 px-4 py-3 text-xs">
          <span className="text-ink-500">Didn&apos;t receive the code?</span>
          <button
            type="button"
            disabled={cooldown > 0 || resending}
            onClick={() => void handleResend()}
            className="inline-flex items-center gap-1.5 font-bold text-brand-700 transition-colors hover:text-brand-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`size-3.5 ${resending ? "animate-spin" : ""}`} />
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-up">
      <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-brand-600">Join BERA</p>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-ink-900">Sign up</h1>
      <p className="mt-2 text-sm text-ink-500">
        {requiresCheckout
          ? "Create an account to continue to checkout and place your order."
          : "Use a real email address — we will send a 6-digit code to verify it."}
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
        <Field label="Full name" error={errors.name?.message} required>
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
            <Input
              {...register("name")}
              placeholder="Ayesha Rahman"
              autoComplete="name"
              className="pl-10"
              aria-invalid={Boolean(errors.name)}
            />
          </div>
        </Field>

        <Field label="Email address" error={errors.email?.message} required>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
            <Input
              {...register("email")}
              type="email"
              placeholder="you@gmail.com"
              autoComplete="email"
              className="pl-10"
              aria-invalid={Boolean(errors.email)}
            />
          </div>
        </Field>

        <Field label="Phone number" hint="Bangladeshi mobile number" error={errors.phone?.message} required>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
            <Input
              {...register("phone")}
              type="tel"
              inputMode="tel"
              placeholder="01712345678"
              autoComplete="tel"
              className="pl-10"
              aria-invalid={Boolean(errors.phone)}
              onInput={(event) => {
                event.currentTarget.value = sanitizePhoneInput(event.currentTarget.value);
              }}
            />
          </div>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" error={errors.password?.message} required>
            <div className="relative">
              <Input
                {...register("password")}
                type={showPassword ? "text" : "password"}
                placeholder="Create a password"
                autoComplete="new-password"
                className="pr-10"
                aria-invalid={Boolean(errors.password)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-400 transition-colors hover:text-brand-700"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </Field>
          <Field label="Confirm password" error={errors.confirmPassword?.message} required>
            <div className="relative">
              <Input
                {...register("confirmPassword")}
                type={showPassword ? "text" : "password"}
                placeholder="Repeat password"
                autoComplete="new-password"
                className="pr-10"
                aria-invalid={Boolean(errors.confirmPassword)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-400 transition-colors hover:text-brand-700"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </Field>
        </div>

        <ul className="space-y-1 rounded-xl border border-ink-100 bg-ink-50/70 p-3">
          {passwordRules.map((rule, index) => (
            <li
              key={rule}
              className={`flex items-center gap-2 text-[11px] ${
                password && passwordMet(index) ? "text-emerald-700" : "text-ink-500"
              }`}
            >
              <ShieldCheck className="size-3.5 shrink-0" />
              {rule}
            </li>
          ))}
        </ul>

        <div>
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              {...register("terms")}
              className="mt-0.5 size-4 shrink-0 rounded border-ink-300 accent-brand-700"
              aria-invalid={Boolean(errors.terms)}
            />
            <span className="text-xs leading-5 text-ink-500">
              I agree to the{" "}
              <Link href="/terms" className="font-semibold text-brand-700 hover:underline">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="font-semibold text-brand-700 hover:underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          {errors.terms?.message && <p className="mt-1 text-xs text-red-600">{errors.terms.message}</p>}
        </div>

        <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
          Sign up
        </Button>
      </form>

      <div className="mt-5">
        <GoogleAuthButton nextPath={next ?? "/account"} label="Continue with Google" />
      </div>

      <p className="mt-6 text-center text-sm text-ink-500">
        Already have an account?{" "}
        <Link href={next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in"} className="font-bold text-brand-700 hover:text-brand-900 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
