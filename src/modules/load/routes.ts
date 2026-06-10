import { Router } from 'express';
import * as loadController from './controller';
import { requirePermission } from '../../middleware/auth';
import { ApiPermission } from '../../models/auth';

const router = Router();

router.post(
  '/points',
  requirePermission(ApiPermission.LOAD_WRITE),
  loadController.submitLoadPoint
);

router.post(
  '/points/batch',
  requirePermission(ApiPermission.LOAD_WRITE),
  loadController.submitLoadPointsBatch
);

router.get(
  '/realtime',
  requirePermission(ApiPermission.LOAD_READ),
  loadController.getRealtimeLoad
);

router.get(
  '/history-curve',
  requirePermission(ApiPermission.LOAD_READ),
  loadController.getHistoryCurve
);

router.get(
  '/statistics',
  requirePermission(ApiPermission.LOAD_READ),
  loadController.getLoadStatistics
);

router.get(
  '/points',
  requirePermission(ApiPermission.LOAD_READ),
  loadController.getLoadPointList
);

export default router;
