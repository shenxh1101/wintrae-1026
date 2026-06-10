import { Line, LineStatus, LineVoltageLevel } from '../models/line';
import { Station, StationStatus } from '../models/station';
import { Device, DeviceStatus, DeviceType } from '../models/device';
import { LoadPoint } from '../models/load';
import { Alarm, AlarmLevel, AlarmStatus, AlarmType } from '../models/alarm';
import { WorkOrder, WorkOrderStatus, WorkOrderType, Priority } from '../models/workorder';
import { OutageEvent, OutageType, OutageStatus, OutageCause, AffectedStation, AffectedArea, AffectedDevice } from '../models/outage';
import { ApiKey, ApiPermission, CallerType } from '../models/auth';
import {
  generateId, now, randomBetween, randomInt, randomPick,
  generateAlarmNo, generateWorkOrderNo, generateEventNo, formatDateOnly,
  calculateDurationMinutes, sum
} from '../utils';
import dayjs from 'dayjs';

const substationNames = ['城南变电站', '城北变电站', '开发区变电站', '工业园区变电站', '新城区变电站'];
const lineNamePrefixes = ['城南', '城北', '开发', '工业', '新城'];
const stationNamePrefixes = ['幸福', '和平', '光明', '建设', '民主', '富强', '文明', '和谐', '创新', '奋斗'];
const communityNames = ['阳光花园', '幸福小区', '和平里', '开发区公寓', '新城家园', '工业园宿舍', '中心花园', '东方明珠'];

export const lines: Line[] = [];
export const stations: Station[] = [];
export const devices: Device[] = [];
export const loadPoints: LoadPoint[] = [];
export const alarms: Alarm[] = [];
export const workOrders: WorkOrder[] = [];
export const outageEvents: OutageEvent[] = [];
export const apiKeys: ApiKey[] = [];

const initLines = () => {
  const voltageLevels = [LineVoltageLevel.MV_10KV, LineVoltageLevel.MV_10KV, LineVoltageLevel.MV_35KV];
  for (let i = 0; i < 10; i++) {
    const line: Line = {
      id: generateId(),
      name: `${lineNamePrefixes[i % lineNamePrefixes.length]}${i + 1}线`,
      code: `L${String(i + 1).padStart(6, '0')}`,
      voltageLevel: randomPick(voltageLevels),
      status: LineStatus.NORMAL,
      substationId: generateId(),
      substationName: randomPick(substationNames),
      length: randomBetween(2.5, 15.8, 2),
      totalCapacity: randomInt(5000, 20000),
      activePower: randomBetween(1500, 8000, 2),
      reactivePower: randomBetween(300, 2000, 2),
      current: randomBetween(80, 350, 2),
      powerFactor: randomBetween(0.85, 0.98, 3),
      loadRate: randomBetween(0.4, 0.85, 3),
      stationCount: randomInt(3, 8),
      deviceCount: randomInt(15, 50),
      totalUsers: randomInt(800, 3500),
      createTime: now(),
      updateTime: now()
    };
    lines.push(line);
  }
};

const initStations = () => {
  lines.forEach((line, lineIdx) => {
    const stationCount = line.stationCount;
    for (let i = 0; i < stationCount; i++) {
      const capacity = randomPick([200, 315, 400, 500, 630, 800, 1000, 1250]);
      const loadRate = randomBetween(0.3, 0.95, 3);
      const activePower = Number((capacity * loadRate * 0.85).toFixed(2));
      const totalUsers = randomInt(80, 500);
      const outageUsers = loadRate > 0.95 ? randomInt(0, 5) : 0;

      const statuses = [StationStatus.NORMAL, StationStatus.NORMAL, StationStatus.NORMAL, StationStatus.OVERLOAD, StationStatus.UNBALANCE, StationStatus.OFFLINE];
      const station: Station = {
        id: generateId(),
        name: `${stationNamePrefixes[(lineIdx * stationCount + i) % stationNamePrefixes.length]}${i + 1}号台区`,
        code: `T${String(lineIdx * 100 + i + 1).padStart(8, '0')}`,
        lineId: line.id,
        lineName: line.name,
        feederId: generateId(),
        feederName: `${line.name}-馈线${i + 1}`,
        status: loadRate > 0.9 ? StationStatus.OVERLOAD : randomPick(statuses),
        capacity,
        activePower,
        reactivePower: Number((activePower * 0.35).toFixed(2)),
        voltageA: randomBetween(218, 232, 1),
        voltageB: randomBetween(218, 232, 1),
        voltageC: randomBetween(218, 232, 1),
        currentA: randomBetween(50, 250, 1),
        currentB: randomBetween(50, 250, 1),
        currentC: randomBetween(50, 250, 1),
        powerFactor: randomBetween(0.85, 0.98, 3),
        loadRate,
        totalUsers,
        onlineUsers: totalUsers - outageUsers,
        outageUsers,
        longitude: randomBetween(116.2, 116.8, 5),
        latitude: randomBetween(39.7, 40.2, 5),
        address: `${communityNames[(lineIdx + i) % communityNames.length]}${i + 1}号楼旁`,
        createTime: now(),
        updateTime: now()
      };
      stations.push(station);
    }
  });
};

const initDevices = () => {
  stations.forEach((station, idx) => {
    const deviceTypes = [
      DeviceType.TRANSFORMER,
      DeviceType.SWITCH,
      DeviceType.METER,
      DeviceType.METER,
      DeviceType.METER,
      DeviceType.CAPACITOR,
      DeviceType.FEEDER_TERMINAL
    ];

    deviceTypes.forEach((type, i) => {
      const statuses = [DeviceStatus.NORMAL, DeviceStatus.NORMAL, DeviceStatus.NORMAL, DeviceStatus.WARNING, DeviceStatus.MAINTENANCE];
      const device: Device = {
        id: generateId(),
        name: `${station.name}-${type === DeviceType.TRANSFORMER ? '变压器' : type === DeviceType.SWITCH ? '开关' : type === DeviceType.METER ? '电表' : type === DeviceType.CAPACITOR ? '电容器' : '馈线终端'}${i + 1}`,
        code: `D${String(idx * 10 + i + 1).padStart(10, '0')}`,
        type,
        status: randomPick(statuses),
        lineId: station.lineId,
        lineName: station.lineName,
        stationId: station.id,
        stationName: station.name,
        transformerId: type !== DeviceType.TRANSFORMER ? generateId() : undefined,
        transformerName: type !== DeviceType.TRANSFORMER ? `${station.name}-变压器1` : undefined,
        longitude: station.longitude,
        latitude: station.latitude,
        ratedCapacity: type === DeviceType.TRANSFORMER ? station.capacity : undefined,
        manufacturer: randomPick(['正泰电器', '许继电气', '国电南瑞', '西门子', 'ABB']),
        installDate: dayjs().subtract(randomInt(1, 10), 'year').format('YYYY-MM-DD'),
        lastMaintenanceDate: dayjs().subtract(randomInt(1, 365), 'day').format('YYYY-MM-DD'),
        createTime: now(),
        updateTime: now()
      };
      devices.push(device);
    });
  });
};

const initLoadPoints = () => {
  const now = dayjs();
  devices.filter(d => d.type === DeviceType.TRANSFORMER || d.type === DeviceType.FEEDER_TERMINAL).forEach((device) => {
    for (let h = 0; h < 24; h++) {
      for (let m = 0; m < 60; m += 15) {
        const timestamp = now.hour(h).minute(m).second(0);
        const hourFactor = (h >= 8 && h <= 11) || (h >= 18 && h <= 21) ? 0.9 : (h >= 0 && h <= 5) ? 0.3 : 0.6;
        const basePower = (devices.find(d => d.stationId === device.stationId && d.type === DeviceType.TRANSFORMER)?.ratedCapacity || 500) * hourFactor;
        const activePower = basePower * randomBetween(0.8, 1.2, 2);
        const voltage = randomBetween(218, 232, 1);

        const loadPoint: LoadPoint = {
          id: generateId(),
          deviceId: device.id,
          deviceName: device.name,
          deviceCode: device.code,
          stationId: device.stationId,
          stationName: device.stationName,
          lineId: device.lineId,
          lineName: device.lineName,
          timestamp: timestamp.format('YYYY-MM-DD HH:mm:ss'),
          activePower: Number(activePower.toFixed(2)),
          reactivePower: Number((activePower * 0.35).toFixed(2)),
          apparentPower: Number((activePower / 0.88).toFixed(2)),
          voltageA: voltage + randomBetween(-1, 1, 1),
          voltageB: voltage + randomBetween(-1, 1, 1),
          voltageC: voltage + randomBetween(-1, 1, 1),
          currentA: randomBetween(30, 180, 1),
          currentB: randomBetween(30, 180, 1),
          currentC: randomBetween(30, 180, 1),
          powerFactor: randomBetween(0.85, 0.98, 3),
          frequency: randomBetween(49.9, 50.1, 2),
          harmonicDistortion: randomBetween(1.2, 4.8, 2)
        };
        loadPoints.push(loadPoint);
      }
    }
  });
};

const initAlarms = () => {
  const alarmTypes = [
    { type: AlarmType.VOLTAGE_OVER_LIMIT, title: '电压越上限', unit: 'V', threshold: 235 },
    { type: AlarmType.VOLTAGE_UNDER_LIMIT, title: '电压越下限', unit: 'V', threshold: 215 },
    { type: AlarmType.OVERLOAD, title: '设备过载', unit: '%', threshold: 95 },
    { type: AlarmType.CURRENT_OVER_LIMIT, title: '电流越限', unit: 'A', threshold: 250 },
    { type: AlarmType.TEMPERATURE_HIGH, title: '温度过高', unit: '℃', threshold: 85 },
    { type: AlarmType.POWER_FACTOR_LOW, title: '功率因数过低', unit: '', threshold: 0.85 },
    { type: AlarmType.DEVICE_OFFLINE, title: '设备离线', unit: '', threshold: 0 },
    { type: AlarmType.DEVICE_FAULT, title: '设备故障', unit: '', threshold: 0 }
  ];

  const alarmDevices = devices.slice(0, 20);
  alarmDevices.forEach((device, idx) => {
    for (let i = 0; i < randomInt(1, 3); i++) {
      const alarmInfo = randomPick(alarmTypes);
      const levels = [AlarmLevel.MINOR, AlarmLevel.WARNING, AlarmLevel.MAJOR, AlarmLevel.CRITICAL];
      const statuses = [AlarmStatus.NEW, AlarmStatus.CONFIRMED, AlarmStatus.PROCESSING, AlarmStatus.RESOLVED, AlarmStatus.CLOSED];
      const occurrenceTime = dayjs().subtract(randomInt(1, 72), 'hour');

      const alarm: Alarm = {
        id: generateId(),
        alarmNo: generateAlarmNo(),
        alarmType: alarmInfo.type,
        alarmLevel: randomPick(levels),
        status: randomPick(statuses),
        deviceId: device.id,
        deviceName: device.name,
        deviceCode: device.code,
        deviceType: device.type,
        lineId: device.lineId,
        lineName: device.lineName,
        stationId: device.stationId,
        stationName: device.stationName,
        alarmValue: alarmInfo.threshold > 0 ? Number((alarmInfo.threshold * randomBetween(1.01, 1.15)).toFixed(2)) : undefined,
        thresholdValue: alarmInfo.threshold > 0 ? alarmInfo.threshold : undefined,
        unit: alarmInfo.unit || undefined,
        title: alarmInfo.title,
        description: `${device.name}发生${alarmInfo.title}`,
        occurrenceTime: occurrenceTime.format('YYYY-MM-DD HH:mm:ss'),
        confirmTime: idx % 3 !== 0 ? occurrenceTime.add(randomInt(5, 30), 'minute').format('YYYY-MM-DD HH:mm:ss') : undefined,
        resolveTime: idx % 4 === 0 ? occurrenceTime.add(randomInt(30, 180), 'minute').format('YYYY-MM-DD HH:mm:ss') : undefined,
        closeTime: idx % 5 === 0 ? occurrenceTime.add(randomInt(180, 360), 'minute').format('YYYY-MM-DD HH:mm:ss') : undefined,
        confirmedBy: idx % 3 !== 0 ? '调度员001' : undefined,
        resolvedBy: idx % 4 === 0 ? '运维班张三' : undefined,
        closedBy: idx % 5 === 0 ? '调度员001' : undefined,
        createTime: now(),
        updateTime: now()
      };
      alarms.push(alarm);
    }
  });
};

const initWorkOrders = () => {
  const orderTypes = [WorkOrderType.FAULT_REPAIR, WorkOrderType.ALARM_PROCESSING, WorkOrderType.OUTAGE_REPAIR, WorkOrderType.ROUTINE_MAINTENANCE];
  const titles = ['变压器过载处理', '开关设备检修', '电表异常更换', '线路巡检维护', '电容器故障处理', '馈线终端调试', '用户报修处理', '设备预防性试验'];

  for (let i = 0; i < 15; i++) {
    const type = randomPick(orderTypes);
    const device = randomPick(devices);
    const createTime = dayjs().subtract(randomInt(1, 72), 'hour');
    const statuses = [
      WorkOrderStatus.CREATED, WorkOrderStatus.DISPATCHED, WorkOrderStatus.ACCEPTED,
      WorkOrderStatus.ARRIVED, WorkOrderStatus.PROCESSING, WorkOrderStatus.REPAIR_COMPLETED,
      WorkOrderStatus.POWER_RESTORED, WorkOrderStatus.COMPLETED
    ];
    const status = randomPick(statuses);
    const priorities = [Priority.URGENT, Priority.NORMAL, Priority.LOW, Priority.EXTREME_URGENCY];

    const order: WorkOrder = {
      id: generateId(),
      orderNo: generateWorkOrderNo(),
      type,
      status,
      priority: randomPick(priorities),
      title: randomPick(titles),
      description: `处理${device.name}的相关问题`,
      source: type === WorkOrderType.ALARM_PROCESSING ? '告警系统' : type === WorkOrderType.OUTAGE_REPAIR ? '停电研判' : '巡检系统',
      sourceId: type === WorkOrderType.ALARM_PROCESSING ? alarms[0]?.id : undefined,
      deviceId: device.id,
      deviceName: device.name,
      deviceCode: device.code,
      deviceType: device.type,
      lineId: device.lineId,
      lineName: device.lineName,
      stationId: device.stationId,
      stationName: device.stationName,
      creator: 'dispatcher001',
      creatorName: '调度员001',
      createTime: createTime.format('YYYY-MM-DD HH:mm:ss'),
      dispatcher: status !== WorkOrderStatus.CREATED ? 'dispatcher001' : undefined,
      dispatcherName: status !== WorkOrderStatus.CREATED ? '调度员001' : undefined,
      dispatchTime: status !== WorkOrderStatus.CREATED ? createTime.add(randomInt(5, 20), 'minute').format('YYYY-MM-DD HH:mm:ss') : undefined,
      assignee: status !== WorkOrderStatus.CREATED && status !== WorkOrderStatus.DISPATCHED ? 'tech001' : undefined,
      assigneeName: status !== WorkOrderStatus.CREATED && status !== WorkOrderStatus.DISPATCHED ? '技术员张三' : undefined,
      assignTeam: status !== WorkOrderStatus.CREATED && status !== WorkOrderStatus.DISPATCHED ? '城东运维班' : undefined,
      acceptTime: status !== WorkOrderStatus.CREATED && status !== WorkOrderStatus.DISPATCHED ? createTime.add(randomInt(20, 40), 'minute').format('YYYY-MM-DD HH:mm:ss') : undefined,
      arriveTime: [WorkOrderStatus.ARRIVED, WorkOrderStatus.PROCESSING, WorkOrderStatus.REPAIR_COMPLETED, WorkOrderStatus.POWER_RESTORED, WorkOrderStatus.COMPLETED].includes(status)
        ? createTime.add(randomInt(40, 80), 'minute').format('YYYY-MM-DD HH:mm:ss') : undefined,
      expectedCompleteTime: createTime.add(4, 'hour').format('YYYY-MM-DD HH:mm:ss'),
      actualCompleteTime: [WorkOrderStatus.REPAIR_COMPLETED, WorkOrderStatus.POWER_RESTORED, WorkOrderStatus.COMPLETED].includes(status)
        ? createTime.add(randomInt(80, 200), 'minute').format('YYYY-MM-DD HH:mm:ss') : undefined,
      restoreTime: [WorkOrderStatus.POWER_RESTORED, WorkOrderStatus.COMPLETED].includes(status)
        ? createTime.add(randomInt(85, 220), 'minute').format('YYYY-MM-DD HH:mm:ss') : undefined,
      location: device.stationName,
      longitude: device.longitude,
      latitude: device.latitude,
      faultCause: status !== WorkOrderStatus.CREATED ? '设备老化导致接触不良' : undefined,
      repairMethod: status !== WorkOrderStatus.CREATED && status !== WorkOrderStatus.DISPATCHED ? '更换损坏部件并紧固连接' : undefined,
      materialsUsed: status !== WorkOrderStatus.CREATED && status !== WorkOrderStatus.DISPATCHED ? ['接触端子x2', '绝缘胶带x1', '密封胶x1'] : undefined,
      personHours: [WorkOrderStatus.REPAIR_COMPLETED, WorkOrderStatus.POWER_RESTORED, WorkOrderStatus.COMPLETED].includes(status) ? randomBetween(2.5, 6, 1) : undefined,
      affectedUsers: type === WorkOrderType.OUTAGE_REPAIR ? randomInt(20, 150) : undefined,
      restoredUsers: [WorkOrderStatus.POWER_RESTORED, WorkOrderStatus.COMPLETED].includes(status) ? randomInt(20, 150) : undefined,
      progressHistory: [],
      acceptanceResult: status === WorkOrderStatus.COMPLETED ? '合格' : undefined,
      acceptanceRemark: status === WorkOrderStatus.COMPLETED ? '设备运行正常，已恢复供电' : undefined,
      acceptanceBy: status === WorkOrderStatus.COMPLETED ? '质检员001' : undefined,
      acceptanceTime: status === WorkOrderStatus.COMPLETED ? createTime.add(randomInt(220, 280), 'minute').format('YYYY-MM-DD HH:mm:ss') : undefined,
      closeTime: status === WorkOrderStatus.COMPLETED ? createTime.add(randomInt(280, 320), 'minute').format('YYYY-MM-DD HH:mm:ss') : undefined,
      closeBy: status === WorkOrderStatus.COMPLETED ? '调度员001' : undefined,
      remark: '',
      updateTime: now()
    };
    workOrders.push(order);
  }
};

const initOutageEvents = () => {
  const faultDevices = devices.filter(d => d.type === DeviceType.TRANSFORMER || d.type === DeviceType.SWITCH).slice(0, 5);

  faultDevices.forEach((device, idx) => {
    const detectionTime = dayjs().subtract(randomInt(1, 48), 'hour');
    const relatedStations = stations.filter(s => s.lineId === device.lineId).slice(0, randomInt(2, 5));

    const affectedStations: AffectedStation[] = relatedStations.map(s => ({
      stationId: s.id,
      stationName: s.name,
      stationCode: s.code,
      affectedUsers: Math.floor(s.totalUsers * randomBetween(0.6, 1.0)),
      totalUsers: s.totalUsers
    }));

    const affectedAreas: AffectedArea[] = [{
      areaId: generateId(),
      areaName: randomPick(communityNames),
      areaLevel: 'community',
      householdCount: sum(affectedStations.map(s => s.affectedUsers)),
      importantUsers: ['社区医疗站', '高层电梯']
    }];

    const relatedDevices = devices.filter(d => d.stationId && relatedStations.some(s => s.id === d.stationId)).slice(0, 10);
    const affectedDevices: AffectedDevice[] = relatedDevices.map(d => ({
      deviceId: d.id,
      deviceName: d.name,
      deviceCode: d.code,
      deviceType: d.type
    }));

    const totalAffected = sum(affectedStations.map(s => s.affectedUsers));
    const statuses = [OutageStatus.DETECTED, OutageStatus.CONFIRMED, OutageStatus.ANALYZING, OutageStatus.REPAIRING, OutageStatus.RESTORED];
    const status = randomPick(statuses);
    const isRestored = status === OutageStatus.RESTORED;

    const event: OutageEvent = {
      id: generateId(),
      eventNo: generateEventNo(),
      outageType: idx % 2 === 0 ? OutageType.FAULT : OutageType.PLANNED,
      status,
      cause: idx % 3 === 0 ? OutageCause.EQUIPMENT_FAILURE : idx % 3 === 1 ? OutageCause.LINE_FAULT : OutageCause.EXTERNAL_FORCE,
      causeDescription: idx % 3 === 0 ? '变压器内部故障' : idx % 3 === 1 ? '线路外力破坏' : '施工挖断电缆',
      faultPointDeviceId: device.id,
      faultPointDeviceName: device.name,
      faultPointDeviceCode: device.code,
      lineId: device.lineId,
      lineName: device.lineName,
      detectionTime: detectionTime.format('YYYY-MM-DD HH:mm:ss'),
      confirmTime: detectionTime.add(randomInt(5, 20), 'minute').format('YYYY-MM-DD HH:mm:ss'),
      analysisCompleteTime: detectionTime.add(randomInt(20, 60), 'minute').format('YYYY-MM-DD HH:mm:ss'),
      expectedRestoreTime: detectionTime.add(randomInt(120, 360), 'minute').format('YYYY-MM-DD HH:mm:ss'),
      actualRestoreTime: isRestored ? detectionTime.add(randomInt(150, 300), 'minute').format('YYYY-MM-DD HH:mm:ss') : undefined,
      durationMinutes: isRestored ? calculateDurationMinutes(detectionTime.format('YYYY-MM-DD HH:mm:ss'), detectionTime.add(randomInt(150, 300), 'minute').format('YYYY-MM-DD HH:mm:ss')) : undefined,
      affectedStations,
      affectedAreas,
      affectedDevices,
      totalAffectedUsers: totalAffected,
      restoredUsers: isRestored ? totalAffected : Math.floor(totalAffected * randomBetween(0, 0.5)),
      restoredRate: isRestored ? 100 : randomBetween(0, 50, 1),
      workOrderIds: [workOrders[idx]?.id].filter(Boolean),
      operator: '调度员001',
      createTime: now(),
      updateTime: now()
    };
    outageEvents.push(event);
  });
};

const initApiKeys = () => {
  const dispatchKey: ApiKey = {
    id: generateId(),
    apiKey: 'dispatch-platform-key-001',
    apiSecret: 'dispatch-platform-secret-001',
    callerName: '调度平台',
    callerType: CallerType.DISPATCH_PLATFORM,
    description: '调度平台系统调用密钥',
    permissions: Object.values(ApiPermission),
    rateLimit: 1000,
    isActive: true,
    totalCalls: 0,
    createTime: now(),
    updateTime: now(),
    createdBy: 'admin'
  };
  apiKeys.push(dispatchKey);

  const inspectionKey: ApiKey = {
    id: generateId(),
    apiKey: 'inspection-system-key-001',
    apiSecret: 'inspection-system-secret-001',
    callerName: '巡检系统',
    callerType: CallerType.INSPECTION_SYSTEM,
    description: '巡检系统调用密钥',
    permissions: [
      ApiPermission.STATION_READ,
      ApiPermission.DEVICE_READ,
      ApiPermission.LOAD_READ,
      ApiPermission.LOAD_WRITE,
      ApiPermission.ALARM_READ,
      ApiPermission.ALARM_PUSH,
      ApiPermission.OUTAGE_READ,
      ApiPermission.WORKORDER_READ,
      ApiPermission.WORKORDER_CREATE,
      ApiPermission.WORKORDER_UPDATE,
      ApiPermission.WORKORDER_RESTORE,
      ApiPermission.STATISTICS_READ
    ],
    rateLimit: 500,
    isActive: true,
    totalCalls: 0,
    createTime: now(),
    updateTime: now(),
    createdBy: 'admin'
  };
  apiKeys.push(inspectionKey);

  const adminKey: ApiKey = {
    id: generateId(),
    apiKey: 'admin-master-key-001',
    apiSecret: 'admin-master-secret-001',
    callerName: '超级管理员',
    callerType: CallerType.ADMIN,
    description: '超级管理员密钥，拥有全部权限',
    permissions: Object.values(ApiPermission),
    rateLimit: 10000,
    isActive: true,
    totalCalls: 0,
    createTime: now(),
    updateTime: now(),
    createdBy: 'system'
  };
  apiKeys.push(adminKey);
};

export const initDataStore = () => {
  initLines();
  initStations();
  initDevices();
  initLoadPoints();
  initAlarms();
  initWorkOrders();
  initOutageEvents();
  initApiKeys();
  console.log(`✅ 数据初始化完成: 线路${lines.length}条, 台区${stations.length}个, 设备${devices.length}台, 负荷点${loadPoints.length}条, 告警${alarms.length}条, 工单${workOrders.length}条, 停电事件${outageEvents.length}个`);
};
