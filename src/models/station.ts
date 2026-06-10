export enum StationStatus {
  NORMAL = 'normal',
  OVERLOAD = 'overload',
  UNBALANCE = 'unbalance',
  FAULT = 'fault',
  OFFLINE = 'offline'
}

export interface Station {
  id: string;
  name: string;
  code: string;
  lineId: string;
  lineName: string;
  feederId: string;
  feederName: string;
  status: StationStatus;
  capacity: number;
  activePower: number;
  reactivePower: number;
  voltageA: number;
  voltageB: number;
  voltageC: number;
  currentA: number;
  currentB: number;
  currentC: number;
  powerFactor: number;
  loadRate: number;
  totalUsers: number;
  onlineUsers: number;
  outageUsers: number;
  longitude?: number;
  latitude?: number;
  address?: string;
  createTime: string;
  updateTime: string;
}

export interface StationOverview {
  totalCount: number;
  normalCount: number;
  overloadCount: number;
  unbalanceCount: number;
  faultCount: number;
  offlineCount: number;
  totalCapacity: number;
  totalActivePower: number;
  avgLoadRate: number;
  totalUsers: number;
  onlineUsers: number;
  outageUsers: number;
}
