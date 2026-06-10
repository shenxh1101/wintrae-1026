import { Request, Response } from 'express';
import { loadPoints, devices, stations, lines } from '../../data/store';
import { LoadPoint, LoadQueryParams, HistoryCurve, HistoryCurvePoint, LoadStatistics } from '../../models/load';
import { success, notFound, parsePagination, buildPagination, ApiError } from '../../utils/response';
import { generateId, now, sum, avg, max, min, randomBetween, formatDate } from '../../utils';
import { AuthenticatedRequest } from '../../middleware/auth';
import dayjs from 'dayjs';

export const submitLoadPoint = (req: AuthenticatedRequest, res: Response): void => {
  const body = req.body as Partial<LoadPoint>;

  if (!body.deviceId) {
    throw new ApiError(400, '缺少必填参数: deviceId');
  }
  if (body.activePower === undefined || body.activePower === null) {
    throw new ApiError(400, '缺少必填参数: activePower');
  }

  const device = devices.find(d => d.id === body.deviceId);
  if (!device) {
    return notFound(res, `设备 ${body.deviceId} 不存在`);
  }

  const loadPoint: LoadPoint = {
    id: generateId(),
    deviceId: body.deviceId,
    deviceName: device.name,
    deviceCode: device.code,
    stationId: device.stationId,
    stationName: device.stationName,
    lineId: device.lineId,
    lineName: device.lineName,
    timestamp: body.timestamp || now(),
    activePower: Number(body.activePower),
    reactivePower: body.reactivePower !== undefined ? Number(body.reactivePower) : Number((body.activePower * 0.35).toFixed(2)),
    apparentPower: body.apparentPower,
    voltageA: body.voltageA,
    voltageB: body.voltageB,
    voltageC: body.voltageC,
    currentA: body.currentA,
    currentB: body.currentB,
    currentC: body.currentC,
    powerFactor: body.powerFactor,
    frequency: body.frequency,
    harmonicDistortion: body.harmonicDistortion
  };

  loadPoints.push(loadPoint);

  success(res, loadPoint, '负荷数据提交成功');
};

export const submitLoadPointsBatch = (req: AuthenticatedRequest, res: Response): void => {
  const points = req.body as Partial<LoadPoint>[];

  if (!Array.isArray(points) || points.length === 0) {
    throw new ApiError(400, '负荷数据不能为空');
  }

  if (points.length > 500) {
    throw new ApiError(400, '单次提交不能超过500条数据');
  }

  const created: LoadPoint[] = [];
  const errors: Array<{ index: number; message: string }> = [];

  points.forEach((body, index) => {
    try {
      if (!body.deviceId) {
        throw new Error('缺少 deviceId');
      }
      if (body.activePower === undefined || body.activePower === null) {
        throw new Error('缺少 activePower');
      }

      const device = devices.find(d => d.id === body.deviceId);
      if (!device) {
        throw new Error(`设备 ${body.deviceId} 不存在`);
      }

      const loadPoint: LoadPoint = {
        id: generateId(),
        deviceId: body.deviceId,
        deviceName: device.name,
        deviceCode: device.code,
        stationId: device.stationId,
        stationName: device.stationName,
        lineId: device.lineId,
        lineName: device.lineName,
        timestamp: body.timestamp || now(),
        activePower: Number(body.activePower),
        reactivePower: body.reactivePower !== undefined ? Number(body.reactivePower) : Number((body.activePower * 0.35).toFixed(2))
      };

      loadPoints.push(loadPoint);
      created.push(loadPoint);
    } catch (e: any) {
      errors.push({ index, message: e.message });
    }
  });

  success(res, {
    total: points.length,
    success: created.length,
    failed: errors.length,
    created,
    errors
  }, `批量提交完成，成功${created.length}条，失败${errors.length}条`);
};

export const getRealtimeLoad = (req: AuthenticatedRequest, res: Response): void => {
  const deviceId = req.query.deviceId as string | undefined;
  const stationId = req.query.stationId as string | undefined;
  const lineId = req.query.lineId as string | undefined;

  if (!deviceId && !stationId && !lineId) {
    throw new ApiError(400, '请至少指定 deviceId、stationId 或 lineId 中的一个');
  }

  let filtered = loadPoints;
  if (deviceId) {
    filtered = filtered.filter(p => p.deviceId === deviceId);
  } else if (stationId) {
    filtered = filtered.filter(p => p.stationId === stationId);
  } else if (lineId) {
    filtered = filtered.filter(p => p.lineId === lineId);
  }

  if (filtered.length === 0) {
    return success(res, null, '暂无负荷数据');
  }

  const latestPoints = new Map<string, LoadPoint>();
  filtered.forEach(p => {
    const key = p.deviceId;
    const existing = latestPoints.get(key);
    if (!existing || new Date(p.timestamp) > new Date(existing.timestamp)) {
      latestPoints.set(key, p);
    }
  });

  const result = Array.from(latestPoints.values());

  if (deviceId && result.length > 0) {
    success(res, result[0], '实时负荷查询成功');
  } else {
    const totalActivePower = sum(result.map(p => p.activePower));
    const totalReactivePower = sum(result.map(p => p.reactivePower));
    success(res, {
      points: result,
      summary: {
        count: result.length,
        totalActivePower: Number(totalActivePower.toFixed(2)),
        totalReactivePower: Number(totalReactivePower.toFixed(2)),
        avgPowerFactor: Number(avg(result.filter(p => p.powerFactor).map(p => p.powerFactor!)).toFixed(4))
      }
    }, '实时负荷查询成功');
  }
};

const aggregatePoints = (
  points: LoadPoint[],
  field: keyof LoadPoint,
  interval: '5min' | '15min' | '1hour' | '1day'
): HistoryCurvePoint[] => {
  const intervalMinutes = interval === '5min' ? 5 : interval === '15min' ? 15 : interval === '1hour' ? 60 : 1440;

  const grouped = new Map<string, number[]>();

  points.forEach(p => {
    const value = p[field];
    if (typeof value !== 'number') return;

    const ts = dayjs(p.timestamp);
    const bucketStart = ts.startOf(interval === '1day' ? 'day' : 'minute');
    const bucketMinutes = Math.floor(bucketStart.minute() / intervalMinutes) * intervalMinutes;
    const bucketKey = bucketStart.minute(bucketMinutes).format('YYYY-MM-DD HH:mm:00');

    if (!grouped.has(bucketKey)) {
      grouped.set(bucketKey, []);
    }
    grouped.get(bucketKey)!.push(value);
  });

  const result: HistoryCurvePoint[] = [];
  grouped.forEach((values, key) => {
    result.push({
      timestamp: key,
      value: Number(avg(values).toFixed(2))
    });
  });

  return result.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
};

export const getHistoryCurve = (req: AuthenticatedRequest, res: Response): void => {
  const { deviceId, stationId, lineId } = req.query as any;
  const startTime = req.query.startTime as string;
  const endTime = req.query.endTime as string;
  const interval = (req.query.interval as '5min' | '15min' | '1hour' | '1day') || '15min';
  const dataType = (req.query.dataType as string) || 'activePower';

  if (!deviceId && !stationId && !lineId) {
    throw new ApiError(400, '请至少指定 deviceId、stationId 或 lineId 中的一个');
  }
  if (!startTime || !endTime) {
    throw new ApiError(400, '请指定 startTime 和 endTime');
  }

  const startDate = dayjs(startTime);
  const endDate = dayjs(endTime);

  if (startDate.isAfter(endDate)) {
    throw new ApiError(400, 'startTime 不能晚于 endTime');
  }

  let filtered = loadPoints.filter(p => {
    const ts = dayjs(p.timestamp);
    return ts.isAfter(startDate.subtract(1, 'minute')) && ts.isBefore(endDate.add(1, 'minute'));
  });

  if (deviceId) {
    filtered = filtered.filter(p => p.deviceId === deviceId);
  } else if (stationId) {
    filtered = filtered.filter(p => p.stationId === stationId);
  } else if (lineId) {
    filtered = filtered.filter(p => p.lineId === lineId);
  }

  if (filtered.length === 0) {
    return success(res, {
      deviceId: deviceId || stationId || lineId,
      dataType,
      unit: getUnitForDataType(dataType),
      points: [],
      maxValue: 0,
      minValue: 0,
      avgValue: 0
    }, '暂无历史数据');
  }

  const dataTypes = dataType === 'all'
    ? ['activePower', 'reactivePower', 'voltageA', 'currentA']
    : [dataType];

  const curves: HistoryCurve[] = dataTypes.map(dt => {
    const field = dt as keyof LoadPoint;
    const points = aggregatePoints(filtered, field, interval);
    const values = points.map(p => p.value);

    return {
      deviceId: deviceId || stationId || lineId,
      deviceName: filtered[0]?.deviceName || filtered[0]?.stationName || filtered[0]?.lineName || '',
      dataType: dt,
      unit: getUnitForDataType(dt),
      points,
      maxValue: Number(max(values).toFixed(2)),
      minValue: Number(min(values).toFixed(2)),
      avgValue: Number(avg(values).toFixed(2))
    };
  });

  if (dataType === 'all') {
    success(res, curves, '历史曲线查询成功');
  } else {
    success(res, curves[0], '历史曲线查询成功');
  }
};

const getUnitForDataType = (dataType: string): string => {
  const unitMap: Record<string, string> = {
    activePower: 'kW',
    reactivePower: 'kVar',
    apparentPower: 'kVA',
    voltageA: 'V',
    voltageB: 'V',
    voltageC: 'V',
    currentA: 'A',
    currentB: 'A',
    currentC: 'A',
    powerFactor: '',
    frequency: 'Hz',
    harmonicDistortion: '%'
  };
  return unitMap[dataType] || '';
};

export const getLoadStatistics = (req: AuthenticatedRequest, res: Response): void => {
  const deviceId = req.query.deviceId as string | undefined;
  const stationId = req.query.stationId as string | undefined;
  const lineId = req.query.lineId as string | undefined;
  const startDate = req.query.startDate as string;
  const endDate = req.query.endDate as string;

  if (!deviceId && !stationId && !lineId) {
    throw new ApiError(400, '请至少指定 deviceId、stationId 或 lineId 中的一个');
  }
  if (!startDate || !endDate) {
    throw new ApiError(400, '请指定 startDate 和 endDate');
  }

  let filtered = loadPoints.filter(p => {
    const ts = dayjs(p.timestamp);
    return ts.isAfter(dayjs(startDate).startOf('day')) && ts.isBefore(dayjs(endDate).endOf('day'));
  });

  if (deviceId) {
    filtered = filtered.filter(p => p.deviceId === deviceId);
  } else if (stationId) {
    filtered = filtered.filter(p => p.stationId === stationId);
  } else if (lineId) {
    filtered = filtered.filter(p => p.lineId === lineId);
  }

  if (filtered.length === 0) {
    return success(res, null, '暂无统计数据');
  }

  const aggregated = new Map<string, LoadPoint[]>();
  filtered.forEach(p => {
    const dateKey = dayjs(p.timestamp).format('YYYY-MM-DD');
    if (!aggregated.has(dateKey)) {
      aggregated.set(dateKey, []);
    }
    aggregated.get(dateKey)!.push(p);
  });

  const dailyStats: LoadStatistics[] = [];
  aggregated.forEach((dayPoints, date) => {
    const activePowers = dayPoints.map(p => p.activePower);
    const peakIdx = activePowers.indexOf(Math.max(...activePowers));
    const valleyIdx = activePowers.indexOf(Math.min(...activePowers));
    const ratedCapacity = stations.find(s => s.id === stationId)?.capacity
      || lines.find(l => l.id === lineId)?.totalCapacity
      || 1000;

    dailyStats.push({
      date,
      peakLoad: Number(max(activePowers).toFixed(2)),
      peakTime: dayPoints[peakIdx]?.timestamp || date,
      valleyLoad: Number(min(activePowers).toFixed(2)),
      valleyTime: dayPoints[valleyIdx]?.timestamp || date,
      avgLoad: Number(avg(activePowers).toFixed(2)),
      loadRate: Number((avg(activePowers) / ratedCapacity).toFixed(4)),
      totalEnergy: Number((sum(activePowers) * 0.25).toFixed(2))
    });
  });

  const allActivePowers = filtered.map(p => p.activePower);
  const allPeakIdx = allActivePowers.indexOf(Math.max(...allActivePowers));
  const allValleyIdx = allActivePowers.indexOf(Math.min(...allActivePowers));
  const ratedCapacity = stations.find(s => s.id === stationId)?.capacity
    || lines.find(l => l.id === lineId)?.totalCapacity
    || devices.find(d => d.id === deviceId)?.ratedCapacity
    || 1000;

  const summary: LoadStatistics & { totalEnergy: number; dailyCount: number } = {
    date: `${startDate} ~ ${endDate}`,
    peakLoad: Number(max(allActivePowers).toFixed(2)),
    peakTime: filtered[allPeakIdx]?.timestamp || '',
    valleyLoad: Number(min(allActivePowers).toFixed(2)),
    valleyTime: filtered[allValleyIdx]?.timestamp || '',
    avgLoad: Number(avg(allActivePowers).toFixed(2)),
    loadRate: Number((avg(allActivePowers) / ratedCapacity).toFixed(4)),
    totalEnergy: Number((sum(allActivePowers) * 0.25).toFixed(2)),
    dailyCount: dailyStats.length
  };

  success(res, {
    summary,
    daily: dailyStats.sort((a, b) => (a.date || '').localeCompare(b.date || ''))
  }, '负荷统计查询成功');
};

export const getLoadPointList = (req: AuthenticatedRequest, res: Response): void => {
  const { page, pageSize } = parsePagination(req.query);
  const deviceId = req.query.deviceId as string | undefined;
  const stationId = req.query.stationId as string | undefined;
  const lineId = req.query.lineId as string | undefined;
  const startTime = req.query.startTime as string | undefined;
  const endTime = req.query.endTime as string | undefined;

  let filtered = loadPoints;

  if (deviceId) filtered = filtered.filter(p => p.deviceId === deviceId);
  if (stationId) filtered = filtered.filter(p => p.stationId === stationId);
  if (lineId) filtered = filtered.filter(p => p.lineId === lineId);
  if (startTime) filtered = filtered.filter(p => dayjs(p.timestamp).isAfter(dayjs(startTime)));
  if (endTime) filtered = filtered.filter(p => dayjs(p.timestamp).isBefore(dayjs(endTime)));

  filtered = filtered.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const paginated = filtered.slice(start, start + pageSize);

  const pagination = buildPagination(page, pageSize, total);
  success(res, paginated, '负荷点列表查询成功', pagination);
};
