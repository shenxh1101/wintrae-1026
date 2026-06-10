export enum OutageType {
  PLANNED = 'planned',
  FAULT = 'fault',
  EMERGENCY = 'emergency',
  LOAD_SHEDDING = 'load_shedding'
}

export enum OutageStatus {
  DETECTED = 'detected',
  CONFIRMED = 'confirmed',
  ANALYZING = 'analyzing',
  REPAIRING = 'repairing',
  RESTORED = 'restored',
  CLOSED = 'closed'
}

export enum OutageCause {
  EQUIPMENT_FAILURE = 'equipment_failure',
  LINE_FAULT = 'line_fault',
  EXTERNAL_FORCE = 'external_force',
  NATURAL_DISASTER = 'natural_disaster',
  USER_FAULT = 'user_fault',
  CONSTRUCTION = 'construction',
  EQUIPMENT_MAINTENANCE = 'equipment_maintenance',
  UNKNOWN = 'unknown'
}

export interface AffectedArea {
  areaId: string;
  areaName: string;
  areaLevel: 'district' | 'community' | 'building';
  householdCount: number;
  importantUsers: string[];
}

export interface AffectedStation {
  stationId: string;
  stationName: string;
  stationCode: string;
  affectedUsers: number;
  totalUsers: number;
}

export interface AffectedDevice {
  deviceId: string;
  deviceName: string;
  deviceCode: string;
  deviceType: string;
}

export interface OutageEvent {
  id: string;
  eventNo: string;
  outageType: OutageType;
  status: OutageStatus;
  cause: OutageCause;
  causeDescription?: string;
  faultPointDeviceId?: string;
  faultPointDeviceName?: string;
  faultPointDeviceCode?: string;
  lineId?: string;
  lineName?: string;
  detectionTime: string;
  confirmTime?: string;
  analysisCompleteTime?: string;
  expectedRestoreTime?: string;
  actualRestoreTime?: string;
  durationMinutes?: number;
  affectedStations: AffectedStation[];
  affectedAreas: AffectedArea[];
  affectedDevices: AffectedDevice[];
  totalAffectedUsers: number;
  restoredUsers: number;
  restoredRate: number;
  workOrderIds?: string[];
  operator?: string;
  remark?: string;
  createTime: string;
  updateTime: string;
}

export interface OutageAnalyzeRequest {
  faultDeviceId: string;
  lineId?: string;
  detectionTime?: string;
  outageType?: OutageType;
}
