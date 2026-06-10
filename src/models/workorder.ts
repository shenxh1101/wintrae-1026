export enum WorkOrderType {
  EMERGENCY_REPAIR = 'emergency_repair',
  FAULT_REPAIR = 'fault_repair',
  ROUTINE_MAINTENANCE = 'routine_maintenance',
  PATROL_INSPECTION = 'patrol_inspection',
  ALARM_PROCESSING = 'alarm_processing',
  OUTAGE_REPAIR = 'outage_repair'
}

export enum WorkOrderStatus {
  CREATED = 'created',
  DISPATCHED = 'dispatched',
  ACCEPTED = 'accepted',
  ARRIVED = 'arrived',
  PROCESSING = 'processing',
  REPAIR_COMPLETED = 'repair_completed',
  POWER_RESTORED = 'power_restored',
  ACCEPTANCE = 'acceptance',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

export enum Priority {
  EXTREME_URGENCY = 'extreme_urgency',
  URGENT = 'urgent',
  NORMAL = 'normal',
  LOW = 'low'
}

export interface ProgressRecord {
  id: string;
  workOrderId: string;
  status: WorkOrderStatus;
  description: string;
  operator: string;
  operatorName?: string;
  timestamp: string;
  location?: string;
  photos?: string[];
  remark?: string;
}

export interface WorkOrder {
  id: string;
  orderNo: string;
  type: WorkOrderType;
  status: WorkOrderStatus;
  priority: Priority;
  title: string;
  description?: string;
  source: string;
  sourceId?: string;
  deviceId?: string;
  deviceName?: string;
  deviceCode?: string;
  deviceType?: string;
  lineId?: string;
  lineName?: string;
  stationId?: string;
  stationName?: string;
  alarmId?: string;
  outageId?: string;
  creator: string;
  creatorName?: string;
  createTime: string;
  dispatcher?: string;
  dispatcherName?: string;
  dispatchTime?: string;
  assignee?: string;
  assigneeName?: string;
  assignTeam?: string;
  acceptTime?: string;
  arriveTime?: string;
  expectedCompleteTime?: string;
  actualCompleteTime?: string;
  restoreTime?: string;
  location?: string;
  longitude?: number;
  latitude?: number;
  faultCause?: string;
  repairMethod?: string;
  materialsUsed?: string[];
  personHours?: number;
  affectedUsers?: number;
  restoredUsers?: number;
  progressHistory: ProgressRecord[];
  acceptanceResult?: string;
  acceptanceRemark?: string;
  acceptanceBy?: string;
  acceptanceTime?: string;
  closeTime?: string;
  closeBy?: string;
  remark?: string;
  updateTime: string;
}

export interface CreateWorkOrderRequest {
  type: WorkOrderType;
  priority?: Priority;
  title: string;
  description?: string;
  source: string;
  sourceId?: string;
  deviceId?: string;
  lineId?: string;
  stationId?: string;
  alarmId?: string;
  outageId?: string;
  creator: string;
  creatorName?: string;
  assignee?: string;
  assignTeam?: string;
  location?: string;
  expectedCompleteTime?: string;
}

export interface UpdateProgressRequest {
  workOrderId: string;
  status: WorkOrderStatus;
  description: string;
  operator: string;
  operatorName?: string;
  location?: string;
  photos?: string[];
  remark?: string;
  faultCause?: string;
  repairMethod?: string;
  materialsUsed?: string[];
  personHours?: number;
}

export interface RestoreResultRequest {
  workOrderId: string;
  restoreTime: string;
  restoredUsers: number;
  totalAffectedUsers: number;
  restoreSuccess: boolean;
  description?: string;
  operator: string;
  operatorName?: string;
  photos?: string[];
}
