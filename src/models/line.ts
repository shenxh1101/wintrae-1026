export enum LineStatus {
  NORMAL = 'normal',
  WARNING = 'warning',
  FAULT = 'fault',
  OUTAGE = 'outage',
  MAINTENANCE = 'maintenance'
}

export enum LineVoltageLevel {
  LV_220V = '220V',
  LV_380V = '380V',
  MV_10KV = '10kV',
  MV_35KV = '35kV',
  HV_110KV = '110kV'
}

export interface Line {
  id: string;
  name: string;
  code: string;
  voltageLevel: LineVoltageLevel;
  status: LineStatus;
  substationId: string;
  substationName: string;
  length: number;
  totalCapacity: number;
  activePower: number;
  reactivePower: number;
  current: number;
  powerFactor: number;
  loadRate: number;
  stationCount: number;
  deviceCount: number;
  totalUsers: number;
  createTime: string;
  updateTime: string;
}
