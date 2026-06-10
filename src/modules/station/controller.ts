import { Request, Response } from 'express';
import { stations, devices, lines } from '../../data/store';
import { Station, StationStatus, StationOverview } from '../../models/station';
import { DeviceStatus, DeviceType, Device } from '../../models/device';
import { success, notFound, parsePagination, buildPagination, ApiError } from '../../utils/response';
import { sum, avg, percentage } from '../../utils';
import { AuthenticatedRequest } from '../../middleware/auth';

export const getStationOverview = (req: AuthenticatedRequest, res: Response): void => {
  const lineId = req.query.lineId as string | undefined;

  let filteredStations = stations;
  if (lineId) {
    filteredStations = stations.filter(s => s.lineId === lineId);
  }

  const overview: StationOverview = {
    totalCount: filteredStations.length,
    normalCount: filteredStations.filter(s => s.status === StationStatus.NORMAL).length,
    overloadCount: filteredStations.filter(s => s.status === StationStatus.OVERLOAD).length,
    unbalanceCount: filteredStations.filter(s => s.status === StationStatus.UNBALANCE).length,
    faultCount: filteredStations.filter(s => s.status === StationStatus.FAULT).length,
    offlineCount: filteredStations.filter(s => s.status === StationStatus.OFFLINE).length,
    totalCapacity: sum(filteredStations.map(s => s.capacity)),
    totalActivePower: Number(sum(filteredStations.map(s => s.activePower)).toFixed(2)),
    avgLoadRate: Number(avg(filteredStations.map(s => s.loadRate)).toFixed(4)),
    totalUsers: sum(filteredStations.map(s => s.totalUsers)),
    onlineUsers: sum(filteredStations.map(s => s.onlineUsers)),
    outageUsers: sum(filteredStations.map(s => s.outageUsers))
  };

  success(res, overview, '台区概览查询成功');
};

export const getStationList = (req: AuthenticatedRequest, res: Response): void => {
  const { page, pageSize } = parsePagination(req.query);
  const lineId = req.query.lineId as string | undefined;
  const status = req.query.status as string | undefined;
  const keyword = req.query.keyword as string | undefined;

  let filtered = stations;

  if (lineId) {
    filtered = filtered.filter(s => s.lineId === lineId);
  }
  if (status) {
    filtered = filtered.filter(s => s.status === status);
  }
  if (keyword) {
    const kw = keyword.toLowerCase();
    filtered = filtered.filter(s =>
      s.name.toLowerCase().includes(kw) ||
      s.code.toLowerCase().includes(kw) ||
      s.lineName.toLowerCase().includes(kw)
    );
  }

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const paginated = filtered.slice(start, start + pageSize);

  const pagination = buildPagination(page, pageSize, total);
  success(res, paginated, '台区列表查询成功', pagination);
};

export const getStationById = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const station = stations.find(s => s.id === id);

  if (!station) {
    return notFound(res, `台区 ${id} 不存在`);
  }

  const stationDevices = devices.filter(d => d.stationId === id);

  success(res, {
    ...station,
    devices: stationDevices
  }, '台区详情查询成功');
};

export const getDevicesByLine = (req: AuthenticatedRequest, res: Response): void => {
  const { lineId } = req.params;
  const { page, pageSize } = parsePagination(req.query);
  const status = req.query.status as string | undefined;
  const deviceType = req.query.deviceType as string | undefined;
  const keyword = req.query.keyword as string | undefined;

  const line = lines.find(l => l.id === lineId);
  if (!line) {
    return notFound(res, `线路 ${lineId} 不存在`);
  }

  let filtered = devices.filter(d => d.lineId === lineId);

  if (status) {
    filtered = filtered.filter(d => d.status === status);
  }
  if (deviceType) {
    filtered = filtered.filter(d => d.type === deviceType);
  }
  if (keyword) {
    const kw = keyword.toLowerCase();
    filtered = filtered.filter(d =>
      d.name.toLowerCase().includes(kw) ||
      d.code.toLowerCase().includes(kw)
    );
  }

  const statusStats = {
    total: filtered.length,
    normal: filtered.filter(d => d.status === DeviceStatus.NORMAL).length,
    warning: filtered.filter(d => d.status === DeviceStatus.WARNING).length,
    fault: filtered.filter(d => d.status === DeviceStatus.FAULT).length,
    offline: filtered.filter(d => d.status === DeviceStatus.OFFLINE).length,
    maintenance: filtered.filter(d => d.status === DeviceStatus.MAINTENANCE).length
  };

  const typeStats: Record<string, number> = {};
  filtered.forEach(d => {
    typeStats[d.type] = (typeStats[d.type] || 0) + 1;
  });

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const paginated = filtered.slice(start, start + pageSize);

  const pagination = buildPagination(page, pageSize, total);
  success(res, {
    line: { id: line.id, name: line.name, code: line.code, voltageLevel: line.voltageLevel },
    devices: paginated,
    statusStats,
    typeStats
  }, '线路设备状态查询成功', pagination);
};

export const getDeviceById = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const device = devices.find(d => d.id === id);

  if (!device) {
    return notFound(res, `设备 ${id} 不存在`);
  }

  const relatedStation = stations.find(s => s.id === device.stationId);

  success(res, {
    ...device,
    station: relatedStation
  }, '设备详情查询成功');
};

export const getLineList = (req: AuthenticatedRequest, res: Response): void => {
  const { page, pageSize } = parsePagination(req.query);
  const status = req.query.status as string | undefined;
  const voltageLevel = req.query.voltageLevel as string | undefined;
  const keyword = req.query.keyword as string | undefined;

  let filtered = lines;

  if (status) {
    filtered = filtered.filter(l => l.status === status);
  }
  if (voltageLevel) {
    filtered = filtered.filter(l => l.voltageLevel === voltageLevel);
  }
  if (keyword) {
    const kw = keyword.toLowerCase();
    filtered = filtered.filter(l =>
      l.name.toLowerCase().includes(kw) ||
      l.code.toLowerCase().includes(kw) ||
      l.substationName.toLowerCase().includes(kw)
    );
  }

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const paginated = filtered.slice(start, start + pageSize);

  const pagination = buildPagination(page, pageSize, total);
  success(res, paginated, '线路列表查询成功', pagination);
};

export const getLineOverview = (req: AuthenticatedRequest, res: Response): void => {
  const data = {
    totalLines: lines.length,
    totalStations: stations.length,
    totalDevices: devices.length,
    totalCapacity: sum(lines.map(l => l.totalCapacity)),
    totalActivePower: Number(sum(lines.map(l => l.activePower)).toFixed(2)),
    totalUsers: sum(lines.map(l => l.totalUsers)),
    avgPowerFactor: Number(avg(lines.map(l => l.powerFactor)).toFixed(4)),
    avgLoadRate: Number(avg(lines.map(l => l.loadRate)).toFixed(4)),
    normalRate: Number(percentage(
      stations.filter(s => s.status === StationStatus.NORMAL).length,
      stations.length
    ).toFixed(2))
  };

  success(res, data, '全局概览查询成功');
};
