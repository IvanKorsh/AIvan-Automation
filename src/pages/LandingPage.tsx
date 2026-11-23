import { useEffect, useState } from 'react';
import { AiConsultant } from '../components/AiConsultant';
import { AuditForm } from '../components/AuditForm';
import { CaseCarousel } from '../components/CaseCarousel';
import { CaseModal } from '../components/CaseModal';
import { Footer } from '../components/Footer';
import { Hero } from '../components/Hero';
import { MonitoringSection } from '../components/MonitoringSection';
import { Navbar } from '../components/Navbar';
import { fetchCaseStudies } from '../services/caseStudies';
import type { CaseStudy } from '../types/caseStudy';

export function LandingPage() {
  const [cases, setCases] = useState<CaseStudy[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCase, setSelectedCase] = useState<CaseStudy | null>(null);
  const [auditPrefill, setAuditPrefill] = useState('');

  useEffect(() => {
    let active = true;
    fetchCaseStudies({ fallbackToSeedsIfEmpty: true })
      .then((data) => {
        if (active) setCases(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#0A0E17] text-[#DFE2EF]">
      <Navbar />
      <main>
        <Hero />
        <CaseCarousel cases={cases} loading={loading} onSelectCase={setSelectedCase} />
        <AiConsultant onBookAutomation={setAuditPrefill} />
        <MonitoringSection />
        <AuditForm prefilledNotes={auditPrefill} />
      </main>
      <Footer />
      <CaseModal caseStudy={selectedCase} onClose={() => setSelectedCase(null)} />
    </div>
  );
}
