"use client";

import { useEffect, useState } from "react";
import { LandingFeatures } from "./_components/LandingFeatures";
import { LandingHero } from "./_components/LandingHero";
import { LandingJourney } from "./_components/LandingJourney";
import { LandingSponsors } from "./_components/LandingSponsors";
import { LandingSurfaces } from "./_components/LandingSurfaces";
import { LandingTracks } from "./_components/LandingTracks";
import type { NextPage } from "next";
import { useOgnefStore } from "~~/services/ognef/projectionStore";
import type { PersonaMode } from "~~/types/ognef";

const Landing: NextPage = () => {
  const storedPersona = useOgnefStore(s => s.persona);
  const setPersona = useOgnefStore(s => s.setPersona);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // The persisted persona is only known client-side, so the first paint has to
  // match what the server rendered or React throws away the hydrated tree.
  const persona: PersonaMode = mounted ? storedPersona : "b2c";

  return (
    <div className="flex grow flex-col">
      <LandingHero persona={persona} onPersonaChange={setPersona} />
      <div className="mx-auto w-full max-w-6xl px-6 pb-24">
        <LandingSponsors />
        <LandingFeatures persona={persona} />
        <LandingJourney />
        <LandingTracks />
        <LandingSurfaces />
      </div>
    </div>
  );
};

export default Landing;
