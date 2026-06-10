export enum DeviceStatus {
  NORMAL = 'normal',
  WARNING = 'warning',
  FAULT = 'fault',
  OFFLINE = 'offline',
  MAINTENANCE = 'maintenance'
}

export enum DeviceType {
  TRANSFORMER = 'transformer',
  SWITCH = 'switch',
  METER = 'meter',
  CAPACITOR = 'capacitor',
  REACTOR = 'reactor',
  FEEDER_TERMINAL = 'feeder_terminal'
}

export interface Device {
  id: string;
  name: string;
  code: string;
  type: DeviceType;
  status: DeviceStatus;
  lineId: string;
  lineName: string;
  stationId: string;
  stationName: string;
  transformerId?: string;
  transformerName?: string;
  longitude?: number;
  latitude?: number;
  ratedCapacity?: number;
  manufacturer?: string;
  installDate?: string;
  lastMaintenanceDate?: string;
  createTime: string;
  updateTime: string;
}
