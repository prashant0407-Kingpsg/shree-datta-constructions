import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Maximize2 } from 'lucide-react';
import { apiFetch } from '../api/client';
import {
  DEFAULT_GALLERY_ITEMS,
  GALLERY_CATEGORIES,
  IMAGES,
} from '../data/siteData';
import type { GalleryItem, PublicProject } from '../types';
import { LightboxModal } from './LightboxModal';
import { ResilientImage } from './ResilientImage';

interface ProjectsGallerySectionProps {
  onEnquireProject: (projectType: string, projectTitle: string) => void;
}

export function ProjectsGallerySection({
  onEnquireProject,
}: ProjectsGallerySectionProps) {
  const [projects, setProjects] = useState<GalleryItem[]>(DEFAULT_GALLERY_ITEMS);
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Hydrate published portfolio projects from existing backend endpoint without altering APIs.
  useEffect(() => {
    let active = true;
    apiFetch<{ data?: PublicProject[] }>('/projects/public')
      .then((res) => {
        if (!active || !Array.isArray(res.data) || res.data.length === 0) return;
        const mapped: GalleryItem[] = res.data.map((p) => ({
          id: p.id,
          category: p.category,
          title: p.title,
          location: p.location || 'Kolhapur',
          scope: p.scope || 'Planning & Design',
          img: p.image_url || IMAGES.residentialHome,
          alt: `${p.title} - ${p.category} project by Shree Datta Constructions`,
          description:
            p.description ||
            `${p.scope || 'Planning & Design'} delivered in ${p.location || 'Kolhapur'}.`,
        }));
        setProjects(mapped);
      })
      .catch(() => {
        // Keep real default portfolio photos if DB is not connected yet.
      });
    return () => {
      active = false;
    };
  }, []);

  const featuredItems = useMemo(() => {
    const marked = DEFAULT_GALLERY_ITEMS.filter((item) => item.featured);
    return marked.slice(0, 2);
  }, []);

  const filteredItems = useMemo(
    () =>
      projects.filter(
        (item) => activeFilter === 'All' || item.category === activeFilter
      ),
    [projects, activeFilter]
  );

  const openFeaturedInLightbox = (item: GalleryItem) => {
    setActiveFilter('All');
    const idx = projects.findIndex((p) => p.title === item.title);
    if (idx >= 0) {
      setLightboxIndex(idx);
    } else {
      setLightboxIndex(0);
    }
  };

  return (
    <section id="projects" className="border-t border-[#e2e5ea] bg-white py-20 lg:py-28">
      <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
        {/* Featured Projects Showcase */}
        <div className="reveal-block flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#b3882f]">
              Featured Projects
            </p>
            <h2 className="mt-3 text-[clamp(2rem,3.5vw,2.9rem)] font-semibold leading-[1.12] text-[#0c1c33]">
              A portfolio built on{' '}
              <span className="font-normal italic text-[#b3882f]">clarity and detail.</span>
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-[#64748b]">
            Selected architectural elevations, interior environments, floor plans, and structural
            working drawing sets.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {featuredItems.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openFeaturedInLightbox(item)}
              className={`reveal-block group relative overflow-hidden rounded-lg border border-[#e2e5ea] bg-[#0c1c33] text-left ${
                idx === 0 ? 'lg:col-span-7' : 'lg:col-span-5'
              }`}
            >
              <div className="aspect-[16/10] w-full overflow-hidden lg:h-[360px] lg:aspect-auto">
                <ResilientImage
                  src={item.img}
                  alt={item.alt}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-[#0c1c33]/90 via-[#0c1c33]/25 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-6 text-white">
                <div>
                  <p className="text-xs text-[#e3bd63]">
                    {item.category} · {item.location}
                  </p>
                  <h3 className="mt-1.5 text-2xl font-semibold text-white">{item.title}</h3>
                  <p className="mt-1 max-w-md text-xs text-white/80">{item.scope}</p>
                </div>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition-colors group-hover:bg-[#c89b3c] group-hover:text-[#0c1c33]">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
            </button>
          ))}
        </div>

        {/* Project Gallery with interactive filter bar & Lightbox */}
        <div
          id="gallery"
          className="mt-20 flex flex-col justify-between gap-6 border-t border-[#e2e5ea] pt-14 lg:flex-row lg:items-center"
        >
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-[#b3882f]">
              Project Gallery
            </p>
            <h3 className="mt-1.5 text-2xl font-semibold text-[#0c1c33]">
              Browse by Discipline
            </h3>
          </div>

          <div
            role="tablist"
            aria-label="Filter projects by category"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-[#f4f5f7] p-1"
          >
            {GALLERY_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={activeFilter === category}
                onClick={() => setActiveFilter(category)}
                className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold transition-colors duration-150 ${
                  activeFilter === category
                    ? 'bg-[#0c1c33] text-white shadow-sm'
                    : 'text-[#475569] hover:text-[#0c1c33]'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="mt-10 rounded-lg border border-[#e2e5ea] bg-[#f8f9fb] px-6 py-14 text-center">
            <p className="text-sm text-[#475569]">
              No published items in {activeFilter} yet.
            </p>
            <button
              type="button"
              onClick={() => setActiveFilter('All')}
              className="mt-4 rounded-md bg-[#0c1c33] px-4 py-2 text-xs font-semibold text-white"
            >
              Show All Projects
            </button>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="group relative flex flex-col overflow-hidden rounded-lg border border-[#e2e5ea] bg-white text-left transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#f4f5f7]">
                  <ResilientImage
                    src={item.img}
                    alt={item.alt}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                  />
                  <span className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#0c1c33]/80 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <Maximize2 className="h-4 w-4" />
                  </span>
                </div>
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <p className="text-xs text-[#64748b]">
                      {item.category} · {item.location}
                    </p>
                    <h4 className="mt-1.5 font-display text-xl font-semibold text-[#0c1c33]">
                      {item.title}
                    </h4>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#64748b]">
                    {item.description}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <LightboxModal
        items={filteredItems}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
        onEnquire={onEnquireProject}
      />
    </section>
  );
}
