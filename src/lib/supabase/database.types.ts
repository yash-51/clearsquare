// Application contract, kept alongside the versioned SQL migrations.
import type { PreparedLayout, LayoutReport } from '@/features/layouts/validation';
import type { ProjectContent } from '@/features/projects/validation';
export type MembershipRole = 'owner' | 'sales';
export type Organisation = { id: string; name: string; created_by: string; created_at: string };
export type Membership = {
  organisation_id: string;
  user_id: string;
  role: MembershipRole;
  created_at: string;
};
export type ProjectControls = {
  buyer_show_status: boolean;
  buyer_show_enquiries: boolean;
  buyer_show_about: boolean;
  buyer_show_intro_animation: boolean;
  map_disabled_for_testing: boolean;
};
export type Project = ProjectContent & Partial<ProjectControls> & {
  buyer_related_project_id?: string | null;
  buyer_developer_name?: string | null;
  id: string;
  organisation_id: string;
  public_id: string;
  name: string;
  status: 'draft';
  created_by: string;
  created_at: string;
  updated_at: string;
};
export type Invitation = {
  id: string;
  organisation_id: string;
  email: string;
  role: MembershipRole;
  invited_by: string;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
};
export type ProjectFile = {
  id: string;
  organisation_id: string;
  project_id: string;
  kind: 'source' | 'photo' | 'document';
  original_name: string;
  mime_type: string;
  size_bytes: number;
  caption: string;
  sort_order: number;
  publish_requested: boolean;
  upload_status: 'pending' | 'ready' | 'failed';
  archived_at: string | null;
  uploaded_by: string;
  created_at: string;
};
export type Amenity = {
  id: string;
  organisation_id: string;
  project_id: string;
  name: string;
  description: string;
  status: 'existing' | 'under_construction' | 'proposed' | 'unconfirmed';
  is_active: boolean;
  updated_at: string;
};
export type NearbyPlace = {
  id: string;
  organisation_id: string;
  project_id: string;
  name: string;
  description: string;
  category: 'education' | 'healthcare' | 'transport' | 'shopping' | 'food' | 'other';
  latitude: number | null;
  longitude: number | null;
  distance_value: number | null;
  distance_unit: 'km' | 'm' | null;
  distance_basis: 'road' | 'straight_line' | 'developer_estimate' | null;
  is_active: boolean;
  updated_at: string;
};
export type LayoutRevision = {
  id: string;
  organisation_id: string;
  project_id: string;
  source_file_id: string;
  revision_number: number;
  import_key: string;
  local_features: PreparedLayout;
  validation_report: LayoutReport;
  status: 'needs_correction' | 'ready_for_review' | 'reviewed' | 'rejected';
  alignment_status: 'pending';
  prepared_by: string;
  created_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string;
};
export type PlotIdentity = {
  id: string;
  organisation_id: string;
  project_id: string;
  external_key: string;
  created_at: string;
  retired_at: string | null;
};
export type PlotGeometry = {
  organisation_id: string;
  project_id: string;
  plot_id: string;
  layout_revision_id: string;
  label: string;
  kind: 'plot' | 'group';
  aliases: string[];
  source_area: number | null;
  source_dimensions: string;
  area_unit: 'sq_ft' | 'sq_yd' | 'sq_m';
  note: string;
  local_geometry: [number, number][];
};
export type PlotInventory = {
  plot_id: string;
  organisation_id: string;
  project_id: string;
  status: import('@/features/inventory/model').InventoryStatus;
  version: number;
  updated_at: string;
  updated_by: string;
};
export type InventoryEvent = {
  id: string;
  plot_id: string;
  organisation_id: string;
  project_id: string;
  before_status: import('@/features/inventory/model').InventoryStatus;
  after_status: import('@/features/inventory/model').InventoryStatus;
  from_version: number;
  version: number;
  request_key: string;
  actor_id: string;
  created_at: string;
};
export type PlotPrice = {
  plot_id: string;
  project_id: string;
  organisation_id: string;
  amount_paise: number | null;
  basis: import('@/features/inventory/pricing-model').PriceChange['basis'];
  version: number;
  updated_at: string;
  updated_by: string;
};
export type Enquiry = {
  id: string;
  organisation_id: string;
  project_id: string;
  revision_id: string;
  plot_id: string | null;
  name: string;
  phone: string;
  email: string;
  message: string;
  consent_at: string;
  consent_version: 'contact-v1';
  source: 'private_preview' | 'public_buyer';
  publication_id: string | null;
  created_by: string | null;
  request_key: string;
  created_at: string;
  updated_at: string;
  status: 'new' | 'contacted' | 'visit_scheduled' | 'closed';
  version: number;
  updated_by: string | null;
};
type Table<Row, Insert = never, Update = never> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};
export type Database = {
  public: {
    Tables: {
      layout_decorations: Table<{
        revision_id: string;
        version: string;
        decoration: import('@/features/viewer/layout-decoration').LayoutDecoration;
      }>;
      layout_preparation_jobs: Table<{
        source_file_id: string;
        project_id: string;
        status: 'queued' | 'processing' | 'ready' | 'failed' | 'imported';
        message: string;
        created_at: string;
        revision_id: string | null;
      }>;
      deleted_project_files: Table<{ object_path: string; queued_at: string }>;
      project_publications: Table<import('@/features/publishing/model').Publication>;
      project_publication_state: Table<import('@/features/publishing/model').PublicationState>;
      project_enquiry_settings: Table<{
        project_id: string;
        organisation_id: string;
        notification_email: string;
        updated_at: string;
      }>;
      enquiry_notifications: Table<import('@/features/notifications/model').NotificationJob>;
      plot_inventory: Table<PlotInventory>;
      enquiries: Table<Enquiry>;
      plot_prices: Table<PlotPrice>;
      inventory_events: Table<InventoryEvent>;
      platform_admins: Table<{ user_id: string; created_by: string | null; created_at: string }>;
      organisations: Table<Organisation>;
      memberships: Table<Membership>;
      projects: Table<
        Project,
        ProjectContent & { organisation_id: string },
        Partial<ProjectContent>
      >;
      invitations: Table<Invitation>;
      layout_revisions: Table<LayoutRevision>;
      layout_alignment_drafts: Table<import('@/features/alignment/model').AlignmentDraft>;
      plots: Table<PlotIdentity>;
      plot_geometries: Table<PlotGeometry>;
      project_files: Table<
        ProjectFile,
        Pick<
          ProjectFile,
          | 'id'
          | 'organisation_id'
          | 'project_id'
          | 'kind'
          | 'original_name'
          | 'mime_type'
          | 'size_bytes'
        >,
        Pick<ProjectFile, 'caption' | 'sort_order' | 'publish_requested'>
      >;
      amenities: Table<
        Amenity,
        Pick<Amenity, 'organisation_id' | 'project_id' | 'name' | 'description' | 'status'>,
        Partial<Pick<Amenity, 'name' | 'description' | 'status' | 'is_active'>>
      >;
      nearby_places: Table<
        NearbyPlace,
        Omit<NearbyPlace, 'id' | 'is_active' | 'updated_at'>,
        Partial<Omit<NearbyPlace, 'id' | 'organisation_id' | 'project_id' | 'updated_at'>>
      >;
    };
    Views: Record<string, never>;
    Functions: {
      save_layout_decoration: {
        Args: {
          target_project: string;
          target_revision: string;
          expected_version: string | null;
          layout_decoration: import('@/features/viewer/layout-decoration').LayoutDecoration;
        };
        Returns: string;
      };
      open_prepared_layout: {
        Args: { target_project: string; source_id: string };
        Returns: string;
      };
      delete_project: {
        Args: { target_project: string; confirmed_name: string };
        Returns: string;
      };
      record_buyer_analytics: {
        Args: {
          public_key: string;
          edition_id: string;
          visit_key: string;
          step: import('@/features/viewer/buyer-analytics').BuyerAnalyticsStep;
          saved_reference?: string;
        };
        Returns: undefined;
      };
      product_analytics: {
        Args: Record<string, never>;
        Returns: import('@/features/viewer/buyer-analytics').ProductAnalyticsSummary;
      };
      project_buyer_analytics: {
        Args: { target_project: string };
        Returns: import('@/features/viewer/buyer-analytics').BuyerAnalyticsSummary;
      };
      save_plot_dimensions: {
        Args: {
          target_project: string;
          target_revision: string;
          target_plot: string;
          expected_dimensions: string;
          dimensions: string;
        };
        Returns: undefined;
      };
      publish_plot_dimensions: {
        Args: { target_project: string; expected_version: number; request_id: string };
        Returns: string;
      };
      publish_project: {
        Args: {
          target_project: string;
          target_revision: string;
          expected_version: number;
          request_id: string;
          include_location: boolean;
          include_content: boolean;
          include_assets: boolean;
          acknowledged: boolean;
        };
        Returns: string;
      };
      set_project_publication: {
        Args: {
          target_project: string;
          target_publication: string | null;
          expected_version: number;
        };
        Returns: undefined;
      };
      save_project_controls: {
        Args: ProjectControls & { target_project: string; expected_updated_at: string };
        Returns: string | null;
      };
      save_buyer_related_project: {
        Args: {
          target_project: string;
          expected_updated_at: string;
          related_project: string | null;
          developer_name: string;
        };
        Returns: string | null;
      };
      published_project: {
        Args: { public_key: string };
        Returns: import('@/features/publishing/model').PublicSnapshot | null;
      };
      published_phase_two_placement: {
        Args: { public_key: string; edition_id: string };
        Returns: import('@/features/viewer/phase-two-placement').PhaseTwoPlacement | null;
      };
      save_phase_two_placement: {
        Args: {
          public_key: string;
          edition_id: string;
          expected_version: number;
          new_transform: import('@/features/alignment/visual-model').PlacementTransform;
        };
        Returns: import('@/features/viewer/phase-two-placement').PhaseTwoPlacement;
      };
      published_inventory: {
        Args: { public_key: string; edition_id: string };
        Returns: import('@/features/viewer/live-inventory-model').InventorySnapshot;
      };
      poll_published_inventory: {
        Args: { public_key: string; edition_id: string; known_version: string | null };
        Returns: {
          version: string;
          checked_at: string;
          plots?: import('@/features/viewer/live-inventory-model').InventorySnapshot['plots'];
        };
      };
      project_notification_counts: {
        Args: { target_project: string };
        Returns: { status: string; total: number }[];
      };
      published_asset: { Args: { public_key: string; asset_id: string }; Returns: string | null };
      reserve_published_map_request: {
        Args: { public_key: string; edition_id: string; request_kind: 'tiles' | 'metadata' };
        Returns: import('@/features/maps/preview-model').PreviewBudget;
      };
      record_map_health: {
        Args: {
          public_key: string;
          edition_id: string;
          map_stage: import('@/features/maps/map-health-model').MapHealthStage;
          map_outcome: import('@/features/maps/map-health-model').MapHealthOutcome;
        };
        Returns: undefined;
      };
      map_health_report: {
        Args: { include_details: boolean };
        Returns: import('@/features/maps/map-health-model').MapHealthReport;
      };
      record_operation: {
        Args: {
          public_key: string;
          edition_id: string | null;
          operation_name: import('@/features/operations/model').Operation;
          operation_outcome: import('@/features/operations/model').OperationOutcome;
          elapsed_ms?: number | null;
        };
        Returns: undefined;
      };
      operations_report: {
        Args: Record<string, never>;
        Returns: import('@/features/operations/model').OperationsReport;
      };
      buyer_checks_report: {
        Args: Record<string, never>;
        Returns: Record<string, import('@/features/operations/buyer-check').BuyerCheck>;
      };
      infrastructure_health: {
        Args: Record<string, never>;
        Returns: import('@/features/operations/usage-model').InfrastructureHealth;
      };
      save_supabase_transfer_snapshot: {
        Args: { start_date: string; end_date: string; uncached: number; cached: number };
        Returns: undefined;
      };
      due_buyer_checks: {
        Args: Record<string, never>;
        Returns: import('@/features/operations/buyer-check').BuyerCheckTarget[];
      };
      prune_health_events: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      store_buyer_check: {
        Args: {
          public_key: string;
          edition_id: string;
          started_at: string;
          link_status: import('@/features/operations/buyer-check').CheckResult;
          inventory_status: import('@/features/operations/buyer-check').CheckResult;
          link_elapsed: number;
          inventory_elapsed: number | null;
        };
        Returns: undefined;
      };
      submit_public_enquiry: {
        Args: {
          public_key: string;
          edition_id: string;
          target_plot: string | null;
          buyer_name: string;
          buyer_phone: string;
          buyer_email: string;
          buyer_message: string;
          contact_consent: boolean;
          request_id: string;
        };
        Returns: string;
      };
      save_enquiry_settings: {
        Args: { target_project: string; recipient: string };
        Returns: undefined;
      };
      claim_enquiry_notifications: {
        Args: { target_project: string | null; sender: string; app_origin: string };
        Returns: import('@/features/notifications/model').NotificationJob[];
      };
      finish_enquiry_notification: {
        Args: {
          job_id: string;
          claim_id: string;
          provider_reference: string | null;
          failure_code: string | null;
        };
        Returns: undefined;
      };
      viewer_inventory_snapshot: {
        Args: { target_project: string; target_revision: string };
        Returns: import('@/features/viewer/live-inventory-model').InventorySnapshot;
      };
      poll_viewer_inventory: {
        Args: { target_project: string; target_revision: string; known_version: string | null };
        Returns: Database['public']['Functions']['poll_published_inventory']['Returns'];
      };
      submit_enquiry: {
        Args: {
          target_project: string;
          target_revision: string;
          target_plot: string | null;
          buyer_name: string;
          buyer_phone: string;
          buyer_email: string;
          buyer_message: string;
          contact_consent: boolean;
          request_id: string;
        };
        Returns: string;
      };
      update_enquiry_status: {
        Args: {
          target_enquiry: string;
          new_status: string;
          expected_version: number;
          request_id: string;
        };
        Returns: number;
      };
      save_plot_prices: {
        Args: {
          target_project: string;
          changes: import('@/features/inventory/pricing-model').PriceChange[];
          request_key: string;
        };
        Returns: number;
      };
      save_plot_availability: {
        Args: {
          target_plot: string;
          new_status: import('@/features/inventory/model').InventoryStatus;
          expected_version: number;
          request_key: string;
        };
        Returns: PlotInventory;
      };
      save_plot_availability_batch: {
        Args: {
          target_project: string;
          changes: import('@/features/inventory/availability-editor').AvailabilityChange[];
        };
        Returns: PlotInventory[];
      };
      save_visual_placement: {
        Args: {
          revision_id: string;
          payload: import('@/features/alignment/visual-model').VisualEvidence;
          request_key: string;
          expected_draft: string | null;
        };
        Returns: string;
      };
      save_alignment_draft: {
        Args: {
          revision_id: string;
          payload: import('@/features/alignment/model').AlignmentEvidence;
          request_key: string;
          expected_draft: string | null;
        };
        Returns: string;
      };
      map_preview_budget: {
        Args: {
          operation: 'status' | 'reserve' | 'enable' | 'disable';
          request_kind?: import('@/features/maps/usage-model').MapRequestKind | null;
        };
        Returns: import('@/features/maps/preview-model').PreviewBudget;
      };
      import_layout: {
        Args: {
          target_project: string;
          source_file: string;
          payload: PreparedLayout;
          request_key: string;
        };
        Returns: string;
      };
      review_layout: {
        Args: { revision_id: string; approve: boolean; note: string };
        Returns: undefined;
      };
      complete_project_file: { Args: { file_id: string }; Returns: undefined };
      delete_archived_project_file: { Args: { file_id: string }; Returns: undefined };
      move_project_photo: { Args: { target_project: string; file_id: string; direction: number }; Returns: undefined };
      move_buyer_image: { Args: { file_id: string; target_kind: string }; Returns: undefined };
      archive_project_file: { Args: { file_id: string; archive: boolean }; Returns: undefined };
      create_organisation: { Args: { organisation_name: string }; Returns: string };
      reserve_invitation: {
        Args: { target_organisation: string; invite_email: string; invite_role: MembershipRole };
        Returns: string;
      };
      revoke_invitation: { Args: { invitation_id: string }; Returns: undefined };
      accept_my_invitations: { Args: Record<string, never>; Returns: number };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
