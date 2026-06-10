import { Router } from 'express';
import * as apiKeyController from './controller';
import { requirePermission } from '../../middleware/auth';
import { ApiPermission } from '../../models/auth';

const router = Router();

router.get(
  '/permissions',
  requirePermission(ApiPermission.API_MANAGE),
  apiKeyController.getPermissionList
);

router.get(
  '/caller-types',
  requirePermission(ApiPermission.API_MANAGE),
  apiKeyController.getCallerTypeList
);

router.get(
  '/list',
  requirePermission(ApiPermission.API_MANAGE),
  apiKeyController.getApiKeyList
);

router.get(
  '/:id',
  requirePermission(ApiPermission.API_MANAGE),
  apiKeyController.getApiKeyById
);

router.post(
  '/create',
  requirePermission(ApiPermission.API_MANAGE),
  apiKeyController.createApiKey
);

router.put(
  '/:id',
  requirePermission(ApiPermission.API_MANAGE),
  apiKeyController.updateApiKey
);

router.post(
  '/:id/toggle',
  requirePermission(ApiPermission.API_MANAGE),
  apiKeyController.toggleApiKeyStatus
);

router.post(
  '/:id/regenerate',
  requirePermission(ApiPermission.API_MANAGE),
  apiKeyController.regenerateApiSecret
);

router.delete(
  '/:id',
  requirePermission(ApiPermission.API_MANAGE),
  apiKeyController.deleteApiKey
);

export default router;
