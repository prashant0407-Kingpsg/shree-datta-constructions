import {
  Armchair,
  ArrowUpRight,
  Building2,
  Compass,
  Droplets,
  LayoutGrid,
  PenTool,
  Sofa,
  Zap,
} from 'lucide-react';
import { CORE_SERVICES, type ServiceItem } from '../data/siteData';

const ICON_MAP: Record<ServiceItem['icon'], typeof PenTool> = {
  PenTool,
  LayoutGrid,
  Armchair,
  Building2,
  Sofa,
  Zap,
  Droplets,
  Compass,
};

interface ServicesSectionProps {
  onSelectService: (projectType: string) => void;
}

export function ServicesSection({ onSelectService }: ServicesSectionProps) {
  return (
    <section id="services" className="border-t border-[#e2e5ea] bg-[#0c1c33] py-20 text-white lg:py-28">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
        <div className="reveal-block flex flex-col justify-between gap-6 border-b border-white/15 pb-10 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#e3bd63]">Our Services</p>
            <h2 className="mt-3 text-[clamp(2rem,3.5vw,2.9rem)] font-semibold leading-[1.12] text-white">
              Technical planning and design for{' '}
              <span className="font-normal italic text-[#e3bd63]">every stage.</span>
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-white/75">
            From initial CAD floor planning to electrical, plumbing, and contractor execution
            drawings — coordinated under one engineering desk.
          </p>
        </div>

        <div className="grid grid-cols-1 divide-y divide-white/10 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
          {CORE_SERVICES.map((service, idx) => {
            const Icon = ICON_MAP[service.icon];
            return (
              <div
                key={service.num}
                className={`reveal-block group flex flex-col justify-between py-8 sm:border-b sm:border-white/10 sm:px-6 ${
                  idx % 4 === 0 ? 'lg:pl-0' : ''
                } ${idx % 4 === 3 ? 'lg:pr-0' : ''} ${
                  idx % 2 === 0 ? 'sm:pl-0 lg:pl-6' : 'sm:pr-0 lg:pr-6'
                } ${idx < 4 ? 'lg:border-b lg:border-white/10' : 'lg:border-b-0'}`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono-nums text-xs text-[#e3bd63]">{service.num}.</span>
                    <Icon className="h-5 w-5 text-[#e3bd63]/85 transition-transform duration-200 group-hover:scale-110" strokeWidth={1.6} />
                  </div>
                  <h3 className="mt-5 text-xl font-semibold text-white">{service.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-white/70">{service.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectService(service.projectType)}
                  className="mt-6 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-[#e3bd63] transition-colors hover:text-white"
                >
                  Enquire About This
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
