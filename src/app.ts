import express, { Request, Response } from 'express';
import cors from 'cors';
import { config } from './config';
import { initDataStore, apiKeys } from './data/store';
import { authenticate } from './middleware/auth';
import { requestLogger, responseLogger, errorHandler, notFoundHandler } from './middleware/error';
import { success } from './utils/response';

import stationRoutes from './modules/station/routes';
import loadRoutes from './modules/load/routes';
import alarmRoutes from './modules/alarm/routes';
import outageRoutes from './modules/outage/routes';
import workOrderRoutes from './modules/workorder/routes';
import statisticsRoutes from './modules/statistics/routes';
import apiKeyRoutes from './modules/apikey/routes';

const app = express();

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'X-API-Secret']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use(requestLogger);
app.use(responseLogger);

app.get('/', (_req: Request, res: Response) => {
  success(res, {
    name: '智慧电网后端服务',
    version: '1.0.0',
    description: '配电运行能力统一接口平台',
    docs: '/api/docs',
    health: '/api/health',
    modules: [
      { name: '台区概览', prefix: '/api/station', status: 'active' },
      { name: '负荷查询', prefix: '/api/load', status: 'active' },
      { name: '告警接收', prefix: '/api/alarm', status: 'active' },
      { name: '停电研判', prefix: '/api/outage', status: 'active' },
      { name: '工单流转', prefix: '/api/workorder', status: 'active' },
      { name: '指标统计', prefix: '/api/statistics', status: 'active' },
      { name: '权限管理', prefix: '/api/apikey', status: 'active' }
    ]
  }, '智慧电网后端服务运行中');
});

app.get('/api/health', (_req: Request, res: Response) => {
  const memoryUsage = process.memoryUsage();
  success(res, {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: {
      heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024) + ' MB',
      heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024) + ' MB',
      rss: Math.round(memoryUsage.rss / 1024 / 1024) + ' MB'
    },
    apiKeys: apiKeys.length,
    environment: process.env.NODE_ENV || 'development'
  }, '服务健康检查通过');
});

app.get('/api/docs', (_req: Request, res: Response) => {
  const apiDoc = {
    title: '智慧电网后端服务 API 文档',
    version: '1.0.0',
    description: '配电运行能力统一接口平台 - 供调度平台和巡检系统统一调用',
    authentication: {
      method: 'API Key Header',
      headers: {
        'X-API-Key': 'API 密钥标识',
        'X-API-Secret': 'API 密钥密码（可选，取决于密钥配置）'
      },
      defaultKeys: [
        { caller: '调度平台', apiKey: 'dispatch-platform-key-001', apiSecret: 'dispatch-platform-secret-001' },
        { caller: '巡检系统', apiKey: 'inspection-system-key-001', apiSecret: 'inspection-system-secret-001' },
        { caller: '超级管理员', apiKey: 'admin-master-key-001', apiSecret: 'admin-master-secret-001' }
      ]
    },
    endpoints: {
      '台区概览模块': [
        { method: 'GET', path: '/api/station/global-overview', description: '全局运行概览' },
        { method: 'GET', path: '/api/station/overview', description: '台区运行概览（可按线路筛选）', params: ['lineId?'] },
        { method: 'GET', path: '/api/station/lines', description: '线路列表', params: ['page?', 'pageSize?', 'status?', 'voltageLevel?', 'keyword?'] },
        { method: 'GET', path: '/api/station/lines/:lineId/devices', description: '按线路查询设备状态', params: ['page?', 'pageSize?', 'status?', 'deviceType?', 'keyword?'] },
        { method: 'GET', path: '/api/station/devices/:id', description: '设备详情查询' },
        { method: 'GET', path: '/api/station/list', description: '台区列表', params: ['page?', 'pageSize?', 'lineId?', 'status?', 'keyword?'] },
        { method: 'GET', path: '/api/station/:id', description: '台区详情查询' }
      ],
      '负荷查询模块': [
        { method: 'POST', path: '/api/load/points', description: '提交实时负荷点', body: ['deviceId*', 'activePower*', 'reactivePower?', 'voltageA?', 'timestamp?'] },
        { method: 'POST', path: '/api/load/points/batch', description: '批量提交负荷点（最多500条）', body: 'LoadPoint[]' },
        { method: 'GET', path: '/api/load/realtime', description: '查询实时负荷', params: ['deviceId? | stationId? | lineId?'] },
        { method: 'GET', path: '/api/load/history-curve', description: '查询历史曲线', params: ['deviceId? | stationId? | lineId?', 'startTime*', 'endTime*', 'interval?', 'dataType?'] },
        { method: 'GET', path: '/api/load/statistics', description: '负荷统计分析', params: ['deviceId? | stationId? | lineId?', 'startDate*', 'endDate*'] },
        { method: 'GET', path: '/api/load/points', description: '负荷点列表查询', params: ['page?', 'pageSize?', 'deviceId?', 'stationId?', 'startTime?', 'endTime?'] }
      ],
      '告警接收模块': [
        { method: 'POST', path: '/api/alarm/push', description: '推送越限告警（自动检测重复）', body: ['deviceId*', 'alarmType*', 'alarmLevel*', 'title*', 'alarmValue?', 'thresholdValue?'] },
        { method: 'POST', path: '/api/alarm/merge', description: '合并重复告警', body: ['primaryAlarmId*', 'mergeAlarmIds*[]', 'mergeReason?', 'operator?'] },
        { method: 'GET', path: '/api/alarm/list', description: '告警列表查询', params: ['page?', 'pageSize?', 'status?', 'level?', 'alarmType?', 'lineId?'] },
        { method: 'GET', path: '/api/alarm/unresolved', description: '未处理告警汇总', params: ['lineId?', 'stationId?'] },
        { method: 'GET', path: '/api/alarm/:id', description: '告警详情查询' },
        { method: 'POST', path: '/api/alarm/:id/confirm', description: '确认告警', body: ['confirmedBy?', 'remark?'] },
        { method: 'POST', path: '/api/alarm/:id/resolve', description: '处理告警', body: ['resolvedBy?', 'remark?', 'workOrderId?'] },
        { method: 'POST', path: '/api/alarm/:id/close', description: '关闭告警', body: ['closedBy?', 'remark?'] },
        { method: 'PUT', path: '/api/alarm/:id', description: '更新告警信息', body: ['title?', 'description?', 'remark?', 'workOrderId?'] }
      ],
      '停电研判模块': [
        { method: 'POST', path: '/api/outage/analyze', description: '生成停电影响范围研判', body: ['faultDeviceId*', 'lineId?', 'detectionTime?', 'outageType?'] },
        { method: 'GET', path: '/api/outage/list', description: '停电事件列表', params: ['page?', 'pageSize?', 'status?', 'outageType?', 'lineId?'] },
        { method: 'GET', path: '/api/outage/active', description: '当前进行中的停电事件', params: ['lineId?'] },
        { method: 'GET', path: '/api/outage/:id', description: '停电事件详情（含影响范围）' },
        { method: 'POST', path: '/api/outage/:id/confirm', description: '确认停电事件', body: ['cause?', 'causeDescription?', 'operator?'] },
        { method: 'POST', path: '/api/outage/:id/restore', description: '完成复电恢复', body: ['restoredUsers?', 'restoreTime?', 'operator?', 'remark?'] },
        { method: 'POST', path: '/api/outage/:id/workorders', description: '关联抢修工单', body: ['workOrderId*'] },
        { method: 'PUT', path: '/api/outage/:id', description: '更新停电事件状态', body: ['status?', 'cause?', 'causeDescription?'] },
        { method: 'POST', path: '/api/outage/:id/close', description: '关闭停电事件', body: ['closedBy?', 'remark?'] }
      ],
      '工单流转模块': [
        { method: 'POST', path: '/api/workorder/create', description: '创建抢修工单', body: ['type*', 'title*', 'source*', 'creator*', 'deviceId?', 'alarmId?', 'outageId?'] },
        { method: 'GET', path: '/api/workorder/list', description: '工单列表查询', params: ['page?', 'pageSize?', 'status?', 'type?', 'priority?', 'lineId?', 'stationId?'] },
        { method: 'GET', path: '/api/workorder/my', description: '我的工单', params: ['assignee? | assignTeam?', 'status?'] },
        { method: 'GET', path: '/api/workorder/:id', description: '工单详情（含进度历史）' },
        { method: 'POST', path: '/api/workorder/:id/dispatch', description: '派发工单', body: ['assignee? | assignTeam?', 'dispatcher?'] },
        { method: 'POST', path: '/api/workorder/:id/accept', description: '接单', body: ['operator?', 'operatorName?'] },
        { method: 'POST', path: '/api/workorder/:id/arrive', description: '标记到场', body: ['operator?', 'location?'] },
        { method: 'POST', path: '/api/workorder/progress', description: '更新处理进度', body: ['workOrderId*', 'status*', 'description*', 'operator*', 'faultCause?', 'repairMethod?'] },
        { method: 'POST', path: '/api/workorder/restore', description: '回传复电结果', body: ['workOrderId*', 'restoreTime*', 'restoredUsers*', 'totalAffectedUsers*', 'restoreSuccess*', 'operator*'] },
        { method: 'POST', path: '/api/workorder/:id/complete', description: '验收完成工单', body: ['acceptanceResult?', 'acceptanceRemark?', 'acceptanceBy?'] },
        { method: 'POST', path: '/api/workorder/:id/cancel', description: '取消工单', body: ['reason*', 'operator?'] }
      ],
      '指标统计模块': [
        { method: 'GET', path: '/api/statistics/overview', description: '综合统计概览', params: ['lineId?'] },
        { method: 'GET', path: '/api/statistics/reliability', description: '计算供电可靠性指标', params: ['period?', 'periodType?', 'lineId?'] },
        { method: 'GET', path: '/api/statistics/daily-report', description: '输出日报数据', params: ['date?', 'lineId?'] },
        { method: 'GET', path: '/api/statistics/alarms', description: '告警统计分析', params: ['startDate?', 'endDate?', 'lineId?', 'stationId?'] },
        { method: 'GET', path: '/api/statistics/workorders', description: '工单统计分析', params: ['startDate?', 'endDate?', 'lineId?', 'assignee?'] },
        { method: 'GET', path: '/api/statistics/api-calls', description: 'API调用统计', params: ['startDate?', 'endDate?', 'apiKeyId?'] }
      ],
      '权限管理模块': [
        { method: 'GET', path: '/api/apikey/permissions', description: '获取所有权限定义' },
        { method: 'GET', path: '/api/apikey/caller-types', description: '获取调用方类型列表' },
        { method: 'GET', path: '/api/apikey/list', description: 'API密钥列表', params: ['page?', 'pageSize?', 'callerType?', 'isActive?'] },
        { method: 'POST', path: '/api/apikey/create', description: '创建新的API密钥', body: ['callerName*', 'callerType*', 'permissions*[]', 'description?', 'rateLimit?'] },
        { method: 'GET', path: '/api/apikey/:id', description: '查询API密钥详情' },
        { method: 'PUT', path: '/api/apikey/:id', description: '更新API密钥配置', body: ['callerName?', 'permissions?[]', 'rateLimit?', 'isActive?'] },
        { method: 'POST', path: '/api/apikey/:id/toggle', description: '启用/停用API密钥' },
        { method: 'POST', path: '/api/apikey/:id/regenerate', description: '重置API密钥密码' },
        { method: 'DELETE', path: '/api/apikey/:id', description: '删除API密钥' }
      ]
    },
    commonResponse: {
      success: { code: 200, message: '操作成功', data: '业务数据对象', timestamp: 'ISO时间戳' },
      created: { code: 201, message: '创建成功' },
      error: { code: '4xx/5xx', message: '错误描述', details: '详细错误信息' }
    }
  };
  success(res, apiDoc, 'API文档查询成功');
});

app.use('/api/station', authenticate, stationRoutes);
app.use('/api/load', authenticate, loadRoutes);
app.use('/api/alarm', authenticate, alarmRoutes);
app.use('/api/outage', authenticate, outageRoutes);
app.use('/api/workorder', authenticate, workOrderRoutes);
app.use('/api/statistics', authenticate, statisticsRoutes);
app.use('/api/apikey', authenticate, apiKeyRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

const startServer = () => {
  console.log('\n🚀 正在启动智慧电网后端服务...\n');

  initDataStore();

  console.log('\n📡 正在启动 HTTP 服务...\n');

  app.listen(config.server.port, config.server.host, () => {
    console.log('========================================');
    console.log('  智慧电网后端服务启动成功!');
    console.log('========================================');
    console.log(`  服务地址: http://${config.server.host === '0.0.0.0' ? 'localhost' : config.server.host}:${config.server.port}`);
    console.log(`  健康检查: http://localhost:${config.server.port}/api/health`);
    console.log(`  API 文档: http://localhost:${config.server.port}/api/docs`);
    console.log('----------------------------------------');
    console.log('  默认 API Key 信息:');
    apiKeys.forEach(k => {
      console.log(`  · ${k.callerName}: Key=${k.apiKey}`);
      if (k.apiSecret) console.log(`             Secret=${k.apiSecret}`);
    });
    console.log('========================================\n');
  });
};

startServer();

export default app;
