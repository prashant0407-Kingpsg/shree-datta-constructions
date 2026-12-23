import { useEffect } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { GalleryItem } from '../types';
import { ResilientImage } from './ResilientImage';

interface LightboxModalProps {
  items: GalleryItem[];
  index: number | null;
  onClose: () => void;
  onChangeIndex: (next: number) => void;
  onEnquire: (projectType: string, projectTitle: string) => void;
}

export function LightboxModal({
  items,
  index,
  onClose,
  onChangeIndex,
  onEnquire,
}: LightboxModalProps) {
  const item = index !== null ? items[index] : null;

  useEffect(() => {
    if (index === null || !item) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onChangeIndex((index - 1 + items.length) % items.length);
      if (e.key === 'ArrowRight') onChangeIndex((index + 1) % items.length);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [index, item, items.length, onClose, onChangeIndex]);

  if (index === null || !item) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Project preview: ${item.title}`}
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#091426]/90 p-4 backdrop-blur-sm sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-fade-in relative grid max-h-[90vh] w-full max-w-5xl grid-cols-1 overflow-hidden rounded-lg border border-white/10 bg-white shadow-2xl lg:grid-cols-12">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close lightbox"
          className="absolute right-3 top-3 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#0c1c33]/85 text-white transition-colors hover:bg-[#0c1c33]"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Image pane */}
        <div className="relative flex items-center justify-center bg-[#0c1c33] lg:col-span-8">
          <div className="aspect-[4/3] w-full lg:aspect-auto lg:h-[540px]">
            <ResilientImage
              src={item.img}
              alt={item.alt}
              loading="eager"
              className="h-full w-full object-contain bg-[#091426]"
            />
          </div>

          {items.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => onChangeIndex((index - 1 + items.length) % items.length)}
                aria-label="Previous project"
                className="absolute left-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#0c1c33] transition-colors hover:bg-white"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => onChangeIndex((index + 1) % items.length)}
                aria-label="Next project"
                className="absolute right-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#0c1c33] transition-colors hover:bg-white"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {/* Metadata sidebar */}
        <div className="flex flex-col justify-between overflow-y-auto p-6 lg:col-span-4 lg:p-8">
          <div>
            <div className="flex items-center justify-between text-xs text-[#64748b]">
              <span className="font-semibold tracking-[0.14em] text-[#b3882f]">
                {item.category}
              </span>
              <span className="font-mono-nums">
                {index + 1} / {items.length}
              </span>
            </div>

            <h3 className="mt-3 text-2xl font-semibold text-[#0c1c33]">{item.title}</h3>
            <p className="mt-4 text-sm leading-relaxed text-[#475569]">{item.description}</p>

            <dl className="mt-6 space-y-3 border-t border-[#e2e5ea] pt-5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[#64748b]">Category</dt>
                <dd className="font-medium text-[#0c1c33]">{item.category}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#64748b]">Scope</dt>
                <dd className="text-right font-medium text-[#0c1c33]">{item.scope}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#64748b]">Location</dt>
                <dd className="text-right font-medium text-[#0c1c33]">{item.location}</dd>
              </div>
            </dl>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onEnquire(item.category, item.title);
            }}
            className="mt-8 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#c89b3c] px-5 py-2.5 text-sm font-semibold text-[#0c1c33] transition-colors hover:bg-[#b3882f]"
          >
            Enquire About This Project
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
