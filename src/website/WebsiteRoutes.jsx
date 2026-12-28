import React, { lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import WebsiteLayout from "./WebsiteLayout.jsx";
import Home from "./pages/Home.jsx";
import About from "./pages/About.jsx";
import Services from "./pages/Services.jsx";
import Portfolio from "./pages/Portfolio.jsx";
import Clients from "./pages/Clients.jsx";
import Contact from "./pages/Contact.jsx";
import CityAdvertisingPage from "./pages/seo/CityAdvertisingPage.jsx";

// Standalone areas
function RedirectToStudio() {
  React.useEffect(() => {
    const { pathname, search, hash } = window.location;
    const path = pathname.replace(/^\/studio(?=\/|$)/i, "") || "/";
    window.location.replace(
      `https://studio.minaal.co.in${path}${search}${hash}`,
    );
  }, []);
  return null;
}

const StudioRoutes =
  process.env.NODE_ENV === "development"
    ? lazy(() => import("../studio/StudioRoutes.jsx"))
    : RedirectToStudio;

function RedirectToIT() {
  React.useEffect(() => {
    const { pathname, search, hash } = window.location;
    const path = pathname.replace(/^\/it(?=\/|$)/i, "") || "/";
    window.location.replace(
      `https://it.minaal.co.in${path}${search}${hash}`,
    );
  }, []);
  return null;
}

const ITRoutes =
  process.env.NODE_ENV === "development"
    ? lazy(() => import("../it/ITRoutes.jsx"))
    : RedirectToIT;

// SEO service pages
const HoardingGujaratPage = lazy(
  () => import("./pages/seo/HoardingGujaratPage.jsx"),
);
const OutdoorAdvertisingGujaratPage = lazy(
  () => import("./pages/seo/OutdoorAdvertisingGujaratPage.jsx"),
);
const OohIndiaPage = lazy(() => import("./pages/seo/OohIndiaPage.jsx"));
const MarketingAgencyGujaratPage = lazy(
  () => import("./pages/seo/MarketingAgencyGujaratPage.jsx"),
);

// SEO city pages
const RajkotPage = lazy(() => import("./pages/seo/RajkotPage.jsx"));
const AhmedabadPage = lazy(() => import("./pages/seo/AhmedabadPage.jsx"));
const SuratPage = lazy(() => import("./pages/seo/SuratPage.jsx"));
const VadodaraPage = lazy(() => import("./pages/seo/VadodaraPage.jsx"));
const MumbaiPage = lazy(() => import("./pages/seo/MumbaiPage.jsx"));

// Legal
const TermsAndConditions = lazy(() => import("./pages/TermsAndConditions.jsx"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy.jsx"));

const WebsiteRoutes = () => (
  <Routes>
    {/* Production serves IT from it.minaal.co.in; this path is for local development. */}
    <Route path="/it/*" element={<ITRoutes />} />

    {/* Production serves Studio from studio.minaal.co.in; this path is for local development. */}
    <Route path="/studio/*" element={<StudioRoutes />} />

    <Route element={<WebsiteLayout />}>
      <Route path="/" element={<Home />} />
      <Route path="/home" element={<Navigate to="/" replace />} />
      <Route path="/about" element={<About />} />
      <Route path="/services" element={<Services />} />
      <Route path="/portfolio" element={<Portfolio />} />
      <Route path="/clients" element={<Clients />} />
      <Route path="/contact" element={<Contact />} />

      <Route
        path="/hoarding-advertising-gujarat"
        element={<HoardingGujaratPage />}
      />
      <Route
        path="/outdoor-advertising-gujarat"
        element={<OutdoorAdvertisingGujaratPage />}
      />
      <Route path="/ooh-advertising-india" element={<OohIndiaPage />} />
      <Route
        path="/marketing-agency-gujarat"
        element={<MarketingAgencyGujaratPage />}
      />

      <Route path="/hoarding-advertising-rajkot" element={<RajkotPage />} />
      <Route
        path="/hoarding-advertising-ahmedabad"
        element={<AhmedabadPage />}
      />
      <Route path="/hoarding-advertising-surat" element={<SuratPage />} />
      <Route path="/hoarding-advertising-vadodara" element={<VadodaraPage />} />
      <Route path="/hoarding-advertising-mumbai" element={<MumbaiPage />} />

      <Route
        path="/hoardings/:city"
        element={<CityAdvertisingPage type="hoardings" />}
      />
      <Route
        path="/outdoor/:city"
        element={<CityAdvertisingPage type="outdoor" />}
      />
      <Route
        path="/flex-banner/:city"
        element={<CityAdvertisingPage type="flex" />}
      />

      <Route path="/terms" element={<TermsAndConditions />} />
      <Route path="/privacy-policy" element={<PrivacyPolicy />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Routes>
);

export default WebsiteRoutes;
