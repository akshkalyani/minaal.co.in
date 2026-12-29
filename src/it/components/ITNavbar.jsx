import React, { useEffect, useRef, useState } from "react";
import { LuArrowUpRight, LuMenu, LuX } from "react-icons/lu";
import { TextRoll } from "./ITMotion";

export const links = [
  ["it-hero", "Home"],
  ["it-ooh", "OOH Suite"],
  ["it-services", "Services"],
  ["it-pricing", "Pricing"],
  ["it-process", "Process"],
];

export function Brand() {
  return (
    <a href="#it-hero" className="it-brand" aria-label="Minaal IT home">
      <img src="/it-assets/mark.webp" width="42" height="42" alt="" />
      Minaal IT
    </a>
  );
}

export default function ITNavbar({ onContact }) {
  const [active, setActive] = useState(links[0][0]);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);
  const menu = useRef(null);

  useEffect(() => {
    if (open) menu.current.firstElementChild.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    const sections = links.map(([id]) => document.getElementById(id));
    function update() {
      setScrolled(window.scrollY > 24);
      const current = sections.filter((el) => el.getBoundingClientRect().top < window.innerHeight * 0.35);
      setActive(current.at(-1)?.id);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header
      className={`it-header${scrolled || open ? " it-solid" : ""}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          setOpen(false);
          toggle.current.focus();
        }
      }}
      onClick={(event) => {
        if (event.target.closest("a")) setOpen(false);
      }}
    >
      <div className="it-wrap it-bar">
        <Brand />
        <nav ref={menu} className={open ? "it-nav it-open" : "it-nav"} id="it-nav" aria-label="Main">
          {links.map(([id, label]) => (
            <a key={id} href={`#${id}`} aria-label={label} aria-current={active === id ? "location" : undefined}>
              <TextRoll>{label}</TextRoll>
            </a>
          ))}
        </nav>
        <button className="it-btn it-light" onClick={() => {
          setOpen(false);
          onContact("");
        }}>
          Let’s talk <LuArrowUpRight />
        </button>
        <button
          className="it-menu"
          ref={toggle}
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open}
          aria-controls="it-nav"
          onClick={() => setOpen(!open)}
        >
          {open ? <LuX /> : <LuMenu />}
        </button>
      </div>
    </header>
  );
}
