export interface ReliabilityIndex {
  period: string;
  periodType: 'day' | 'week' | 'month' | 'quarter' | 'year';
  SAIFI: number;
  SAIDI: number;
  CAIDI: number;
  ASAI: number;
  ASUI: number;
  totalOutageCount: number;
  totalOutageDuration: number;
  totalCustomerCount: number;
  totalCustomerOutages: number;
  totalCustomerMinutes: number;
  plannedOutageCount: number;
  faultOutageCount: number;
}

export interface DailyReportData {
  reportDate: string;
  stationCount: number;
  deviceCount: number;
  totalActivePower: number;
  peakLoad: number;
  peakLoadTime: string;
  valleyLoad: number;
  valleyLoadTime: string;
  avgLoadRate: number;
  totalEnergy: number;
  alarmCount: number;
  criticalAlarmCount: number;
  majorAlarmCount: number;
  minorAlarmCount: number;
  warningAlarmCount: number;
  resolvedAlarmCount: number;
  unresolvedAlarmCount: number;
  outageCount: number;
  plannedOutageCount: number;
  faultOutageCount: number;
  affectedUserCount: number;
  avgOutageDuration: number;
  workOrderCount: number;
  completedWorkOrderCount: number;
  processingWorkOrderCount: number;
  avgWorkOrderDuration: number;
  SAIDI: number;
  SAIFI: number;
  ASAI: number;
  powerSupplyReliability: number;
  abnormalStations: string[];
  top5Alarms: Array<{
    alarmType: string;
    count: number;
  }>;
}

export interface StatisticsQueryParams {
  startDate: string;
  endDate: string;
  lineId?: string;
  stationId?: string;
  groupBy?: 'day' | 'week' | 'month';
}

export interface LoadStatistics {
  date: string;
  peakLoad: number;
  peakTime: string;
  valleyLoad: number;
  valleyTime: string;
  avgLoad: number;
  loadRate: number;
  totalEnergy: number;
}

export interface AlarmStatistics {
  totalCount: number;
  byLevel: Array<{
    level: string;
    count: number;
    percentage: number;
  }>;
  byType: Array<{
    type: string;
    count: number;
    percentage: number;
  }>;
  byStatus: Array<{
    status: string;
    count: number;
    percentage: number;
  }>;
  resolutionRate: number;
  avgResolutionTime: number;
}

export interface WorkOrderStatistics {
  totalCount: number;
  byType: Array<{
    type: string;
    count: number;
    percentage: number;
  }>;
  byStatus: Array<{
    status: string;
    count: number;
    percentage: number;
  }>;
  byPriority: Array<{
    priority: string;
    count: number;
    percentage: number;
  }>;
  completionRate: number;
  avgDuration: number;
  onTimeRate: number;
}
