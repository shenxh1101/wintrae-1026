import { Response } from 'express';
import { workOrders, devices, stations, alarms, outageEvents, lines } from '../../data/store';
import {
  WorkOrder, WorkOrderStatus, WorkOrderType, Priority, ProgressRecord,
  CreateWorkOrderRequest, UpdateProgressRequest, RestoreResultRequest
} from '../../models/workorder';
import { AlarmStatus } from '../../models/alarm';
import { OutageStatus } from '../../models/outage';
import { success, notFound, parsePagination, buildPagination, ApiError } from '../../utils/response';
import { generateId, now, generateWorkOrderNo, calculateDurationMinutes } from '../../utils';
import { AuthenticatedRequest } from '../../middleware/auth';
import dayjs from 'dayjs';

export const createWorkOrder = (req: AuthenticatedRequest, res: Response): void => {
  const body = req.body as CreateWorkOrderRequest;

  if (!body.type) throw new ApiError(400, '缺少必填参数: type');
  if (!body.title) throw new ApiError(400, '缺少必填参数: title');
  if (!body.source) throw new ApiError(400, '缺少必填参数: source');
  if (!body.creator) throw new ApiError(400, '缺少必填参数: creator');

  let deviceInfo: any = {};
  if (body.deviceId) {
    const device = devices.find(d => d.id === body.deviceId);
    if (device) {
      deviceInfo = {
        deviceId: device.id,
        deviceName: device.name,
        deviceCode: device.code,
        deviceType: device.type,
        lineId: device.lineId,
        lineName: device.lineName,
        stationId: device.stationId,
        stationName: device.stationName,
        longitude: device.longitude,
        latitude: device.latitude,
        location: device.stationName
      };
    }
  } else if (body.stationId) {
    const station = stations.find(s => s.id === body.stationId);
    if (station) {
      deviceInfo = {
        stationId: station.id,
        stationName: station.name,
        lineId: station.lineId,
        lineName: station.lineName,
        longitude: station.longitude,
        latitude: station.latitude,
        location: station.name
      };
    }
  }

  if (body.lineId && !deviceInfo.lineId) {
    const line = lines.find(l => l.id === body.lineId);
    if (line) {
      deviceInfo.lineId = line.id;
      deviceInfo.lineName = line.name;
    }
  }

  const status = body.assignee || body.assignTeam ? WorkOrderStatus.DISPATCHED : WorkOrderStatus.CREATED;
  const createTime = now();

  const order: WorkOrder = {
    id: generateId(),
    orderNo: generateWorkOrderNo(),
    type: body.type,
    status,
    priority: body.priority || Priority.NORMAL,
    title: body.title,
    description: body.description,
    source: body.source,
    sourceId: body.sourceId,
    alarmId: body.alarmId,
    outageId: body.outageId,
    creator: body.creator,
    creatorName: body.creatorName,
    createTime,
    dispatcher: body.assignee || body.assignTeam ? body.creator : undefined,
    dispatcherName: body.assignee || body.assignTeam ? (body.creatorName || body.creator) : undefined,
    dispatchTime: body.assignee || body.assignTeam ? createTime : undefined,
    assignee: body.assignee,
    assignTeam: body.assignTeam,
    expectedCompleteTime: body.expectedCompleteTime,
    location: body.location || deviceInfo.location,
    longitude: deviceInfo.longitude,
    latitude: deviceInfo.latitude,
    ...deviceInfo,
    progressHistory: [],
    updateTime: now()
  };

  if (status === WorkOrderStatus.DISPATCHED) {
    order.progressHistory.push({
      id: generateId(),
      workOrderId: order.id,
      status: WorkOrderStatus.DISPATCHED,
      description: `工单已派发${body.assignTeam ? `至班组: ${body.assignTeam}` : ''}${body.assignee ? `给: ${body.assignee}` : ''}`,
      operator: body.creator,
      operatorName: body.creatorName,
      timestamp: createTime
    });
  } else {
    order.progressHistory.push({
      id: generateId(),
      workOrderId: order.id,
      status: WorkOrderStatus.CREATED,
      description: '工单创建成功',
      operator: body.creator,
      operatorName: body.creatorName,
      timestamp: createTime
    });
  }

  workOrders.unshift(order);

  if (body.alarmId) {
    const alarm = alarms.find(a => a.id === body.alarmId);
    if (alarm) {
      alarm.workOrderId = order.id;
      if (alarm.status === AlarmStatus.NEW || alarm.status === AlarmStatus.CONFIRMED) {
        alarm.status = AlarmStatus.DISPATCHED;
      }
    }
  }

  if (body.outageId) {
    const outage = outageEvents.find(o => o.id === body.outageId);
    if (outage) {
      if (!outage.workOrderIds) outage.workOrderIds = [];
      if (!outage.workOrderIds.includes(order.id)) {
        outage.workOrderIds.push(order.id);
      }
    }
  }

  success(res, order, '工单创建成功', undefined);
};

export const getWorkOrderList = (req: AuthenticatedRequest, res: Response): void => {
  const { page, pageSize } = parsePagination(req.query);
  const status = req.query.status as string | undefined;
  const type = req.query.type as string | undefined;
  const priority = req.query.priority as string | undefined;
  const assignee = req.query.assignee as string | undefined;
  const assignTeam = req.query.assignTeam as string | undefined;
  const lineId = req.query.lineId as string | undefined;
  const stationId = req.query.stationId as string | undefined;
  const alarmId = req.query.alarmId as string | undefined;
  const outageId = req.query.outageId as string | undefined;
  const keyword = req.query.keyword as string | undefined;
  const startTime = req.query.startTime as string | undefined;
  const endTime = req.query.endTime as string | undefined;

  let filtered = workOrders;

  if (status) filtered = filtered.filter(o => o.status === status);
  if (type) filtered = filtered.filter(o => o.type === type);
  if (priority) filtered = filtered.filter(o => o.priority === priority);
  if (assignee) filtered = filtered.filter(o => o.assignee === assignee);
  if (assignTeam) filtered = filtered.filter(o => o.assignTeam === assignTeam);
  if (lineId) filtered = filtered.filter(o => o.lineId === lineId);
  if (stationId) filtered = filtered.filter(o => o.stationId === stationId);
  if (alarmId) filtered = filtered.filter(o => o.alarmId === alarmId);
  if (outageId) filtered = filtered.filter(o => o.outageId === outageId);
  if (startTime) filtered = filtered.filter(o => dayjs(o.createTime).isAfter(dayjs(startTime)));
  if (endTime) filtered = filtered.filter(o => dayjs(o.createTime).isBefore(dayjs(endTime)));
  if (keyword) {
    const kw = keyword.toLowerCase();
    filtered = filtered.filter(o =>
      o.title.toLowerCase().includes(kw) ||
      o.orderNo.toLowerCase().includes(kw) ||
      (o.deviceName && o.deviceName.toLowerCase().includes(kw)) ||
      (o.stationName && o.stationName.toLowerCase().includes(kw))
    );
  }

  filtered = filtered.sort((a, b) => new Date(b.createTime).getTime() - new Date(a.createTime).getTime());

  const statusStats: Record<string, number> = {};
  const typeStats: Record<string, number> = {};
  const priorityStats: Record<string, number> = {};
  filtered.forEach(o => {
    statusStats[o.status] = (statusStats[o.status] || 0) + 1;
    typeStats[o.type] = (typeStats[o.type] || 0) + 1;
    priorityStats[o.priority] = (priorityStats[o.priority] || 0) + 1;
  });

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const paginated = filtered.slice(start, start + pageSize);

  const pagination = buildPagination(page, pageSize, total);
  success(res, {
    workOrders: paginated,
    statusStats,
    typeStats,
    priorityStats
  }, '工单列表查询成功', pagination);
};

export const getWorkOrderById = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const order = workOrders.find(o => o.id === id || o.orderNo === id);

  if (!order) {
    return notFound(res, `工单 ${id} 不存在`);
  }

  const relatedAlarm = order.alarmId ? alarms.find(a => a.id === order.alarmId) : undefined;
  const relatedOutage = order.outageId ? outageEvents.find(o => o.id === order.outageId) : undefined;

  success(res, {
    ...order,
    relatedAlarm: relatedAlarm ? {
      id: relatedAlarm.id,
      alarmNo: relatedAlarm.alarmNo,
      title: relatedAlarm.title,
      alarmLevel: relatedAlarm.alarmLevel,
      status: relatedAlarm.status
    } : undefined,
    relatedOutage: relatedOutage ? {
      id: relatedOutage.id,
      eventNo: relatedOutage.eventNo,
      totalAffectedUsers: relatedOutage.totalAffectedUsers,
      status: relatedOutage.status
    } : undefined
  }, '工单详情查询成功');
};

export const dispatchWorkOrder = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { assignee, assignTeam, dispatcher, dispatcherName, expectedCompleteTime, remark } = req.body;

  if (!assignee && !assignTeam) {
    throw new ApiError(400, '请指定 assignee 或 assignTeam');
  }

  const order = workOrders.find(o => o.id === id || o.orderNo === id);
  if (!order) {
    return notFound(res, `工单 ${id} 不存在`);
  }

  if (order.status !== WorkOrderStatus.CREATED) {
    throw new ApiError(400, `工单当前状态为 ${order.status}，不能派发`);
  }

  const timestamp = now();
  order.status = WorkOrderStatus.DISPATCHED;
  order.assignee = assignee;
  order.assignTeam = assignTeam;
  order.dispatcher = dispatcher || req.callerName;
  order.dispatcherName = dispatcherName;
  order.dispatchTime = timestamp;
  if (expectedCompleteTime) order.expectedCompleteTime = expectedCompleteTime;

  const progress: ProgressRecord = {
    id: generateId(),
    workOrderId: order.id,
    status: WorkOrderStatus.DISPATCHED,
    description: `工单已派发${assignTeam ? `至班组: ${assignTeam}` : ''}${assignee ? `给人员: ${assignee}` : ''}${remark ? ` | 备注: ${remark}` : ''}`,
    operator: dispatcher || req.callerName,
    operatorName: dispatcherName,
    timestamp
  };
  order.progressHistory.push(progress);
  order.updateTime = now();

  success(res, order, '工单派发成功');
};

export const acceptWorkOrder = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { operator, operatorName, remark } = req.body;

  const order = workOrders.find(o => o.id === id || o.orderNo === id);
  if (!order) {
    return notFound(res, `工单 ${id} 不存在`);
  }

  if (order.status !== WorkOrderStatus.DISPATCHED) {
    throw new ApiError(400, `工单当前状态为 ${order.status}，不能接单`);
  }

  const timestamp = now();
  order.status = WorkOrderStatus.ACCEPTED;
  order.acceptTime = timestamp;
  order.assignee = order.assignee || operator;
  order.assigneeName = order.assigneeName || operatorName;

  const progress: ProgressRecord = {
    id: generateId(),
    workOrderId: order.id,
    status: WorkOrderStatus.ACCEPTED,
    description: `工单已接单${remark ? ` | 备注: ${remark}` : ''}`,
    operator: operator || req.callerName,
    operatorName,
    timestamp
  };
  order.progressHistory.push(progress);
  order.updateTime = now();

  success(res, order, '工单接单成功');
};

export const arriveAtSite = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { operator, operatorName, location, remark } = req.body;

  const order = workOrders.find(o => o.id === id || o.orderNo === id);
  if (!order) {
    return notFound(res, `工单 ${id} 不存在`);
  }

  if (![WorkOrderStatus.ACCEPTED, WorkOrderStatus.DISPATCHED].includes(order.status)) {
    throw new ApiError(400, `工单当前状态为 ${order.status}，不能标记到场`);
  }

  const timestamp = now();
  order.status = WorkOrderStatus.ARRIVED;
  order.arriveTime = timestamp;
  if (location) order.location = location;

  const progress: ProgressRecord = {
    id: generateId(),
    workOrderId: order.id,
    status: WorkOrderStatus.ARRIVED,
    description: `已到达现场${location ? `，位置: ${location}` : ''}${remark ? ` | 备注: ${remark}` : ''}`,
    operator: operator || req.callerName,
    operatorName,
    location,
    timestamp
  };
  order.progressHistory.push(progress);
  order.updateTime = now();

  success(res, order, '已标记到场');
};

export const updateProgress = (req: AuthenticatedRequest, res: Response): void => {
  const body = req.body as UpdateProgressRequest;

  if (!body.workOrderId) throw new ApiError(400, '缺少必填参数: workOrderId');
  if (!body.status) throw new ApiError(400, '缺少必填参数: status');
  if (!body.description) throw new ApiError(400, '缺少必填参数: description');
  if (!body.operator) throw new ApiError(400, '缺少必填参数: operator');

  const order = workOrders.find(o => o.id === body.workOrderId || o.orderNo === body.workOrderId);
  if (!order) {
    return notFound(res, `工单 ${body.workOrderId} 不存在`);
  }

  const validTransitions: Record<WorkOrderStatus, WorkOrderStatus[]> = {
    [WorkOrderStatus.CREATED]: [WorkOrderStatus.DISPATCHED, WorkOrderStatus.CANCELLED],
    [WorkOrderStatus.DISPATCHED]: [WorkOrderStatus.ACCEPTED, WorkOrderStatus.CANCELLED],
    [WorkOrderStatus.ACCEPTED]: [WorkOrderStatus.ARRIVED, WorkOrderStatus.PROCESSING, WorkOrderStatus.CANCELLED],
    [WorkOrderStatus.ARRIVED]: [WorkOrderStatus.PROCESSING, WorkOrderStatus.CANCELLED],
    [WorkOrderStatus.PROCESSING]: [WorkOrderStatus.REPAIR_COMPLETED, WorkOrderStatus.POWER_RESTORED, WorkOrderStatus.CANCELLED],
    [WorkOrderStatus.REPAIR_COMPLETED]: [WorkOrderStatus.POWER_RESTORED, WorkOrderStatus.ACCEPTANCE, WorkOrderStatus.COMPLETED],
    [WorkOrderStatus.POWER_RESTORED]: [WorkOrderStatus.ACCEPTANCE, WorkOrderStatus.COMPLETED],
    [WorkOrderStatus.ACCEPTANCE]: [WorkOrderStatus.COMPLETED],
    [WorkOrderStatus.COMPLETED]: [],
    [WorkOrderStatus.CANCELLED]: []
  };

  const allowed = validTransitions[order.status] || [];
  if (!allowed.includes(body.status) && body.status !== order.status) {
    throw new ApiError(400, `不允许从 ${order.status} 变更为 ${body.status}`);
  }

  const timestamp = now();
  order.status = body.status;

  if (body.faultCause) order.faultCause = body.faultCause;
  if (body.repairMethod) order.repairMethod = body.repairMethod;
  if (body.materialsUsed) order.materialsUsed = body.materialsUsed;
  if (body.personHours !== undefined) order.personHours = body.personHours;

  if (body.status === WorkOrderStatus.REPAIR_COMPLETED) {
    order.actualCompleteTime = timestamp;
  }

  const progress: ProgressRecord = {
    id: generateId(),
    workOrderId: order.id,
    status: body.status,
    description: body.description,
    operator: body.operator,
    operatorName: body.operatorName,
    location: body.location,
    photos: body.photos,
    remark: body.remark,
    timestamp
  };
  order.progressHistory.push(progress);
  order.updateTime = now();

  if (order.alarmId && [WorkOrderStatus.REPAIR_COMPLETED, WorkOrderStatus.POWER_RESTORED, WorkOrderStatus.COMPLETED].includes(body.status)) {
    const alarm = alarms.find(a => a.id === order.alarmId);
    if (alarm && alarm.status !== AlarmStatus.RESOLVED && alarm.status !== AlarmStatus.CLOSED) {
      alarm.status = AlarmStatus.RESOLVED;
      alarm.resolveTime = timestamp;
      alarm.resolvedBy = body.operatorName || body.operator;
    }
  }

  success(res, {
    workOrder: order,
    latestProgress: progress
  }, '工单进度更新成功');
};

export const submitRestoreResult = (req: AuthenticatedRequest, res: Response): void => {
  const body = req.body as RestoreResultRequest;

  if (!body.workOrderId) throw new ApiError(400, '缺少必填参数: workOrderId');
  if (!body.restoreTime) throw new ApiError(400, '缺少必填参数: restoreTime');
  if (body.restoredUsers === undefined) throw new ApiError(400, '缺少必填参数: restoredUsers');
  if (body.totalAffectedUsers === undefined) throw new ApiError(400, '缺少必填参数: totalAffectedUsers');
  if (body.restoreSuccess === undefined) throw new ApiError(400, '缺少必填参数: restoreSuccess');
  if (!body.operator) throw new ApiError(400, '缺少必填参数: operator');

  const order = workOrders.find(o => o.id === body.workOrderId || o.orderNo === body.workOrderId);
  if (!order) {
    return notFound(res, `工单 ${body.workOrderId} 不存在`);
  }

  if (![WorkOrderStatus.PROCESSING, WorkOrderStatus.REPAIR_COMPLETED].includes(order.status)) {
    throw new ApiError(400, `工单当前状态为 ${order.status}，不能回传复电结果`);
  }

  const timestamp = body.restoreTime;
  order.status = body.restoreSuccess ? WorkOrderStatus.POWER_RESTORED : WorkOrderStatus.PROCESSING;
  order.restoreTime = timestamp;
  order.restoredUsers = body.restoredUsers;
  order.affectedUsers = body.totalAffectedUsers;

  const restoreRate = body.totalAffectedUsers > 0
    ? Number(((body.restoredUsers / body.totalAffectedUsers) * 100).toFixed(2))
    : 0;

  const progress: ProgressRecord = {
    id: generateId(),
    workOrderId: order.id,
    status: WorkOrderStatus.POWER_RESTORED,
    description: body.restoreSuccess
      ? `复电成功，恢复用户 ${body.restoredUsers}/${body.totalAffectedUsers}户 (${restoreRate}%)${body.description ? ` | ${body.description}` : ''}`
      : `复电未成功，${body.description || '原因待查'}`,
    operator: body.operator,
    operatorName: body.operatorName,
    photos: body.photos,
    timestamp
  };
  order.progressHistory.push(progress);
  order.updateTime = now();

  if (order.outageId && body.restoreSuccess) {
    const outage = outageEvents.find(o => o.id === order.outageId);
    if (outage) {
      outage.restoredUsers = body.restoredUsers;
      outage.restoredRate = restoreRate;
      if (restoreRate >= 100) {
        outage.status = OutageStatus.RESTORED;
        outage.actualRestoreTime = timestamp;
      }
    }
  }

  if (order.alarmId && body.restoreSuccess) {
    const alarm = alarms.find(a => a.id === order.alarmId);
    if (alarm) {
      alarm.status = AlarmStatus.RESOLVED;
      alarm.resolveTime = timestamp;
      alarm.resolvedBy = body.operatorName || body.operator;
    }
  }

  success(res, {
    workOrder: order,
    restoreResult: {
      restoreSuccess: body.restoreSuccess,
      restoreRate,
      restoredUsers: body.restoredUsers,
      totalAffectedUsers: body.totalAffectedUsers,
      restoreDurationMinutes: order.arriveTime
        ? calculateDurationMinutes(order.arriveTime, timestamp)
        : null
    }
  }, '复电结果回传成功');
};

export const completeWorkOrder = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { acceptanceResult, acceptanceRemark, acceptanceBy, closeBy } = req.body;

  const order = workOrders.find(o => o.id === id || o.orderNo === id);
  if (!order) {
    return notFound(res, `工单 ${id} 不存在`);
  }

  if (![WorkOrderStatus.POWER_RESTORED, WorkOrderStatus.REPAIR_COMPLETED, WorkOrderStatus.ACCEPTANCE].includes(order.status)) {
    throw new ApiError(400, `工单当前状态为 ${order.status}，不能完成`);
  }

  const timestamp = now();
  order.status = WorkOrderStatus.COMPLETED;
  order.acceptanceResult = acceptanceResult || '合格';
  order.acceptanceRemark = acceptanceRemark;
  order.acceptanceBy = acceptanceBy || req.callerName;
  order.acceptanceTime = timestamp;
  order.closeTime = timestamp;
  order.closeBy = closeBy || req.callerName;

  const progress: ProgressRecord = {
    id: generateId(),
    workOrderId: order.id,
    status: WorkOrderStatus.COMPLETED,
    description: `工单验收完成，结果: ${order.acceptanceResult}${acceptanceRemark ? ` | 备注: ${acceptanceRemark}` : ''}`,
    operator: acceptanceBy || req.callerName,
    timestamp
  };
  order.progressHistory.push(progress);
  order.updateTime = now();

  success(res, {
    workOrder: order,
    durationSummary: {
      totalDurationMinutes: calculateDurationMinutes(order.createTime, timestamp),
      dispatchToAccept: order.dispatchTime && order.acceptTime
        ? calculateDurationMinutes(order.dispatchTime, order.acceptTime)
        : null,
      acceptToArrive: order.acceptTime && order.arriveTime
        ? calculateDurationMinutes(order.acceptTime, order.arriveTime)
        : null,
      arriveToRepairComplete: order.arriveTime && order.actualCompleteTime
        ? calculateDurationMinutes(order.arriveTime, order.actualCompleteTime)
        : null,
      repairToRestore: order.actualCompleteTime && order.restoreTime
        ? calculateDurationMinutes(order.actualCompleteTime, order.restoreTime)
        : null,
      onTime: order.expectedCompleteTime
        ? dayjs(timestamp).isBefore(dayjs(order.expectedCompleteTime))
        : null
    }
  }, '工单已完成');
};

export const cancelWorkOrder = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const { reason, operator, operatorName } = req.body;

  if (!reason) throw new ApiError(400, '请填写取消原因');

  const order = workOrders.find(o => o.id === id || o.orderNo === id);
  if (!order) {
    return notFound(res, `工单 ${id} 不存在`);
  }

  if ([WorkOrderStatus.COMPLETED, WorkOrderStatus.CANCELLED].includes(order.status)) {
    throw new ApiError(400, `工单当前状态为 ${order.status}，不能取消`);
  }

  const timestamp = now();
  order.status = WorkOrderStatus.CANCELLED;
  order.closeTime = timestamp;
  order.closeBy = operator || req.callerName;
  order.remark = `取消原因: ${reason}`;

  const progress: ProgressRecord = {
    id: generateId(),
    workOrderId: order.id,
    status: WorkOrderStatus.CANCELLED,
    description: `工单取消，原因: ${reason}`,
    operator: operator || req.callerName,
    operatorName,
    timestamp
  };
  order.progressHistory.push(progress);
  order.updateTime = now();

  success(res, order, '工单已取消');
};

export const getMyWorkOrders = (req: AuthenticatedRequest, res: Response): void => {
  const assignee = req.query.assignee as string;
  const assignTeam = req.query.assignTeam as string | undefined;
  const status = req.query.status as string | undefined;

  if (!assignee && !assignTeam) {
    throw new ApiError(400, '请指定 assignee 或 assignTeam');
  }

  let filtered = workOrders.filter(o =>
    (assignee && o.assignee === assignee) ||
    (assignTeam && o.assignTeam === assignTeam)
  );

  if (status) filtered = filtered.filter(o => o.status === status);

  filtered = filtered.sort((a, b) => new Date(b.createTime).getTime() - new Date(a.createTime).getTime());

  const stats = {
    total: filtered.length,
    pending: filtered.filter(o => [WorkOrderStatus.DISPATCHED, WorkOrderStatus.ACCEPTED].includes(o.status)).length,
    processing: filtered.filter(o => [WorkOrderStatus.ARRIVED, WorkOrderStatus.PROCESSING].includes(o.status)).length,
    completed: filtered.filter(o => o.status === WorkOrderStatus.COMPLETED).length,
    urgent: filtered.filter(o =>
      o.priority === Priority.EXTREME_URGENCY || o.priority === Priority.URGENT
    ).filter(o => o.status !== WorkOrderStatus.COMPLETED && o.status !== WorkOrderStatus.CANCELLED).length
  };

  success(res, {
    stats,
    workOrders: filtered.slice(0, 200)
  }, '我的工单查询成功');
};
