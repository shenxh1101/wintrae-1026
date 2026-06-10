import { Router } from 'express';
import * as outageController from './controller';
import { requirePermission } from '../../middleware/auth';
import { ApiPermission } from '../../models/auth';

const router = Router();

router.post(
  '/analyze',
  requirePermission(ApiPermission.OUTAGE_ANALYZE),
  outageController.analyzeOutage
);

router.get(
  '/list',
  requirePermission(ApiPermission.OUTAGE_READ),
  outageController.getOutageList
);

router.get(
  '/active',
  requirePermission(ApiPermission.OUTAGE_READ),
  outageController.getActiveOutages
);

router.get(
  '/:id',
  requirePermission(ApiPermission.OUTAGE_READ),
  outageController.getOutageById
);

router.put(
  '/:id',
  requirePermission(ApiPermission.OUTAGE_WRITE),
  outageController.updateOutageStatus
);

router.post(
  '/:id/confirm',
  requirePermission(ApiPermission.OUTAGE_WRITE),
  outageController.confirmOutage
);

router.post(
  '/:id/restore',
  requirePermission(ApiPermission.OUTAGE_WRITE),
  outageController.completeRestore
);

router.post(
  '/:id/workorders',
  requirePermission(ApiPermission.OUTAGE_WRITE),
  outageController.addWorkOrderToOutage
);

router.post(
  '/:id/close',
  requirePermission(ApiPermission.OUTAGE_WRITE),
  outageController.closeOutage
);

export default router;
