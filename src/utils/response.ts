import { Response } from 'express';

export interface ApiResponse<T = any> {
  code: number;
  message: string;
  data?: T;
  timestamp: string;
  requestId?: string;
  pagination?: PaginationInfo;
  details?: any;
}

export interface PaginationInfo {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export class ApiError extends Error {
  public code: number;
  public details?: any;

  constructor(code: number, message: string, details?: any) {
    super(message);
    this.code = code;
    this.details = details;
    this.name = 'ApiError';
  }
}

export const success = <T>(
  res: Response,
  data?: T,
  message = '操作成功',
  pagination?: PaginationInfo
): void => {
  const response: ApiResponse<T> = {
    code: 200,
    message,
    data,
    timestamp: new Date().toISOString(),
    pagination
  };
  res.status(200).json(response);
};

export const created = <T>(
  res: Response,
  data?: T,
  message = '创建成功'
): void => {
  const response: ApiResponse<T> = {
    code: 201,
    message,
    data,
    timestamp: new Date().toISOString()
  };
  res.status(201).json(response);
};

export const fail = (
  res: Response,
  code = 400,
  message = '请求失败',
  details?: any
): void => {
  const response: ApiResponse = {
    code,
    message,
    details,
    timestamp: new Date().toISOString()
  };
  res.status(code).json(response);
};

export const notFound = (res: Response, message = '资源不存在'): void => {
  fail(res, 404, message);
};

export const unauthorized = (res: Response, message = '未授权访问'): void => {
  fail(res, 401, message);
};

export const forbidden = (res: Response, message = '权限不足'): void => {
  fail(res, 403, message);
};

export const serverError = (res: Response, error?: Error): void => {
  fail(res, 500, '服务器内部错误', error?.message);
};

export const buildPagination = (
  page: number,
  pageSize: number,
  total: number
): PaginationInfo => {
  return {
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize)
  };
};

export const parsePagination = (query: any): { page: number; pageSize: number } => {
  const page = parseInt(query.page as string) || 1;
  const pageSize = parseInt(query.pageSize as string) || 20;
  return {
    page: Math.max(1, page),
    pageSize: Math.min(100, Math.max(1, pageSize))
  };
};
