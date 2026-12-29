import React from "react";
import { LuArrowUp } from "react-icons/lu";
import { mainPath } from "../itPaths";
import { Brand, links } from "./ITNavbar";
import { phone, phoneHref } from "./ITCTA";
import { SkiperLink } from "./ITMotion";

export default function ITFooter() {
  return (
    <footer className="it-wrap it-footer">
      <div>
        <Brand />
        <nav aria-label="Footer">
          {links.slice(1).map(([id, label]) => <SkiperLink key={id} href={`#${id}`}>{label}</SkiperLink>)}
          <SkiperLink href={mainPath()} arrow>Minaal Publicity</SkiperLink>
        </nav>
        <a className="it-top" href="#it-hero" aria-label="Back to top"><LuArrowUp /></a>
      </div>
      <div>
        <span>Rajkot, Gujarat, India</span>
        <SkiperLink href={phoneHref}>{phone}</SkiperLink>
        <SkiperLink href={mainPath("/privacy-policy")}>Privacy</SkiperLink>
        <SkiperLink href={mainPath("/terms")}>Terms</SkiperLink>
      </div>
      <div>
        <span>© {new Date().getFullYear()} Minaal IT Solutions</span>
        <span>Motion with <SkiperLink href="https://threeui.com">ThreeUI</SkiperLink> &amp; <SkiperLink href="https://skiper-ui.com/components">Skiper UI</SkiperLink></span>
      </div>
    </footer>
  );
}
