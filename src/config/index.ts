export const config = {
  server: {
    port: parseInt(process.env.PORT || '3000'),
    host: process.env.HOST || '0.0.0.0'
  },
  auth: {
    apiKeyHeader: 'X-API-Key',
    apiSecretHeader: 'X-API-Secret',
    requireAuth: true
  },
  rateLimit: {
    defaultLimit: 100,
    windowMinutes: 1
  },
  pagination: {
    defaultPageSize: 20,
    maxPageSize: 100
  },
  load: {
    defaultInterval: '15min' as const,
    historyDays: 7
  },
  alarm: {
    mergeWindowMinutes: 30,
    autoCloseHours: 24
  },
  workOrder: {
    autoCompleteHours: 48
  }
};

export type AppConfig = typeof config;
