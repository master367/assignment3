import React from 'react';
import { useParams } from 'react-router-dom';
import { InferenceLogsContainer } from '@/features/inferenceLogs/containers/InferenceLogsContainer';

export const NodeLogsTab: React.FC = () => {
  const { nodeId } = useParams<{ nodeId: string }>();
  return (
    <div data-testid="node-logs-tab">
      <InferenceLogsContainer lockedNodeId={nodeId} />
    </div>
  );
};

export default NodeLogsTab;
