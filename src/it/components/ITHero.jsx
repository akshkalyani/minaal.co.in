import React, { useRef, useState } from "react";
import { LuArrowDown, LuArrowLeft, LuArrowRight, LuArrowUpRight, LuLayers } from "react-icons/lu";
import { SiMongodb, SiNodedotjs, SiOpenai, SiPython, SiReact, SiVercel } from "react-icons/si";
import { ConstellationField, Label } from "./ITMotion";

const slides = [
  {
    label: "Software & AI studio",
    title: "Software built",
    emphasis: "around you.",
    body: "We build custom software, AI workflows, and a complete toolkit for out-of-home advertising teams.",
    art: "ribbon",
    primary: ["Explore services", "it-services"],
    secondary: ["OOH Suite", "it-ooh"],
  },
  {
    label: "Minaal OOH Suite",
    title: "Outdoor ads,",
    emphasis: "under control.",
    body: "Plan your sites, pitch a campaign, send a GST invoice, and see what’s booked across your network.",
    art: "billboard",
    primary: ["Explore suite", "it-ooh"],
    secondary: ["View pricing", "it-pricing"],
  },
  {
    label: "AI workflows",
    title: "Less admin.",
    emphasis: "More time.",
    body: "Turn incoming enquiries into assigned leads, draft replies, and flag the decisions that need a human.",
    art: "robot",
    primary: ["AI workflows", "it-ai"],
    secondary: ["Get in touch", "it-cta"],
  },
];

const stack = [
  [SiReact, "React"], [SiOpenai, "OpenAI"], [SiNodedotjs, "Node.js"],
  [SiPython, "Python"], [SiMongodb, "MongoDB"], [SiVercel, "Vercel"],
];

export default function ITHero() {
  const [index, setIndex] = useState(0);
  const swipe = useRef(null);
  const slide = slides[index];

  function change(step) {
    setIndex((current) => (current + step + slides.length) % slides.length);
  }

  return (
    <>
      <section
        className="it-hero"
        id="it-hero"
        aria-label="Minaal IT highlights"
        aria-roledescription="carousel"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") change(1);
          if (event.key === "ArrowLeft") change(-1);
        }}
      >
        <ConstellationField />
        <div className="it-wrap it-hero-inner">
          <div className="it-stage">
            <div className="it-intro" aria-live="polite" aria-atomic="true">
              <div key={slide.art}>
                <Label>{slide.label}</Label>
                <h1>
                  <span>{slide.title}</span>{" "}
                  <em>{slide.emphasis}</em>
                </h1>
                <p>{slide.body}</p>
              </div>
              <div className="it-buttons">
                <a className="it-btn it-primary" href={`#${slide.primary[1]}`}>
                  {slide.primary[0]} <LuArrowUpRight />
                </a>
                <a className="it-btn it-outline" href={`#${slide.secondary[1]}`}>
                  {index === 0 && <LuLayers />} {slide.secondary[0]}
                </a>
              </div>
            </div>
            <div className="it-art"
              aria-hidden="true"
              onTouchStart={(event) => { swipe.current = event.touches[0]; }}
              onTouchEnd={(event) => {
                if (!swipe.current) return;
                const dx = event.changedTouches[0].clientX - swipe.current.clientX;
                const dy = event.changedTouches[0].clientY - swipe.current.clientY;
                if (Math.abs(dx) > Math.max(55, Math.abs(dy))) change(dx > 0 ? -1 : 1);
                swipe.current = null;
              }}
            >
              <div className="it-orbit"><i /></div>
              <div className="it-orbit it-orbit-back"><i /></div>
              <div className="it-sculpture">
                {slides.map(({ art }, i) => (
                  <img
                    className={`it-${art}${index === i ? " it-current" : ""}`}
                    key={art} src={`/it-assets/${art}.webp`} alt=""
                    fetchpriority={i === 0 ? "high" : "low"}
                    width="1254" height="1254"
                  />
                ))}
              </div>
              <i className="it-glint" /><i className="it-glint" />
            </div>
          </div>
          <div className="it-hero-foot">
            <a href="#it-ooh" className="it-scroll"><LuArrowDown /> Scroll to explore</a>
            <div className="it-controls">
              <span className="it-count" aria-hidden="true">
                0{index + 1}
                <span><i style={{ transform: `translateX(${index * 100}%)` }} /></span>
                <b>0{slides.length}</b>
              </span>
              <button aria-label="Previous highlight" onClick={() => change(-1)}><LuArrowLeft /></button>
              <button aria-label="Next highlight" onClick={() => change(1)}><LuArrowRight /></button>
            </div>
          </div>
        </div>
      </section>
      <div className="it-stack">
        <div className="it-wrap">
          <span>Our tech stack</span>
          <ul>{stack.map(([Icon, label]) => (
            <li key={label}><Icon aria-hidden="true" />{label}</li>
          ))}</ul>
        </div>
      </div>
    </>
  );
}
