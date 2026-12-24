// Shapes of the rows in our database (see supabase/migrations).
export type Role = "admin" | "client";
export type Tier = "client" | "collector" | "the_twelve";
export type Signal = "keep" | "open_to_offers" | "would_trade";
export type FileKind = "photo" | "document";
export type RecResponse = "interested" | "pass";
export type ContactType = "question" | "cash_offer" | "trade" | "inventory_interest";
export type ContactStatus = "new" | "in_progress" | "closed";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  preferences: string | null;
  role: Role;
  tier: Tier;
  member_number: number | null;
  member_since: string;
  archived_at: string | null;
  /** When they last used the portal (admin shows "Last seen"). Null = never signed in. */
  last_seen_at?: string | null;
  /** Short "something new is waiting" emails (Andy's picks, cash offers). On by default. */
  email_updates?: boolean;
  /** When they finished (or skipped) the first-visit guide. Null = show it. */
  welcomed_at?: string | null;
}

/** One emailed invitation (admin only). Newest first tells Andy where a client stands. */
export interface Invitation {
  client_id: string;
  sent_at: string;
  expires_at: string;
  accepted_at: string | null;
  by_client: boolean;
}

export interface Valuation {
  id: string;
  watch_id: string;
  estimated_value: number;
  valued_on: string;
  note: string | null;
}

export interface WatchFile {
  id: string;
  watch_id: string;
  kind: FileKind;
  label: string;
  storage_path: string;
  uploaded_by: string | null;
  /** Andy's crop: centre in % (50/50 = middle) and zoom (1 = as framed). Older rows may lack them. */
  focus_x?: number | null;
  focus_y?: number | null;
  zoom?: number | null;
}

export interface Watch {
  id: string;
  client_id: string;
  brand: string;
  model: string;
  reference: string | null;
  year: number | null;
  purchase_date: string | null;
  condition: string | null;
  includes: string | null;
  specs: string | null;
  added_by_client: boolean;
}

/** Bureau Twelve Intelligence estimate (retail side; clients can read their own). */
export interface MarketEstimate {
  id: string;
  retail_estimate: number | null;
  retail_low: number | null;
  retail_high: number | null;
  summary: string | null;
  sources: { title: string; url: string }[];
  liquidity: "liquid" | "steady" | "slow" | null;
  time_to_sell: string | null;
  /** Set by Andy himself rather than automatically. */
  by_andy: boolean;
  created_at: string;
}

export const LIQUIDITY_LABEL = { liquid: "Liquid", steady: "Steady", slow: "Slow" } as const;

/** Admin-only trade figures for an estimate. */
export interface TradeEstimate {
  estimate_id: string;
  trade_estimate: number | null;
  trade_low: number | null;
  trade_high: number | null;
  trade_note: string | null;
}

export interface CashOffer {
  amount: number;
  note: string | null;
  show_to_client: boolean;
  expires_on: string | null;
  updated_at: string;
}

export interface WatchWithDetails extends Watch {
  valuations: Valuation[];
  watch_files: WatchFile[];
  signals: { status: Signal } | null;
  market_estimates: MarketEstimate[];
  cash_offers: CashOffer | null;
  watch_notes: { note: string } | null;
}

/** "No. 7": only members of The Twelve have a number. */
export const twelveNumber = (n: number | null | undefined) => (n == null ? null : `No. ${n}`);

export const TIER_LABEL: Record<Tier, string> = {
  client: "Private Client",
  collector: "Collector", // not offered for now (Andy, Dec 14)
  the_twelve: "The Twelve",
};

export const SIGNAL_LABEL: Record<Signal, string> = {
  keep: "Keep",
  open_to_offers: "Open to offers",
  would_trade: "Would trade",
};

export interface WishlistItem {
  id: string;
  client_id: string;
  brand: string;
  model: string;
  reference: string | null;
  notes: string | null;
  target_budget: number | null;
  priority: 1 | 2 | 3;
  queue_position: number | null;
  photo_path: string | null;
  created_at: string;
}

export const PRIORITY_LABEL: Record<1 | 2 | 3, string> = { 1: "High", 2: "Medium", 3: "Low" };

export interface Recommendation {
  id: string;
  client_id: string;
  description: string;
  price: number | null;
  photo_path: string | null;
  why_note: string;
  response: RecResponse | null;
  responded_at: string | null;
  created_at: string;
}

export interface ContactRequest {
  id: string;
  client_id: string;
  type: ContactType;
  message: string;
  watch_id: string | null;
  status: ContactStatus;
  created_at: string;
}

export const CONTACT_TYPE_LABEL: Record<ContactType, string> = {
  question: "Question",
  cash_offer: "Cash offer request",
  trade: "Trade discussion",
  inventory_interest: "Interest in a piece",
};

export const CONTACT_STATUS_LABEL: Record<ContactStatus, string> = {
  new: "Received",
  in_progress: "Andy is on it",
  closed: "Resolved",
};

/** Andy's private to-do list (admin only; never visible to clients). */
export type TaskBucket = "client" | "general";
export interface AdminTask {
  id: string;
  title: string;
  /** "client" = sourcing, deals, anything for a client; "general" = running the business. */
  bucket: TaskBucket;
  /** 1 high, 2 medium, 3 low. */
  priority: 1 | 2 | 3;
  notes: string | null;
  due_on: string | null;
  client_id: string | null;
  /** Set when the task was created automatically from a client's request. */
  request_id?: string | null;
  done_at: string | null;
  created_at: string;
  updated_at: string;
}
