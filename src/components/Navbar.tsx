import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { COMPANY_INFO } from '../data/siteData';

interface NavbarProps {
  onOpenPortal: () => void;
}

const NAV_LINKS = [
  { label: 'About', href: '#about' },
  { label: 'Services', href: '#services' },
  { label: 'Projects', href: '#projects' },
  { label: 'Process', href: '#process' },
  { label: 'Contact', href: '#contact' },
];

export function Navbar({ onOpenPortal }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLinkClick = () => setMobileOpen(false);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-200 ${
        scrolled || mobileOpen
          ? 'border-b border-[#e2e5ea] bg-white/95 text-[#0c1c33] backdrop-blur-md'
          : 'border-b border-white/10 bg-[#0c1c33]/40 text-white backdrop-blur-sm'
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between gap-8 px-6 lg:px-10">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#home"
          className="font-display shrink-0 whitespace-nowrap text-lg font-semibold tracking-tight sm:text-xl"
        >
          {COMPANY_INFO.name}
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={`shrink-0 whitespace-nowrap text-sm font-medium transition-colors duration-150 ${
                scrolled
                  ? 'text-[#334155] hover:text-[#0c1c33]'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex shrink-0 items-center gap-3">
          <a
            href="#enquiry"
            className="hidden shrink-0 whitespace-nowrap rounded-md bg-[#c89b3c] px-4 py-2 text-xs font-semibold text-[#0c1c33] transition-colors duration-150 hover:bg-[#b3882f] sm:inline-flex"
          >
            Start Project
          </a>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-md border md:hidden ${
              scrolled || mobileOpen
                ? 'border-[#e2e5ea] text-[#0c1c33]'
                : 'border-white/25 text-white'
            }`}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="animate-fade-in border-t border-[#e2e5ea] bg-white px-6 py-5 text-[#0c1c33] shadow-md md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={handleLinkClick}
                className="flex min-h-[44px] items-center border-b border-[#f1f3f6] text-sm font-medium text-[#1e293b] transition-colors hover:text-[#c89b3c]"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenPortal();
              }}
              className="flex min-h-[44px] items-center border-b border-[#f1f3f6] text-left text-sm font-medium text-[#475569] transition-colors hover:text-[#0c1c33]"
            >
              Staff Portal
            </button>
            <a
              href="#enquiry"
              onClick={handleLinkClick}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#c89b3c] px-5 text-sm font-semibold text-[#0c1c33]"
            >
              Start Project
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
