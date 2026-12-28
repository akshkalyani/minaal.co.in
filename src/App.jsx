import React, { lazy, Suspense } from "react";
import { BrowserRouter as Router } from "react-router-dom";
import "./App.css";
import "./styles/minaal.css";
import "./styles/scroll.css";
import { isStudioHost } from "./studio/studioPaths";

// Lazy so the public site bundle never ships Studio code, and vice versa.
const WebsiteRoutes = lazy(() => import("./website/WebsiteRoutes.jsx"));
const StudioRoutes = lazy(() => import("./studio/StudioRoutes.jsx"));

const PageLoader = () => (
  <div
    style={{
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      minHeight: "60vh",
    }}
  >
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: "2rem", marginBottom: "1rem" }}>⏳</div>
      <p style={{ color: "#888" }}>Loading...</p>
    </div>
  </div>
);

function App() {
  return (
    <Router>
      <Suspense fallback={<PageLoader />}>
        {isStudioHost ? <StudioRoutes /> : <WebsiteRoutes />}
      </Suspense>
    </Router>
  );
}

export default App;
