import { Request, Response } from 'express';
import { alarms, devices } from '../../data/store';
import { Alarm, AlarmLevel, AlarmStatus, AlarmPushRequest, AlarmMergeRequest } from '../../models/alarm';
import { success, notFound, parsePagination, buildPagination, ApiError } from '../../utils/response';
import { generateId, now, generateAlarmNo, calculateDurationMinutes } from '../../utils';
import { AuthenticatedRequest } from '../../middleware/auth';
import dayjs from 'dayjs';
import { config } from '../../config';

export const pushAlarm = (req: AuthenticatedRequest, res: Response): void => {
  const body = req.body as AlarmPushRequest;

  if (!body.deviceId) {
    throw new ApiError(400, '缺少必填参数: deviceId');
  }
  if (!body.alarmType) {
    throw new ApiError(400, '缺少必填参数: alarmType');
  }
  if (!body.alarmLevel) {
    throw new ApiError(400, '缺少必填参数: alarmLevel');
  }
  if (!body.title) {
    throw new ApiError(400, '缺少必填参数: title');
  }

  const device = devices.find(d => d.id === body.deviceId);
  if (!device) {
    return notFound(res, `设备 ${body.deviceId} 不存在`);
  }

  const occurrenceTime = body.occurrenceTime || now();
  const mergeWindow = dayjs(occurrenceTime).subtract(config.alarm.mergeWindowMinutes, 'minute');

  const existingAlarm = alarms.find(a =>
    a.deviceId === body.deviceId &&
    a.alarmType === body.alarmType &&
    a.status !== AlarmStatus.MERGED &&
    dayjs(a.occurrenceTime).isAfter(mergeWindow)
  );

  if (existingAlarm) {
    existingAlarm.updateTime = now();
    return success(res, {
      isMerged: true,
      existingAlarmId: existingAlarm.id,
      existingAlarmNo: existingAlarm.alarmNo,
      alarm: existingAlarm
    }, '检测到重复告警，已自动合并');
  }

  const alarm: Alarm = {
    id: generateId(),
    alarmNo: generateAlarmNo(),
    alarmType: body.alarmType,
    alarmLevel: body.alarmLevel,
    status: AlarmStatus.NEW,
    deviceId: body.deviceId,
    deviceName: device.name,
    deviceCode: device.code,
    deviceType: device.type,
    lineId: device.lineId,
    lineName: device.lineName,
    stationId: device.stationId,
    stationName: device.stationName,
    alarmValue: body.alarmValue,
    thresholdValue: body.thresholdValue,
    unit: body.unit,
    title: body.title,
    description: body.description,
    occurrenceTime,
    createTime: now(),
    updateTime: now()
  };

  alarms.unshift(alarm);

  success(res, {
    isMerged: false,
    alarm
  }, '告警推送成功', undefined);
};

export const getAlarmList = (req: AuthenticatedRequest, res: Response): void => {
  const { page, pageSize } = parsePagination(req.query);
  const status = req.query.status as string | undefined;
  const level = req.query.level as string | undefined;
  const alarmType = req.query.alarmType as string | undefined;
  const lineId = req.query.lineId as string | undefined;
  const stationId = req.query.stationId as string | undefined;
  const deviceId = req.query.deviceId as string | undefined;
  const keyword = req.query.keyword as string | undefined;
  const startTime = req.query.startTime as string | undefined;
  const endTime = req.query.endTime as string | undefined;

  let filtered = alarms;

  if (status) filtered = filtered.filter(a => a.status === status);
  if (level) filtered = filtered.filter(a => a.alarmLevel === level);
  if (alarmType) filtered = filtered.filter(a => a.alarmType === alarmType);
  if (lineId) filtered = filtered.filter(a => a.lineId === lineId);
  if (stationId) filtered = filtered.filter(a => a.stationId === stationId);
  if (deviceId) filtered = filtered.filter(a => a.deviceId === deviceId);
  if (startTime) filtered = filtered.filter(a => dayjs(a.occurrenceTime).isAfter(dayjs(startTime)));
  if (endTime) filtered = filtered.filter(a => dayjs(a.occurrenceTime).isBefore(dayjs(endTime)));
  if (keyword) {
    const kw = keyword.toLowerCase();
    filtered = filtered.filter(a =>
      a.title.toLowerCase().includes(kw) ||
      a.alarmNo.toLowerCase().includes(kw) ||
      a.deviceName.toLowerCase().includes(kw) ||
      (a.description && a.description.toLowerCase().includes(kw))
    );
  }

  filtered = filtered.sort((a, b) => new Date(b.occurrenceTime).getTime() - new Date(a.occurrenceTime).getTime());

  const levelStats: Record<string, number> = {};
  const statusStats: Record<string, number> = {};
  filtered.forEach(a => {
    levelStats[a.alarmLevel] = (levelStats[a.alarmLevel] || 0) + 1;
    statusStats[a.status] = (statusStats[a.status] || 0) + 1;
  });

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const paginated = filtered.slice(start, start + pageSize);

  const pagination = buildPagination(page, pageSize, total);
  success(res, {
    alarms: paginated,
    levelStats,
    statusStats
  }, '告警列表查询成功', pagination);
};

export const getAlarmById = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const alarm = alarms.find(a => a.id === id);

  if (!alarm) {
    return notFound(res, `告警 ${id} 不存在`);
  }

  const mergedAlarms = alarms.filter(a => a.mergedToAlarmId === id);

  success(res, {
    ...alarm,
    mergedAlarms
  }, '告警详情查询成功');
};

export const confirmAlarm = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { confirmedBy, remark } = req.body;

  const alarm = alarms.find(a => a.id === id);
  if (!alarm) {
    return notFound(res, `告警 ${id} 不存在`);
  }

  if (alarm.status === AlarmStatus.MERGED) {
    throw new ApiError(400, '已合并的告警不能单独确认');
  }

  if ([AlarmStatus.CONFIRMED, AlarmStatus.DISPATCHED, AlarmStatus.PROCESSING, AlarmStatus.RESOLVED, AlarmStatus.CLOSED].includes(alarm.status)) {
    throw new ApiError(400, `告警当前状态为 ${alarm.status}，无需重复确认`);
  }

  alarm.status = AlarmStatus.CONFIRMED;
  alarm.confirmTime = now();
  alarm.confirmedBy = confirmedBy || req.callerName;
  alarm.remark = remark || alarm.remark;
  alarm.updateTime = now();

  success(res, alarm, '告警确认成功');
};

export const resolveAlarm = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { resolvedBy, remark, workOrderId } = req.body;

  const alarm = alarms.find(a => a.id === id);
  if (!alarm) {
    return notFound(res, `告警 ${id} 不存在`);
  }

  if (alarm.status === AlarmStatus.MERGED) {
    throw new ApiError(400, '已合并的告警不能单独处理');
  }

  if (alarm.status === AlarmStatus.NEW) {
    alarm.status = AlarmStatus.CONFIRMED;
    alarm.confirmTime = now();
    alarm.confirmedBy = resolvedBy || req.callerName;
  }

  alarm.status = AlarmStatus.RESOLVED;
  alarm.resolveTime = now();
  alarm.resolvedBy = resolvedBy || req.callerName;
  alarm.workOrderId = workOrderId || alarm.workOrderId;
  alarm.remark = remark || alarm.remark;
  alarm.updateTime = now();

  success(res, alarm, '告警处理成功');
};

export const closeAlarm = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { closedBy, remark } = req.body;

  const alarm = alarms.find(a => a.id === id);
  if (!alarm) {
    return notFound(res, `告警 ${id} 不存在`);
  }

  if (alarm.status === AlarmStatus.MERGED) {
    throw new ApiError(400, '已合并的告警不能单独关闭');
  }

  if (alarm.status !== AlarmStatus.RESOLVED) {
    throw new ApiError(400, '只有已处理的告警才能关闭');
  }

  alarm.status = AlarmStatus.CLOSED;
  alarm.closeTime = now();
  alarm.closedBy = closedBy || req.callerName;
  alarm.remark = remark || alarm.remark;
  alarm.updateTime = now();

  success(res, alarm, '告警关闭成功');
};

export const mergeAlarms = (req: AuthenticatedRequest, res: Response): void => {
  const body = req.body as AlarmMergeRequest;

  if (!body.primaryAlarmId) {
    throw new ApiError(400, '缺少必填参数: primaryAlarmId');
  }
  if (!body.mergeAlarmIds || !Array.isArray(body.mergeAlarmIds) || body.mergeAlarmIds.length === 0) {
    throw new ApiError(400, '缺少必填参数: mergeAlarmIds (非空数组)');
  }
  if (body.mergeAlarmIds.includes(body.primaryAlarmId)) {
    throw new ApiError(400, '主告警不能合并到自己');
  }

  const primaryAlarm = alarms.find(a => a.id === body.primaryAlarmId);
  if (!primaryAlarm) {
    return notFound(res, `主告警 ${body.primaryAlarmId} 不存在`);
  }
  if (primaryAlarm.status === AlarmStatus.MERGED) {
    throw new ApiError(400, '主告警不能是已合并的告警');
  }

  const mergeAlarmsList: Alarm[] = [];
  const notFoundIds: string[] = [];
  const invalidIds: string[] = [];

  body.mergeAlarmIds.forEach(id => {
    const alarm = alarms.find(a => a.id === id);
    if (!alarm) {
      notFoundIds.push(id);
    } else if (alarm.status === AlarmStatus.MERGED) {
      invalidIds.push(id);
    } else {
      mergeAlarmsList.push(alarm);
    }
  });

  if (notFoundIds.length > 0) {
    throw new ApiError(400, `以下告警不存在: ${notFoundIds.join(', ')}`);
  }
  if (invalidIds.length > 0) {
    throw new ApiError(400, `以下告警已合并，不能再次合并: ${invalidIds.join(', ')}`);
  }

  if (mergeAlarmsList.length === 0) {
    throw new ApiError(400, '没有有效的告警可以合并');
  }

  const mergedIds: string[] = primaryAlarm.mergeIds || [];

  mergeAlarmsList.forEach(alarm => {
    alarm.status = AlarmStatus.MERGED;
    alarm.mergedToAlarmId = primaryAlarm.id;
    alarm.updateTime = now();
    mergedIds.push(alarm.id);
  });

  const highestLevel = [primaryAlarm, ...mergeAlarmsList]
    .map(a => levelPriority(a.alarmLevel))
    .reduce((max, p) => Math.max(max, p), 0);

  primaryAlarm.alarmLevel = priorityToLevel(highestLevel);
  primaryAlarm.mergeIds = mergedIds;
  primaryAlarm.remark = body.mergeReason
    ? `${primaryAlarm.remark || ''} | 合并原因: ${body.mergeReason} (操作人: ${body.operator || req.callerName})`
    : primaryAlarm.remark;
  primaryAlarm.updateTime = now();

  success(res, {
    primaryAlarm,
    mergedAlarms: mergeAlarmsList.map(a => ({ id: a.id, alarmNo: a.alarmNo, title: a.title })),
    mergeCount: mergeAlarmsList.length,
    totalMergedCount: mergedIds.length
  }, `告警合并成功，共合并 ${mergeAlarmsList.length} 条告警`);
};

const levelPriority = (level: AlarmLevel): number => {
  const map: Record<AlarmLevel, number> = {
    [AlarmLevel.INFO]: 0,
    [AlarmLevel.WARNING]: 1,
    [AlarmLevel.MINOR]: 2,
    [AlarmLevel.MAJOR]: 3,
    [AlarmLevel.CRITICAL]: 4
  };
  return map[level] || 0;
};

const priorityToLevel = (priority: number): AlarmLevel => {
  const levels: AlarmLevel[] = [AlarmLevel.INFO, AlarmLevel.WARNING, AlarmLevel.MINOR, AlarmLevel.MAJOR, AlarmLevel.CRITICAL];
  return levels[Math.min(priority, levels.length - 1)];
};

export const getUnresolvedAlarms = (req: AuthenticatedRequest, res: Response): void => {
  const lineId = req.query.lineId as string | undefined;
  const stationId = req.query.stationId as string | undefined;

  let filtered = alarms.filter(a =>
    a.status !== AlarmStatus.CLOSED &&
    a.status !== AlarmStatus.RESOLVED &&
    a.status !== AlarmStatus.MERGED
  );

  if (lineId) filtered = filtered.filter(a => a.lineId === lineId);
  if (stationId) filtered = filtered.filter(a => a.stationId === stationId);

  const byLevel: Record<string, number> = {};
  filtered.forEach(a => {
    byLevel[a.alarmLevel] = (byLevel[a.alarmLevel] || 0) + 1;
  });

  success(res, {
    total: filtered.length,
    byLevel,
    alarms: filtered.slice(0, 100)
  }, '未处理告警查询成功');
};

export const updateAlarm = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const updateData = req.body;

  const alarm = alarms.find(a => a.id === id);
  if (!alarm) {
    return notFound(res, `告警 ${id} 不存在`);
  }

  const editableFields = ['title', 'description', 'remark', 'workOrderId'];
  editableFields.forEach(field => {
    if (updateData[field] !== undefined) {
      (alarm as any)[field] = updateData[field];
    }
  });

  alarm.updateTime = now();

  success(res, alarm, '告警更新成功');
};
