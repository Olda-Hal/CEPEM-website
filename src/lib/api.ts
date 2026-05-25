export type Clinic = {
  id: number;
  name: string;
  phoneNumber?: string | null;
  active?: boolean;
  companyIco?: string | null;
  companyName?: string | null;
  parentHospitalId?: number | null;
  address?: {
    street?: string | null;
    city?: string | null;
    postalCode?: string | null;
    country?: string | null;
  } | null;
};

export type Service = {
  id: number;
  name: string;
};

export type Doctor = {
  id: number;
  fullName: string;
};

export type ExaminationType = {
  id: number;
  name: string;
};

export type ReservationSlotStatus = 'UNAVAILABLE' | 'AVAILABLE' | 'BLOCKED' | 'RESERVED';

export type ReservationSlot = {
  id: number;
  hospitalId: number;
  hospitalName?: string | null;
  doctorId?: number | null;
  doctorName?: string | null;
  personId?: number | null;
  personName?: string | null;
  examinationTypeId?: number | null;
  examinationTypeName?: string | null;
  startDateTime: string;
  endDateTime: string;
  publicNote?: string | null;
  internalNote?: string | null;
  status: ReservationSlotStatus;
  createdAt: string;
  updatedAt: string;
};

export type BlockReservationSlotRequest = {
  examinationTypeId: number;
  newPerson: {
    firstName: string;
    lastName: string;
    phoneNumber?: string;
    email?: string;
  };
};

export type Room = {
  id: number;
  name: string;
  description?: string | null;
  doctors: Doctor[];
};

export type BookingOptions = {
  clinicId: number;
  services: Service[];
  rooms: Room[];
};

export type AvailabilityResponse = {
  clinicId: number;
  date: string;
  durationMinutes: number;
  slotMinutes: number;
  rooms: Array<{
    id: number;
    name: string;
    description?: string | null;
    doctors: Doctor[];
    availableSlots: string[];
  }>;
};

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8001').replace(/\/$/, '');

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Request failed with status ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export const websiteApi = {
  getClinics: () => apiRequest<Clinic[]>('/api/clinics'),
  getHospitals: () => apiRequest<Clinic[]>('/api/hospitals'),
  getClinicServices: (clinicId: number) => apiRequest<Service[]>(`/api/clinics/${clinicId}/services`),
  getClinicBookingOptions: (clinicId: number) =>
    apiRequest<BookingOptions>(`/api/clinics/${clinicId}/booking-options`),
  getClinicAvailability: (clinicId: number, date: string, durationMinutes = 60, slotMinutes = 30) =>
    apiRequest<AvailabilityResponse>(
      `/api/clinics/${clinicId}/availability?date=${date}&durationMinutes=${durationMinutes}&slotMinutes=${slotMinutes}`,
    ),
  getHospitalExaminationTypes: (hospitalId: number, language = 'cs') =>
    apiRequest<ExaminationType[]>(`/api/hospitals/${hospitalId}/examination-types?language=${language}`),
  getReservationSlots: (hospitalId: number, from: string, to: string, status = 'AVAILABLE') =>
    apiRequest<ReservationSlot[]>(
      `/api/reservations/slots/hospital/${hospitalId}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&status=${encodeURIComponent(status)}`,
    ),
  blockReservationSlot: (slotId: number, request: BlockReservationSlotRequest) =>
    apiRequest<ReservationSlot>(`/api/reservations/slots/${slotId}/block`, {
      method: 'POST',
      body: JSON.stringify(request),
    }),
};
