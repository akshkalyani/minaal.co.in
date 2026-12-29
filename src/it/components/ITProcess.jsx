import React from "react";
import { Label } from "./ITMotion";

const steps = [
  ["Discovery", "Walk us through a day at work. We’ll identify the task that takes the most time and agree on what to improve."],
  ["Prototype", "Try a working example with your team. We’ll settle the scope, timeline, and price before development."],
  ["Development", "Review the build in stages. We connect your existing tools and test the workflows with you."],
  ["Launch & support", "We help move your data, train your team, and stay available for fixes and improvements."],
];

function Diagram({ step }) {
  return (
    <svg className="it-diagram" viewBox="0 0 140 104" fill="none" stroke="currentColor" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => {
        const angle = i * 180 / 14;
        if (step === 0) return <circle key={i} cx={44 + i * 4} cy="52" r="30" />;
        if (step === 1) return <rect key={i} x="40" y="21" width="60" height="62" rx="7" transform={`rotate(${angle / 2})`} />;
        if (step === 2) return <path key={i} d="M70 11 119 36 70 61 21 36Z" transform={`translate(0 ${i * 2.5})`} />;
        return <ellipse key={i} cx="70" cy="52" rx="19" ry="43" transform={`rotate(${angle})`} />;
      })}
    </svg>
  );
}

export default function ITProcess() {
  return (
    <section id="it-process" className="it-wrap it-section it-process">
      <div className="it-reveal">
        <Label>Our process</Label>
        <h2>From idea to <em>launch.</em></h2>
      </div>
      <ol>
        {steps.map(([title, text], index) => (
          <li className="it-reveal" key={title}>
            <Diagram step={index} />
            <h3><span>0{index + 1}</span> {title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
