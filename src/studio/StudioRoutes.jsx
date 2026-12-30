import React, { lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { studioPath } from "./studioPaths";

const StudioLogin = lazy(() => import("./auth/StudioLogin.jsx"));
const StudioGuard = lazy(() => import("./auth/StudioGuard.jsx"));
const StudioLayout = lazy(() => import("./StudioLayout.jsx"));
const Dashboard = lazy(() => import("./features/dashboard/Dashboard.jsx"));
const PPTGenerator = lazy(
  () => import("./features/presentation/PPTGenerator.jsx"),
);
const InvoiceGenerator = lazy(
  () => import("./features/invoice/InvoiceGenerator.jsx"),
);
const InventoryManager = lazy(
  () => import("./features/inventory/InventoryManager.jsx"),
);

document
  .querySelector('meta[name="robots"]')
  ?.setAttribute("content", "noindex, nofollow");
document.querySelector('link[rel="canonical"]')?.remove();
document.title = "Minaal Studio";

// Paths are relative so the same tree mounts at "/" on studio.minaal.co.in
// and at "/studio/*" on the main site during local development.
const StudioRoutes = () => (
  <Routes>
    <Route index element={<StudioLogin />} />
    <Route element={<StudioGuard />}>
      <Route element={<StudioLayout />}>
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="ppt" element={<PPTGenerator />} />
        <Route path="inventory" element={<InventoryManager />} />
        <Route path="invoice" element={<InvoiceGenerator />} />
      </Route>
    </Route>
    <Route path="*" element={<Navigate to={studioPath()} replace />} />
  </Routes>
);

export default StudioRoutes;
