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

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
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

function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function parseDateKey(dateKey: string): Date {
  return new Date(`${dateKey}T00:00:00`);
}

function startOfMonthKey(dateKey: string): string {
  const date = parseDateKey(dateKey);
  date.setDate(1);
  return formatDateKey(date);
}

function addMonthsToKey(dateKey: string, amount: number): string {
  const date = parseDateKey(dateKey);
  date.setMonth(date.getMonth() + amount, 1);
  return formatDateKey(date);
}

function toDateKey(value: string): string {
  return formatDateKey(new Date(value));
}

export const Reservation: React.FC = () => {
  const { t, language } = useI18n();
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [examinationTypes, setExaminationTypes] = useState<ExaminationType[]>([]);
  const [monthSlots, setMonthSlots] = useState<ReservationSlot[]>([]);

  const [loadingClinics, setLoadingClinics] = useState(true);
  const [loadingExaminationTypes, setLoadingExaminationTypes] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [selectedClinicId, setSelectedClinicId] = useState<number | null>(null);
  const [date, setDate] = useState(nextBusinessDate(0));
  const [visibleMonth, setVisibleMonth] = useState(startOfMonthKey(nextBusinessDate(0)));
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
        const data = await websiteApi.getHospitalExaminationTypes(selectedClinicId, language);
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
  }, [selectedClinicId, t, language]);

  useEffect(() => {
    let mounted = true;

    async function loadMonthSlots() {
      if (!selectedClinicId || !visibleMonth) {
        setMonthSlots([]);
        setSelectedSlotId(null);
        return;
      }

      try {
        setLoadingSlots(true);
        setError(null);
        const from = createLocalDateTime(visibleMonth, '00:00').toISOString();
        const to = new Date(createLocalDateTime(visibleMonth, '00:00'));
        to.setMonth(to.getMonth() + 1);
        const data = await websiteApi.getReservationSlots(
          selectedClinicId,
          from,
          to.toISOString(),
          language,
        );
        if (!mounted) {
          return;
        }
        setMonthSlots(data);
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

    loadMonthSlots();

    return () => {
      mounted = false;
    };
  }, [selectedClinicId, t, visibleMonth, language]);

  const selectedClinic = useMemo(
    () => clinics.find((clinic) => clinic.id === selectedClinicId) ?? null,
    [clinics, selectedClinicId],
  );

  const selectedExaminationType = useMemo(
    () => examinationTypes.find((type) => type.id === selectedExaminationTypeId) ?? null,
    [examinationTypes, selectedExaminationTypeId],
  );

  const sortedSlots = useMemo(
    () => [...monthSlots].sort((left, right) => left.startDateTime.localeCompare(right.startDateTime)),
    [monthSlots],
  );

  const slotDateLocale = language === 'cs' ? 'cs-CZ' : 'en-US';

  const selectedDaySlots = useMemo(
    () => sortedSlots.filter((slot) => toDateKey(slot.startDateTime) === date),
    [date, sortedSlots],
  );

  const selectedSlot = useMemo(
    () => selectedDaySlots.find((slot) => slot.id === selectedSlotId) ?? null,
    [selectedDaySlots, selectedSlotId],
  );

  // Slots can offer a subset of the centre's examinations. The API already
  // fills unrestricted slots with the centre's list, so this is both cases.
  const selectableExaminationTypes = useMemo(() => {
    const allowed = selectedSlot?.allowedExaminationTypes ?? [];
    return allowed.length > 0 ? allowed : examinationTypes;
  }, [selectedSlot, examinationTypes]);

  const slotRestrictsTypes =
    !!selectedSlot &&
    !selectedSlot.allowsAnyExaminationType &&
    (selectedSlot.allowedExaminationTypes?.length ?? 0) > 0;

  useEffect(() => {
    if (selectableExaminationTypes.length === 0) {
      setSelectedExaminationTypeId(null);
      return;
    }

    setSelectedExaminationTypeId((current) =>
      current && selectableExaminationTypes.some((type) => type.id === current)
        ? current
        : selectableExaminationTypes[0].id,
    );
  }, [selectableExaminationTypes]);

  const monthSlotDays = useMemo(() => new Set(sortedSlots.map((slot) => toDateKey(slot.startDateTime))), [sortedSlots]);

  const calendarLocale = language === 'cs' ? 'cs-CZ' : 'en-US';
  const visibleMonthDate = useMemo(() => parseDateKey(visibleMonth), [visibleMonth]);
  const visibleMonthLabel = useMemo(
    () => new Intl.DateTimeFormat(calendarLocale, { month: 'long', year: 'numeric' }).format(visibleMonthDate),
    [calendarLocale, visibleMonthDate],
  );

  const weekdayLabels = useMemo(() => {
    const baseDate = new Date(Date.UTC(2024, 0, 1));
    const formatter = new Intl.DateTimeFormat(calendarLocale, { weekday: 'short' });

    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(baseDate);
      date.setUTCDate(baseDate.getUTCDate() + index);
      return formatter.format(date);
    });
  }, [calendarLocale]);

  const calendarDays = useMemo(() => {
    const year = visibleMonthDate.getFullYear();
    const monthIndex = visibleMonthDate.getMonth();
    const firstDayWeekday = (visibleMonthDate.getDay() + 6) % 7;
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const cells: Array<{ dateKey: string; day: number; isCurrentMonth: boolean } | null> = [];

    for (let index = 0; index < firstDayWeekday; index += 1) {
      cells.push(null);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateKey = formatDateKey(new Date(year, monthIndex, day));
      cells.push({ dateKey, day, isCurrentMonth: true });
    }

    while (cells.length % 7 !== 0) {
      cells.push(null);
    }

    return cells;
  }, [visibleMonthDate]);

  const selectedSlotLabel = selectedSlot
    ? `${formatSlotDateTime(selectedSlot.startDateTime)} · ${formatSlotDateTime(selectedSlot.endDateTime).split(', ')[1] ?? formatSlotTime(selectedSlot.endDateTime)}`
    : t('reservation.unknown');

  useEffect(() => {
    setSelectedSlotId((current) => (selectedDaySlots.some((slot) => slot.id === current) ? current : selectedDaySlots[0]?.id ?? null));
  }, [selectedDaySlots]);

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
      await websiteApi.blockReservationSlot(selectedClinicId, selectedSlotId, request, language);
      setSuccess(t('reservation.bookingSuccess'));
      setSelectedSlotId(null);
      setFirstName('');
      setLastName('');
      setPhoneNumber('');
      setEmail('');

      const from = createLocalDateTime(visibleMonth, '00:00').toISOString();
      const to = new Date(createLocalDateTime(visibleMonth, '00:00'));
      to.setMonth(to.getMonth() + 1);
      const refreshed = await websiteApi.getReservationSlots(
        selectedClinicId,
        from,
        to.toISOString(),
        language,
      );
      setMonthSlots(refreshed);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setError(
        message.includes('slot_unavailable')
          ? t('reservation.slotTaken')
          : message || t('reservation.bookingError'),
      );

      // The slot may have just been taken; refresh the calendar either way.
      try {
        const from = createLocalDateTime(visibleMonth, '00:00').toISOString();
        const to = new Date(createLocalDateTime(visibleMonth, '00:00'));
        to.setMonth(to.getMonth() + 1);
        const refreshed = await websiteApi.getReservationSlots(
          selectedClinicId,
          from,
          to.toISOString(),
          language,
        );
        setMonthSlots(refreshed);
      } catch {
        // Keep the original booking error visible.
      }
    } finally {
      setBooking(false);
    }
  };

  return (
    <div className="pt-32 pb-20 px-6 max-w-7xl mx-auto">
      <section className="mb-12">
        <div className="max-w-4xl">
          <h1 className="text-5xl md:text-6xl font-extrabold text-slate-800 tracking-tight mb-4">
            {t('reservation.title')}
          </h1>
          <p className="text-slate-600 text-lg max-w-4xl">
            {t('reservation.description')}
          </p>
        </div>
      </section>

      <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
        <div>
          <p className="font-bold">{t('reservation.minorWarningTitle')}</p>
          <p className="mt-1">{t('reservation.minorWarning')}</p>
        </div>
      </div>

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

      <div className="grid grid-cols-1 gap-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-8"
        >
          <section className="space-y-4 rounded-3xl border border-slate-200 bg-slate-50 p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                  <Clock3 className="w-5 h-5 text-cyan-600" /> {t('reservation.availableSlots')}
                </h2>
                <p className="text-sm text-slate-500 mt-1">{selectedClinic?.name || t('reservation.unknown')} · {new Intl.DateTimeFormat(calendarLocale, { dateStyle: 'full' }).format(parseDateKey(date))}</p>
              </div>
              <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2 py-2 shadow-sm">
                <button
                  type="button"
                  onClick={() => {
                    const nextMonth = addMonthsToKey(visibleMonth, -1);
                    setVisibleMonth(nextMonth);
                    setDate(nextMonth);
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
                  aria-label={t('reservation.previousMonth')}
                >
                  {'<'}
                </button>
                <span className="min-w-36 px-2 text-center text-sm font-bold text-slate-700 capitalize">{visibleMonthLabel}</span>
                <button
                  type="button"
                  onClick={() => {
                    const nextMonth = addMonthsToKey(visibleMonth, 1);
                    setVisibleMonth(nextMonth);
                    setDate(nextMonth);
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
                  aria-label={t('reservation.nextMonth')}
                >
                  {'>'}
                </button>
              </div>
            </div>

            <div className="grid gap-6 xl:h-[42rem] xl:grid-cols-[minmax(0,1fr)_minmax(0,23rem)] xl:items-stretch">
              <div className="flex min-h-0 h-full flex-col gap-4">
                <label className="block rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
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

                <div className="flex min-h-0 h-full flex-1 flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                  <div className="border-b border-slate-100 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                          <Clock3 className="w-5 h-5 text-cyan-600" /> {t('reservation.availableSlots')}
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">{selectedClinic?.name || t('reservation.unknown')} · {new Intl.DateTimeFormat(calendarLocale, { dateStyle: 'full' }).format(parseDateKey(date))}</p>
                      </div>
                      <span className="rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-700">
                        {t('reservation.calendarDotLegend')}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto p-4">
                    {loadingSlots && (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-slate-600">
                        {t('reservation.loadingSlots')}
                      </div>
                    )}

                    {!loadingSlots && selectedDaySlots.length > 0 && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-2 pr-1">
                        {selectedDaySlots.map((slot) => {
                          const active = slot.id === selectedSlotId;

                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() => setSelectedSlotId(slot.id)}
                              className={`rounded-2xl border px-3 py-3 text-left transition-all min-h-[78px] ${active
                                ? 'border-cyan-500 bg-cyan-50 shadow-sm ring-1 ring-cyan-200'
                                : 'border-slate-200 bg-white hover:border-cyan-200 hover:bg-cyan-50/40'
                                }`}
                            >
                              <div className="mb-1.5 flex items-start justify-between gap-2">
                                <div>
                                  <span className="block text-lg font-black leading-none text-slate-900">{formatSlotTime(slot.startDateTime)}</span>
                                  <span className="mt-1 block whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">
                                    {new Intl.DateTimeFormat(slotDateLocale, { weekday: 'short', day: '2-digit', month: '2-digit' }).format(new Date(slot.startDateTime))}
                                  </span>
                                </div>
                                <span
                                  className="mt-1 inline-flex h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500"
                                  aria-label={slot.status}
                                  title={slot.status}
                                >
                                  <span className="sr-only">{slot.status}</span>
                                </span>
                              </div>
                              {slot.publicNote && <p className="text-xs text-slate-500 line-clamp-2">{slot.publicNote}</p>}
                              {!slot.allowsAnyExaminationType && slot.allowedExaminationTypes.length > 0 && (
                                <p className="mt-1 text-[11px] font-medium text-cyan-700">
                                  {slot.allowedExaminationTypes.map((type) => type.name).join(', ')}
                                </p>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {!loadingSlots && selectedDaySlots.length === 0 && (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-slate-600">
                        {t('reservation.noSlots')}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex min-h-0 h-full flex-col gap-4">
                <div className="rounded-3xl bg-cyan-50 border border-cyan-100 p-4 text-sm text-slate-700 shadow-sm">
                  <p className="font-bold text-slate-800 mb-2 flex items-center gap-2">
                    <PhoneCall className="w-4 h-4 text-cyan-700" /> {t('reservation.contactTitle')}
                  </p>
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

                <div className="flex min-h-0 h-full flex-1 flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">{t('reservation.calendarTitle')}</p>
                    <p className="mt-1 text-xs text-slate-500">{t('reservation.calendarLegend')}</p>
                  </div>
                  <span className="rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-700">
                    {t('reservation.calendarDotLegend')}
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-1 text-[8px] font-bold uppercase tracking-[0.14em] text-slate-400">
                  {weekdayLabels.map((label) => (
                    <div key={label} className="text-center">
                      {label}
                    </div>
                  ))}
                </div>

                <div className="mt-2 grid grid-cols-7 gap-1">
                  {calendarDays.map((cell, index) => {
                    if (!cell) {
                      return <div key={`empty-${index}`} className="aspect-square" />;
                    }

                    const isSelected = cell.dateKey === date;
                    const hasFreeSlot = monthSlotDays.has(cell.dateKey);

                    return (
                      <button
                        key={cell.dateKey}
                        type="button"
                        onClick={() => setDate(cell.dateKey)}
                        className={`group aspect-square rounded-lg border p-1 text-left transition-all ${isSelected
                          ? 'border-cyan-500 bg-cyan-50 shadow-sm ring-1 ring-cyan-200'
                          : 'border-slate-200 bg-slate-50 hover:border-cyan-200 hover:bg-cyan-50/50'
                          }`}
                      >
                        <div className="flex h-full flex-col justify-between">
                          <span className={`text-[11px] font-bold leading-none ${isSelected ? 'text-cyan-800' : 'text-slate-700'}`}>{cell.day}</span>
                          <span className="flex justify-start">
                            {hasFreeSlot ? <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_0_2px_rgba(16,185,129,0.12)]" /> : <span className="h-1.5 w-1.5 rounded-full bg-transparent" />}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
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
                  {selectableExaminationTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
                {slotRestrictsTypes && (
                  <p className="mb-4 text-sm text-slate-500">
                    {t('reservation.restrictedTypesHint')}
                  </p>
                )}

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

        </motion.div>
      </div>
    </div>
  );
};
