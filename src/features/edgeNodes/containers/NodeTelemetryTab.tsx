import React from 'react';
import { useParams } from 'react-router-dom';
import { TelemetryContainer } from '@/features/telemetry/containers/TelemetryContainer';

export const NodeTelemetryTab: React.FC = () => {
  const { nodeId } = useParams<{ nodeId: string }>();
  return (
    <div data-testid="node-telemetry-tab">
      <TelemetryContainer lockedNodeId={nodeId} />
    </div>
  );
};

export default NodeTelemetryTab;
