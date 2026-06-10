import { Router } from 'express';
import * as alarmController from './controller';
import { requirePermission } from '../../middleware/auth';
import { ApiPermission } from '../../models/auth';

const router = Router();

router.post(
  '/push',
  requirePermission(ApiPermission.ALARM_PUSH),
  alarmController.pushAlarm
);

router.post(
  '/merge',
  requirePermission(ApiPermission.ALARM_MERGE),
  alarmController.mergeAlarms
);

router.get(
  '/list',
  requirePermission(ApiPermission.ALARM_READ),
  alarmController.getAlarmList
);

router.get(
  '/unresolved',
  requirePermission(ApiPermission.ALARM_READ),
  alarmController.getUnresolvedAlarms
);

router.get(
  '/:id',
  requirePermission(ApiPermission.ALARM_READ),
  alarmController.getAlarmById
);

router.put(
  '/:id',
  requirePermission(ApiPermission.ALARM_WRITE),
  alarmController.updateAlarm
);

router.post(
  '/:id/confirm',
  requirePermission(ApiPermission.ALARM_WRITE),
  alarmController.confirmAlarm
);

router.post(
  '/:id/resolve',
  requirePermission(ApiPermission.ALARM_WRITE),
  alarmController.resolveAlarm
);

router.post(
  '/:id/close',
  requirePermission(ApiPermission.ALARM_WRITE),
  alarmController.closeAlarm
);

export default router;
