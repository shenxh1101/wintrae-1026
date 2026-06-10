export enum AlarmLevel {
  CRITICAL = 'critical',
  MAJOR = 'major',
  MINOR = 'minor',
  WARNING = 'warning',
  INFO = 'info'
}

export enum AlarmType {
  VOLTAGE_OVER_LIMIT = 'voltage_over_limit',
  VOLTAGE_UNDER_LIMIT = 'voltage_under_limit',
  CURRENT_OVER_LIMIT = 'current_over_limit',
  OVERLOAD = 'overload',
  TEMPERATURE_HIGH = 'temperature_high',
  POWER_FACTOR_LOW = 'power_factor_low',
  HARMONIC_EXCEED = 'harmonic_exceed',
  DEVICE_OFFLINE = 'device_offline',
  DEVICE_FAULT = 'device_fault',
  COMMUNICATION_FAULT = 'communication_fault',
  PROTECTION_ACTION = 'protection_action',
  FIRE_ALARM = 'fire_alarm'
}

export enum AlarmStatus {
  NEW = 'new',
  CONFIRMED = 'confirmed',
  DISPATCHED = 'dispatched',
  PROCESSING = 'processing',
  RESOLVED = 'resolved',
  CLOSED = 'closed',
  MERGED = 'merged'
}

export interface Alarm {
  id: string;
  alarmNo: string;
  alarmType: AlarmType;
  alarmLevel: AlarmLevel;
  status: AlarmStatus;
  deviceId: string;
  deviceName: string;
  deviceCode: string;
  deviceType: string;
  lineId?: string;
  lineName?: string;
  stationId?: string;
  stationName?: string;
  alarmValue?: number;
  thresholdValue?: number;
  unit?: string;
  title: string;
  description?: string;
  occurrenceTime: string;
  confirmTime?: string;
  resolveTime?: string;
  closeTime?: string;
  confirmedBy?: string;
  resolvedBy?: string;
  closedBy?: string;
  workOrderId?: string;
  mergedToAlarmId?: string;
  mergeIds?: string[];
  remark?: string;
  createTime: string;
  updateTime: string;
}

export interface AlarmPushRequest {
  alarmType: AlarmType;
  alarmLevel: AlarmLevel;
  deviceId: string;
  alarmValue?: number;
  thresholdValue?: number;
  unit?: string;
  title: string;
  description?: string;
  occurrenceTime?: string;
}

export interface AlarmMergeRequest {
  primaryAlarmId: string;
  mergeAlarmIds: string[];
  mergeReason?: string;
  operator?: string;
}
