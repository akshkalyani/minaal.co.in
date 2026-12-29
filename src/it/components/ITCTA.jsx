import React, { useEffect, useRef, useState } from "react";
import { LuArrowUpRight, LuMail, LuPhone, LuX } from "react-icons/lu";
import { SiWhatsapp } from "react-icons/si";
import { Label, SkiperLink } from "./ITMotion";

export const phone = "+91 98250 76797";
export const phoneHref = "tel:+919825076797";
export const email = "info.minaal@gmail.com";

function ContactDialog({ inquiry, onClose }) {
  const dialog = useRef(null);
  const [message, setMessage] = useState(inquiry);
  const body = encodeURIComponent(`Hi Minaal IT! ${message.trim() || "I’d like to discuss a project."}`);

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  return (
    <dialog className="it-dialog" ref={dialog} aria-labelledby="it-contact-title" onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current.close();
      }}
    >
      <div>
        <button className="it-close" aria-label="Close" onClick={() => dialog.current.close()}><LuX /></button>
        <h2 id="it-contact-title">Let’s <em>talk.</em></h2>
        <label>What can we help you with?
          <textarea rows="4" maxLength={800} placeholder="Tell us a little about your project…"
            value={message} onChange={(event) => setMessage(event.target.value)} />
        </label>
        <p>Choose an app to review and send your message.</p>
        <div className="it-buttons">
          <a className="it-btn it-primary" href={`https://wa.me/919409258555?text=${body}`} target="_blank" rel="noopener noreferrer">
            <SiWhatsapp /> WhatsApp
          </a>
          <a className="it-btn it-outline" href={`mailto:${email}?subject=Minaal%20IT%20enquiry&body=${body}`}><LuMail /> Email</a>
        </div>
        <a className="it-call" href={phoneHref}><LuPhone /> {phone}</a>
      </div>
    </dialog>
  );
}

export default function ITCTA({ inquiry, onContact }) {
  return (
    <section id="it-cta" className="it-section it-contact">
      <div className="it-wrap it-reveal">
        <Label>Get in touch</Label>
        <h2>What’s <em>next?</em></h2>
        <p>Bring us a project or a process you’d like to fix.<br /> Start with a free 30-minute call.</p>
        <div className="it-buttons">
          <button className="it-btn it-primary" onClick={() => onContact("I’d like to arrange a free 30-minute call.")}>
            Plan a call <LuArrowUpRight />
          </button>
          <SkiperLink href={`mailto:${email}`} arrow>{email}</SkiperLink>
        </div>
      </div>
      {inquiry !== null && <ContactDialog inquiry={inquiry} onClose={() => onContact(null)} />}
    </section>
  );
}
