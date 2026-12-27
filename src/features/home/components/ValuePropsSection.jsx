import { VALUE_PROPS } from "../data/homeData";

export function ValuePropsSection() {
  return (
    <section className="container-x py-10 sm:py-18 lg:py-24">
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {VALUE_PROPS.map(({ icon: Icon, title, text }) => (
          <div key={title} className="surface card-3d p-4 text-center sm:p-6">
            <div className="mx-auto flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-50 to-brand-100 text-brand-700 shadow-xs ring-1 ring-brand-200/60 sm:size-13 sm:rounded-2xl">
              <Icon className="size-4 sm:size-5" />
            </div>
            <h3 className="mt-3 text-xs font-bold text-ink-900 sm:mt-4 sm:text-sm">{title}</h3>
            <p className="mt-1 text-[11px] leading-relaxed text-ink-500 sm:mt-1.5 sm:text-xs">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
