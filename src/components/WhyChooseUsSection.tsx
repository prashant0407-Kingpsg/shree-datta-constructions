import { WHY_CHOOSE_ITEMS } from '../data/siteData';

export function WhyChooseUsSection() {
  return (
    <section id="why-us" className="border-t border-[#e2e5ea] bg-[#f4f5f7] py-20 lg:py-28">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
        <div className="reveal-block max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-[#b3882f]">
            Why Choose Us
          </p>
          <h2 className="mt-3 text-[clamp(2rem,3.5vw,2.9rem)] font-semibold leading-[1.12] text-[#0c1c33]">
            Engineered decisions before a{' '}
            <span className="font-normal italic text-[#b3882f]">single brick is laid.</span>
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-x-10 gap-y-10 border-t border-[#d8dde4] pt-10 md:grid-cols-2 lg:grid-cols-3">
          {WHY_CHOOSE_ITEMS.map((item) => (
            <div key={item.num} className="reveal-block flex flex-col">
              <span className="font-mono-nums text-xs font-medium text-[#b3882f]">
                {item.num}.
              </span>
              <h3 className="mt-3 text-xl font-semibold text-[#0c1c33]">{item.title}</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
