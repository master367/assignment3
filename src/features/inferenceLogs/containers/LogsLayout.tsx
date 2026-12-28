import React from 'react';
import { Outlet } from 'react-router-dom';

export const LogsLayout: React.FC = () => {
  return (
    <div className="nested-module-layout" data-testid="logs-layout">
      <Outlet />
    </div>
  );
};

export default LogsLayout;
