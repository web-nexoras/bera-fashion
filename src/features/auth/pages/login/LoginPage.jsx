"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { CheckCircle2, Eye, EyeOff, KeyRound, LockKeyhole, Mail, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/feedback";
import { useAuth } from "@/features/auth/context/AuthContext.jsx";
import { GoogleAuthButton } from "@/features/auth/components/GoogleAuthButton.jsx";
import { resendOtp, verifyOtp } from "@/api/auth.js";
import { loginSchema } from "@/lib/validation";
import { normalizeRole } from "@/lib/roles";

function safeNext(value) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [unverifiedCredentials, setUnverifiedCredentials] = useState(null);
  const [otp, setOtp] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    mode: "onBlur",
  });

  const completeNavigation = (user) => {
    const requested = safeNext(searchParams.get("next"));
    const isAdminLike = normalizeRole(user?.role) === "admin";
    const requestedAccountPage = requested === "/account" || requested?.startsWith("/account/");
    router.push(isAdminLike && requestedAccountPage ? "/admin" : requested ?? (isAdminLike ? "/admin" : "/account"));
    router.refresh();
  };

  const onSubmit = async (values) => {
    const email = values.email.trim().toLowerCase();
    const result = await login(email, values.password);
    if (!result.ok) {
      if (/verify your email/i.test(result.message || "")) {
        setUnverifiedCredentials({ email, password: values.password });
      }
      toast.error(result.message ?? "We couldn't sign you in. Please try again.");
      return;
    }

    toast.success(result.message ?? "Welcome back!");
    completeNavigation(result.user);
  };

  const handleVerifyAndLogin = async (event) => {
    event.preventDefault();
    const cleanedOtp = otp.replace(/\D/g, "");
    if (cleanedOtp.length !== 6) {
      toast.error("Please enter the 6-digit verification code.");
      return;
    }

    setVerifying(true);
    const verified = await verifyOtp({ email: unverifiedCredentials.email, otp: cleanedOtp });
    if (!verified.success) {
      toast.error(verified.message ?? "Invalid or expired verification code.");
      setVerifying(false);
      return;
    }

    const signedIn = await login(unverifiedCredentials.email, unverifiedCredentials.password);
    setVerifying(false);
    if (signedIn.ok) {
      toast.success("Email verified! Welcome to BERA FASHION.");
      completeNavigation(signedIn.user);
      return;
    }
    toast.success("Email verified! You can sign in now.");
    setUnverifiedCredentials(null);
  };

  const handleResendCode = async () => {
    if (!unverifiedCredentials || resending) return;
    setResending(true);
    const response = await resendOtp({ email: unverifiedCredentials.email });
    setResending(false);
    if (response.success) {
      toast.success("A new 6-digit code has been sent to your email.");
    } else {
      toast.error(response.message ?? "Could not resend code.");
    }
  };

  return (
    <div className="animate-fade-up">
      <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-brand-600">Welcome back</p>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-ink-900">
        Sign in to your account
      </h1>
      <p className="mt-2 text-sm text-ink-500">Pick up right where you left off.</p>

      {searchParams.get("verified") === "1" && (
        <div className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="size-4 shrink-0" />
          Your email is verified. Sign in to continue.
        </div>
      )}

      {searchParams.get("oauth_error") && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
          {searchParams.get("oauth_error") === "google_not_configured"
            ? "Google Sign-In is ready once GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are added in BERA-BACKEND .env."
            : decodeURIComponent(searchParams.get("oauth_error") || "Google sign-in could not be completed.")}
        </div>
      )}

      {unverifiedCredentials ? (
        <form onSubmit={handleVerifyAndLogin} className="mt-7 space-y-4 rounded-2xl border border-brand-200 bg-brand-50/50 p-5">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700 shadow-sm">
              <KeyRound className="size-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink-900">Verify your email to continue</p>
              <p className="mt-0.5 text-xs text-ink-600">
                Enter the 6-digit code sent to <strong>{unverifiedCredentials.email}</strong>.
              </p>
            </div>
          </div>

          <Field label="6-digit OTP code" required>
            <Input
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              inputMode="numeric"
              maxLength={6}
              className="bg-white text-center font-mono text-xl font-bold tracking-[0.35em]"
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={verifying} className="flex-1">
              Verify &amp; Sign in
            </Button>
            <Button type="button" variant="outline" loading={resending} onClick={() => void handleResendCode()}>
              <RefreshCw className="size-3.5" /> Resend
            </Button>
          </div>
          <button
            type="button"
            onClick={() => setUnverifiedCredentials(null)}
            className="text-xs font-semibold text-ink-500 hover:text-brand-700"
          >
            Use a different account
          </button>
        </form>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
          <Field label="Email address" error={errors.email?.message} required>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
              <Input
                {...register("email")}
                type="email"
                autoComplete="email"
                placeholder="you@gmail.com"
                className="pl-10"
                aria-invalid={Boolean(errors.email)}
              />
            </div>
          </Field>

          <Field label="Password" error={errors.password?.message} required>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
              <Input
                {...register("password")}
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                className="px-10"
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

          <div className="flex items-center justify-end">
            <Link href="/forgot-password" className="text-xs font-semibold text-brand-700 hover:text-brand-900 hover:underline">
              Forgot password?
            </Link>
          </div>

          <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
            Sign in
          </Button>
        </form>
      )}

      {!unverifiedCredentials && (
        <div className="mt-5">
          <GoogleAuthButton
            nextPath={safeNext(searchParams.get("next")) ?? "/account"}
            label="Continue with Google"
          />
        </div>
      )}

      <p className="mt-7 text-center text-sm text-ink-500">
        New to BERA?{" "}
        <Link href={safeNext(searchParams.get("next")) ? `/sign-up?next=${encodeURIComponent(safeNext(searchParams.get("next")))}` : "/sign-up"} className="font-bold text-brand-700 hover:text-brand-900 hover:underline">
          Sign up
        </Link>
      </p>
    </div>
  );
}

function LoginFallback() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-10 w-4/5" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full rounded-xl" />
    </div>
  );
}
