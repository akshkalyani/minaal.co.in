import React, { useState } from "react";
import {
  LuArrowDown, LuArrowLeft, LuArrowRight, LuArrowUpRight, LuBoxes,
  LuLayoutDashboard, LuPresentation, LuReceiptText,
} from "react-icons/lu";
import { AnimatedNumber, Label } from "./ITMotion";

const money = (amount) => `₹${amount.toLocaleString("en-IN")}`;
const monthlyPrice = 2499;
const sites = [
  { place: "150 Feet Ring Road", media: "Hoarding", photo: "rk-night", available: true },
  { place: "Jubilee Chowk", media: "Hoarding", photo: "gulab", available: false },
  { place: "Kalawad Road", media: "Kiosks", photo: "minaal", available: true },
];

function Deck() {
  const [page, setPage] = useState(0);
  const site = sites[page];
  return (
    <div className="it-preview it-deck">
      <h4>Rajkot media plan <span>PPTX</span></h4>
      <figure key={site.photo}>
        <img src={`/it-assets/${site.photo}.webp`} alt={`Outdoor advertising in Rajkot, ${site.media}`} loading="lazy" />
        <figcaption>{site.place}<small>{site.media} · Rajkot</small></figcaption>
      </figure>
      <div className="it-deck-controls">
        <button aria-label="Previous site" onClick={() => setPage((page + sites.length - 1) % sites.length)}><LuArrowLeft /></button>
        <span aria-live="polite">Slide {page + 1} of {sites.length}</span>
        <button aria-label="Next site" onClick={() => setPage((page + 1) % sites.length)}><LuArrowRight /></button>
      </div>
    </div>
  );
}

const invoices = [
  { campaign: "City launch", amount: 85000, paid: true },
  { campaign: "Summer collection", amount: 42500, paid: false },
  { campaign: "Festival campaign", amount: 120000, paid: false },
];

function Invoices() {
  const [dueOnly, setDueOnly] = useState(false);
  const shown = invoices.filter((row) => !dueOnly || !row.paid);
  return (
    <div className="it-preview">
      <h4>Invoices <label><input type="checkbox" checked={dueOnly} onChange={() => setDueOnly(!dueOnly)} /> Unpaid only</label></h4>
      {shown.map(({ campaign, amount, paid }) => (
        <div className="it-record" key={campaign}>
          <div>{campaign}<small>{paid ? "Paid" : "Awaiting payment"}</small></div>
          {money(amount)}
        </div>
      ))}
      <div className="it-total">{dueOnly ? "Outstanding" : "Total billed"}
        <strong>{money(shown.reduce((sum, row) => sum + row.amount, 0))}</strong>
      </div>
    </div>
  );
}

function Inventory() {
  const [availableOnly, setAvailableOnly] = useState(false);
  return (
    <div className="it-preview">
      <h4>Rajkot sites <label><input type="checkbox" checked={availableOnly} onChange={() => setAvailableOnly(!availableOnly)} /> Available only</label></h4>
      {sites.filter((site) => !availableOnly || site.available).map((site) => (
        <div key={site.place} className="it-record">
          <img src={`/it-assets/${site.photo}.webp`} alt="" loading="lazy" />
          <div>{site.place}<small>{site.media}</small></div>
          <span className={site.available ? "it-free" : ""}>{site.available ? "Available" : "Booked"}</span>
        </div>
      ))}
    </div>
  );
}

const metrics = {
  Occupancy: [62, 72, 58, 75, 69, 84],
  Revenue: [175000, 220000, 215000, 290000, 275000, 315000],
};

function Dashboard() {
  const [metric, setMetric] = useState("Occupancy");
  const values = metrics[metric];
  const [month, setMonth] = useState(5);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
  const format = (value) => metric === "Occupancy" ? value + "%" : money(value);
  return (
    <div className="it-preview">
      <h4>Overview
        <select aria-label="Chart metric" value={metric} onChange={(event) => setMetric(event.target.value)}>
          {Object.keys(metrics).map((key) => <option key={key}>{key}</option>)}
        </select>
      </h4>
      <div className="it-metric" aria-live="polite">
        <AnimatedNumber key={metric} value={values[month]} format={format} />
        <small>{months[month]} · {metric}</small>
      </div>
      <div className="it-chart" key={metric}>
        {values.map((value, i) => (
          <button key={i} aria-pressed={month === i} aria-label={`${months[i]} ${format(value)}`} onClick={() => setMonth(i)}>
            <i style={{height: `${value / Math.max(...values) * 82}%`}} />{months[i]}
          </button>
        ))}
      </div>
    </div>
  );
}

const products = [
  {
    name: "PPT Maker", icon: LuPresentation, preview: Deck,
    title: "Turn site photos into a pitch.",
    detail: "Choose locations from your inventory, add sizes and rates, and export a branded PowerPoint or PDF that’s ready to send.",
  },
  {
    name: "Invoicing", icon: LuReceiptText, preview: Invoices,
    title: "Bill each campaign in one place.",
    detail: "Create GST invoices with dates, site charges, and discounts. Share a PDF with your client and see which payments are still due.",
  },
  {
    name: "Inventory Management", icon: LuBoxes, preview: Inventory,
    title: "See what’s available before you quote.",
    detail: "Keep photos, dimensions, rates, and booking dates together for every hoarding and kiosk. Filter by city or availability to build a shortlist.",
  },
  {
    name: "Dashboard", icon: LuLayoutDashboard, preview: Dashboard,
    title: "Know which sites earn their keep.",
    detail: "Follow occupancy and revenue month by month. Find gaps in the booking calendar and see which sites need your sales team’s attention.",
  },
];

export default function ITOOHSuite({ onContact }) {
  const [index, setIndex] = useState(0);
  const { title, detail, preview: Preview, name } = products[index];
  return (
    <section id="it-ooh" className="it-wrap it-section it-suite">
      <div className="it-reveal">
        <Label>Minaal OOH Suite</Label>
        <h2>One suite for <em>outdoor advertising.</em></h2>
        <p>Four tools for out-of-home (OOH) agencies and media owners.</p>
      </div>
      <div className="it-product-nav" role="group" aria-label="Explore the four tools">
        {products.map(({ name, icon: Icon }, i) => (
          <button key={name} aria-pressed={i === index} onClick={() => setIndex(i)}>
            <Icon />{name}
          </button>
        ))}
      </div>
      <div className="it-product">
        <div className="it-product-detail">
          <div key={name} aria-live="polite">
            <span>0{index + 1} / {name}</span>
            <h3>{title}</h3>
            <p>{detail}</p>
          </div>
          <div className="it-buttons">
            <button className="it-btn it-light" onClick={() => onContact(`I’d like a demo of the OOH Suite, especially ${name}.`)}>
              Request a demo <LuArrowUpRight />
            </button>
            <a href="#it-pricing">See pricing <LuArrowDown /></a>
          </div>
        </div>
        <div className="it-sample">
          <Preview />
          <small>Interactive preview · Sample data</small>
        </div>
      </div>
    </section>
  );
}

export function ITPricing({ onContact }) {
  const [yearly, setYearly] = useState(false);
  const cost = money(monthlyPrice * (yearly ? 10 : 1));
  const period = yearly ? "year" : "month";
  return (
    <section className="it-wrap it-section it-pricing" id="it-pricing">
      <div className="it-price-panel it-reveal">
        <div>
          <Label>OOH Suite pricing</Label>
          <h2>All four tools, <em>one plan.</em></h2>
          <p>PPT Maker, GST invoicing, inventory management, and the dashboard for your agency.</p>
          <div className="it-cycle" role="group" aria-label="Billing cycle">
            <button aria-pressed={!yearly} onClick={() => setYearly(false)}>Monthly</button>
            <button aria-pressed={yearly} onClick={() => setYearly(true)}>Yearly · 2 months free</button>
          </div>
          <div className="it-price" aria-live="polite">
            From <strong key={cost}>{cost}</strong> / {period} + GST
          </div>
          <button className="it-btn it-primary" onClick={() => onContact(`I’m interested in the full OOH Suite starting at ${cost} per ${period} + GST. Can we arrange a demo?`)}>
            Request a demo <LuArrowUpRight />
          </button>
        </div>
        <img src="/it-assets/billboard.webp" width="1254" height="1254" alt="" loading="lazy" />
      </div>
    </section>
  );
}
