import Image from "next/image";
import { MessageCircle } from "lucide-react";
import { SocialLinks } from "@/components/shared/social-links";
import { Badge } from "@/components/ui/badge";
import { SITE } from "@/lib/constants";
import { ContactForm } from "./components/ContactForm";
import { ContactInfoCards } from "./components/ContactInfoCards";
import { CONTACT_MEDIA } from "./data/contactData";

export default function ContactPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-brand-900 py-16 text-white sm:py-22">
        <div className="absolute inset-0 opacity-30">
          <Image
            src={CONTACT_MEDIA.hero}
            alt="BERA Boutique"
            fill
            sizes="100vw"
            className="object-cover"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-brand-900 via-brand-900/80 to-brand-700/45" />
        <div className="container-x relative">
          <Badge tone="gold">We&apos;re here to help</Badge>
          <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Get in touch
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/85">
            Questions about sizing, an order or a collaboration? Drop us a note and we&apos;ll get back
            to you as soon as we can.
          </p>
        </div>
      </section>

      <ContactInfoCards />

      <section className="container-x grid gap-8 py-14 sm:py-20 lg:grid-cols-[1.4fr_0.6fr]">
        <ContactForm />

        <aside className="space-y-5">
          <div className="card-3d relative min-h-64 overflow-hidden rounded-2xl shadow-soft">
            <Image
              src={CONTACT_MEDIA.studio}
              alt="BERA studio"
              fill
              sizes="(max-width: 1024px) 100vw, 30vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-brand-900/80 via-brand-900/25 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5">
              <p className="font-display text-xl font-bold text-white">BERA Studio</p>
              <p className="mt-1 text-xs text-white/85">Banani, Dhaka — come say hello.</p>
            </div>
          </div>

          {(SITE.phone || SITE.socials.length > 0) && (
            <div className="rounded-2xl border border-brand-200/70 bg-brand-50 p-6">
              <MessageCircle className="size-6 text-brand-700" />
              <h2 className="mt-4 font-display text-xl font-bold text-ink-900">Connect with us</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">
                Follow our latest drops or reach out directly.
              </p>
              {SITE.phone && <p className="mt-3 text-xs font-semibold text-brand-700">{SITE.phone}</p>}
              {SITE.socials.length > 0 && <SocialLinks className="mt-4" />}
            </div>
          )}
        </aside>
      </section>
    </>
  );
}
