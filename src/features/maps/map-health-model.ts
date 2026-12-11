import type { MapFailureReason } from './map-failure';

export type MapHealthStage = 'session' | 'credits' | 'tiles';
export type MapHealthOutcome = 'ready' | MapFailureReason;

export const mapIssueLabels: Record<MapFailureReason, string> = {
  minute: 'ClearSquare minute limit',
  daily: 'ClearSquare daily allowance',
  paused: 'Imagery paused by admin',
  provider: 'Google Maps rate limit',
  unavailable: 'Imagery unavailable',
};

export type MapHealthReport = {
  affected: number;
  projects: {
    id: string;
    name: string;
    workspace: string;
    last_ready: string | null;
    last_issue: string | null;
    last_reason: MapFailureReason | null;
  }[];
  events: {
    project_id: string;
    name: string;
    observed_at: string;
    stage: MapHealthStage;
    outcome: MapFailureReason;
  }[];
};
