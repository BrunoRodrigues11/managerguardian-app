
export enum VendorType {
  PRINTER = 'Impressoras',
  IT = 'TI Geral',
  HARDWARE = 'Hardware',
  GENERAL = 'Geral'
}

export type ModuleId = 'dashboard' | 'companies' | 'technicians' | 'types' | 'visits' | 'maintenance' | 'reports' | 'analysis' | 'financial' | 'approvals' | 'costCategories' | 'auditory' | 'users' | 'profiles' | 'units';

export type SpecialPermission = 'delete_records' | 'approve_costs' | 'audit_records' | 'export_data';

export interface Profile {
  id: string;
  name: string;
  description: string;
  active: boolean;
  permissions: Record<ModuleId, boolean>;
  specialPermissions: Record<SpecialPermission, boolean>;
}

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string;
  profileIds: string[]; // Agora suporta múltiplos perfis
  role: 'admin' | 'viewer';
  active: boolean;
}

export interface Company {
  id: string;
  name: string;
  type: VendorType;
  contactName: string;
  contactInfo: string;
  cnpj?: string;
  address?: string;
  active: boolean;
  notes: string;
}

export interface Technician {
  id: string;
  name: string;
  companyId: string;
  phone: string;
  email: string;
  active: boolean;
  notes: string;
}

export interface EquipmentType {
  id: string;
  name: string;
  active: boolean;
}

export interface ManufacturingUnit {
  id: string;
  name: string;
  code: string;
  city: string;
  state: string;
  active: boolean;
  notes?: string;
}

export interface VisitLog {
  id: string;
  date: string;
  message: string;
  user: string;
}

export enum VisitStatus {
  SCHEDULED = 'Agendada',
  IN_PROGRESS = 'Em Andamento',
  COMPLETED = 'Concluída',
  CANCELED = 'Cancelada'
}

export interface Visit {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  ticketNumber: string;
  technicianId: string;
  companyId: string;
  equipmentTypeId: string;
  brand?: string; // Novo
  model: string;
  serialNumber: string;
  assetTag?: string; // Novo
  issueSummary: string;
  status: VisitStatus;
  unitId: string;
  maintenanceId?: string;
  logs: VisitLog[];
}

export enum MaintenanceStatus {
  WAITING_SCHEDULE = 'Aguardando agendamento',
  SENT = 'Enviado para fornecedor',
  WAITING_INVOICE = 'Aguardando NF',
  WAITING_APPROVAL = 'Aguardando Aprovação',
  IN_PROGRESS = 'Em Atendimento',
  CONCLUDED = 'Concluído',
  CANCELED = 'Cancelado'
}

export enum MaintenanceType {
  EXTERNAL = 'Manutenção Externa (Orçamento)',
  WARRANTY = 'Manutenção em Garantia'
}

export interface Maintenance {
  id: string;
  type: MaintenanceType;
  date: string;
  ticketNumber: string;
  vendorTicketNumber?: string;
  companyId: string;
  equipmentTypeId: string;
  brand?: string; // Novo
  model: string;
  serialNumber: string;
  assetTag: string;
  issueSummary: string;
  status: MaintenanceStatus;
  unitId: string;
  approvedValue?: number;
  isAudited?: boolean;
  auditDate?: string;
  auditNotes?: string;
  auditUser?: string;
  shipmentDate?: string;
  invoiceNumber?: string;
  returnDate?: string;
  closureNotes?: string;
}

export interface CostCategory {
  id: string;
  name: string;
  description: string;
  active: boolean;
}

export enum FinancialStatus {
  ESTIMATED = 'Previsto',
  REALIZED = 'Realizado'
}

export interface FinancialRecord {
  id: string;
  maintenanceId: string;
  categoryId: string;
  description: string;
  quantity: number;
  unitValue: number;
  totalValue: number;
  date: string;
  status: FinancialStatus;
  invoiceNumber?: string;
  user: string;
}
