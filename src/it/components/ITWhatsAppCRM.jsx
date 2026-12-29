import React from "react";
import { LuCheckCheck } from "react-icons/lu";

export default function ITWhatsAppCRM() {
  return (
    <div className="it-chat" role="group" aria-label="Sample WhatsApp conversation">
      <p>Can you share hoarding options in Rajkot?</p>
      <p>Of course. Which dates and areas do you have in mind? <LuCheckCheck /></p>
      <p>Ring Road, for the first two weeks of May.</p>
      <small>Lead assigned to sales · Follow-up scheduled</small>
    </div>
  );
}
