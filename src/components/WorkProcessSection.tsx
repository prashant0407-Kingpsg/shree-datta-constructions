import { IMAGES, WORK_PROCESS_STEPS } from '../data/siteData';
import { ResilientImage } from './ResilientImage';

export function WorkProcessSection() {
  return (
    <section id="process" className="border-t border-[#e2e5ea] bg-white py-20 lg:py-28">
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-stretch gap-12 px-6 lg:grid-cols-12 lg:gap-16 lg:px-10">
        <div className="reveal-block flex flex-col justify-between lg:col-span-5">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-[#b3882f]">
              Work Process
            </p>
            <h2 className="mt-3 text-[clamp(2rem,3.5vw,2.8rem)] font-semibold leading-[1.12] text-[#0c1c33]">
              A transparent path from{' '}
              <span className="font-normal italic text-[#b3882f]">idea to build.</span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#475569]">
              Five deliberate milestones keep drawing approvals, technical coordination, and site
              handover clear and predictable.
            </p>
          </div>

          <div className="mt-8 overflow-hidden rounded-lg border border-[#e2e5ea] bg-[#f4f5f7]">
            <div className="aspect-[4/3] w-full">
              <ResilientImage
                src={IMAGES.draftingStudio}
                alt="Architectural studio desk with 2D floor plans, steel scale ruler, and material swatches"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        <ol className="reveal-block flex flex-col justify-center divide-y divide-[#e2e5ea] border-y border-[#e2e5ea] lg:col-span-7">
          {WORK_PROCESS_STEPS.map((step) => (
            <li
              key={step.num}
              className="grid grid-cols-12 items-start gap-4 py-7 transition-colors hover:bg-[#f8f9fb] sm:px-4"
            >
              <span className="font-mono-nums col-span-2 pt-1 text-sm font-medium text-[#b3882f] sm:col-span-1">
                {step.num}
              </span>
              <div className="col-span-10 sm:col-span-11">
                <h3 className="text-xl font-semibold text-[#0c1c33]">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                  {step.description}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
