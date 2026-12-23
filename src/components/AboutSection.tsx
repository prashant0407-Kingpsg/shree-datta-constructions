import { CheckCircle2 } from 'lucide-react';
import { COMPANY_INFO, IMAGES } from '../data/siteData';
import { ResilientImage } from './ResilientImage';

const PILLARS = [
  'Disciplined structural planning and AutoCAD precision',
  'Practical space utilization suited for Indian homes and businesses',
  'Detailed, contractor-ready working and MEP drawing sets',
  'Direct engineer consultation throughout planning and execution',
];

export function AboutSection() {
  return (
    <section id="about" className="bg-white py-20 lg:py-28">
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-stretch gap-12 px-6 lg:grid-cols-12 lg:gap-16 lg:px-10">
        {/* Visual column */}
        <div className="reveal-block relative lg:col-span-6">
          <div className="h-full min-h-[340px] overflow-hidden rounded-lg border border-[#e2e5ea] bg-[#f4f5f7]">
            <ResilientImage
              src={IMAGES.civilSite}
              alt="Active construction site with structural blueprints laid on a table next to safety helmet"
              className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
            />
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-[#64748b]">
            <span>{COMPANY_INFO.engineer} · {COMPANY_INFO.credential}</span>
            <span>{COMPANY_INFO.shortLocation}</span>
          </div>
        </div>

        {/* Copy column */}
        <div className="reveal-block flex flex-col justify-center lg:col-span-6">
          <p className="text-xs font-semibold tracking-[0.16em] text-[#b3882f]">
            About Shree Datta Constructions
          </p>
          <h2 className="mt-3 text-[clamp(2rem,3.5vw,2.9rem)] font-semibold leading-[1.14] text-[#0c1c33]">
            Where structural engineering meets{' '}
            <span className="font-normal italic text-[#b3882f]">practical design.</span>
          </h2>

          <p className="mt-6 text-base leading-relaxed text-[#475569]">
            Shree Datta Constructions delivers complete civil engineering, residential and
            commercial planning, 3D interior and exterior visualisation, renovation advisory, and
            technical working drawing services across Kolhapur.
          </p>
          <p className="mt-4 text-base leading-relaxed text-[#475569]">
            Led by {COMPANY_INFO.engineer} ({COMPANY_INFO.credential}), every project moves from
            first sketch to buildable execution sheet with strict attention to daylight, spatial
            flow, cost clarity, and structural safety.
          </p>

          <ul className="mt-8 grid grid-cols-1 gap-3.5 border-t border-[#e2e5ea] pt-7 sm:grid-cols-2">
            {PILLARS.map((pillar) => (
              <li key={pillar} className="flex items-start gap-2.5 text-sm leading-snug text-[#1e293b]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#c89b3c]" />
                <span>{pillar}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
