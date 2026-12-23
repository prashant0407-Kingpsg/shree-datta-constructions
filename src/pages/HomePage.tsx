import { useEffect, useState } from 'react';
import { AboutSection } from '../components/AboutSection';
import { EnquiryContactSection } from '../components/EnquiryContactSection';
import { Footer } from '../components/Footer';
import { HeroSection } from '../components/HeroSection';
import { Navbar } from '../components/Navbar';
import { ProjectsGallerySection } from '../components/ProjectsGallerySection';
import { ServicesSection } from '../components/ServicesSection';
import { SpecialtySections } from '../components/SpecialtySections';
import { TestimonialsSection } from '../components/TestimonialsSection';
import { WhyChooseUsSection } from '../components/WhyChooseUsSection';
import { WorkProcessSection } from '../components/WorkProcessSection';

interface HomePageProps {
  onOpenPortal: () => void;
}

export function HomePage({ onOpenPortal }: HomePageProps) {
  const [preselectedType, setPreselectedType] = useState('');
  const [preselectedMessage, setPreselectedMessage] = useState('');

  useEffect(() => {
    const els = Array.from(document.querySelectorAll('.reveal-block'));
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );

    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const jumpToEnquiry = (projectType: string, projectTitle?: string) => {
    setPreselectedType(projectType);
    setPreselectedMessage(
      projectTitle
        ? `I would like to enquire about a project similar to "${projectTitle}".`
        : ''
    );
    document.getElementById('enquiry')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-white text-[#0f172a]">
      <Navbar onOpenPortal={onOpenPortal} />
      <main>
        <HeroSection />
        <AboutSection />
        <ServicesSection onSelectService={(type) => jumpToEnquiry(type)} />
        <SpecialtySections onSelectService={(type) => jumpToEnquiry(type)} />
        <ProjectsGallerySection
          onEnquireProject={(type, title) => jumpToEnquiry(type, title)}
        />
        <WhyChooseUsSection />
        <WorkProcessSection />
        <TestimonialsSection />
        <EnquiryContactSection
          preselectedType={preselectedType}
          preselectedMessage={preselectedMessage}
        />
      </main>
      <Footer onOpenPortal={onOpenPortal} />
    </div>
  );
}
