import { CONTACT_INFO_CARDS } from "../data/contactData";

export function ContactInfoCards() {
  return (
    <section className="container-x -mt-8 relative z-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {CONTACT_INFO_CARDS.map(({ icon: Icon, label, lines }) => (
        <div key={label} className="surface card-3d p-5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-200/60">
            <Icon className="size-5" />
          </div>
          <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-ink-400">{label}</p>
          {lines.map((line) => (
            <p key={line} className="mt-1.5 text-sm font-semibold leading-relaxed text-ink-800">
              {line}
            </p>
          ))}
        </div>
      ))}
    </section>
  );
}
