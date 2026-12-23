import { ArrowUpRight, Instagram, Lock, MapPin, Phone } from 'lucide-react';
import { COMPANY_INFO } from '../data/siteData';

interface FooterProps {
  onOpenPortal: () => void;
}

export function Footer({ onOpenPortal }: FooterProps) {
  return (
    <footer className="bg-[#0c1c33] text-white">
      <div className="mx-auto max-w-[1280px] px-6 py-16 lg:px-10">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="font-display text-2xl font-semibold text-white">
              {COMPANY_INFO.name}
            </p>
            <p className="mt-2 font-display text-sm italic text-[#e3bd63]">
              &ldquo;{COMPANY_INFO.tagline}&rdquo;
            </p>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/70">
              Civil engineering, residential and commercial planning, 3D design, renovation, and
              working drawing services in Kolhapur.
            </p>
          </div>

          <div className="lg:col-span-2">
            <h4 className="text-xs font-semibold tracking-[0.14em] text-[#e3bd63]">
              Navigation
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-white/75">
              <li><a href="#home" className="hover:text-white">Home</a></li>
              <li><a href="#about" className="hover:text-white">About</a></li>
              <li><a href="#services" className="hover:text-white">Services</a></li>
              <li><a href="#projects" className="hover:text-white">Projects</a></li>
              <li><a href="#process" className="hover:text-white">Work Process</a></li>
              <li><a href="#contact" className="hover:text-white">Contact</a></li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h4 className="text-xs font-semibold tracking-[0.14em] text-[#e3bd63]">
              Capabilities
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-white/75">
              <li><a href="#residential" className="hover:text-white">Residential Construction</a></li>
              <li><a href="#commercial" className="hover:text-white">Commercial Construction</a></li>
              <li><a href="#interiors" className="hover:text-white">Interior Design</a></li>
              <li><a href="#renovation" className="hover:text-white">Building Renovation</a></li>
              <li><a href="#civil-engineering" className="hover:text-white">Civil Engineering</a></li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h4 className="text-xs font-semibold tracking-[0.14em] text-[#e3bd63]">
              Contact
            </h4>
            <ul className="mt-4 space-y-3 text-sm text-white/75">
              <li>
                <a href={COMPANY_INFO.phoneHref} className="inline-flex items-center gap-2.5 hover:text-white">
                  <Phone className="h-4 w-4 text-[#e3bd63]" />
                  <span className="tabular-nums">{COMPANY_INFO.phoneDisplay}</span>
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#e3bd63]" />
                <span>{COMPANY_INFO.shortLocation}</span>
              </li>
              <li>
                <a
                  href={COMPANY_INFO.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Follow Shree Datta Constructions on Instagram"
                  className="inline-flex items-center gap-2.5 hover:text-white"
                >
                  <Instagram className="h-4 w-4 text-[#e3bd63]" />
                  <span>{COMPANY_INFO.instagramHandle}</span>
                </a>
              </li>
            </ul>

            <button
              type="button"
              onClick={onOpenPortal}
              className="mt-6 inline-flex items-center gap-2 text-xs font-semibold text-[#e3bd63] transition-colors hover:text-white"
            >
              <Lock className="h-3.5 w-3.5" />
              Staff &amp; Admin Portal
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs text-white/60 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {COMPANY_INFO.name}. All rights reserved.</p>
          <p>{COMPANY_INFO.engineer} · {COMPANY_INFO.credential}</p>
        </div>
      </div>
    </footer>
  );
}
