import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import {
  ScrollProgress,
  ScrollProvider,
  ScrollReveal,
} from "./components/scroll";
import Navbar from "./components/Navbar.jsx";
import LoadingScreen from "./components/LoadingScreen.jsx";
import WhatsAppFloat from "./components/WhatsAppFloat.jsx";
import BackToTop from "./components/BackToTop.jsx";
import Footer from "./components/Footer.jsx";

const LOADING_MS = 2600;

const WebsiteLayout = () => {
  const { pathname } = useLocation();
  const mainRef = useRef(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), LOADING_MS);
    return () => clearTimeout(timer);
  }, []);

  // Fade each new page in; ScrollProvider handles the scroll position
  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    main.classList.remove("is-entering");
    void main.offsetWidth; // restart the animation
    main.classList.add("is-entering");
  }, [pathname]);

  // The redesign has a single fixed palette; clear the legacy dark-mode toggle state
  useEffect(() => {
    document.body.classList.remove("dark-mode");
  }, []);

  return (
    <ScrollProvider>
      <div className="App mn-site" id="mn-site">
        {isLoading && <LoadingScreen />}
        <Navbar />
        <WhatsAppFloat />
        <BackToTop />
        <main id="mainContent" className="mn-main" ref={mainRef}>
          <Outlet />
        </main>
        <Footer />
        <ScrollProgress />
        <ScrollReveal root="#mn-site" />
      </div>
    </ScrollProvider>
  );
};

export default WebsiteLayout;
