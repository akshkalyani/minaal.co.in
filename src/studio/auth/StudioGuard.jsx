import React, { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { studioPath } from "../studioPaths";
import { fetchSession } from "./auth";

const StudioGuard = () => {
  const [state, setState] = useState("checking");

  useEffect(() => {
    let live = true;
    fetchSession()
      .then((s) => live && setState(s ? "ok" : "out"))
      .catch(() => live && setState("out"));
    return () => {
      live = false;
    };
  }, []);

  if (state === "checking") return null;
  if (state === "out") return <Navigate to={studioPath()} replace />;
  return <Outlet />;
};

export default StudioGuard;
