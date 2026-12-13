import {
  ContactStrip,
  FaqSection,
  FeaturedCategories,
  HeroBanner,
  HowItWorks,
  LatestBlog,
  NetworkStats,
  PartnerBand,
  PartnerBenefits,
  ServiceHighlights,
  Testimonials,
} from "@/components/site/home-content";

export default function HomePage() {
  return (
    <>
      <HeroBanner />
      <PartnerBand />
      <FeaturedCategories />
      <HowItWorks />
      <PartnerBenefits />
      <NetworkStats />
      <ServiceHighlights />
      <Testimonials />
      <FaqSection />
      <LatestBlog />
      <ContactStrip />
    </>
  );
}
