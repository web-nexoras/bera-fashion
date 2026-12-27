"use client";

import { useState } from "react";
import { ArrowRight, PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function NewsletterSection() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      toast.error("Please enter a valid email address.");
      return;
    }
    setSubscribed(true);
    setEmail("");
    toast.success("Welcome to the BERA circle! You are subscribed for winter drops.");
  };

  return (
    <section className="container-x pb-10 sm:pb-20">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-950 px-5 py-9 text-center text-white shadow-3d sm:rounded-3xl sm:px-12 sm:py-16">
        <div className="pointer-events-none absolute -left-20 -top-24 size-72 rounded-full border border-white/15 bg-white/5 blur-xs" />
        <div className="pointer-events-none absolute -bottom-32 -right-16 size-96 rounded-full border border-gold-300/15 bg-gold-300/5 blur-xs" />
        <div className="relative mx-auto max-w-2xl">
          <PackageCheck className="mx-auto size-7 text-gold-300 animate-float sm:size-9" />
          <h2 className="mt-3.5 font-display text-xl font-bold text-white sm:mt-5 sm:text-3xl lg:text-4xl">
            Join the BERA circle
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-white/90 sm:mt-3 sm:text-sm">
            Be first to know about new drops, styling notes and members-only offers. No noise, just the good stuff.
          </p>
          <form onSubmit={handleSubmit} noValidate className="mx-auto mt-5 flex max-w-md flex-col gap-2.5 sm:mt-7 sm:flex-row">
            <Input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter your email address"
              aria-label="Email address"
              className="h-11 border-white/30 bg-white/15 text-sm text-white placeholder:text-white/75 focus:border-gold-300 focus:ring-gold-300/25 sm:h-12"
            />
            <Button type="submit" variant="gold" size="lg" className="h-11 shrink-0 sm:h-12">
              {subscribed ? "Subscribed" : "Subscribe"} <ArrowRight className="size-4" />
            </Button>
          </form>
          <p className="mt-3.5 text-[10px] text-white/75 sm:mt-4 sm:text-[11px]">
            By subscribing you agree to our privacy policy.
          </p>
        </div>
      </div>
    </section>
  );
}
