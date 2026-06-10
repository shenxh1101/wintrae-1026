import { Request, Response, NextFunction } from 'express';
import { serverError, fail, ApiError } from '../utils/response';
import { AuthenticatedRequest, logApiCall } from './auth';

export const errorHandler = (
  err: any,
  req: AuthenticatedRequest,
  res: Response,
  _next: NextFunction
): void => {
  const startTime = (req as any).startTime || Date.now();

  if (err instanceof ApiError) {
    logApiCall(req, res, startTime, err.code, err.message);
    return fail(res, err.code, err.message, err.details);
  }

  if (err.name === 'ValidationError' || err.type === 'entity.parse.failed') {
    logApiCall(req, res, startTime, 400, err.message);
    return fail(res, 400, '请求参数格式错误', err.message);
  }

  console.error('❌ 未处理的错误:', err);
  logApiCall(req, res, startTime, 500, err.message);
  serverError(res, err);
};

export const notFoundHandler = (req: Request, res: Response): void => {
  fail(res, 404, `接口不存在: ${req.method} ${req.originalUrl}`);
};

export const requestLogger = (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
  (req as any).startTime = Date.now();
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} - ${req.callerName || '未认证'}`);
  next();
};

export const responseLogger = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  const startTime = (req as any).startTime || Date.now();
  const originalSend = res.send;
  const originalJson = res.json;

  let responseBody: any;

  res.json = function (body: any) {
    responseBody = body;
    return originalJson.call(this, body);
  };

  res.send = function (body: any) {
    responseBody = body;
    return originalSend.call(this, body);
  };

  res.on('finish', () => {
    const statusCode = res.statusCode;
    const errorMsg = statusCode >= 400 ? (responseBody?.message || '') : undefined;
    logApiCall(req, res, startTime, statusCode, errorMsg);
  });

  next();
};
