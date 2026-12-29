import React, { useEffect, useRef, useState } from "react";
import SEOHead from "../website/components/SEOHead";
import ITNavbar from "./components/ITNavbar";
import ITHero from "./components/ITHero";
import ITOOHSuite, { ITPricing } from "./components/ITOOHSuite";
import ITServices from "./components/ITServices";
import ITProcess from "./components/ITProcess";
import ITCTA from "./components/ITCTA";
import ITFooter from "./components/ITFooter";
import "./components/IT.css";

const organization = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Minaal IT Solutions",
  keywords: "OOH software, custom software development, AI workflows, ERP, factory software, websites, SEO, Rajkot",
  url: "https://it.minaal.co.in/",
  logo: "https://it.minaal.co.in/it-assets/mark.webp",
  telephone: "+91-9825076797",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Rajkot",
    addressRegion: "Gujarat",
    addressCountry: "IN",
  },
};

export default function ITHome() {
  const root = useRef(null);
  const [inquiry, setInquiry] = useState(null);

  useEffect(() => {
    const icon = document.querySelector('link[rel="icon"]');
    const originalIcon = icon.href;
    icon.href = "/it-assets/mark.webp";
    icon.type = "image/webp";
    const destination = document.getElementById(window.location.hash.slice(1));
    if (destination) destination.scrollIntoView({ behavior: "instant" });

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("it-visible");
          observer.unobserve(entry.target);
        }
      }
    }, { rootMargin: "0px 0px -5%" });
    root.current.querySelectorAll(".it-reveal").forEach((item) => observer.observe(item));
    return () => {
      icon.href = originalIcon;
      icon.type = "image/png";
      observer.disconnect();
    };
  }, []);

  return (
    <div className="it-root" ref={root}>
      <svg width="0" height="0" className="it-sr" aria-hidden="true">
        <filter id="it-glass" colorInterpolationFilters="sRGB">
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  6 6 6 1 -1.15" />
        </filter>
      </svg>
      <SEOHead
        title="Minaal IT Solutions | Custom Software, AI Workflows & OOH Suite"
        description="Explore Minaal’s OOH software for presentations, GST invoicing, inventory and reporting. Based in Rajkot, we build custom tools, ERP systems, factory software and websites."
        canonical={organization.url}
        image="https://it.minaal.co.in/it-assets/ribbon.webp"
        organization={organization}
      />
      <ITNavbar onContact={setInquiry} />
      <main>
        <ITHero />
        <ITOOHSuite onContact={setInquiry} />
        <ITServices onContact={setInquiry} />
        <ITPricing onContact={setInquiry} />
        <ITProcess />
        <ITCTA inquiry={inquiry} onContact={setInquiry} />
      </main>
      <ITFooter />
    </div>
  );
}
