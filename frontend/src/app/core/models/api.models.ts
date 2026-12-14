export interface Department {
  id: string;
  acronym: string;
  name: string;
}

export interface Situation {
  id: string;
  name: string;
  category: string;
}

export interface Location {
  id: string;
  name: string;
  department: Department;
}

export interface UserIdentity {
  id: string;
  name: string;
  email: string;
  role: 'ROLE_ADMIN' | 'ROLE_USER';
}

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresAt: string;
  user: UserIdentity;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface ApiError {
  status: number;
  message: string;
  fieldErrors?: Record<string, string>;
}

export interface MetabaseConfig {
  enabled: boolean;
  url?: string;
  dashboardId?: number;
  resolvedDashboardId?: number;
}
export interface MetabaseToken { jwt: string; }

export interface OccurrenceRow {
  id: string;
  situation: string;
  category: string;
  location: string;
  department: string;
  shift: string;
  reportedAt: string;
  resolvedAt?: string;
  confirmations: number;
  denials: number;
  totalInteractions: number;
  resolutionSeconds?: number;
}

export interface Metric { label: string; total: number; }
export interface ResolutionStats {
  averageSeconds?: number;
  medianSeconds?: number;
  withinDay: number;
  total: number;
}
export interface OpenBacklog { total: number; medianAgeSeconds?: number; olderThanWeek: number; }
export interface ResolutionAverage { label: string; averageSeconds: number; total: number; }
export interface WeeklyResolution { week: string; averageSeconds: number; total: number; }
export interface DashboardData {
  recentOccurrences: OccurrenceRow[];
  recentTotal: number;
  totalOccurrences: number;
  bySituation: Metric[];
  byLocation: Metric[];
  byHour: Metric[];
  byDepartment: Metric[];
  byShift: Metric[];
  resolutionStats?: ResolutionStats;
  resolutionBuckets: Metric[];
  resolutionBySituation: ResolutionAverage[];
  resolutionByLocation: ResolutionAverage[];
  resolutionByWeek: WeeklyResolution[];
  openBacklog?: OpenBacklog;
  openedByWeek: Metric[];
}
export interface RecentPage {
  content: OccurrenceRow[];
  totalElements: number;
  page: number;
  size: number;
}

export interface CreateOccurrenceRequest {
  situationId: string;
  locationId: string;
  shift: 'MORNING' | 'AFTERNOON' | 'EVENING';
}

export interface CreateOccurrenceResponse extends OccurrenceRow {
  status: 'OPEN' | 'RESOLVED';
}

export interface AuditLog {
  id: string;
  occurredAt: string;
  actorId?: string;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: string;
  ipAddress?: string;
}
