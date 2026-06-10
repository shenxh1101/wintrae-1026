import { Router } from 'express';
import * as statisticsController from './controller';
import { requirePermission } from '../../middleware/auth';
import { ApiPermission } from '../../models/auth';

const router = Router();

router.get(
  '/overview',
  requirePermission(ApiPermission.STATISTICS_READ),
  statisticsController.getOverviewStatistics
);

router.get(
  '/reliability',
  requirePermission(ApiPermission.STATISTICS_READ),
  statisticsController.calculateReliability
);

router.get(
  '/daily-report',
  requirePermission(ApiPermission.STATISTICS_READ),
  statisticsController.getDailyReport
);

router.get(
  '/alarms',
  requirePermission(ApiPermission.STATISTICS_READ, ApiPermission.ALARM_READ),
  statisticsController.getAlarmStatistics
);

router.get(
  '/workorders',
  requirePermission(ApiPermission.STATISTICS_READ, ApiPermission.WORKORDER_READ),
  statisticsController.getWorkOrderStatistics
);

router.get(
  '/api-calls',
  requirePermission(ApiPermission.API_MANAGE),
  statisticsController.getApiCallStatistics
);

export default router;
