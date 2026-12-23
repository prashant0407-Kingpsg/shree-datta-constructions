import { ArrowDownRight, ArrowUpRight, Phone } from 'lucide-react';
import { COMPANY_INFO, HERO_HIGHLIGHTS, IMAGES } from '../data/siteData';

export function HeroSection() {
  return (
    <section id="home" className="relative flex min-h-[92vh] flex-col justify-between bg-[#0c1c33]">
      {/* Background photograph with calibrated navy gradient scrim */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src={IMAGES.heroBg}
          alt="Modern white and timber residential architecture designed with structural precision"
          className="h-full w-full object-cover object-center"
          loading="eager"
          decoding="async"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(100deg, rgba(9,20,38,0.95) 0%, rgba(12,28,51,0.84) 42%, rgba(12,28,51,0.42) 72%, rgba(12,28,51,0.28) 100%)',
          }}
        />
      </div>

      {/* Hero foreground content */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-center px-6 pb-16 pt-32 lg:px-10">
        <div className="max-w-2xl">
          <p className="mb-5 text-xs font-medium tracking-[0.18em] text-[#e3bd63]">
            Civil Engineering &amp; Design · {COMPANY_INFO.shortLocation}
          </p>

          <h1 className="font-display text-[clamp(2.5rem,5vw,4.1rem)] font-semibold leading-[1.08] tracking-[-0.015em] text-white">
            Your Dream. Our Design.{' '}
            <span className="font-normal italic text-[#e3bd63]">Stronger Tomorrow.</span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
            Residential and commercial construction planning, 2D AutoCAD drafting, 3D interior and
            elevation design, renovation guidance, and contractor-ready working drawings.
          </p>

          <div className="mt-8 flex flex-col gap-1 border-t border-white/15 pt-5 text-sm text-white/90 sm:flex-row sm:items-center sm:gap-3">
            <span className="font-display text-base italic text-white">
              {COMPANY_INFO.engineer}
            </span>
            <span aria-hidden="true" className="hidden text-[#e3bd63] sm:inline">
              ·
            </span>
            <span className="text-xs font-medium tracking-[0.12em] text-[#e3bd63]">
              {COMPANY_INFO.credential}
            </span>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-4">
            <a
              href="#enquiry"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-md bg-[#c89b3c] px-6 py-3 text-sm font-semibold text-[#0c1c33] transition-colors duration-150 hover:bg-[#b3882f]"
            >
              Request Consultation
              <ArrowUpRight className="h-4 w-4" />
            </a>
            <a
              href="#projects"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-md border border-white/30 bg-white/5 px-6 py-3 text-sm font-medium text-white backdrop-blur-sm transition-colors duration-150 hover:bg-white/15"
            >
              View Projects
              <ArrowDownRight className="h-4 w-4" />
            </a>
            <a
              href={COMPANY_INFO.phoneHref}
              className="inline-flex min-h-[46px] items-center gap-2 px-3 py-3 text-sm font-medium text-white/90 transition-colors hover:text-[#e3bd63]"
            >
              <Phone className="h-4 w-4 text-[#e3bd63]" />
              <span className="tabular-nums">{COMPANY_INFO.phoneDisplay}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Full-width 4-column studio summary strip below hero */}
      <div className="relative z-10 border-t border-white/15 bg-[#0c1c33]/92 backdrop-blur-sm">
        <div className="mx-auto grid max-w-[1280px] grid-cols-2 divide-x divide-y divide-white/10 lg:grid-cols-4 lg:divide-y-0">
          {HERO_HIGHLIGHTS.map((item) => (
            <div key={item.label} className="px-6 py-5 lg:px-8">
              <p className="text-sm font-semibold text-white">{item.value}</p>
              <p className="mt-0.5 text-xs text-white/65">{item.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
