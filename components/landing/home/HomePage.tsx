'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState, type CSSProperties } from 'react';
import { homeTokenVars, isSeasonalHeroActive, isSeasonalHeroLocalDateActive } from '@/lib/home/content';
import { AppShell } from './AppShell';
import { NewYearHero } from './NewYearHero';
import { FaqAndContact } from './FaqAndContact';
import { Hero } from './Hero';
import { HomeProvider } from './HomeProvider';
// import { MeetTrainersSection } from './MeetTrainersSection';
import { PlacementDeskSection } from './PlacementDeskSection';
// import { PlacementJourneySection } from './PlacementJourneySection';
import { PlansAndBatch } from './PlansAndBatch';
import { Stories } from './Stories';
import { ContactSupportSection } from '@/components/landing/ContactSupportSection';
import { SiteFooter } from '@/components/layout/Footer';

const NewYearGiftPopup = dynamic(() => import('./NewYearGiftPopup').then((module) => module.NewYearGiftPopup), {
  ssr: false,
});

export function HomePage() {
  const [seasonalActive, setSeasonalActive] = useState<boolean>(() => isSeasonalHeroActive());
  const [offerWindowActive, setOfferWindowActive] = useState(false);

  useEffect(() => {
    // Check for QA override in query string: ?theme=diwali or ?theme=default
    const qaOverrideAllowed =
      process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_DIWALI_THEME_QA === 'true';
    if (qaOverrideAllowed && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const themeOverride = params.get('theme');
      if (themeOverride) {
        setSeasonalActive(isSeasonalHeroActive(themeOverride));
      }
    }
  }, []);

  useEffect(() => {
    setOfferWindowActive(isSeasonalHeroLocalDateActive());
  }, []);

  return (
    <HomeProvider>
      <div className="sl-home min-h-screen bg-[var(--bg)] text-[var(--ink)]" style={homeTokenVars as CSSProperties}>
        <AppShell>
          {/* Seasonal hero: New Year when `seasonalHero.enabled` is true (and optional date window if useDateWindow).
              Turn off: set `seasonalHero.enabled = false` in `lib/home/content.ts`.
              QA: ?theme=diwali or ?theme=default (production needs NEXT_PUBLIC_DIWALI_THEME_QA=true).
          */}
          {seasonalActive ? <NewYearHero /> : <Hero />}
          {/* <PlacementJourneySection /> */}
          <PlacementDeskSection />
          {/* <MeetTrainersSection /> */}
          <Stories />
          <PlansAndBatch />
          <FaqAndContact />
          <ContactSupportSection />
        </AppShell>
      </div>
      {offerWindowActive && <NewYearGiftPopup />}
      <SiteFooter />
    </HomeProvider>
  );
}
