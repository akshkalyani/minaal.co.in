import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { getSession } from '../../admin/auth';

const StudioGuard = () => {
  if (!getSession()) return <Navigate to="/studio" replace />;
  return <Outlet />;
};

export default StudioGuard;
