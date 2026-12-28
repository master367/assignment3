import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Badge } from '@/shared';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="status-page-shell" data-testid="not-found-page">
      <div className="status-page-card reveal-1">
        <div className="row-gap-sm">
          <Badge tone="neutral">HTTP 404</Badge>
          <span className="mono-dim">Route Not Found</span>
        </div>
        <h1>
          <Compass size={22} className="inline-icon" /> Page does not exist
        </h1>
        <p className="page-subheading">
          The requested client-side route could not be matched in the EdgeDrowse router tree.
        </p>
        <div className="row-gap-sm wrap-actions">
          <Link to="/dashboard" className="btn btn-primary btn-sm">
            Return to Dashboard
          </Link>
          <Link to="/logs" className="btn btn-ghost btn-sm">
            Open Inference Logs
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;
