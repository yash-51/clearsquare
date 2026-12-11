export type Operation = 'buyer_link' | 'availability' | 'enquiry_save';
export type OperationOutcome = 'ok' | 'slow' | 'unavailable' | 'rate_limited';

export type OperationsReport = {
  checked_at: string;
  projects: {
    id: string;
    name: string;
    workspace: string;
    public_id: string;
    published: boolean;
    buyer_ok_at: string | null;
    buyer_issue_at: string | null;
    availability_ok_at: string | null;
    availability_issue_at: string | null;
    buyer_slow_minutes: number;
    availability_failure_minutes: number;
    buyer_response_ms: number | null;
    availability_response_ms: number | null;
    enquiry_issue_at: string | null;
    last_saved_at: string | null;
    saved_recently: number;
    has_notification_recipient: boolean;
    pending: number;
    delayed: number;
    needs_review: number;
    oldest_pending_at: string | null;
    last_accepted_at: string | null;
  }[];
  issues: {
    project_id: string;
    name: string;
    operation: Operation;
    outcome: Exclude<OperationOutcome, 'ok'>;
    observed_at: string;
    response_ms: number | null;
  }[];
};

export function enquiryIssue(code?: string) {
  if (code === '42501' || code === '22023') return null;
  return code === '54000' ? 'rate_limited' : 'unavailable';
}
