import React, { useEffect, useLayoutEffect, useState } from "react";
import {
  LuArrowUpRight, LuCloudCog, LuCodeXml, LuDatabaseZap, LuFactory,
  LuGlobe, LuMessagesSquare, LuPlus, LuSearch, LuWorkflow,
} from "react-icons/lu";
import { Label } from "./ITMotion";
import ITWhatsAppCRM from "./ITWhatsAppCRM";

const services = [
  {
    id: "it-tools", icon: LuCodeXml, title: "Custom tool development",
    text: "Replace a spreadsheet your team has outgrown. We build quoting tools, approval flows, client portals, and dashboards around your existing process.",
  },
  {
    id: "it-ai", icon: LuWorkflow, title: "AI workflows & automation",
    text: "Extract order details from emails and PDFs, classify support tickets, and draft replies. Your team can review exceptions before anything goes out.",
  },
  {
    id: "it-erp", icon: LuDatabaseZap, title: "ERP systems",
    text: "Connect purchasing, stock, sales, finance, and HR. Give each team a view of the same order, from the purchase request to final payment.",
  },
  {
    id: "it-factory", icon: LuFactory, title: "Factory software",
    text: "Schedule jobs by machine, issue materials against a bill of materials, and record shift output. Track batches, downtime, quality checks, and dispatches.",
  },
  {
    id: "it-web", icon: LuGlobe, title: "Website development & eCommerce",
    text: "Launch a company site, product catalogue, or online store. We build mobile layouts, content editing, inventory sync, and checkout with UPI and card payments.",
  },
  {
    id: "it-seo", icon: LuSearch, title: "SEO & digital marketing",
    text: "Find the searches that lead to real enquiries. We fix indexing issues, improve local listings, develop landing pages, and measure calls and form submissions.",
  },
  {
    id: "it-wacrm", icon: LuMessagesSquare, title: "WhatsApp CRM & chatbots",
    text: "Route new leads to a shared inbox. Let a chatbot collect the brief, assign a salesperson, and schedule follow-ups in your CRM.",
  },
  {
    id: "it-cloud", icon: LuCloudCog, title: "Cloud hosting & business email",
    text: "Keep domains, branded email, backups, and hosting in one place. We set up Google Workspace or Microsoft 365 and manage access as your team changes.",
  },
];

export default function ITServices({ onContact }) {
  const [active, setActive] = useState(() =>
    services.find(({ id }) => window.location.hash === `#${id}`)?.id || services[0].id
  );
  useEffect(() => {
    function openFromLink() {
      const id = window.location.hash.slice(1);
      if (services.some((service) => service.id === id)) setActive(id);
    }
    window.addEventListener("hashchange", openFromLink);
    return () => window.removeEventListener("hashchange", openFromLink);
  }, []);

  useLayoutEffect(() => {
    if (!active) return;
    const panel = document.getElementById(active);
    // Closing an earlier service can shift this heading behind the fixed header.
    const covered = panel.getBoundingClientRect().top < parseFloat(getComputedStyle(panel).scrollMarginTop);
    if (panel.matches(":target") || (covered && panel.matches(":focus-within"))) {
      panel.scrollIntoView();
    }
  }, [active]);

  return (
    <section className="it-wrap it-section it-services" id="it-services">
      <div className="it-service-heading">
        <div className="it-reveal">
          <Label>IT services</Label>
          <h2>What we <em>build.</em></h2>
        </div>
        <img loading="lazy" alt="" src="/it-assets/robot.webp" width="1254" height="1254" />
      </div>
      <div className="it-service-list">
        {services.map(({ id, icon: Icon, title, text }) => (
          <article key={id} id={id}>
            <h3>
              <button aria-expanded={active === id} aria-controls={id + "-details"}
                onClick={() => setActive(active === id ? null : id)}>
                <Icon />{title}<LuPlus />
              </button>
            </h3>
            <div id={id + "-details"} className="it-details" hidden={active !== id}>
              <p>{text}</p>
              {id === "it-wacrm" && <ITWhatsAppCRM />}
              <button onClick={() => onContact(`I’m interested in ${title}. Can we discuss my project?`)}>
                Discuss this service <LuArrowUpRight />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
