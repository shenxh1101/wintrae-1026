import { v4 as uuidv4 } from 'uuid';
import dayjs from 'dayjs';

export const generateId = (): string => uuidv4();

export const now = (): string => dayjs().format('YYYY-MM-DD HH:mm:ss');

export const formatDate = (date: Date | string, format = 'YYYY-MM-DD HH:mm:ss'): string => {
  return dayjs(date).format(format);
};

export const formatDateOnly = (date: Date | string = new Date()): string => {
  return dayjs(date).format('YYYY-MM-DD');
};

export const parseDate = (dateStr: string): Date => {
  return dayjs(dateStr).toDate();
};

export const isBetween = (time: string, start: string, end: string): boolean => {
  const t = dayjs(time);
  return t.isAfter(dayjs(start)) && t.isBefore(dayjs(end));
};

export const randomBetween = (min: number, max: number, decimals = 2): number => {
  const value = Math.random() * (max - min) + min;
  return Number(value.toFixed(decimals));
};

export const randomInt = (min: number, max: number): number => {
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

export const randomPick = <T>(arr: T[]): T => {
  return arr[Math.floor(Math.random() * arr.length)];
};

export const generateOrderNo = (prefix: string): string => {
  const timestamp = dayjs().format('YYYYMMDDHHmmss');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `${prefix}${timestamp}${random}`;
};

export const generateAlarmNo = (): string => generateOrderNo('ALM');
export const generateWorkOrderNo = (): string => generateOrderNo('WO');
export const generateEventNo = (): string => generateOrderNo('OUT');

export const calculateDurationMinutes = (start: string, end: string): number => {
  return Math.round(dayjs(end).diff(dayjs(start), 'minute'));
};

export const truncate = (str: string, maxLen: number): string => {
  if (str.length <= maxLen) return str;
  return str.substring(0, maxLen - 3) + '...';
};

export const deepClone = <T>(obj: T): T => JSON.parse(JSON.stringify(obj));

export const groupBy = <T, K extends keyof any>(items: T[], key: (item: T) => K): Record<string, T[]> => {
  return items.reduce((result, item) => {
    const k = String(key(item));
    if (!result[k]) result[k] = [];
    result[k].push(item);
    return result;
  }, {} as Record<string, T[]>);
};

export const sum = (items: number[]): number => items.reduce((a, b) => a + b, 0);

export const avg = (items: number[]): number => {
  if (items.length === 0) return 0;
  return sum(items) / items.length;
};

export const max = (items: number[]): number => {
  if (items.length === 0) return 0;
  return Math.max(...items);
};

export const min = (items: number[]): number => {
  if (items.length === 0) return 0;
  return Math.min(...items);
};

export const percentage = (part: number, total: number, decimals = 2): number => {
  if (total === 0) return 0;
  return Number(((part / total) * 100).toFixed(decimals));
};
