import { Router } from 'express';
import * as workOrderController from './controller';
import { requirePermission } from '../../middleware/auth';
import { ApiPermission } from '../../models/auth';

const router = Router();

router.post(
  '/create',
  requirePermission(ApiPermission.WORKORDER_CREATE),
  workOrderController.createWorkOrder
);

router.get(
  '/list',
  requirePermission(ApiPermission.WORKORDER_READ),
  workOrderController.getWorkOrderList
);

router.get(
  '/my',
  requirePermission(ApiPermission.WORKORDER_READ),
  workOrderController.getMyWorkOrders
);

router.get(
  '/:id',
  requirePermission(ApiPermission.WORKORDER_READ),
  workOrderController.getWorkOrderById
);

router.post(
  '/:id/dispatch',
  requirePermission(ApiPermission.WORKORDER_UPDATE),
  workOrderController.dispatchWorkOrder
);

router.post(
  '/:id/accept',
  requirePermission(ApiPermission.WORKORDER_UPDATE),
  workOrderController.acceptWorkOrder
);

router.post(
  '/:id/arrive',
  requirePermission(ApiPermission.WORKORDER_UPDATE),
  workOrderController.arriveAtSite
);

router.post(
  '/progress',
  requirePermission(ApiPermission.WORKORDER_UPDATE),
  workOrderController.updateProgress
);

router.post(
  '/restore',
  requirePermission(ApiPermission.WORKORDER_RESTORE),
  workOrderController.submitRestoreResult
);

router.post(
  '/:id/complete',
  requirePermission(ApiPermission.WORKORDER_UPDATE),
  workOrderController.completeWorkOrder
);

router.post(
  '/:id/cancel',
  requirePermission(ApiPermission.WORKORDER_UPDATE),
  workOrderController.cancelWorkOrder
);

export default router;
