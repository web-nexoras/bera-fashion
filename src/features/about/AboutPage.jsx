import { AboutHeroSection } from "./components/AboutHeroSection";
import {
  AboutCraftSection,
  AboutStatsSection,
  AboutTeamCtaSection,
  AboutValuesSection,
} from "./components/AboutSections";

export default function AboutPage() {
  return (
    <>
      <AboutHeroSection />
      <AboutStatsSection />
      <AboutValuesSection />
      <AboutCraftSection />
      <AboutTeamCtaSection />
    </>
  );
}
