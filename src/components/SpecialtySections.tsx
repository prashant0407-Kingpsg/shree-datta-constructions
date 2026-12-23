import { ArrowRight, Check } from 'lucide-react';
import { SPECIALTY_SECTIONS } from '../data/siteData';
import { ResilientImage } from './ResilientImage';

interface SpecialtySectionsProps {
  onSelectService: (projectType: string) => void;
}

export function SpecialtySections({ onSelectService }: SpecialtySectionsProps) {
  return (
    <div>
      {SPECIALTY_SECTIONS.map((sec) => (
        <section
          key={sec.id}
          id={sec.id}
          className={`border-t border-[#e2e5ea] py-20 lg:py-24 ${
            sec.surface === 'light' ? 'bg-[#f4f5f7]' : 'bg-white'
          }`}
        >
          <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-stretch gap-10 px-6 lg:grid-cols-12 lg:gap-16 lg:px-10">
            <div
              className={`reveal-block lg:col-span-6 ${sec.reverse ? 'lg:order-2' : 'lg:order-1'}`}
            >
              <div className="aspect-[4/3] h-full overflow-hidden rounded-lg border border-[#e2e5ea] bg-[#0c1c33]/5 lg:aspect-auto lg:min-h-[380px]">
                <ResilientImage
                  src={sec.image}
                  alt={sec.imageAlt}
                  className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                />
              </div>
            </div>

            <div
              className={`reveal-block flex flex-col justify-center lg:col-span-6 ${
                sec.reverse ? 'lg:order-1' : 'lg:order-2'
              }`}
            >
              <p className="text-xs font-semibold tracking-[0.16em] text-[#b3882f]">
                {sec.kicker}
              </p>
              <h2 className="mt-3 text-[clamp(1.75rem,3vw,2.45rem)] font-semibold leading-[1.16] text-[#0c1c33]">
                {sec.title}
              </h2>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#475569]">
                {sec.summary}
              </p>

              <ul className="mt-6 space-y-3 border-t border-[#dde1e8] pt-6">
                {sec.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5 text-sm text-[#1e293b]">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#c89b3c]" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8">
                <button
                  type="button"
                  onClick={() => onSelectService(sec.projectType)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#0c1c33] px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#1b365d]"
                >
                  Discuss {sec.kicker}
                  <ArrowRight className="h-4 w-4 text-[#e3bd63]" />
                </button>
              </div>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
