import { Response } from 'express';
import {
  stations, lines, devices, loadPoints, alarms, workOrders, outageEvents, apiKeys
} from '../../data/store';
import {
  ReliabilityIndex, DailyReportData, StatisticsQueryParams,
  AlarmStatistics, WorkOrderStatistics
} from '../../models/statistics';
import { StationStatus } from '../../models/station';
import { AlarmLevel, AlarmStatus, AlarmType } from '../../models/alarm';
import { WorkOrderStatus, WorkOrderType, Priority } from '../../models/workorder';
import { OutageType, OutageStatus } from '../../models/outage';
import { success, ApiError } from '../../utils/response';
import { sum, avg, percentage, randomBetween, formatDateOnly } from '../../utils';
import { AuthenticatedRequest } from '../../middleware/auth';
import dayjs from 'dayjs';
import { getCallLogs } from '../../middleware/auth';

export const calculateReliability = (req: AuthenticatedRequest, res: Response): void => {
  const period = req.query.period as string || formatDateOnly();
  const periodType = (req.query.periodType as 'day' | 'week' | 'month' | 'quarter' | 'year') || 'day';
  const lineId = req.query.lineId as string | undefined;

  let filteredOutages = outageEvents.filter(o =>
    o.status === OutageStatus.RESTORED || o.status === OutageStatus.CLOSED
  );

  if (lineId) {
    filteredOutages = filteredOutages.filter(o => o.lineId === lineId);
  }

  const periodStart = getPeriodStart(period, periodType);
  const periodEnd = getPeriodEnd(period, periodType);

  filteredOutages = filteredOutages.filter(o => {
    const t = dayjs(o.detectionTime);
    return t.isAfter(periodStart) && t.isBefore(periodEnd);
  });

  const plannedOutages = filteredOutages.filter(o => o.outageType === OutageType.PLANNED);
  const faultOutages = filteredOutages.filter(o => o.outageType === OutageType.FAULT);

  const totalCustomerCount = lineId
    ? sum(stations.filter(s => s.lineId === lineId).map(s => s.totalUsers))
    : sum(stations.map(s => s.totalUsers));

  const totalCustomerOutages = sum(filteredOutages.map(o => o.totalAffectedUsers));
  const totalCustomerMinutes = sum(filteredOutages.map(o =>
    o.totalAffectedUsers * (o.durationMinutes || 0)
  ));

  const totalOutageCount = filteredOutages.length;
  const totalOutageDuration = sum(filteredOutages.map(o => o.durationMinutes || 0));

  const periodMinutes = getPeriodMinutes(periodType);

  const SAIFI = totalCustomerCount > 0
    ? Number((totalCustomerOutages / totalCustomerCount).toFixed(4))
    : 0;

  const SAIDI = totalCustomerCount > 0
    ? Number((totalCustomerMinutes / totalCustomerCount).toFixed(4))
    : 0;

  const CAIDI = totalCustomerOutages > 0
    ? Number((totalCustomerMinutes / totalCustomerOutages).toFixed(4))
    : 0;

  const ASUI = totalCustomerCount > 0
    ? Number((SAIDI / periodMinutes).toFixed(6))
    : 0;

  const ASAI = Number((1 - ASUI).toFixed(6));

  const result: ReliabilityIndex = {
    period,
    periodType,
    SAIFI,
    SAIDI,
    CAIDI,
    ASAI,
    ASUI,
    totalOutageCount,
    totalOutageDuration,
    totalCustomerCount,
    totalCustomerOutages,
    totalCustomerMinutes,
    plannedOutageCount: plannedOutages.length,
    faultOutageCount: faultOutages.length
  };

  success(res, {
    ...result,
    ASAI_Percentage: Number((ASAI * 100).toFixed(4)),
    powerSupplyReliability: Number((ASAI * 100).toFixed(4))
  }, '供电可靠性计算完成');
};

const getPeriodStart = (period: string, type: string): dayjs.Dayjs => {
  const d = dayjs(period);
  switch (type) {
    case 'day': return d.startOf('day');
    case 'week': return d.startOf('week');
    case 'month': return d.startOf('month');
    case 'quarter': return d.month(Math.floor(d.month() / 3) * 3).startOf('month');
    case 'year': return d.startOf('year');
    default: return d.startOf('day');
  }
};

const getPeriodEnd = (period: string, type: string): dayjs.Dayjs => {
  const d = dayjs(period);
  switch (type) {
    case 'day': return d.endOf('day');
    case 'week': return d.endOf('week');
    case 'month': return d.endOf('month');
    case 'quarter': return d.month(Math.floor(d.month() / 3) * 3 + 2).endOf('month');
    case 'year': return d.endOf('year');
    default: return d.endOf('day');
  }
};

const getPeriodMinutes = (type: string): number => {
  switch (type) {
    case 'day': return 24 * 60;
    case 'week': return 7 * 24 * 60;
    case 'month': return 30 * 24 * 60;
    case 'quarter': return 90 * 24 * 60;
    case 'year': return 365 * 24 * 60;
    default: return 24 * 60;
  }
};

export const getDailyReport = (req: AuthenticatedRequest, res: Response): void => {
  const reportDate = (req.query.date as string) || formatDateOnly();
  const lineId = req.query.lineId as string | undefined;

  const dateStart = dayjs(reportDate).startOf('day');
  const dateEnd = dayjs(reportDate).endOf('day');

  let dailyStations = stations;
  let dailyLines = lines;
  let dailyDevices = devices;
  let dailyLoadPoints = loadPoints;
  let dailyAlarms = alarms;
  let dailyOutages = outageEvents;
  let dailyWorkOrders = workOrders;

  if (lineId) {
    dailyStations = dailyStations.filter(s => s.lineId === lineId);
    dailyLines = dailyLines.filter(l => l.id === lineId);
    dailyDevices = dailyDevices.filter(d => d.lineId === lineId);
    dailyLoadPoints = dailyLoadPoints.filter(p => p.lineId === lineId);
    dailyAlarms = dailyAlarms.filter(a => a.lineId === lineId);
    dailyOutages = dailyOutages.filter(o => o.lineId === lineId);
    dailyWorkOrders = dailyWorkOrders.filter(o => o.lineId === lineId);
  }

  dailyAlarms = dailyAlarms.filter(a =>
    dayjs(a.occurrenceTime).isAfter(dateStart) && dayjs(a.occurrenceTime).isBefore(dateEnd)
  );

  dailyOutages = dailyOutages.filter(o =>
    dayjs(o.detectionTime).isAfter(dateStart) && dayjs(o.detectionTime).isBefore(dateEnd)
  );

  dailyWorkOrders = dailyWorkOrders.filter(w =>
    dayjs(w.createTime).isAfter(dateStart) && dayjs(w.createTime).isBefore(dateEnd)
  );

  dailyLoadPoints = dailyLoadPoints.filter(p =>
    dayjs(p.timestamp).isAfter(dateStart) && dayjs(p.timestamp).isBefore(dateEnd)
  );

  const activePowers = dailyLoadPoints.map(p => p.activePower);
  const peakLoad = activePowers.length > 0 ? Math.max(...activePowers) : 0;
  const valleyLoad = activePowers.length > 0 ? Math.min(...activePowers) : 0;
  const peakLoadIdx = activePowers.indexOf(peakLoad);
  const valleyLoadIdx = activePowers.indexOf(valleyLoad);

  const totalLoadRate = avg(dailyStations.map(s => s.loadRate));

  const alarmTypeMap = new Map<string, number>();
  dailyAlarms.forEach(a => {
    alarmTypeMap.set(a.alarmType, (alarmTypeMap.get(a.alarmType) || 0) + 1);
  });
  const top5Alarms = Array.from(alarmTypeMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([type, count]) => ({ alarmType: type, count }));

  const abnormalStations = dailyStations
    .filter(s => s.status !== StationStatus.NORMAL)
    .map(s => s.name);

  const reliability = calculateReliabilityForDate(reportDate, dailyStations, dailyOutages);

  const report: DailyReportData = {
    reportDate,
    stationCount: dailyStations.length,
    deviceCount: dailyDevices.length,
    totalActivePower: Number(sum(dailyStations.map(s => s.activePower)).toFixed(2)),
    peakLoad: Number(peakLoad.toFixed(2)),
    peakLoadTime: dailyLoadPoints[peakLoadIdx]?.timestamp || reportDate,
    valleyLoad: Number(valleyLoad.toFixed(2)),
    valleyLoadTime: dailyLoadPoints[valleyLoadIdx]?.timestamp || reportDate,
    avgLoadRate: Number(totalLoadRate.toFixed(4)),
    totalEnergy: Number((sum(activePowers) * 0.25).toFixed(2)),
    alarmCount: dailyAlarms.length,
    criticalAlarmCount: dailyAlarms.filter(a => a.alarmLevel === AlarmLevel.CRITICAL).length,
    majorAlarmCount: dailyAlarms.filter(a => a.alarmLevel === AlarmLevel.MAJOR).length,
    minorAlarmCount: dailyAlarms.filter(a => a.alarmLevel === AlarmLevel.MINOR).length,
    warningAlarmCount: dailyAlarms.filter(a => a.alarmLevel === AlarmLevel.WARNING).length,
    resolvedAlarmCount: dailyAlarms.filter(a =>
      a.status === AlarmStatus.RESOLVED || a.status === AlarmStatus.CLOSED
    ).length,
    unresolvedAlarmCount: dailyAlarms.filter(a =>
      a.status !== AlarmStatus.RESOLVED && a.status !== AlarmStatus.CLOSED && a.status !== AlarmStatus.MERGED
    ).length,
    outageCount: dailyOutages.length,
    plannedOutageCount: dailyOutages.filter(o => o.outageType === OutageType.PLANNED).length,
    faultOutageCount: dailyOutages.filter(o => o.outageType === OutageType.FAULT).length,
    affectedUserCount: sum(dailyOutages.map(o => o.totalAffectedUsers)),
    avgOutageDuration: dailyOutages.length > 0
      ? Number((sum(dailyOutages.map(o => o.durationMinutes || 0)) / dailyOutages.length).toFixed(1))
      : 0,
    workOrderCount: dailyWorkOrders.length,
    completedWorkOrderCount: dailyWorkOrders.filter(w => w.status === WorkOrderStatus.COMPLETED).length,
    processingWorkOrderCount: dailyWorkOrders.filter(w =>
      w.status !== WorkOrderStatus.COMPLETED && w.status !== WorkOrderStatus.CANCELLED
    ).length,
    avgWorkOrderDuration: dailyWorkOrders.filter(w => w.status === WorkOrderStatus.COMPLETED).length > 0
      ? Number((avg(
        dailyWorkOrders
          .filter(w => w.status === WorkOrderStatus.COMPLETED && w.actualCompleteTime)
          .map(w => dayjs(w.actualCompleteTime!).diff(dayjs(w.createTime), 'minute'))
      )).toFixed(1))
      : 0,
    SAIDI: reliability.SAIDI,
    SAIFI: reliability.SAIFI,
    ASAI: reliability.ASAI,
    powerSupplyReliability: reliability.powerSupplyReliability,
    abnormalStations,
    top5Alarms
  };

  success(res, report, `日报数据生成成功 - ${reportDate}`);
};

const calculateReliabilityForDate = (
  date: string,
  dailyStations: typeof stations,
  dailyOutages: typeof outageEvents
) => {
  const totalCustomerCount = sum(dailyStations.map(s => s.totalUsers));
  const totalCustomerOutages = sum(dailyOutages.map(o => o.totalAffectedUsers));
  const totalCustomerMinutes = sum(dailyOutages.map(o =>
    o.totalAffectedUsers * (o.durationMinutes || 0)
  ));

  const SAIFI = totalCustomerCount > 0
    ? Number((totalCustomerOutages / totalCustomerCount).toFixed(4))
    : 0;
  const SAIDI = totalCustomerCount > 0
    ? Number((totalCustomerMinutes / totalCustomerCount).toFixed(4))
    : 0;
  const ASUI = totalCustomerCount > 0
    ? Number((SAIDI / (24 * 60)).toFixed(6))
    : 0;
  const ASAI = Number((1 - ASUI).toFixed(6));

  return {
    SAIFI,
    SAIDI,
    ASAI,
    powerSupplyReliability: Number((ASAI * 100).toFixed(4))
  };
};

export const getAlarmStatistics = (req: AuthenticatedRequest, res: Response): void => {
  const startDate = req.query.startDate as string | undefined;
  const endDate = req.query.endDate as string | undefined;
  const lineId = req.query.lineId as string | undefined;
  const stationId = req.query.stationId as string | undefined;

  let filtered = alarms;

  if (startDate) filtered = filtered.filter(a => dayjs(a.occurrenceTime).isAfter(dayjs(startDate)));
  if (endDate) filtered = filtered.filter(a => dayjs(a.occurrenceTime).isBefore(dayjs(endDate)));
  if (lineId) filtered = filtered.filter(a => a.lineId === lineId);
  if (stationId) filtered = filtered.filter(a => a.stationId === stationId);

  const total = filtered.length;

  const byLevel = Object.values(AlarmLevel).map(level => {
    const count = filtered.filter(a => a.alarmLevel === level).length;
    return { level, count, percentage: percentage(count, total, 2) };
  }).filter(x => x.count > 0);

  const byType = Object.values(AlarmType).map(type => {
    const count = filtered.filter(a => a.alarmType === type).length;
    return { type, count, percentage: percentage(count, total, 2) };
  }).filter(x => x.count > 0).sort((a, b) => b.count - a.count).slice(0, 10);

  const byStatus = Object.values(AlarmStatus).map(status => {
    const count = filtered.filter(a => a.status === status).length;
    return { status, count, percentage: percentage(count, total, 2) };
  }).filter(x => x.count > 0);

  const resolved = filtered.filter(a =>
    a.status === AlarmStatus.RESOLVED || a.status === AlarmStatus.CLOSED
  );
  const resolutionRate = percentage(resolved.length, total, 2);

  const avgResolutionTime = resolved.length > 0 && resolved[0].resolveTime && resolved[0].occurrenceTime
    ? Number((avg(
      resolved
        .filter(r => r.resolveTime && r.occurrenceTime)
        .map(r => dayjs(r.resolveTime!).diff(dayjs(r.occurrenceTime!), 'minute'))
    )).toFixed(1))
    : 0;

  const stats: AlarmStatistics = {
    totalCount: total,
    byLevel,
    byType,
    byStatus,
    resolutionRate,
    avgResolutionTime
  };

  success(res, stats, '告警统计查询成功');
};

export const getWorkOrderStatistics = (req: AuthenticatedRequest, res: Response): void => {
  const startDate = req.query.startDate as string | undefined;
  const endDate = req.query.endDate as string | undefined;
  const lineId = req.query.lineId as string | undefined;
  const assignee = req.query.assignee as string | undefined;
  const assignTeam = req.query.assignTeam as string | undefined;

  let filtered = workOrders;

  if (startDate) filtered = filtered.filter(w => dayjs(w.createTime).isAfter(dayjs(startDate)));
  if (endDate) filtered = filtered.filter(w => dayjs(w.createTime).isBefore(dayjs(endDate)));
  if (lineId) filtered = filtered.filter(w => w.lineId === lineId);
  if (assignee) filtered = filtered.filter(w => w.assignee === assignee);
  if (assignTeam) filtered = filtered.filter(w => w.assignTeam === assignTeam);

  const total = filtered.length;

  const byType = Object.values(WorkOrderType).map(type => {
    const count = filtered.filter(w => w.type === type).length;
    return { type, count, percentage: percentage(count, total, 2) };
  }).filter(x => x.count > 0);

  const byStatus = Object.values(WorkOrderStatus).map(status => {
    const count = filtered.filter(w => w.status === status).length;
    return { status, count, percentage: percentage(count, total, 2) };
  }).filter(x => x.count > 0);

  const byPriority = Object.values(Priority).map(priority => {
    const count = filtered.filter(w => w.priority === priority).length;
    return { priority, count, percentage: percentage(count, total, 2) };
  }).filter(x => x.count > 0);

  const completed = filtered.filter(w => w.status === WorkOrderStatus.COMPLETED);
  const completionRate = percentage(completed.length, total, 2);

  const avgDuration = completed.length > 0
    ? Number((avg(
      completed
        .filter(c => c.actualCompleteTime)
        .map(c => dayjs(c.actualCompleteTime!).diff(dayjs(c.createTime), 'minute'))
    )).toFixed(1))
    : 0;

  const onTime = completed.filter(c =>
    c.expectedCompleteTime && c.actualCompleteTime &&
    dayjs(c.actualCompleteTime!).isBefore(dayjs(c.expectedCompleteTime))
  );
  const onTimeRate = completed.length > 0 ? percentage(onTime.length, completed.length, 2) : 0;

  const stats: WorkOrderStatistics = {
    totalCount: total,
    byType,
    byStatus,
    byPriority,
    completionRate,
    avgDuration,
    onTimeRate
  };

  success(res, stats, '工单统计查询成功');
};

export const getOverviewStatistics = (req: AuthenticatedRequest, res: Response): void => {
  const lineId = req.query.lineId as string | undefined;

  let fStations = stations;
  let fDevices = devices;
  let fAlarms = alarms;
  let fWorkOrders = workOrders;
  let fOutages = outageEvents;
  let fLines = lines;

  if (lineId) {
    fStations = fStations.filter(s => s.lineId === lineId);
    fDevices = fDevices.filter(d => d.lineId === lineId);
    fAlarms = fAlarms.filter(a => a.lineId === lineId);
    fWorkOrders = fWorkOrders.filter(w => w.lineId === lineId);
    fOutages = fOutages.filter(o => o.lineId === lineId);
    fLines = fLines.filter(l => l.id === lineId);
  }

  const todayStart = dayjs().startOf('day');
  const todayAlarms = fAlarms.filter(a => dayjs(a.occurrenceTime).isAfter(todayStart));
  const todayWorkOrders = fWorkOrders.filter(w => dayjs(w.createTime).isAfter(todayStart));
  const todayOutages = fOutages.filter(o => dayjs(o.detectionTime).isAfter(todayStart));

  const unresolvedAlarms = fAlarms.filter(a =>
    a.status !== AlarmStatus.RESOLVED && a.status !== AlarmStatus.CLOSED && a.status !== AlarmStatus.MERGED
  );
  const activeOutages = fOutages.filter(o =>
    o.status !== OutageStatus.RESTORED && o.status !== OutageStatus.CLOSED
  );
  const processingWorkOrders = fWorkOrders.filter(w =>
    w.status !== WorkOrderStatus.COMPLETED && w.status !== WorkOrderStatus.CANCELLED
  );

  const result = {
    basic: {
      lineCount: fLines.length,
      stationCount: fStations.length,
      deviceCount: fDevices.length,
      totalUsers: sum(fStations.map(s => s.totalUsers)),
      totalCapacity: sum(fStations.map(s => s.capacity)),
      totalActivePower: Number(sum(fStations.map(s => s.activePower)).toFixed(2)),
      avgLoadRate: Number(avg(fStations.map(s => s.loadRate)).toFixed(4))
    },
    today: {
      alarmCount: todayAlarms.length,
      workOrderCount: todayWorkOrders.length,
      outageCount: todayOutages.length
    },
    pending: {
      unresolvedAlarms: unresolvedAlarms.length,
      criticalAlarms: unresolvedAlarms.filter(a => a.alarmLevel === AlarmLevel.CRITICAL).length,
      activeOutages: activeOutages.length,
      affectedUsers: sum(activeOutages.map(o => o.totalAffectedUsers - o.restoredUsers)),
      processingWorkOrders: processingWorkOrders.length,
      urgentWorkOrders: processingWorkOrders.filter(w =>
        w.priority === Priority.EXTREME_URGENCY || w.priority === Priority.URGENT
      ).length
    },
    quality: {
      stationNormalRate: percentage(
        fStations.filter(s => s.status === StationStatus.NORMAL).length,
        fStations.length,
        2
      ),
      alarmResolutionRate: percentage(
        fAlarms.filter(a => a.status === AlarmStatus.RESOLVED || a.status === AlarmStatus.CLOSED).length,
        fAlarms.filter(a => a.status !== AlarmStatus.MERGED).length,
        2
      ),
      workOrderCompletionRate: percentage(
        fWorkOrders.filter(w => w.status === WorkOrderStatus.COMPLETED).length,
        fWorkOrders.filter(w => w.status !== WorkOrderStatus.CANCELLED).length,
        2
      )
    }
  };

  success(res, result, '综合统计概览查询成功');
};

export const getApiCallStatistics = (req: AuthenticatedRequest, res: Response): void => {
  const startDate = req.query.startDate as string | undefined;
  const endDate = req.query.endDate as string | undefined;
  const apiKeyId = req.query.apiKeyId as string | undefined;

  const callLogs = getCallLogs();
  let filtered = callLogs;

  if (startDate) filtered = filtered.filter(l => dayjs(l.timestamp).isAfter(dayjs(startDate)));
  if (endDate) filtered = filtered.filter(l => dayjs(l.timestamp).isBefore(dayjs(endDate)));
  if (apiKeyId) filtered = filtered.filter(l => l.apiKeyId === apiKeyId);

  const endpointMap = new Map<string, { count: number; avgTime: number; errorCount: number }>();
  filtered.forEach(log => {
    const key = `${log.method} ${log.endpoint.split('?')[0]}`;
    const existing = endpointMap.get(key) || { count: 0, totalTime: 0, errorCount: 0 } as any;
    existing.count++;
    existing.totalTime += log.responseTime;
    if (log.statusCode >= 400) existing.errorCount++;
    endpointMap.set(key, existing);
  });

  const byEndpoint = Array.from(endpointMap.entries())
    .map(([endpoint, data]: [string, any]) => ({
      endpoint,
      callCount: data.count,
      avgResponseTime: Number((data.totalTime / data.count).toFixed(2)),
      errorCount: data.errorCount,
      errorRate: percentage(data.errorCount, data.count, 2)
    }))
    .sort((a, b) => b.callCount - a.callCount);

  const callerMap = new Map<string, number>();
  filtered.forEach(log => {
    callerMap.set(log.callerName, (callerMap.get(log.callerName) || 0) + 1);
  });

  const byCaller = Array.from(callerMap.entries())
    .map(([callerName, callCount]) => ({ callerName, callCount }))
    .sort((a, b) => b.callCount - a.callCount);

  success(res, {
    summary: {
      totalCalls: filtered.length,
      totalErrors: filtered.filter(l => l.statusCode >= 400).length,
      avgResponseTime: filtered.length > 0
        ? Number((avg(filtered.map(l => l.responseTime))).toFixed(2))
        : 0,
      successRate: percentage(
        filtered.filter(l => l.statusCode < 400).length,
        filtered.length,
        2
      )
    },
    byEndpoint: byEndpoint.slice(0, 20),
    byCaller
  }, 'API调用统计查询成功');
};
