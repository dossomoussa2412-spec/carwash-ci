export type UserRole = "ADMIN" | "CAISSIER";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface VehicleCategory {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  sortOrder: number;
}

export interface WashService {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  sortOrder: number;
}

export interface ServicePrice {
  id: string;
  categoryId: string;
  serviceId: string;
  priceFcfa: number;
  durationMin: number;
  active: boolean;
}

export interface Washer {
  id: string;
  name: string;
  phone?: string | null;
  commissionType: "PERCENTAGE" | "FIXED";
  commissionRate: number;
  fixedBonusFcfa: number;
  status: "DISPONIBLE" | "OCCUPE" | "ABSENT";
  active: boolean;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string | null;
  type: "PARTICULIER" | "FLOTTE";
  companyName?: string | null;
  fleetBalanceFcfa: number;
  notes?: string | null;
}

export interface Vehicle {
  id: string;
  plateNumber: string;
  brandModel?: string | null;
  color?: string | null;
  categoryId: string;
  customerId?: string | null;
  totalWashes: number;
  loyaltyCycleCount: number;
  freeWashesRedeemed: number;
  category?: VehicleCategory;
  customer?: Customer | null;
}

export type TicketStatus =
  | "WAITING"
  | "IN_PROGRESS"
  | "READY"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentMethod =
  | "ESPECES"
  | "WAVE"
  | "ORANGE_MONEY"
  | "MTN_MOMO"
  | "MOOV_MONEY"
  | "ABONNEMENT_FLOTTE";

export interface WashTicket {
  id: string;
  ticketNumber: string;
  businessDate: string;
  plateNumber: string;
  vehicleId?: string | null;
  customerId?: string | null;
  categoryId: string;
  serviceId: string;
  washerId?: string | null;
  status: TicketStatus;
  basePriceFcfa: number;
  discountFcfa: number;
  finalPriceFcfa: number;
  isLoyaltyFree: boolean;
  commissionFcfa: number;
  paymentMethod?: PaymentMethod | null;
  isPaid: boolean;
  paidAt?: string | null;
  startedAt?: string | null;
  readyAt?: string | null;
  deliveredAt?: string | null;
  notes?: string | null;
  createdAt: string;
  category: VehicleCategory;
  service: WashService;
  washer?: Washer | null;
  vehicle?: Vehicle | null;
  customer?: Customer | null;
  createdBy?: { id: string; name: string; role: UserRole };
}

export interface StationInfo {
  name: string;
  city: string;
  phone: string;
  slogan: string;
}

export interface BootstrapData {
  today: string;
  categories: VehicleCategory[];
  services: WashService[];
  prices: ServicePrice[];
  washers: Washer[];
  fleetCustomers: Array<{
    id: string;
    name: string;
    companyName?: string | null;
    phone?: string | null;
  }>;
  lowStockCount: number;
  station: StationInfo;
}
