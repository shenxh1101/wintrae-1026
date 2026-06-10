import { Response } from 'express';
import { outageEvents, devices, stations, lines } from '../../data/store';
import {
  OutageEvent, OutageType, OutageStatus, OutageCause,
  OutageAnalyzeRequest, AffectedStation, AffectedArea, AffectedDevice
} from '../../models/outage';
import { success, notFound, parsePagination, buildPagination, ApiError } from '../../utils/response';
import { generateId, now, generateEventNo, sum, randomBetween, randomPick } from '../../utils';
import { AuthenticatedRequest } from '../../middleware/auth';
import dayjs from 'dayjs';

const communityNames = ['阳光花园', '幸福小区', '和平里', '开发区公寓', '新城家园', '工业园宿舍', '中心花园', '东方明珠', '丽景湾', '翠湖天地'];

export const analyzeOutage = (req: AuthenticatedRequest, res: Response): void => {
  const body = req.body as OutageAnalyzeRequest;

  if (!body.faultDeviceId) {
    throw new ApiError(400, '缺少必填参数: faultDeviceId');
  }

  const faultDevice = devices.find(d => d.id === body.faultDeviceId);
  if (!faultDevice) {
    return notFound(res, `故障设备 ${body.faultDeviceId} 不存在`);
  }

  const lineId = body.lineId || faultDevice.lineId;
  const relatedStations = stations.filter(s => s.lineId === lineId);

  const affectedStations: AffectedStation[] = relatedStations
    .map(s => ({
      stationId: s.id,
      stationName: s.name,
      stationCode: s.code,
      affectedUsers: Math.floor(s.totalUsers * randomBetween(0.5, 1.0)),
      totalUsers: s.totalUsers
    }))
    .sort((a, b) => b.affectedUsers - a.affectedUsers);

  const totalAffectedUsers = sum(affectedStations.map(s => s.affectedUsers));

  const affectedAreas: AffectedArea[] = [];
  const areaCount = Math.min(3, Math.ceil(affectedStations.length / 2));
  const usedAreas = new Set<string>();

  for (let i = 0; i < areaCount; i++) {
    let areaName = randomPick(communityNames);
    while (usedAreas.has(areaName)) {
      areaName = randomPick(communityNames);
    }
    usedAreas.add(areaName);

    const usersInArea = Math.floor(totalAffectedUsers * (1 - i * 0.25) / areaCount);
    affectedAreas.push({
      areaId: generateId(),
      areaName,
      areaLevel: i === 0 ? 'district' : 'community',
      householdCount: usersInArea,
      importantUsers: i === 0 ? ['社区医院', '学校教学楼', '高层电梯'] : ['高层电梯']
    });
  }

  const relatedDeviceIds = new Set<string>();
  relatedStations.forEach(s => {
    devices
      .filter(d => d.stationId === s.id)
      .forEach(d => relatedDeviceIds.add(d.id));
  });
  relatedDeviceIds.add(faultDevice.id);

  const affectedDeviceList = Array.from(relatedDeviceIds)
    .slice(0, 50)
    .map(id => {
      const d = devices.find(dev => dev.id === id)!;
      return {
        deviceId: d.id,
        deviceName: d.name,
        deviceCode: d.code,
        deviceType: d.type
      } as AffectedDevice;
    });

  const detectionTime = body.detectionTime || now();

  const event: OutageEvent = {
    id: generateId(),
    eventNo: generateEventNo(),
    outageType: body.outageType || OutageType.FAULT,
    status: OutageStatus.ANALYZING,
    cause: OutageCause.UNKNOWN,
    faultPointDeviceId: faultDevice.id,
    faultPointDeviceName: faultDevice.name,
    faultPointDeviceCode: faultDevice.code,
    lineId,
    lineName: faultDevice.lineName,
    detectionTime,
    confirmTime: dayjs(detectionTime).add(randomBetween(5, 15, 0), 'minute').format('YYYY-MM-DD HH:mm:ss'),
    analysisCompleteTime: now(),
    expectedRestoreTime: dayjs(detectionTime).add(randomBetween(120, 360, 0), 'minute').format('YYYY-MM-DD HH:mm:ss'),
    affectedStations,
    affectedAreas,
    affectedDevices: affectedDeviceList,
    totalAffectedUsers,
    restoredUsers: 0,
    restoredRate: 0,
    operator: req.callerName,
    createTime: now(),
    updateTime: now()
  };

  outageEvents.unshift(event);

  success(res, {
    event,
    analysis: {
      isMultipleStationOutage: affectedStations.length > 1,
      outageSeverity: totalAffectedUsers > 200 ? '重大' : totalAffectedUsers > 50 ? '较大' : '一般',
      estimatedDurationMinutes: randomInt(60, 240),
      recommendAction: totalAffectedUsers > 200 ? '建议立即启动应急响应预案' : '建议派单至运维班处理'
    }
  }, '停电研判完成，已生成影响范围分析');
};

const randomInt = (min: number, max: number): number => Math.floor(Math.random() * (max - min + 1)) + min;

export const getOutageList = (req: AuthenticatedRequest, res: Response): void => {
  const { page, pageSize } = parsePagination(req.query);
  const status = req.query.status as string | undefined;
  const outageType = req.query.outageType as string | undefined;
  const cause = req.query.cause as string | undefined;
  const lineId = req.query.lineId as string | undefined;
  const keyword = req.query.keyword as string | undefined;
  const startTime = req.query.startTime as string | undefined;
  const endTime = req.query.endTime as string | undefined;

  let filtered = outageEvents;

  if (status) filtered = filtered.filter(e => e.status === status);
  if (outageType) filtered = filtered.filter(e => e.outageType === outageType);
  if (cause) filtered = filtered.filter(e => e.cause === cause);
  if (lineId) filtered = filtered.filter(e => e.lineId === lineId);
  if (startTime) filtered = filtered.filter(e => dayjs(e.detectionTime).isAfter(dayjs(startTime)));
  if (endTime) filtered = filtered.filter(e => dayjs(e.detectionTime).isBefore(dayjs(endTime)));
  if (keyword) {
    const kw = keyword.toLowerCase();
    filtered = filtered.filter(e =>
      e.eventNo.toLowerCase().includes(kw) ||
      (e.lineName && e.lineName.toLowerCase().includes(kw)) ||
      (e.causeDescription && e.causeDescription.toLowerCase().includes(kw))
    );
  }

  filtered = filtered.sort((a, b) => new Date(b.detectionTime).getTime() - new Date(a.detectionTime).getTime());

  const statusStats: Record<string, number> = {};
  const typeStats: Record<string, number> = {};
  filtered.forEach(e => {
    statusStats[e.status] = (statusStats[e.status] || 0) + 1;
    typeStats[e.outageType] = (typeStats[e.outageType] || 0) + 1;
  });

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const paginated = filtered.slice(start, start + pageSize);

  const pagination = buildPagination(page, pageSize, total);
  success(res, {
    events: paginated,
    statusStats,
    typeStats,
    totalAffectedUsers: sum(filtered.map(e => e.totalAffectedUsers)),
    avgRestoredRate: filtered.length > 0
      ? Number((sum(filtered.map(e => e.restoredRate)) / filtered.length).toFixed(2))
      : 0
  }, '停电事件列表查询成功', pagination);
};

export const getOutageById = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const event = outageEvents.find(e => e.id === id);

  if (!event) {
    return notFound(res, `停电事件 ${id} 不存在`);
  }

  const timeline: Array<{ time: string; status: string; description: string }> = [];
  timeline.push({ time: event.detectionTime, status: OutageStatus.DETECTED, description: '检测到停电' });
  if (event.confirmTime) timeline.push({ time: event.confirmTime, status: OutageStatus.CONFIRMED, description: '停电确认' });
  if (event.analysisCompleteTime) timeline.push({ time: event.analysisCompleteTime, status: OutageStatus.ANALYZING, description: '完成影响范围分析' });
  if (event.actualRestoreTime) timeline.push({ time: event.actualRestoreTime, status: OutageStatus.RESTORED, description: '恢复供电' });

  success(res, {
    ...event,
    timeline
  }, '停电事件详情查询成功');
};

export const updateOutageStatus = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { status, cause, causeDescription, remark, operator } = req.body;

  const event = outageEvents.find(e => e.id === id);
  if (!event) {
    return notFound(res, `停电事件 ${id} 不存在`);
  }

  if (status) {
    event.status = status;

    if (status === OutageStatus.CONFIRMED && !event.confirmTime) {
      event.confirmTime = now();
    }
    if (status === OutageStatus.RESTORED || status === OutageStatus.CLOSED) {
      event.actualRestoreTime = now();
      event.restoredUsers = event.totalAffectedUsers;
      event.restoredRate = 100;
      event.durationMinutes = Math.round(dayjs(now()).diff(dayjs(event.detectionTime), 'minute'));
    }
  }

  if (cause) event.cause = cause;
  if (causeDescription) event.causeDescription = causeDescription;
  if (remark) event.remark = remark;
  if (operator) event.operator = operator;

  event.updateTime = now();

  success(res, event, '停电事件更新成功');
};

export const confirmOutage = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { cause, causeDescription, operator } = req.body;

  const event = outageEvents.find(e => e.id === id);
  if (!event) {
    return notFound(res, `停电事件 ${id} 不存在`);
  }

  event.status = OutageStatus.CONFIRMED;
  event.confirmTime = now();
  if (cause) event.cause = cause;
  if (causeDescription) event.causeDescription = causeDescription;
  if (operator) event.operator = operator;
  event.updateTime = now();

  success(res, event, '停电确认成功');
};

export const completeRestore = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { restoredUsers, restoreTime, operator, remark } = req.body;

  const event = outageEvents.find(e => e.id === id);
  if (!event) {
    return notFound(res, `停电事件 ${id} 不存在`);
  }

  const actualRestoreTime = restoreTime || now();
  event.status = OutageStatus.RESTORED;
  event.actualRestoreTime = actualRestoreTime;
  event.restoredUsers = restoredUsers !== undefined ? restoredUsers : event.totalAffectedUsers;
  event.restoredRate = event.totalAffectedUsers > 0
    ? Number(((event.restoredUsers / event.totalAffectedUsers) * 100).toFixed(2))
    : 100;
  event.durationMinutes = Math.round(dayjs(actualRestoreTime).diff(dayjs(event.detectionTime), 'minute'));
  if (operator) event.operator = operator;
  if (remark) event.remark = remark;
  event.updateTime = now();

  success(res, {
    ...event,
    restoreSummary: {
      totalDurationMinutes: event.durationMinutes,
      restorationRate: event.restoredRate
    }
  }, '复电完成');
};

export const addWorkOrderToOutage = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { workOrderId } = req.body;

  if (!workOrderId) {
    throw new ApiError(400, '缺少必填参数: workOrderId');
  }

  const event = outageEvents.find(e => e.id === id);
  if (!event) {
    return notFound(res, `停电事件 ${id} 不存在`);
  }

  if (!event.workOrderIds) {
    event.workOrderIds = [];
  }
  if (!event.workOrderIds.includes(workOrderId)) {
    event.workOrderIds.push(workOrderId);
  }

  if (event.status === OutageStatus.ANALYZING || event.status === OutageStatus.CONFIRMED) {
    event.status = OutageStatus.REPAIRING;
  }
  event.updateTime = now();

  success(res, event, '工单关联成功');
};

export const getActiveOutages = (req: AuthenticatedRequest, res: Response): void => {
  const lineId = req.query.lineId as string | undefined;

  let filtered = outageEvents.filter(e =>
    e.status !== OutageStatus.RESTORED && e.status !== OutageStatus.CLOSED
  );

  if (lineId) filtered = filtered.filter(e => e.lineId === lineId);

  const summary = {
    total: filtered.length,
    faultType: filtered.filter(e => e.outageType === OutageType.FAULT).length,
    plannedType: filtered.filter(e => e.outageType === OutageType.PLANNED).length,
    totalAffectedUsers: sum(filtered.map(e => e.totalAffectedUsers)),
    pendingRestoreUsers: sum(filtered.map(e => e.totalAffectedUsers - e.restoredUsers))
  };

  success(res, {
    summary,
    events: filtered
  }, '当前停电事件查询成功');
};

export const closeOutage = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { closedBy, remark } = req.body;

  const event = outageEvents.find(e => e.id === id);
  if (!event) {
    return notFound(res, `停电事件 ${id} 不存在`);
  }

  if (event.status !== OutageStatus.RESTORED) {
    throw new ApiError(400, '只有已复电的事件才能关闭');
  }

  event.status = OutageStatus.CLOSED;
  if (remark) event.remark = `${event.remark || ''} | 关闭备注: ${remark} (操作人: ${closedBy || req.callerName})`;
  event.updateTime = now();

  success(res, event, '停电事件已关闭');
};
