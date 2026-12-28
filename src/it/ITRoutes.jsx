import React, { lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { itPath } from "./itPaths";

const ITHome = lazy(() => import("./ITHome.jsx"));

// Mounts at "/" on it.minaal.co.in and at "/it" during local development.
const ITRoutes = () => (
  <Routes>
    <Route index element={<ITHome />} />
    <Route path="*" element={<Navigate to={itPath()} replace />} />
  </Routes>
);

export default ITRoutes;
