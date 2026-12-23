import { useEffect, useState } from 'react';
import { ArrowUp, MessageSquare, Phone } from 'lucide-react';
import { COMPANY_INFO } from '../data/siteData';

interface FloatingActionsProps {
  chatOpen: boolean;
  onToggleChat: () => void;
}

export function FloatingActions({ chatOpen, onToggleChat }: FloatingActionsProps) {
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 420);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="fixed bottom-5 right-4 z-[900] flex flex-col items-end gap-2.5 sm:bottom-6 sm:right-6">
      {showTop && !chatOpen && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#d8dde4] bg-white text-[#0c1c33] shadow-md transition-colors hover:bg-[#f4f5f7]"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      {!chatOpen && (
        <div className="flex items-center gap-2">
          <a
            href={COMPANY_INFO.phoneHref}
            aria-label="Call Shree Datta Constructions"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0c1c33] text-[#e3bd63] shadow-md transition-transform hover:scale-105"
          >
            <Phone className="h-4 w-4" />
          </a>

          <a
            href={COMPANY_INFO.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat on WhatsApp"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#1f7a4c] text-white shadow-md transition-transform hover:scale-105"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
              <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.87 9.87 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.2c-.24.68-1.42 1.3-1.95 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.93-4.37-.14-.2-1.18-1.57-1.18-3 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.77-.36h.56c.18 0 .42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.2-.15.31-.29.48-.15.17-.31.38-.44.51-.15.15-.3.3-.13.6.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38Z" />
            </svg>
          </a>
        </div>
      )}

      <button
        type="button"
        onClick={onToggleChat}
        aria-label="Toggle RUTUILOVEX AI Assistant"
        className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#c89b3c]/40 bg-[#0c1c33] px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-transform hover:scale-[1.03] sm:px-5 sm:text-sm"
      >
        <MessageSquare className="h-4 w-4 text-[#e3bd63]" />
        <span className="whitespace-nowrap">RUTUILOVEX AI</span>
      </button>
    </div>
  );
}
