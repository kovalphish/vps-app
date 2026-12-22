export type TrafficMode = 'alius' | 'custom' | 'hide';

export interface UpstreamTrafficInfo {
  upload: number;
  download: number;
  total: number;
}

export interface AppSettings {
  upstream_url: string;
  upstream_user_agent: string;
  upstream_fixed_hwid: string;
  brand_name: string;
  support_url: string;
  update_interval_hours: number;
  hide_settings: boolean;
  force_hwid: boolean;
  require_hwid_global: boolean;
  wipe_on_revoke: boolean;
  cache_ttl_seconds: number;
  traffic_mode: TrafficMode;
  default_traffic_gb: number;
}

export interface InviteLinkRow {
  id: number;
  code: string;
  label: string;
  enabled: boolean;
  default_days: number;
  max_devices_per_user: number;
  max_uses: number;
  used_count: number;
  auto_approve: boolean;
  require_hwid: number;
  created_at: number;
}

export interface UserRow {
  id: number;
  name: string;
  note: string;
  token: string;
  status: 'active' | 'suspended';
  expires_at: number | null;
  max_devices: number;
  traffic_limit_gb?: number; // 0 or undefined = use global setting
  require_hwid: number;
  profile_title: string;
  invite_id?: number | null;
  invite_label?: string;
  claim_code?: string;
  created_at: number;
  last_seen_at: number | null;
  last_ip: string;
  last_geo?: string;
  request_count: number;
  blocked_attempts?: number;
  last_blocked_info?: string;
  last_blocked_at?: number;
}

export interface DeviceRow {
  id: number;
  user_id: number;
  hwid: string;
  device_model: string;
  device_os: string;
  os_version: string;
  app_ua: string;
  first_seen_at: number;
  last_seen_at: number;
  last_ip: string;
  geo?: string;
}

export interface UserWithDevices extends UserRow {
  devices: DeviceRow[];
  device_count: number;
  is_expired: boolean;
}

export interface AccessLogRow {
  id: number;
  user_id: number | null;
  user_name: string;
  token: string;
  outcome:
    | 'ok'
    | 'expired'
    | 'suspended'
    | 'device_limit'
    | 'hwid_required'
    | 'not_found'
    | 'upstream_error'
    | 'invite_claimed';
  hwid: string;
  device_info: string;
  user_agent: string;
  ip: string;
  geo?: string;
  created_at: number;
}

export interface UpstreamFetchResult {
  body: string;
  isJson: boolean;
  serverCount: number;
  traffic: UpstreamTrafficInfo | null;
  fetchedAt: number;
  fromCache: boolean;
}
