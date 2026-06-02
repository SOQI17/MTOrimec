export type Specialty = 'Aire Acondicionado / HVAC' | 'Electricidad Potencia' | 'Redes y Telecomunicaciones' | 'Sistemas Hidráulicos' | 'Equipos de Elevación' | 'Seguridad y Control de Acceso';

export type MaintenanceType = 'Preventivo' | 'Correctivo' | 'Instalación' | 'Calibración';

export type WorkOrderStatus = 'Pendiente' | 'En Proceso' | 'Realizado' | 'Reportado' | 'Conciliado';

export interface Engineer {
  id: string;
  name: string;
  specialty: Specialty;
  email: string;
  phone: string;
  avatar: string;
  availability: 'Disponible' | 'En Campo' | 'Inactivo';
  skills: string[];
}

export interface Client {
  id: string;
  name: string;
  address: string;
  industry: string;
  contactName: string;
  contactPhone: string;
  installedEquipments: string[];
  coordinates?: { lat: number; lng: number };
}

export interface WorkOrder {
  id: string;
  clientId: string;
  engineerId: string;
  plannedDate: string; // YYYY-MM-DD
  type: MaintenanceType;
  status: WorkOrderStatus;
  equipmentName: string;
  notes: string;
}

export interface MaterialUsed {
  item: string;
  qty: number;
}

export interface TechnicalReport {
  id: string;
  workOrderId: string;
  executionDate: string;
  hoursSpent: number;
  technicalFindings: string;
  actionsTaken: string;
  materialsUsed: MaterialUsed[];
  nextRecommendations: string;
  technicianSignature: string; // Base64 or drawing indicator
  clientSignatureName: string;
  clientSignatureData?: string; // Base64 signature
  validationState?: 'pendiente' | 'aprobado' | 'rechazado';
  validationNotes?: string;
  validatedAt?: string;
}
