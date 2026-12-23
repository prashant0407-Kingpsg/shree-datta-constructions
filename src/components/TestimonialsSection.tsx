import { TESTIMONIALS } from '../data/siteData';

export function TestimonialsSection() {
  return (
    <section
      id="testimonials"
      className="border-t border-[#e2e5ea] bg-[#0c1c33] py-20 text-white lg:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
        <div className="reveal-block max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-[#e3bd63]">
            Client Testimonials
          </p>
          <h2 className="mt-3 text-[clamp(2rem,3.5vw,2.75rem)] font-semibold leading-[1.14] text-white">
            Trusted by homeowners and{' '}
            <span className="font-normal italic text-[#e3bd63]">business owners.</span>
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-10 border-t border-white/15 pt-10 md:grid-cols-3">
          {TESTIMONIALS.map((item) => (
            <figure key={item.author} className="reveal-block flex flex-col justify-between">
              <blockquote className="text-sm leading-relaxed text-white/85">
                &ldquo;{item.quote}&rdquo;
              </blockquote>
              <figcaption className="mt-6 border-t border-white/10 pt-4">
                <p className="font-display text-lg font-medium text-white">{item.author}</p>
                <p className="mt-0.5 text-xs text-[#e3bd63]">{item.role}</p>
                <p className="mt-0.5 text-xs text-white/60">{item.location}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
