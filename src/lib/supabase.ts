import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://dstpftcdooxtblkednby.supabase.co";
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_m1xPcKaw65e4pM7ciVZ4qg_3IQhmutt";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type OrgRole = "shipper" | "fleet" | "aggregator" | "driver" | "admin";
export type KycStatus = "pending" | "verified" | "rejected";
export type TerrainType = "highway" | "mixed" | "ghat_hilly";

export interface Organization {
  id: string;
  company_name: string;
  contact_name: string;
  role: OrgRole;
  kyc_status: KycStatus;
  pan: string | null;
  tin_gst: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  subscription_tier: "free" | "pro_monthly" | "tms_msme" | "tms_enterprise";
  created_at: string;
}

export interface Vehicle {
  id: string;
  owner_org_id: string;
  rc_number: string;
  vehicle_type: string;
  capacity_mt: number;
  mileage_kmpl: number;
  driver_name: string;
  driver_phone: string;
  driver_license: string;
  current_location: string;
  is_available: boolean;
  created_at: string;
}

export interface Load {
  id: string;
  shipper_org_id: string;
  origin: string;
  destination: string;
  vehicle_type: string;
  capacity_mt: number;
  mode: "spot" | "lane_rfq";
  pickup_date: string;
  indicative_rate: number;
  payment_term: "spot_80_20" | "credit_30_45";
  lane_name: string | null;
  annual_volume_trips: number | null;
  distance_km: number;
  terrain_type: TerrainType;
  status: "open" | "bidding" | "awarded" | "in_transit" | "delivered" | "closed";
  created_at: string;
}

export interface Bid {
  id: string;
  load_id: string;
  supplier_org_id: string;
  bid_amount: number;
  includes_dry_run_buffer: boolean;
  dry_run_km: number;
  notes: string | null;
  status: "pending" | "accepted" | "rejected";
  created_at: string;
}

export interface Trip {
  id: string;
  load_id: string;
  bid_id: string | null;
  shipper_org_id: string;
  supplier_org_id: string;
  aggregator_org_id: string | null;
  vehicle_id: string | null;
  rc_number: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  driver_license: string | null;
  status: "allotted" | "loaded" | "in_transit" | "delivered" | "settled";
  lr_number: string | null;
  lr_uploaded: boolean;
  eway_bill_number: string | null;
  eway_bill_uploaded: boolean;
  pod_front_uploaded: boolean;
  pod_back_uploaded: boolean;
  shortage_notes: string | null;
  shortage_deduction: number;
  advance_due_at: string | null;
  pod_due_at: string | null;
  created_at: string;
}

export interface SettlementLedger {
  id: string;
  trip_id: string;
  gross_freight: number;
  advance_80_amount: number;
  advance_80_paid: boolean;
  advance_paid_at: string | null;
  deductions: number;
  balance_20_amount: number;
  balance_20_paid: boolean;
  balance_paid_at: string | null;
  aggregator_margin_pct: number;
  aggregator_margin_amount: number;
  platform_fee_amount: number;
  net_to_fleet: number;
  created_at: string;
}

export interface TmsContract {
  id: string;
  shipper_org_id: string;
  lane_name: string;
  origin: string;
  destination: string;
  l1_supplier_org_id: string | null;
  contracted_rate: number;
  vehicle_type: string;
  capacity_mt: number;
  auto_invoicing: boolean;
  eway_auto_gen: boolean;
  status: "active" | "draft";
  created_at: string;
}
