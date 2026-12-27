import Link from "next/link";
import { ArrowRight } from "lucide-react";
export function SectionHeading({ eyebrow, title, description, action, href, centered = false, }) {
    return (<div className={`mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-8 sm:gap-4 ${centered ? "text-center" : ""}`}>
      <div className={centered ? "mx-auto max-w-2xl" : "min-w-0"}>
        {eyebrow && (<p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-brand-600 sm:mb-2 sm:text-[11px] sm:tracking-[0.25em]">{eyebrow}</p>)}
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl lg:text-4xl">{title}</h2>
        {description && <p className="mt-1.5 max-w-xl text-xs text-ink-500 sm:mt-2 sm:text-sm">{description}</p>}
      </div>
      {action && href && (<Link href={href} className="group inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:text-brand-900 sm:gap-2 sm:text-sm">
          {action}
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1 sm:size-4"/>
        </Link>)}
    </div>);
}
export function PageHeading({ title, description, action, }) {
    return (<div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-7">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl lg:text-4xl">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-ink-500">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>);
}
