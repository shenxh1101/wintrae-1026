import { Router } from 'express';
import * as stationController from './controller';
import { requirePermission } from '../../middleware/auth';
import { ApiPermission } from '../../models/auth';

const router = Router();

router.get(
  '/overview',
  requirePermission(ApiPermission.STATION_READ),
  stationController.getStationOverview
);

router.get(
  '/global-overview',
  requirePermission(ApiPermission.STATION_READ),
  stationController.getLineOverview
);

router.get(
  '/lines',
  requirePermission(ApiPermission.STATION_READ),
  stationController.getLineList
);

router.get(
  '/lines/:lineId/devices',
  requirePermission(ApiPermission.STATION_READ, ApiPermission.DEVICE_READ),
  stationController.getDevicesByLine
);

router.get(
  '/devices/:id',
  requirePermission(ApiPermission.DEVICE_READ),
  stationController.getDeviceById
);

router.get(
  '/list',
  requirePermission(ApiPermission.STATION_READ),
  stationController.getStationList
);

router.get(
  '/:id',
  requirePermission(ApiPermission.STATION_READ),
  stationController.getStationById
);

export default router;
