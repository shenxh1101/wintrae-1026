export interface LoadPoint {
  id: string;
  deviceId: string;
  deviceName: string;
  deviceCode: string;
  stationId?: string;
  stationName?: string;
  lineId?: string;
  lineName?: string;
  timestamp: string;
  activePower: number;
  reactivePower: number;
  apparentPower?: number;
  voltageA?: number;
  voltageB?: number;
  voltageC?: number;
  currentA?: number;
  currentB?: number;
  currentC?: number;
  powerFactor?: number;
  frequency?: number;
  harmonicDistortion?: number;
}

export interface LoadQueryParams {
  deviceId?: string;
  stationId?: string;
  lineId?: string;
  startTime: string;
  endTime: string;
  interval?: '5min' | '15min' | '1hour' | '1day';
  dataType?: 'activePower' | 'reactivePower' | 'voltage' | 'current' | 'all';
}

export interface HistoryCurvePoint {
  timestamp: string;
  value: number;
}

export interface HistoryCurve {
  deviceId: string;
  deviceName: string;
  dataType: string;
  unit: string;
  points: HistoryCurvePoint[];
  maxValue: number;
  minValue: number;
  avgValue: number;
}

export interface LoadStatistics {
  date?: string;
  peakLoad: number;
  peakTime: string;
  valleyLoad: number;
  valleyTime: string;
  avgLoad: number;
  loadRate: number;
  totalEnergy: number;
}
