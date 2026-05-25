import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, Calendar as CalendarIcon, CheckCircle2, Clock3, Hospital, PhoneCall, UserRound } from 'lucide-react';
import {
  websiteApi,
  type BlockReservationSlotRequest,
  type Clinic,
  type ExaminationType,
  type ReservationSlot,
} from '../lib/api';
import { useI18n } from '../i18n/I18nProvider';

function nextBusinessDate(daysFromNow: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return date.toISOString().slice(0, 10);
}

function createLocalDateTime(dateValue: string, timeValue: string): Date {
  return new Date(`${dateValue}T${timeValue}:00`);
}

function formatSlotTime(value: string): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function formatSlotDateTime(value: string): string {
  return new Intl.DateTimeFormat('cs-CZ', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export const Reservation: React.FC = () => {
  const { t } = useI18n();
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [examinationTypes, setExaminationTypes] = useState<ExaminationType[]>([]);
  const [slots, setSlots] = useState<ReservationSlot[]>([]);

  const [loadingClinics, setLoadingClinics] = useState(true);
  const [loadingExaminationTypes, setLoadingExaminationTypes] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [selectedClinicId, setSelectedClinicId] = useState<number | null>(null);
  const [date, setDate] = useState(nextBusinessDate(3));
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);
  const [selectedExaminationTypeId, setSelectedExaminationTypeId] = useState<number | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');

  useEffect(() => {
    let mounted = true;

    async function loadClinics() {
      try {
        setLoadingClinics(true);
        setError(null);
        const data = await websiteApi.getHospitals();
        if (!mounted) {
          return;
        }
        setClinics(data);
        setSelectedClinicId(data[0]?.id ?? null);
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : t('reservation.loadClinicsError'));
        }
      } finally {
        if (mounted) {
          setLoadingClinics(false);
        }
      }
    }

    loadClinics();

    return () => {
      mounted = false;
    };
  }, [t]);

  useEffect(() => {
    let mounted = true;

    async function loadExaminationTypes() {
      if (!selectedClinicId) {
        setExaminationTypes([]);
        setSelectedExaminationTypeId(null);
        return;
      }

      try {
        setLoadingExaminationTypes(true);
        setError(null);
        const data = await websiteApi.getHospitalExaminationTypes(selectedClinicId, 'cs');
        if (!mounted) {
          return;
        }
        setExaminationTypes(data);
        setSelectedExaminationTypeId(data[0]?.id ?? null);
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : t('reservation.loadExaminationTypesError'));
        }
      } finally {
        if (mounted) {
          setLoadingExaminationTypes(false);
        }
      }
    }

    loadExaminationTypes();

    return () => {
      mounted = false;
    };
  }, [selectedClinicId, t]);

  useEffect(() => {
    let mounted = true;

    async function loadSlots() {
      if (!selectedClinicId || !date) {
        setSlots([]);
        setSelectedSlotId(null);
        return;
      }

      try {
        setLoadingSlots(true);
        setError(null);
        const from = createLocalDateTime(date, '00:00').toISOString();
        const to = new Date(createLocalDateTime(date, '00:00'));
        to.setDate(to.getDate() + 1);
        const data = await websiteApi.getReservationSlots(selectedClinicId, from, to.toISOString(), 'AVAILABLE');
        if (!mounted) {
          return;
        }
        setSlots(data);
        setSelectedSlotId((current) => (data.some((slot) => slot.id === current) ? current : data[0]?.id ?? null));
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : t('reservation.loadSlotsError'));
        }
      } finally {
        if (mounted) {
          setLoadingSlots(false);
        }
      }
    }

    loadSlots();

    return () => {
      mounted = false;
    };
  }, [date, selectedClinicId, t]);

  const selectedClinic = useMemo(
    () => clinics.find((clinic) => clinic.id === selectedClinicId) ?? null,
    [clinics, selectedClinicId],
  );

  const selectedSlot = useMemo(
    () => slots.find((slot) => slot.id === selectedSlotId) ?? null,
    [selectedSlotId, slots],
  );

  const selectedExaminationType = useMemo(
    () => examinationTypes.find((type) => type.id === selectedExaminationTypeId) ?? null,
    [examinationTypes, selectedExaminationTypeId],
  );

  const sortedSlots = useMemo(
    () => [...slots].sort((left, right) => left.startDateTime.localeCompare(right.startDateTime)),
    [slots],
  );

  const selectedSlotLabel = selectedSlot
    ? `${formatSlotDateTime(selectedSlot.startDateTime)} · ${formatSlotDateTime(selectedSlot.endDateTime).split(', ')[1] ?? formatSlotTime(selectedSlot.endDateTime)}`
    : t('reservation.unknown');

  const handleReserveSlot = async () => {
    if (!selectedClinicId || !selectedSlotId) {
      setError(t('reservation.selectSlotFirst'));
      return;
    }

    if (!selectedExaminationTypeId) {
      setError(t('reservation.selectExaminationTypeFirst'));
      return;
    }

    if (!firstName.trim() || !lastName.trim() || !phoneNumber.trim() || !email.trim()) {
      setError(t('reservation.fillBookingForm'));
      return;
    }

    const request: BlockReservationSlotRequest = {
      examinationTypeId: selectedExaminationTypeId,
      newPerson: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phoneNumber: phoneNumber.trim(),
        email: email.trim(),
      },
    };

    try {
      setBooking(true);
      setError(null);
      setSuccess(null);
      await websiteApi.blockReservationSlot(selectedSlotId, request);
      setSuccess(t('reservation.bookingSuccess'));
      setSelectedSlotId(null);
      setFirstName('');
      setLastName('');
      setPhoneNumber('');
      setEmail('');

      const from = createLocalDateTime(date, '00:00').toISOString();
      const to = new Date(createLocalDateTime(date, '00:00'));
      to.setDate(to.getDate() + 1);
      const refreshed = await websiteApi.getReservationSlots(selectedClinicId, from, to.toISOString(), 'AVAILABLE');
      setSlots(refreshed);
      setSelectedSlotId(refreshed[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('reservation.bookingError'));
    } finally {
      setBooking(false);
    }
  };

  return (
    <div className="pt-32 pb-20 px-6 max-w-7xl mx-auto">
      <section className="mb-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
        <div className="lg:col-span-8">
          <h1 className="text-5xl md:text-6xl font-extrabold text-slate-800 tracking-tight mb-4">
            {t('reservation.title')}
          </h1>
          <p className="text-slate-600 text-lg max-w-4xl">
            {t('reservation.description')}
          </p>
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-700 mb-2">{t('reservation.summary')}</p>
          <p className="text-sm text-slate-700 flex items-center gap-2 mb-2">
            <Hospital className="w-4 h-4 text-cyan-600" /> {selectedClinic?.name || t('reservation.unknown')}
          </p>
          <p className="text-sm text-slate-700 flex items-center gap-2 mb-2">
            <CalendarIcon className="w-4 h-4 text-cyan-600" /> {date || t('reservation.unknown')}
          </p>
          <p className="text-sm text-slate-700 flex items-center gap-2">
            <Clock3 className="w-4 h-4 text-cyan-600" /> {selectedSlotLabel}
          </p>
        </div>
      </section>

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-5 text-red-700 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {success && (
        <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-800 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 mt-0.5" />
          <p>{success}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-8 space-y-8"
        >
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
            <div className="xl:col-span-8 space-y-8 rounded-3xl border border-slate-200 bg-slate-50 p-6 shadow-sm">
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                      <Clock3 className="w-5 h-5 text-cyan-600" /> {t('reservation.availableSlots')}
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">{selectedClinic?.name || t('reservation.unknown')} · {date}</p>
                  </div>
                  <span className="rounded-full border border-cyan-100 bg-cyan-50 px-3 py-1 text-sm font-bold text-cyan-800">
                    {sortedSlots.length} {sortedSlots.length === 1 ? 'termín' : 'termínů'}
                  </span>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex flex-col gap-4 border-b border-slate-100 p-4 sm:flex-row sm:items-end sm:justify-between">
                    <label className="block flex-1">
                      <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500 block mb-2">{t('reservation.clinic')}</span>
                      <select
                        value={selectedClinicId ?? ''}
                        onChange={(e) => setSelectedClinicId(Number(e.target.value))}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                        disabled={loadingClinics || clinics.length === 0}
                      >
                        {clinics.map((clinic) => (
                          <option key={clinic.id} value={clinic.id}>
                            {clinic.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block sm:w-56">
                      <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500 block mb-2">{t('reservation.date')}</span>
                      <input
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        type="date"
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                      />
                    </label>
                  </div>

                  <div className="max-h-[28rem] overflow-y-auto p-4">
                    {loadingSlots && (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-slate-600">
                        {t('reservation.loadingSlots')}
                      </div>
                    )}

                    {!loadingSlots && sortedSlots.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 pr-1">
                        {sortedSlots.map((slot) => {
                          const active = slot.id === selectedSlotId;

                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() => setSelectedSlotId(slot.id)}
                              className={`rounded-2xl border px-4 py-4 text-left transition-all min-h-[104px] ${active
                                ? 'border-cyan-500 bg-cyan-50 shadow-sm ring-1 ring-cyan-200'
                                : 'border-slate-200 bg-white hover:border-cyan-200 hover:bg-cyan-50/40'
                                }`}
                            >
                              <div className="flex items-start justify-between gap-3 mb-2">
                                <div>
                                  <span className="block text-xl font-black text-slate-900 leading-none">{formatSlotTime(slot.startDateTime)}</span>
                                  <span className="mt-1 block text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
                                    {new Intl.DateTimeFormat('cs-CZ', { weekday: 'short', day: '2-digit', month: '2-digit' }).format(new Date(slot.startDateTime))}
                                  </span>
                                </div>
                                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-600">
                                  {slot.status}
                                </span>
                              </div>
                              {slot.publicNote && <p className="text-sm text-slate-500 line-clamp-2">{slot.publicNote}</p>}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {!loadingSlots && sortedSlots.length === 0 && (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-slate-600">
                        {t('reservation.noSlots')}
                      </div>
                    )}
                  </div>
                </div>
              </section>

              <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-2xl font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <UserRound className="w-5 h-5 text-cyan-600" /> {t('reservation.bookingForm')}
                </h2>
                <select
                  value={selectedExaminationTypeId ?? ''}
                  onChange={(e) => setSelectedExaminationTypeId(Number(e.target.value))}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 mb-4"
                  disabled={loadingExaminationTypes || examinationTypes.length === 0}
                >
                  <option value="">{t('reservation.selectExaminationType')}</option>
                  {examinationTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label>
                    <span className="text-sm font-bold text-slate-700 block mb-2">{t('reservation.firstName')}</span>
                    <input value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                  </label>
                  <label>
                    <span className="text-sm font-bold text-slate-700 block mb-2">{t('reservation.lastName')}</span>
                    <input value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                  </label>
                  <label>
                    <span className="text-sm font-bold text-slate-700 block mb-2">{t('reservation.phoneNumber')}</span>
                    <input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                  </label>
                  <label>
                    <span className="text-sm font-bold text-slate-700 block mb-2">{t('reservation.email')}</span>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                  </label>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleReserveSlot}
                    disabled={booking || !selectedSlotId || !selectedExaminationTypeId}
                    className="rounded-full bg-cyan-600 px-6 py-3 font-bold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    {booking ? t('reservation.bookingInProgress') : t('reservation.bookSlot')}
                  </button>
                  <p className="text-sm text-slate-500">{t('reservation.blockedStatusInfo')}</p>
                </div>
              </section>
            </div>

            <aside className="xl:col-span-4 space-y-6 xl:sticky xl:top-32 self-start">
              <div className="rounded-3xl bg-white border border-slate-100 p-6 shadow-sm">
                <h3 className="text-xl font-black text-slate-800 mb-4">{t('reservation.summary')}</h3>
                <div className="space-y-4 text-sm text-slate-700">
                  <p className="flex items-center gap-2"><Hospital className="w-4 h-4 text-cyan-600" /> {selectedClinic?.name || t('reservation.unknown')}</p>
                  <p className="flex items-center gap-2"><CalendarIcon className="w-4 h-4 text-cyan-600" /> {date || t('reservation.unknown')}</p>
                  <p className="flex items-center gap-2"><Clock3 className="w-4 h-4 text-cyan-600" /> {selectedSlotLabel}</p>
                  <p className="flex items-center gap-2"><UserRound className="w-4 h-4 text-cyan-600" /> {selectedExaminationType?.name || t('reservation.unknown')}</p>
                  <p className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-cyan-600" /> {selectedSlotId ? t('reservation.slotSelected') : t('reservation.slotNotSelected')}</p>
                </div>
              </div>

              <div className="rounded-3xl bg-cyan-50 border border-cyan-100 p-6 text-sm text-slate-700">
                <p className="font-bold text-slate-800 mb-2 flex items-center gap-2"><PhoneCall className="w-4 h-4 text-cyan-700" /> {t('reservation.contactTitle')}</p>
                <p>
                  {t('reservation.contactPrefix')}{' '}
                  {selectedClinic?.phoneNumber ? (
                    selectedClinic.phoneNumber
                  ) : (
                    <span className="font-extrabold text-red-700">{t('reservation.contactUnavailable')}</span>
                  )}
                  {t('reservation.contactSuffix')}
                </p>
              </div>
            </aside>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
