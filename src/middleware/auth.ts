import { Request, Response, NextFunction } from 'express';
import { config } from '../config';
import { apiKeys } from '../data/store';
import { ApiPermission, ApiCallLog } from '../models/auth';
import { forbidden, unauthorized, ApiError } from '../utils/response';
import { generateId, now } from '../utils';

export interface AuthenticatedRequest extends Request {
  apiKeyId?: string;
  callerName?: string;
  callerType?: string;
  permissions?: ApiPermission[];
}

const callLogs: ApiCallLog[] = [];

export const authenticate = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  try {
    const apiKey = req.header(config.auth.apiKeyHeader);
    const apiSecret = req.header(config.auth.apiSecretHeader);

    if (!config.auth.requireAuth) {
      req.apiKeyId = 'bypass';
      req.callerName = 'bypass';
      req.permissions = Object.values(ApiPermission);
      return next();
    }

    if (!apiKey) {
      return unauthorized(res, '缺少 API Key');
    }

    const keyRecord = apiKeys.find(k => k.apiKey === apiKey && k.isActive);

    if (!keyRecord) {
      return unauthorized(res, 'API Key 无效或已停用');
    }

    if (keyRecord.apiSecret && keyRecord.apiSecret !== apiSecret) {
      return unauthorized(res, 'API Secret 不匹配');
    }

    if (keyRecord.expireTime && new Date(keyRecord.expireTime) < new Date()) {
      return unauthorized(res, 'API Key 已过期');
    }

    req.apiKeyId = keyRecord.id;
    req.callerName = keyRecord.callerName;
    req.callerType = keyRecord.callerType;
    req.permissions = keyRecord.permissions;

    keyRecord.lastAccessTime = now();
    keyRecord.totalCalls++;

    next();
  } catch (error) {
    next(error);
  }
};

export const requirePermission = (...requiredPermissions: ApiPermission[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    try {
      const userPermissions = req.permissions || [];

      const hasAllPermissions = requiredPermissions.every(p => userPermissions.includes(p));

      if (!hasAllPermissions) {
        const missing = requiredPermissions.filter(p => !userPermissions.includes(p));
        return forbidden(res, `缺少权限: ${missing.join(', ')}`);
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

export const logApiCall = (
  req: AuthenticatedRequest,
  res: Response,
  startTime: number,
  statusCode: number,
  errorMessage?: string
): void => {
  try {
    const log: ApiCallLog = {
      id: generateId(),
      apiKeyId: req.apiKeyId || 'unknown',
      callerName: req.callerName || 'unknown',
      endpoint: req.originalUrl,
      method: req.method,
      statusCode,
      responseTime: Date.now() - startTime,
      ip: req.ip || req.socket.remoteAddress,
      userAgent: req.header('User-Agent'),
      requestParams: JSON.stringify({
        query: req.query,
        body: req.body,
        params: req.params
      }).substring(0, 2000),
      errorMessage,
      timestamp: now()
    };
    callLogs.push(log);
    if (callLogs.length > 10000) {
      callLogs.shift();
    }
  } catch (e) {
  }
};

export const getCallLogs = (): ApiCallLog[] => callLogs;

export const hasPermission = (
  userPermissions: ApiPermission[] = [],
  required: ApiPermission | ApiPermission[]
): boolean => {
  if (Array.isArray(required)) {
    return required.every(p => userPermissions.includes(p));
  }
  return userPermissions.includes(required);
};
