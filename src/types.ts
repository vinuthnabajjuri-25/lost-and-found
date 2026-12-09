export const CATEGORIES = [
  'Mobile Phones',
  'Laptops',
  'Wallets',
  'Bags',
  'Watches',
  'Jewellery',
  'Documents',
  'Keys',
  'Books',
  'Other',
] as const;

export const LOCATION_PRESETS = [
  { name: 'Ferry Building Marketplace, Embarcadero', lat: 37.7955, lng: -122.3937 },
  { name: 'Sue Bierman Park, Embarcadero', lat: 37.7959, lng: -122.3962 },
  { name: 'SF Main Public Library, Civic Center', lat: 37.7791, lng: -122.4157 },
  { name: 'Civic Center Transit Concourse', lat: 37.7798, lng: -122.4138 },
  { name: 'Union Square Plaza, Powell St', lat: 37.7879, lng: -122.4075 },
  { name: 'Powell & Market Cafe Counter', lat: 37.7848, lng: -122.4079 },
  { name: 'Yerba Buena Gardens, SOMA', lat: 37.7854, lng: -122.4026 },
  { name: 'Metreon Mezzanine Lounge, SOMA', lat: 37.7844, lng: -122.4034 },
  { name: 'Montgomery BART Station', lat: 37.7894, lng: -122.4014 },
  { name: 'Golden Gate Park Conservatory', lat: 37.7726, lng: -122.4604 },
];

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
  phone?: string;
  city?: string;
}

export interface LostFoundItem {
  id: number;
  user_id: number;
  item_type: 'lost' | 'found';
  item_name: string;
  category: string;
  description: string;
  image_url: string;
  lost_date?: string;
  found_date?: string;
  location_name: string;
  latitude: number;
  longitude: number;
  identifying_details?: string;
  private_identifying_details?: string;
  has_private_details?: boolean;
  status: 'active' | 'matched' | 'recovered' | 'archived';
  is_demo: number;
  is_flagged: number;
  ai_image_tags?: string;
  ai_color_palette?: string;
  reporter_name?: string;
  distance_km?: number;
  created_at: string;
}

export interface AgentTrace {
  agent: string;
  role: string;
  score: number | null;
  engineMode: 'ai_model' | 'fallback_engine';
  modelName: string;
  summary: string;
  details: Record<string, unknown>;
  durationMs: number;
}

export interface AiMatch {
  id: number;
  lost_item_id: number;
  found_item_id: number;
  image_score: number;
  description_score: number;
  location_score: number;
  date_score: number;
  total_score: number;
  tier: 'Excellent Match' | 'Possible Match' | 'Low Match';
  engine_mode: 'ai_model' | 'fallback_engine';
  model_name: string;
  explanation: string;
  agent_traces: AgentTrace[];
  weights_used: { image: number; description: number; location: number; date: number };
  distance_km: number;
  status: 'pending' | 'verification_requested' | 'verified' | 'dismissed';
  lost_user_id: number;
  lost_item_name: string;
  lost_category: string;
  lost_description: string;
  lost_image_url: string;
  lost_date: string;
  lost_location_name: string;
  lost_lat: number;
  lost_lng: number;
  lost_status: string;
  found_user_id: number;
  found_item_name: string;
  found_category: string;
  found_description: string;
  found_image_url: string;
  found_date: string;
  found_location_name: string;
  found_lat: number;
  found_lng: number;
  found_status: string;
  is_demo: boolean;
  created_at: string;
}

export interface VerificationRequest {
  id: number;
  match_id: number;
  lost_item_id: number;
  found_item_id: number;
  claimant_user_id: number;
  finder_user_id: number;
  ai_questions: string[];
  claimant_answers: string[];
  private_comparison_summary?: string;
  private_identifying_details?: string;
  ai_verification_confidence: number;
  status: 'pending_review' | 'approved' | 'rejected' | 'disputed';
  reviewer_notes: string;
  lost_item_name: string;
  lost_image_url: string;
  found_item_name: string;
  found_image_url: string;
  claimant_name: string;
  finder_name: string;
  claimant_email?: string;
  finder_email?: string;
  match_score: number;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  type: string;
  title: string;
  message: string;
  link: string;
  is_read: number;
  created_at: string;
}
