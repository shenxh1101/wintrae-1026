export enum ApiPermission {
  STATION_READ = 'station:read',
  STATION_WRITE = 'station:write',
  LOAD_READ = 'load:read',
  LOAD_WRITE = 'load:write',
  ALARM_READ = 'alarm:read',
  ALARM_WRITE = 'alarm:write',
  ALARM_PUSH = 'alarm:push',
  ALARM_MERGE = 'alarm:merge',
  OUTAGE_READ = 'outage:read',
  OUTAGE_WRITE = 'outage:write',
  OUTAGE_ANALYZE = 'outage:analyze',
  WORKORDER_READ = 'workorder:read',
  WORKORDER_WRITE = 'workorder:write',
  WORKORDER_CREATE = 'workorder:create',
  WORKORDER_UPDATE = 'workorder:update',
  WORKORDER_RESTORE = 'workorder:restore',
  STATISTICS_READ = 'statistics:read',
  DEVICE_READ = 'device:read',
  API_MANAGE = 'api:manage'
}

export enum CallerType {
  DISPATCH_PLATFORM = 'dispatch_platform',
  INSPECTION_SYSTEM = 'inspection_system',
  THIRD_PARTY = 'third_party',
  ADMIN = 'admin'
}

export interface ApiKey {
  id: string;
  apiKey: string;
  apiSecret?: string;
  callerName: string;
  callerType: CallerType;
  description?: string;
  permissions: ApiPermission[];
  rateLimit: number;
  isActive: boolean;
  expireTime?: string;
  lastAccessTime?: string;
  totalCalls: number;
  createTime: string;
  updateTime: string;
  createdBy: string;
}

export interface ApiCallLog {
  id: string;
  apiKeyId: string;
  callerName: string;
  endpoint: string;
  method: string;
  statusCode: number;
  responseTime: number;
  ip?: string;
  userAgent?: string;
  requestParams?: string;
  errorMessage?: string;
  timestamp: string;
}
