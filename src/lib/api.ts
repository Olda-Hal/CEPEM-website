export type Clinic = {
  id: number;
  name: string;
  phoneNumber?: string | null;
  active?: boolean;
  companyIco?: string | null;
  companyName?: string | null;
  parentHospitalId?: number | null;
  countryScopeId?: number;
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
  status: ReservationSlotStatus;
  startDateTime: string;
  endDateTime: string;
  publicNote?: string | null;
  /** True when the slot accepts any examination type allowed by the centre. */
  allowsAnyExaminationType: boolean;
  /** Types offered by this slot (the centre's list when unrestricted). */
  allowedExaminationTypes: ExaminationType[];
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

export type BookingResult = {
  slotId: number;
  status: ReservationSlotStatus;
  startDateTime: string;
  endDateTime: string;
  examinationTypeId: number;
  examinationTypeName?: string | null;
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
  getClinicServices: (clinicId: number, language = 'cs') =>
    apiRequest<Service[]>(`/api/clinics/${clinicId}/services?language=${language}`),
  getClinicBookingOptions: (clinicId: number, language = 'cs') =>
    apiRequest<BookingOptions>(`/api/clinics/${clinicId}/booking-options?language=${language}`),
  getHospitalExaminationTypes: (hospitalId: number, language = 'cs') =>
    apiRequest<ExaminationType[]>(
      `/api/hospitals/${hospitalId}/examination-types?language=${language}`,
    ),
  getReservationSlots: (hospitalId: number, from: string, to: string, language = 'cs') =>
    apiRequest<ReservationSlot[]>(
      `/api/hospitals/${hospitalId}/slots?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&language=${language}`,
    ),
  blockReservationSlot: (
    hospitalId: number,
    slotId: number,
    request: BlockReservationSlotRequest,
    language = 'cs',
  ) =>
    apiRequest<BookingResult>(
      `/api/hospitals/${hospitalId}/slots/${slotId}/book?language=${language}`,
      {
        method: 'POST',
        // The public booking endpoint takes the contact fields flat; a new
        // person is stored on the slot and only created after confirmation.
        body: JSON.stringify({
          examinationTypeId: request.examinationTypeId,
          firstName: request.newPerson.firstName,
          lastName: request.newPerson.lastName,
          email: request.newPerson.email,
          phoneNumber: request.newPerson.phoneNumber,
        }),
      },
    ),
};
