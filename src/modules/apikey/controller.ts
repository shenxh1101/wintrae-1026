import { Response } from 'express';
import { apiKeys } from '../../data/store';
import { ApiKey, ApiPermission, CallerType } from '../../models/auth';
import { success, notFound, parsePagination, buildPagination, ApiError } from '../../utils/response';
import { generateId, now } from '../../utils';
import { AuthenticatedRequest, getCallLogs } from '../../middleware/auth';
import dayjs from 'dayjs';
import { v4 as uuidv4 } from 'uuid';

export const getApiKeyList = (req: AuthenticatedRequest, res: Response): void => {
  const { page, pageSize } = parsePagination(req.query);
  const callerType = req.query.callerType as string | undefined;
  const isActive = req.query.isActive as string | undefined;
  const keyword = req.query.keyword as string | undefined;

  let filtered = apiKeys;

  if (callerType) filtered = filtered.filter(k => k.callerType === callerType);
  if (isActive !== undefined) filtered = filtered.filter(k => k.isActive === (isActive === 'true'));
  if (keyword) {
    const kw = keyword.toLowerCase();
    filtered = filtered.filter(k =>
      k.callerName.toLowerCase().includes(kw) ||
      k.apiKey.toLowerCase().includes(kw) ||
      (k.description && k.description.toLowerCase().includes(kw))
    );
  }

  filtered = filtered.sort((a, b) => new Date(b.createTime).getTime() - new Date(a.createTime).getTime());

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const paginated = filtered.slice(start, start + pageSize).map(k => ({
    ...k,
    apiSecret: undefined
  }));

  const pagination = buildPagination(page, pageSize, total);
  success(res, paginated, 'API密钥列表查询成功', pagination);
};

export const getApiKeyById = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const key = apiKeys.find(k => k.id === id);

  if (!key) {
    return notFound(res, `API密钥 ${id} 不存在`);
  }

  const { apiSecret, ...keyWithoutSecret } = key;

  success(res, keyWithoutSecret, 'API密钥详情查询成功');
};

export const createApiKey = (req: AuthenticatedRequest, res: Response): void => {
  const body = req.body as Partial<ApiKey>;

  if (!body.callerName) throw new ApiError(400, '缺少必填参数: callerName');
  if (!body.callerType) throw new ApiError(400, '缺少必填参数: callerType');
  if (!body.permissions || !Array.isArray(body.permissions) || body.permissions.length === 0) {
    throw new ApiError(400, '缺少必填参数: permissions (非空数组)');
  }

  const newApiKey = uuidv4();
  const newApiSecret = uuidv4().replace(/-/g, '');

  const key: ApiKey = {
    id: generateId(),
    apiKey: newApiKey,
    apiSecret: newApiSecret,
    callerName: body.callerName,
    callerType: body.callerType as CallerType,
    description: body.description,
    permissions: body.permissions,
    rateLimit: body.rateLimit || 100,
    isActive: true,
    expireTime: body.expireTime,
    totalCalls: 0,
    createTime: now(),
    updateTime: now(),
    createdBy: req.callerName || 'system'
  };

  apiKeys.push(key);

  success(res, {
    ...key,
    apiSecret: newApiSecret
  }, 'API密钥创建成功，请妥善保存密钥信息');
};

export const updateApiKey = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;
  const body = req.body;

  const key = apiKeys.find(k => k.id === id);
  if (!key) {
    return notFound(res, `API密钥 ${id} 不存在`);
  }

  const editableFields = [
    'callerName', 'description', 'permissions', 'rateLimit', 'isActive', 'expireTime'
  ];

  editableFields.forEach(field => {
    if (body[field] !== undefined) {
      (key as any)[field] = body[field];
    }
  });

  key.updateTime = now();

  const { apiSecret, ...keyWithoutSecret } = key;

  success(res, keyWithoutSecret, 'API密钥更新成功');
};

export const toggleApiKeyStatus = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;

  const key = apiKeys.find(k => k.id === id);
  if (!key) {
    return notFound(res, `API密钥 ${id} 不存在`);
  }

  key.isActive = !key.isActive;
  key.updateTime = now();

  const { apiSecret, ...keyWithoutSecret } = key;

  success(res, keyWithoutSecret, `API密钥已${key.isActive ? '启用' : '停用'}`);
};

export const regenerateApiSecret = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;

  const key = apiKeys.find(k => k.id === id);
  if (!key) {
    return notFound(res, `API密钥 ${id} 不存在`);
  }

  const newApiSecret = uuidv4().replace(/-/g, '');
  key.apiSecret = newApiSecret;
  key.updateTime = now();

  success(res, {
    id: key.id,
    apiKey: key.apiKey,
    apiSecret: newApiSecret,
    callerName: key.callerName
  }, 'API密钥重置成功，请妥善保存新的密钥信息');
};

export const deleteApiKey = (req: AuthenticatedRequest, res: Response): void => {
  const { id } = req.params;

  const idx = apiKeys.findIndex(k => k.id === id);
  if (idx === -1) {
    return notFound(res, `API密钥 ${id} 不存在`);
  }

  const key = apiKeys[idx];
  if (key.callerType === CallerType.ADMIN) {
    throw new ApiError(400, '不能删除管理员类型的API密钥');
  }

  apiKeys.splice(idx, 1);

  success(res, { id }, 'API密钥删除成功');
};

export const getPermissionList = (req: AuthenticatedRequest, res: Response): void => {
  const grouped: Record<string, ApiPermission[]> = {};

  Object.values(ApiPermission).forEach(perm => {
    const category = perm.split(':')[0];
    if (!grouped[category]) grouped[category] = [];
    grouped[category].push(perm);
  });

  const categoryNames: Record<string, string> = {
    station: '台区管理',
    load: '负荷数据',
    alarm: '告警管理',
    outage: '停电研判',
    workorder: '工单管理',
    statistics: '统计指标',
    device: '设备管理',
    api: 'API管理'
  };

  const result = Object.entries(grouped).map(([category, perms]) => ({
    category,
    categoryName: categoryNames[category] || category,
    permissions: perms.map(p => ({
      code: p,
      name: getPermissionName(p),
      description: getPermissionDescription(p)
    }))
  }));

  success(res, result, '权限列表查询成功');
};

const getPermissionName = (perm: ApiPermission): string => {
  const map: Record<ApiPermission, string> = {
    [ApiPermission.STATION_READ]: '查看台区信息',
    [ApiPermission.STATION_WRITE]: '管理台区信息',
    [ApiPermission.LOAD_READ]: '查询负荷数据',
    [ApiPermission.LOAD_WRITE]: '提交负荷数据',
    [ApiPermission.ALARM_READ]: '查看告警信息',
    [ApiPermission.ALARM_WRITE]: '处理告警信息',
    [ApiPermission.ALARM_PUSH]: '推送告警信息',
    [ApiPermission.ALARM_MERGE]: '合并告警信息',
    [ApiPermission.OUTAGE_READ]: '查看停电事件',
    [ApiPermission.OUTAGE_WRITE]: '更新停电事件',
    [ApiPermission.OUTAGE_ANALYZE]: '执行停电研判',
    [ApiPermission.WORKORDER_READ]: '查看工单信息',
    [ApiPermission.WORKORDER_WRITE]: '管理工单信息',
    [ApiPermission.WORKORDER_CREATE]: '创建工单',
    [ApiPermission.WORKORDER_UPDATE]: '更新工单进度',
    [ApiPermission.WORKORDER_RESTORE]: '回传复电结果',
    [ApiPermission.STATISTICS_READ]: '查看统计指标',
    [ApiPermission.DEVICE_READ]: '查看设备信息',
    [ApiPermission.API_MANAGE]: '管理API密钥'
  };
  return map[perm] || perm;
};

const getPermissionDescription = (perm: ApiPermission): string => {
  const map: Record<ApiPermission, string> = {
    [ApiPermission.STATION_READ]: '允许查询台区、线路、设备的基础信息和运行状态',
    [ApiPermission.STATION_WRITE]: '允许新增、修改、删除台区相关配置信息',
    [ApiPermission.LOAD_READ]: '允许查询实时负荷、历史曲线和负荷统计数据',
    [ApiPermission.LOAD_WRITE]: '允许提交实时负荷数据点',
    [ApiPermission.ALARM_READ]: '允许查询告警列表和告警详情',
    [ApiPermission.ALARM_WRITE]: '允许确认、处理、关闭告警',
    [ApiPermission.ALARM_PUSH]: '允许向上游系统推送告警信息',
    [ApiPermission.ALARM_MERGE]: '允许将重复或关联的告警进行合并处理',
    [ApiPermission.OUTAGE_READ]: '允许查询停电事件列表和详情',
    [ApiPermission.OUTAGE_WRITE]: '允许更新停电事件的状态和信息',
    [ApiPermission.OUTAGE_ANALYZE]: '允许执行停电影响范围研判分析',
    [ApiPermission.WORKORDER_READ]: '允许查询工单列表和详情',
    [ApiPermission.WORKORDER_WRITE]: '允许派发、完成、取消工单',
    [ApiPermission.WORKORDER_CREATE]: '允许创建新的抢修/运维工单',
    [ApiPermission.WORKORDER_UPDATE]: '允许更新工单的处理进度',
    [ApiPermission.WORKORDER_RESTORE]: '允许回传复电结果和恢复信息',
    [ApiPermission.STATISTICS_READ]: '允许查询可靠性、日报、统计分析等指标',
    [ApiPermission.DEVICE_READ]: '允许查询设备台账信息',
    [ApiPermission.API_MANAGE]: '允许创建、修改、删除API密钥和配置调用权限'
  };
  return map[perm] || '';
};

export const getCallerTypeList = (_req: AuthenticatedRequest, res: Response): void => {
  const types = [
    { code: CallerType.DISPATCH_PLATFORM, name: '调度平台', description: '电网调度中心内部使用的调度管理平台' },
    { code: CallerType.INSPECTION_SYSTEM, name: '巡检系统', description: '现场运维巡检人员使用的移动/PC巡检系统' },
    { code: CallerType.THIRD_PARTY, name: '第三方系统', description: '经过授权的外部业务对接系统' },
    { code: CallerType.ADMIN, name: '超级管理员', description: '平台运维管理专用，拥有全部权限' }
  ];
  success(res, types, '调用方类型列表查询成功');
};
