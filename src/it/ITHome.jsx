import React, { useEffect } from "react";
import ITNavbar from "./components/ITNavbar";
import ITHero from "./components/ITHero";
import ITServices from "./components/ITServices";
import ITWhatsAppCRM from "./components/ITWhatsAppCRM";
import ITProcess from "./components/ITProcess";
import ITCTA from "./components/ITCTA";
import ITFooter from "./components/ITFooter";
import "./components/IT.css";

const ITHome = () => {
  useEffect(() => {
    // A font outage should not prevent the route stylesheet from loading.
    const fonts = document.createElement("link");
    fonts.rel = "stylesheet";
    fonts.href =
      "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Sora:wght@300;400;500;600;700;800&display=swap";
    document.head.appendChild(fonts);
    document.title = "Minaal IT Solutions — Technology for Indian Business";
    const meta = document.querySelector('meta[name="description"]');
    if (meta) {
      meta.setAttribute(
        "content",
        "Minaal IT Solutions provides WhatsApp CRM, AI Chatbot, CRM/ERP, hosting, business emails, eCommerce, and SEO for Indian businesses.",
      );
    }
    window.scrollTo(0, 0);
    return () => {
      fonts.remove();
      document.title = "Minaal Publicity — Outdoor Advertising Experts";
    };
  }, []);

  return (
    <div className="it-root">
      {/* Ambient background elements */}
      <div className="it-grid-bg" />
      <div className="it-scanline" />

      {/* CSS-animated 3D-look chrome orb */}
      <div className="it-orb-canvas">
        <div className="it-css-orb" />
      </div>

      {/* Page sections */}
      <ITNavbar />
      <ITHero />
      <ITServices />
      <ITWhatsAppCRM />
      <ITProcess />
      <ITCTA />
      <ITFooter />
    </div>
  );
};

export default ITHome;
