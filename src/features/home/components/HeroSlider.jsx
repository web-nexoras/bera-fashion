"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { safeImageSrc } from "@/lib/utils";
import { HERO_SLIDES } from "../data/homeData";

const ROTATE_MS = 6500;

function normalizeSlide(item, index) {
  if (!item) return null;
  // Already in static HERO_SLIDES shape
  if (item.titlePrefix !== undefined && !item.imageUrl) {
    return {
      key: item.eyebrow || `static-${index}`,
      image: item.image,
      eyebrow: item.eyebrow,
      titlePrefix: item.titlePrefix,
      titleHighlight: item.titleHighlight || "",
      titleSuffix: item.titleSuffix || "",
      copy: item.copy || "",
      href: item.href || "/products",
      cta: item.cta || "Shop now",
    };
  }
  // Dynamic banner from Dashboard API
  return {
    key: item._id || `banner-${index}`,
    image: safeImageSrc(item.imageUrl),
    eyebrow: item.eyebrow || "BERA Collection",
    titlePrefix: item.title || "",
    titleHighlight: item.highlight || "",
    titleSuffix: "",
    copy: item.subtitle || "",
    href: item.ctaHref || "/products",
    cta: item.ctaLabel || "Shop now",
  };
}

export function HeroSlider({ slides = [] }) {
  const displaySlides = useMemo(() => {
    const source = Array.isArray(slides) && slides.length > 0 ? slides : HERO_SLIDES;
    return source.map(normalizeSlide).filter(Boolean);
  }, [slides]);

  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeActive = displaySlides.length > 0 ? active % displaySlides.length : 0;

  useEffect(() => {
    if (
      paused ||
      displaySlides.length <= 1 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = window.setInterval(
      () => setActive((index) => (index + 1) % displaySlides.length),
      ROTATE_MS
    );
    return () => window.clearInterval(timer);
  }, [paused, displaySlides.length]);

  const step = (direction) =>
    setActive(
      (index) => (index + direction + displaySlides.length) % displaySlides.length
    );

  const currentSlide = displaySlides[safeActive];
  if (!currentSlide) return null;

  return (
    <section
      className="group/hero relative isolate min-h-[460px] overflow-hidden bg-brand-900 text-white sm:min-h-[620px] lg:min-h-[min(740px,calc(100svh-108px))]"
      aria-roledescription="carousel"
      aria-label="Featured collections"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
    >
      {displaySlides.map((slide, index) => (
        <div
          key={slide.key}
          className={`absolute inset-0 transition-all duration-1000 ease-out motion-reduce:transition-none ${
            index === safeActive
              ? "scale-100 opacity-100"
              : "pointer-events-none scale-[1.03] opacity-0"
          }`}
          aria-hidden={index !== safeActive}
        >
          <Image
            src={slide.image}
            alt=""
            fill
            priority={index === 0}
            unoptimized={slide.image.startsWith("http")}
            sizes="100vw"
            className="object-cover object-center"
          />
        </div>
      ))}

      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-brand-950/65 via-brand-900/30 to-transparent" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-brand-950/45 via-transparent to-brand-900/10" />

      <div className="container-x relative flex min-h-[460px] items-center py-14 pb-20 sm:min-h-[620px] sm:py-20 lg:min-h-[min(740px,calc(100svh-108px))]">
        <div className="max-w-3xl rounded-2xl border border-white/25 bg-brand-900/40 p-5 shadow-2xl backdrop-blur-md sm:rounded-3xl sm:p-10 lg:p-12">
          <div key={currentSlide.key} className="animate-fade-up motion-reduce:animate-none" aria-live="polite" aria-atomic="true">
            {currentSlide.eyebrow && (
              <div className="mb-3.5 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-brand-900/35 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-gold-300 shadow-sm sm:mb-6 sm:gap-2 sm:px-4 sm:py-2 sm:text-[11px] sm:tracking-[0.2em]">
                <Sparkles aria-hidden className="size-3 sm:size-3.5" /> {currentSlide.eyebrow}
              </div>
            )}
            <h1 className="font-display text-2xl font-bold leading-[1.14] tracking-tight text-white drop-shadow-lg sm:text-5xl sm:leading-[1.08] lg:text-6xl">
              {currentSlide.titlePrefix}
              {currentSlide.titleHighlight && (
                <>
                  {" "}
                  <em className="text-gold-300">{currentSlide.titleHighlight}</em>
                </>
              )}
              {currentSlide.titleSuffix && ` ${currentSlide.titleSuffix}`}
            </h1>
            {currentSlide.copy && (
              <p className="mt-3 max-w-xl text-xs leading-relaxed text-white/95 drop-shadow sm:mt-6 sm:text-base lg:text-lg">
                {currentSlide.copy}
              </p>
            )}
            <Link
              href={currentSlide.href}
              className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-gold-300 px-4 py-2.5 text-xs font-bold text-brand-950 shadow-lg transition hover:bg-gold-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:mt-8 sm:min-h-12 sm:px-5 sm:py-3 sm:text-sm"
            >
              {currentSlide.cta}
              <ArrowRight aria-hidden className="size-3.5 sm:size-4" />
            </Link>
          </div>
        </div>
      </div>

      {displaySlides.length > 1 && (
        <div className="container-x absolute inset-x-0 bottom-4 flex items-center justify-between sm:bottom-6">
          <div className="flex items-center gap-2" aria-label="Choose a featured collection">
            {displaySlides.map((slide, index) => (
              <button
                key={slide.key}
                type="button"
                onClick={() => setActive(index)}
                aria-label={`Show slide ${index + 1}: ${slide.eyebrow || slide.titlePrefix}`}
                aria-current={safeActive === index}
                className={`h-2 rounded-full transition-all focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
                  safeActive === index ? "w-7 bg-gold-300 sm:w-9" : "w-2 bg-white/65 hover:bg-white"
                }`}
              />
            ))}
            <span className="sr-only" aria-live="polite">
              Slide {safeActive + 1} of {displaySlides.length}: {currentSlide.eyebrow}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous slide"
              className="flex size-9 items-center justify-center rounded-full border border-white/40 bg-brand-950/40 text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:size-11"
            >
              <ArrowLeft aria-hidden className="size-3.5 sm:size-4" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next slide"
              className="flex size-9 items-center justify-center rounded-full border border-white/40 bg-brand-950/40 text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:size-11"
            >
              <ArrowRight aria-hidden className="size-3.5 sm:size-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
