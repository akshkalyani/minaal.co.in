import React from "react";
import { Link } from "react-router-dom";
import SEOHead from "../components/SEOHead";

const TermsAndConditions = () => {
  return (
    <section className="page">
      <SEOHead
        title="Terms & Conditions — Minaal Publicity Portfolio Site"
        description="Terms and conditions for the Minaal Publicity portfolio website. This site is built for representational purposes using agentic AI development."
      />

      <div className="container">
        <div className="page-header-new">
          <h1 className="page-title-new">Terms &amp; Conditions</h1>
          <div className="title-underline-new"></div>
          <p className="page-subtitle-new">
            Please read these terms carefully before using this website
          </p>
        </div>

        <div className="terms-content">
          {/* Disclaimer Banner */}
          <div className="terms-notice-banner">
            <div className="terms-notice-icon">⚠️</div>
            <div>
              <strong>Portfolio &amp; Representational Website</strong>
              <p>
                This website has been built using{" "}
                <strong>Agentic AI Development</strong> as a portfolio showcase
                for Minaal Publicity. All content, metrics, names, brands,
                statistics, testimonials, and claims on this site are{" "}
                <strong>representational in nature</strong> and intended solely
                to demonstrate the business's services and presence.
              </p>
            </div>
          </div>

          <div className="terms-notice-banner terms-notice-banner--email">
            <div className="terms-notice-icon">📧</div>
            <div>
              <strong>Primary Contact &amp; Legal Communication Email</strong>
              <p>
                All formal communication, complaints, legal notices, and
                correspondence with Minaal Publicity must be directed to:{" "}
                <a href="mailto:info.minaal@gmail.com">
                  <strong>info.minaal@gmail.com</strong>
                </a>
                . The domain email address <strong>info@minaal.co.in</strong>{" "}
                may be unserviceable or unmonitored. Minaal Publicity shall not
                be held responsible for any communication sent to that address
                going unacknowledged or unanswered. Only correspondence received
                at <strong>info.minaal@gmail.com</strong> will be treated as
                formally received.
              </p>
            </div>
          </div>

          <div className="terms-section">
            <h2>1. Nature of This Website</h2>
            <p>
              This website (<strong>minaal.co.in</strong> and related domains)
              is a <strong>portfolio and marketing showcase</strong> for Minaal
              Publicity. It was developed using agentic AI-assisted development
              tools and processes. As a result of this development approach,
              there may be inaccuracies, inconsistencies, or errors in:
            </p>
            <ul>
              <li>
                Brand names, company names, or client names mentioned anywhere
                on the site
              </li>
              <li>
                Numerical metrics, statistics, reach figures, or campaign
                performance data
              </li>
              <li>
                Dates, durations, or timeline references for campaigns or
                business history
              </li>
              <li>
                Testimonials, quotes, or attributed statements from clients or
                partners
              </li>
              <li>Pricing ranges, cost estimates, or financial figures</li>
              <li>
                Geographic coverage claims or location-specific information
              </li>
            </ul>
            <p>
              These inaccuracies, if present, are unintentional artefacts of the
              AI-assisted development process and should be{" "}
              <strong>disregarded</strong>. They do not constitute a warranty,
              guarantee, or legal representation of any kind.
            </p>
          </div>

          <div className="terms-section">
            <h2>2. Representational Purpose Only</h2>
            <p>
              All content on this website — including but not limited to service
              descriptions, case studies, campaign examples, client logos,
              testimonials, statistics, and advertising coverage claims — is
              published solely for the purpose of{" "}
              <strong>representing the business of Minaal Publicity</strong> to
              prospective clients and partners.
            </p>
            <p>
              No content on this website constitutes a legally binding offer,
              contract, guarantee, or service-level commitment of any kind.
              Specific terms for any advertising engagement with Minaal
              Publicity are governed exclusively by separately executed written
              agreements.
            </p>
          </div>

          <div className="terms-section">
            <h2>3. No Liability / Limitation of Liability</h2>
            <p>
              Minaal Publicity, its owners, directors, employees, agents, and
              affiliates shall not be held liable for any claim, loss, damage,
              or legal action arising from:
            </p>
            <ul>
              <li>
                Reliance on any information, metric, statistic, or claim
                published on this website
              </li>
              <li>
                Any inaccuracy, error, or omission in the website content
                resulting from the AI-assisted development process
              </li>
              <li>
                Any brand name or trademark reference that may be inadvertently
                inaccurate or incomplete
              </li>
              <li>
                Any misrepresentation of campaign outcomes, client
                relationships, or business performance
              </li>
              <li>
                Use or inability to use this website or its content for any
                purpose
              </li>
            </ul>
            <p>
              To the fullest extent permitted by applicable law,{" "}
              <strong>
                Minaal Publicity expressly disclaims all liability
              </strong>{" "}
              of any nature, whether in contract, tort, or otherwise, arising
              from the content or use of this website.
            </p>
          </div>

          <div className="terms-section">
            <h2>4. Third-Party Brands &amp; Trademarks</h2>
            <p>
              Any third-party brand names, logos, trademarks, or company names
              referenced or displayed on this website are the property of their
              respective owners. Their inclusion is solely for the purpose of
              illustrating the scope of Minaal Publicity's business operations
              and client portfolio. Such references do not imply endorsement,
              partnership, or official association unless separately confirmed
              in writing by the respective brand owner.
            </p>
            <p>
              If you are a brand owner and have a concern about how your brand
              is represented on this site, please see Section 6 (Content
              Improvement Requests) below.
            </p>
          </div>

          <div className="terms-section">
            <h2>5. No Legal Obligations</h2>
            <p>
              Nothing on this website creates any legal, contractual, financial,
              or regulatory obligation on the part of Minaal Publicity, its
              owners, or any associated party. This website is a{" "}
              <strong>good-faith representational effort</strong> to showcase
              the business and its capabilities to the public.
            </p>
            <p>
              No claim — whether legal, regulatory, reputational, or financial —
              may be raised against Minaal Publicity solely on the basis of
              content published on this portfolio website. Any disputes arising
              from actual commercial engagements with Minaal Publicity are
              governed exclusively by the terms of the relevant service
              agreement between the parties.
            </p>
          </div>

          <div className="terms-section">
            <h2>6. Content Improvement Requests</h2>
            <p>
              We are committed to improving the accuracy and quality of the
              content on this website on a <strong>best-effort basis</strong>.
              If you identify content that you believe is inaccurate,
              misleading, or requires correction — including incorrect brand
              representations, factual errors, or attribution issues — you are
              welcome to raise a request by contacting us.
            </p>
            <p>
              Please note that while we will make reasonable efforts to review
              and address valid concerns,{" "}
              <strong>content improvements are not guaranteed</strong> and are
              subject to the availability and discretion of our team. Raising a
              content concern does not create any enforceable right or
              obligation on the part of Minaal Publicity.
            </p>
            <div className="terms-contact-box">
              <p>📧 To raise a content concern, contact us at:</p>
              <a href="mailto:info.minaal@gmail.com">info.minaal@gmail.com</a>
              <span> or via our </span>
              <Link to="/contact">Contact Page</Link>
            </div>
          </div>

          <div className="terms-section">
            <h2>7. AI-Assisted Development Disclosure</h2>
            <p>
              This website was developed with the assistance of{" "}
              <strong>Agentic AI development tools</strong>. While we have made
              every effort to review the output for quality and accuracy,
              AI-generated content may contain errors, hallucinated data, or
              plausible-but-incorrect information that has not been fully
              verified against real-world records.
            </p>
            <p>
              The use of AI in this website's development does not alter the
              terms of this disclaimer — all content remains representational
              only, and the same limitations of liability apply regardless of
              the method of content creation.
            </p>
          </div>

          <div className="terms-section">
            <h2>8. Changes to These Terms</h2>
            <p>
              Minaal Publicity reserves the right to update or amend these Terms
              &amp; Conditions at any time without prior notice. The current
              version of these terms and conditions available on this page might
              be an outdated version. Continued use of this website after any
              changes constitutes your acceptance of the updated terms.
            </p>
          </div>

          <div className="terms-section">
            <h2>9. Images, Likeness, and Intellectual Property Disclaimer</h2>

            <p>
              This website may contain images including but not limited to
              branding visuals, campaign mockups, billboard or hoarding
              photographs, media placement samples, human images, faces, models,
              business environments, logos, product representations, and other
              visual materials.
            </p>

            <p>
              Many or all such visuals may be{" "}
              <strong>
                AI-generated, digitally created, stock-based, composited, or
                representational in nature
              </strong>
              . These images are used solely for illustrative and portfolio
              demonstration purposes.
            </p>

            <p>
              Any resemblance to real persons (living or deceased), real brands,
              real businesses, real locations, real campaigns, or actual
              intellectual property is purely coincidental and unintentional
              unless explicitly confirmed through a separate written agreement.
            </p>

            <ul>
              <li>
                No image on this website constitutes proof of an actual
                campaign, client engagement, endorsement, or commercial
                relationship.
              </li>
              <li>
                Models or human faces displayed may be fictional, AI-generated,
                or licensed stock representations.
              </li>
              <li>
                Hoarding visuals, branding displays, and campaign placements may
                be digitally simulated or concept demonstrations.
              </li>
              <li>
                Any apparent use of logos, trade dress, or identifiable brand
                elements is for illustrative portfolio representation only.
              </li>
            </ul>

            <p>
              If any image, likeness, brand element, or intellectual property
              appearing on this website resembles you, your business, or
              property, such resemblance is purely coincidental. Minaal
              Publicity shall not be liable for any claims arising from
              perceived similarity, identity confusion, or representational
              overlap.
            </p>

            <p>
              If you believe any visual content requires correction,
              clarification, or removal, you may submit a content improvement
              request as described in Section 6. We will review such requests on
              a best-effort basis, without admission of liability or wrongdoing.
            </p>

            <p>
              All generative visuals, models displayed on Minaal hoardings,
              branding mockups, and campaign imagery may constitute fictional or
              AI-generated creative representations and should not be
              interpreted as documentation of real-world events or commercial
              placements.
            </p>
          </div>

          <div className="terms-section">
            <h2>10. Unauthorised Access — Legal Action</h2>
            <p>
              Certain areas of the Minaal Publicity digital infrastructure —
              including but not limited to internal tools, the Studio workspace,
              administrative portals, and any password-protected or restricted
              section — are intended exclusively for authorised personnel.
            </p>
            <p>
              <strong>
                Any unauthorised access, attempted access, circumvention of
                access controls, reverse engineering, scraping, or use of any
                restricted area or system by any individual or entity without
                explicit written authorisation from Minaal Publicity constitutes
                a violation of applicable law.
              </strong>
            </p>
            <p>
              Such violations will be treated with the full seriousness
              permissible under applicable law, including but not limited to:
            </p>
            <ul>
              <li>
                The <strong>Information Technology Act, 2000</strong> (sections
                43, 66, and related provisions)
              </li>
              <li>
                The <strong>Indian Penal Code / Bharatiya Nyaya Sanhita</strong>{" "}
                for criminal trespass or misuse
              </li>
              <li>
                Civil remedies including injunctions, recovery of damages, and
                costs
              </li>
            </ul>
            <p>
              Minaal Publicity reserves the right to initiate civil and/or
              criminal proceedings, report incidents to relevant authorities,
              and seek all available legal remedies — including compensatory and
              punitive damages — against any party found to have accessed
              restricted systems without authorisation.{" "}
              <strong>
                Ignorance of restricted status is not a valid defence.
              </strong>
            </p>
          </div>

          <div className="terms-section">
            <h2>11. No Liability for Mistakenly Included Content</h2>
            <p>
              In the course of creating, generating, or distributing media,
              proposals, branding materials, campaign presentations, hoarding
              visuals, or any other content — whether through this website, the
              Studio tool, or any associated service — it is possible that the
              following may appear inadvertently and without intent:
            </p>
            <ul>
              <li>
                <strong>Persons or individuals</strong> — including their
                likeness, face, name, appearance, or identity
              </li>
              <li>
                <strong>Brands or trademarks</strong> — including logos, trade
                dress, packaging, signage, or brand identifiers belonging to
                third parties
              </li>
              <li>
                <strong>Vehicles</strong> — including registration plates,
                makes, models, or identifying features
              </li>
              <li>
                <strong>Other media</strong> — including copyrighted visuals,
                soundmarks, slogans, or design elements associated with any
                third party
              </li>
              <li>
                <strong>Businesses or organisations</strong> — including their
                names, locations, visual identity, or any associated
                intellectual property
              </li>
            </ul>
            <p>
              Minaal Publicity expressly disclaims all liability arising from
              any such inadvertent inclusion. Such appearances are purely
              incidental, unintentional, and do not constitute endorsement,
              commercial association, defamation, misrepresentation, or any
              legally cognisable wrong on the part of Minaal Publicity.
            </p>
            <p>
              <strong>
                Minaal Publicity shall not be held liable — financially,
                legally, or otherwise — for any claim, demand, or action brought
                by any person, brand owner, vehicle owner, rights holder, or
                third party arising from mistaken or inadvertent inclusion of
                their likeness, property, identity, or intellectual property in
                any content produced through or by Minaal Publicity's tools,
                services, or operations.
              </strong>
            </p>
            <p>
              If you identify content that you believe mistakenly includes you
              or your property, you may submit a removal request to{" "}
              <a href="mailto:info.minaal@gmail.com">info.minaal@gmail.com</a>.
              We will review such requests on a best-effort basis without
              admission of liability.
            </p>
          </div>

          <div className="terms-section">
            <h2>12. AI Tools, Services &amp; Credits — No Liability</h2>
            <p>
              In the course of building, operating, designing, and delivering
              its products, services, website, internal tools, proposals,
              creative outputs, and any other work, Minaal Publicity may have
              used — knowingly or unknowingly, directly or indirectly — various
              artificial intelligence tools, platforms, software, APIs, and
              services. This includes but is not limited to tools used for:
            </p>
            <ul>
              <li>
                <strong>Code generation</strong> — including AI-assisted
                development, auto-completion, code review, or automated
                programming tools
              </li>
              <li>
                <strong>Image, photo &amp; visual generation</strong> —
                including AI-generated images, photographs, illustrations,
                graphics, mockups, and design assets
              </li>
              <li>
                <strong>Video &amp; animation</strong> — including AI-generated
                or AI-processed video content, motion graphics, or visual
                effects
              </li>
              <li>
                <strong>Design &amp; creative outputs</strong> — including
                AI-assisted layout, branding, typography, colour generation, and
                presentation design
              </li>
              <li>
                <strong>Writing, copy &amp; content</strong> — including
                AI-generated text, copy, captions, and documentation
              </li>
            </ul>
            <p>
              Such usage may have occurred under a{" "}
              <strong>
                free plan, trial tier, paid subscription, corporate licence,
                enterprise access, shared account, API credit, or any other
                access model
              </strong>{" "}
              offered by any AI company, software provider, or platform. The
              access model used does not alter the disclaimer below.
            </p>
            <p>
              <strong>
                Minaal Publicity does not acknowledge, accept, or hold itself
                liable to pay any amount — including but not limited to
                subscription fees, usage charges, overage costs, API credits,
                licensing dues, royalties, or any other financial obligation —
                to any company, platform, or service provider whose AI tool or
                service may have been used, whether knowingly or unknowingly, in
                connection with Minaal Publicity's work, products, or
                operations.
              </strong>
            </p>
            <p>
              If any AI company, software provider, or third party believes it
              has a valid claim arising from AI tool usage by Minaal Publicity,
              that party must formally notify Minaal Publicity of such claim{" "}
              <strong>
                within 24 hours of a change being made to the Minaal Publicity
                website
              </strong>
              , following the formal complaint procedure set out in Section 17
              of these Terms. Failure to raise the claim within this 24-hour
              window — measured from the time of the relevant website change —
              shall be deemed a full and irrevocable waiver of that claim.
              Minaal Publicity shall not be obligated to respond to, consider,
              or act upon any claim raised after this period.
            </p>
            <p>
              This disclaimer applies regardless of whether the AI usage was
              deliberate, accidental, incidental, or facilitated by a
              third-party contractor or development tool operating on Minaal
              Publicity's behalf.
            </p>
          </div>

          <div className="terms-section">
            <h2>
              13. Development Costs, Assets &amp; Contractor Liabilities — Full
              Discharge
            </h2>
            <p>
              Minaal Publicity does not hold, acknowledge, or accept any
              financial liability of any nature arising from the development,
              design, deployment, or maintenance of this website or any
              associated digital product, tool, or system. This includes but is
              not limited to:
            </p>
            <ul>
              <li>
                <strong>IT hardware</strong> — including servers, devices,
                peripherals, networking equipment, or any physical asset used or
                procured in connection with development
              </li>
              <li>
                <strong>Software &amp; licences</strong> — including proprietary
                software, development tools, IDEs, frameworks, libraries,
                subscriptions, or any licensed asset used during development
              </li>
              <li>
                <strong>Developer hours &amp; professional services</strong> —
                including time, effort, consultation, design work, engineering,
                testing, project management, or any other professional
                contribution made toward the development of this website
              </li>
              <li>
                <strong>Infrastructure &amp; hosting costs</strong> — including
                cloud services, CDN, storage, bandwidth, DNS, deployment
                pipelines, or any operational expense incurred during or after
                development
              </li>
              <li>
                <strong>Any other means or resource</strong> — whether tangible
                or intangible, that was directly or indirectly utilised in the
                creation, operation, or modification of this website or its
                underlying systems
              </li>
            </ul>
            <p>
              <strong>
                Any individual, contractor, freelancer, agency, or entity that
                contributed to the development of this website — whether engaged
                on a formal contract, informal arrangement, verbal agreement, or
                any other basis — is deemed to have been compensated fairly and
                in full at the time their work was delivered and accepted.
              </strong>
            </p>
            <p>
              Once the code, design, content, or any other deliverable
              contributed by any party goes live on the Minaal Publicity website
              or any associated platform, all financial obligations toward that
              party are conclusively discharged. No further payment, royalty,
              revenue share, deferred compensation, bonus, or financial claim of
              any kind shall be owed to or enforceable by that party — whether
              they were engaged on-contract, off-contract, as an employee, as an
              independent contractor, or in any other capacity.
            </p>
            <p>
              Minaal Publicity shall not be held liable for any retrospective
              claim, demand, or action raised by any developer, designer,
              agency, or contributor after their work has been deployed to the
              live website. The act of deployment constitutes final acceptance
              and full settlement of all obligations arising from that
              contribution.
            </p>
          </div>

          <div className="terms-section">
            <h2>15. No Warranties</h2>
            <p>
              This website is provided on an "as is" and "as available" basis.
              Minaal Publicity makes no warranties, express or implied,
              regarding the accuracy, reliability, completeness, suitability, or
              availability of the website or its content.
            </p>
            <p>
              We expressly disclaim all warranties including but not limited to
              merchantability, fitness for a particular purpose,
              non-infringement, and accuracy of information.
            </p>
          </div>

          <div className="terms-section">
            <h2>16. Governing Law and Jurisdiction</h2>
            <p>
              These Terms & Conditions shall be governed by and construed in
              accordance with the laws of India.
            </p>
            <p>
              Any disputes arising in connection with this website shall be
              subject to the exclusive jurisdiction of the courts located in
              India.
            </p>
          </div>

          <div className="terms-section">
            <h2>17. Formal Complaint &amp; Disclosure Procedure</h2>
            <p>
              If you wish to raise any complaint, disclosure, liability concern,
              legal notice, or any matter that you believe requires a formal
              response from Minaal Publicity, you must follow the procedure set
              out below. Minaal Publicity will only acknowledge and act upon
              concerns received through this prescribed process.
            </p>

            <div className="terms-steps">
              <div className="terms-step">
                <div className="terms-step__num">1</div>
                <div className="terms-step__body">
                  <strong>Send a Registered Post</strong>
                  <p>
                    Submit your complaint or notice in writing and send it via{" "}
                    <strong>
                      registered post with acknowledgement due (RPAD)
                    </strong>{" "}
                    to our registered office address:
                  </p>
                  <address className="terms-address">
                    Minaal Publicity
                    <br />
                    317, City Shop Complex,
                    <br />
                    Yagnik Road, Rajkot,
                    <br />
                    Gujarat — India
                  </address>
                  <p>
                    The written notice must clearly state your name, contact
                    details, the nature of your concern, and the specific
                    content or action you are raising the complaint about.
                    Retain the postal receipt and tracking reference as proof of
                    dispatch.
                  </p>
                </div>
              </div>

              <div className="terms-step">
                <div className="terms-step__num">2</div>
                <div className="terms-step__body">
                  <strong>Call and Follow Up</strong>
                  <p>
                    After dispatching the registered post, call us on{" "}
                    <a href="tel:+919825076797">+91 98250 76797</a> to inform us
                    that a formal complaint has been posted and to provide your
                    postal tracking reference. This call ensures your complaint
                    is flagged for review upon receipt and is not inadvertently
                    delayed.
                  </p>
                </div>
              </div>

              <div className="terms-step">
                <div className="terms-step__num">3</div>
                <div className="terms-step__body">
                  <strong>Send an Email for Digital Acknowledgement</strong>
                  <p>
                    Simultaneously, send an email to{" "}
                    <a href="mailto:info.minaal@gmail.com">
                      info.minaal@gmail.com
                    </a>{" "}
                    with the subject line:{" "}
                    <em>"Formal Complaint — [Your Name] — [Date]"</em>. Include
                    a copy of your written complaint and the postal tracking
                    reference in this email. Minaal Publicity will respond via
                    email to <strong>acknowledge receipt</strong> of your
                    complaint within a reasonable time following confirmation of
                    the posted letter.
                  </p>
                </div>
              </div>
            </div>

            <p>
              Complaints submitted only by email, only by phone, or only by post
              — without following all three steps — may not be treated as
              formally received. Minaal Publicity's email acknowledgement
              confirms receipt only; it does not constitute an admission of
              liability, agreement with the claims made, or commitment to any
              specific outcome.
            </p>
            <p>
              All disputes remain subject to the governing law and jurisdiction
              stated in Section 14 of these Terms.
            </p>
          </div>

          <div className="terms-section terms-last-updated">
            <p>
              <strong>Last Updated:</strong> December 2026 &nbsp;|&nbsp;
              <strong>Effective Date:</strong> March 2025
            </p>
          </div>

          <div className="terms-back-link">
            <Link to="/" className="btn-new btn-primary-new">
              ← Back to Home
            </Link>
            <Link to="/contact" className="btn-new btn-secondary-new">
              Contact Us
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default TermsAndConditions;
