import React, { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { studioPath } from "../studioPaths";
import { fetchSession } from "./auth";

const StudioGuard = () => {
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    let live = true;
    fetchSession()
      .then((s) => live && setSession(s))
      .catch(() => live && setSession(null));
    return () => {
      live = false;
    };
  }, []);

  if (session === undefined) return null;
  if (!session) return <Navigate to={studioPath()} replace />;
  return <Outlet context={session} />;
};

export default StudioGuard;
