import {
  AlertTriangle,
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  GripVertical,
  MapPin,
  Navigation,
  Pencil,
  Plane,
  Plus,
  TrainFront,
  RotateCcw,
  SkipForward,
  Ticket,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { capitalize, formatDateLong, formatDateShort, formatDayLong, nowInZone } from '../../models/datetime';
import { bookingsOnDate, flightDates, flightsOnDate, transfersOnDate, transitDates } from '../../models/dayEvents';
import type { Activity, Booking, Day } from '../../models/types';
import { activityWarnings, detectOverlaps } from '../../models/warnings';
import { deleteActivity, moveActivity, setActivityStatus, sortDayByTime } from '../../storage/activities';
import { isChronological } from '../../models/activitySort';
import { useAppData, type AppData } from '../../storage/appData';
import { getDb } from '../../storage/db';
import { BottomSheet } from '../../ui/BottomSheet';
import { Button, LinkButton } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { copyText } from '../../ui/copy';
import { PageHeader } from '../../ui/PageHeader';
import { ReorderList, type HandleProps } from '../../ui/ReorderList';
import { Segmented } from '../../ui/Segmented';
import { EmptyState, ErrorState, LoadingState, errorMessage } from '../../ui/States';
import { StatusTag } from '../../ui/StatusTag';
import { useToast } from '../../ui/Toast';
import { shareCalendar } from '../settings/calendarActions';
import { DayBookings, DayHeader, FlightDayCard, TransferDayCard } from './DayParts';
import { activityDirectionsUrl } from './mapLinks';

type View = 'dia' | 'lista';

export function ItineraryPage() {
  const result = useAppData();
  return (
    <>
      <PageHeader title="Itinerario" actions={<CalendarButton />} />
      {result.status === 'loading' && <LoadingState />}
      {result.status === 'error' && <ErrorState error={result.error} />}
      {result.status === 'ok' && <Itinerary data={result.data} />}
    </>
  );
}

function Itinerary({ data }: { data: AppData }) {
  const [params, setParams] = useSearchParams();
  const view: View = params.get('vista') === 'lista' ? 'lista' : 'dia';
  const overlaps = useMemo(() => detectOverlaps(data.activities), [data.activities]);
  const flightDays = useMemo(() => flightDates(data.bookings), [data.bookings]);
  const transitDays = useMemo(() => transitDates(data.bookings), [data.bookings]);
  const bookings = useMemo(() => new Map(data.bookings.map((b) => [b.id, b])), [data.bookings]);

  const dates = useMemo(() => {
    const set = new Set<string>(data.days.map((d) => d.date));
    data.activities.forEach((a) => set.add(a.date));
    return [...set].sort();
  }, [data.days, data.activities]);

  const today = data.trip ? nowInZone(data.trip.tz).date : null;
  const requested = params.get('fecha');
  const selected =
    requested && dates.includes(requested) ? requested : today && dates.includes(today) ? today : (dates[0] ?? null);

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  if (!data.trip && data.activities.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays size={26} />}
        title="Crea primero el viaje"
        action={
          <LinkButton to="/viaje/editar" variant="primary">
            Crear viaje
          </LinkButton>
        }
      >
        Con las fechas del viaje se generan los días del itinerario.
      </EmptyState>
    );
  }

  return (
    <>
      <Segmented<View>
        label="Vista del itinerario"
        value={view}
        onChange={(v) => setParam('vista', v === 'dia' ? null : v)}
        options={[
          { value: 'dia', label: 'Por días' },
          { value: 'lista', label: 'Cronológica' },
        ]}
      />
      {view === 'dia' ? (
        <>
          <DayChips dates={dates} days={data.days} selected={selected} today={today} flights={flightDays} transit={transitDays} onSelect={(d) => setParam('fecha', d)} />
          {selected && (
            <DayView
              date={selected}
              day={data.days.find((d) => d.date === selected) ?? null}
              dayNumber={data.days.findIndex((d) => d.date === selected) + 1 || null}
              totalDays={data.days.length}
              prevCity={data.days[data.days.findIndex((d) => d.date === selected) - 1]?.city || undefined}
              cities={data.trip?.cities ?? []}
              activities={data.activities.filter((a) => a.date === selected)}
              overlaps={overlaps}
              bookings={bookings}
              allBookings={data.bookings}
              prevDate={dates[dates.indexOf(selected) - 1] ?? null}
              nextDate={dates[dates.indexOf(selected) + 1] ?? null}
              onSelect={(d) => setParam('fecha', d)}
            />
          )}
        </>
      ) : (
        <ChronoList activities={data.activities} overlaps={overlaps} bookings={bookings} />
      )}
    </>
  );
}

function CalendarButton() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="ghost"
      icon={<CalendarPlus size={24} />}
      label="Añadir el itinerario al Calendario del iPhone con avisos"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const r = await shareCalendar();
          if (r.outcome !== 'cancelled') toast.show(`Calendario preparado: ${r.count} eventos con aviso`);
        } catch (e) {
          toast.error(errorMessage(e));
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}

function weekday(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const text = new Date(Date.UTC(y ?? 2000, (m ?? 1) - 1, d ?? 1, 12)).toLocaleDateString('es-ES', { weekday: 'short', timeZone: 'UTC' });
  return text.replace('.', '');
}

function DayChips({ dates, days, selected, today, flights, transit, onSelect }: { dates: string[]; days: Day[]; selected: string | null; today: string | null; flights: Set<string>; transit: Set<string>; onSelect: (d: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [selected]);
  const byDate = new Map(days.map((d) => [d.date, d]));
  return (
    <div className="chips day-strip" ref={ref} role="group" aria-label="Días del viaje">
      {dates.map((date) => {
        const day = byDate.get(date);
        const dayNumber = days.findIndex((d) => d.date === date) + 1;
        const isFlight = flights.has(date);
        const isTransit = transit.has(date) && !isFlight;
        return (
          <button
            key={date}
            type="button"
            className={`day-chip${day ? '' : ' is-outside'}${isFlight ? ' has-flight' : ''}${isTransit ? ' has-transit' : ''}${date === today ? ' is-today' : ''}`}
            aria-pressed={date === selected}
            onClick={() => onSelect(date)}
            aria-label={`${formatDateLong(date)}${day?.city ? `, ${day.city}` : ''}${isFlight ? ', día de vuelo' : ''}${transit.has(date) ? ', día de traslado en tren' : ''}`}
          >
            <span className="dc-week">{weekday(date)}</span>
            <strong className="dc-num">{Number(date.slice(8, 10))}</strong>
            <span className="dc-city">{day ? day.city || `Día ${dayNumber}` : 'Fuera'}</span>
            {(isFlight || isTransit) && (
              <span className="dc-icon" aria-hidden="true">
                {isFlight ? <Plane size={12} /> : <TrainFront size={12} />}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface ListProps {
  overlaps: Map<string, string[]>;
  bookings: Map<string, Booking>;
}

function DayView({ date, day, dayNumber, totalDays, cities, prevCity, activities, overlaps, bookings, allBookings, prevDate, nextDate, onSelect }: ListProps & { prevDate: string | null; nextDate: string | null; onSelect: (d: string) => void; date: string; day: Day | null; dayNumber: number | null; totalDays: number; cities: string[]; prevCity?: string; activities: Activity[]; allBookings: Booking[] }) {
  const toast = useToast();
  const sorted = [...activities].sort((a, b) => a.order - b.order);
  const flights = flightsOnDate(date, allBookings);
  const transfers = transfersOnDate(date, allBookings);
  const dayBookings = bookingsOnDate(date, allBookings, activities);

  const move = async (id: string, to: number) => {
    try {
      await moveActivity(getDb(), id, to);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const doneCount = sorted.filter((a) => a.status === 'hecha').length;

  return (
    <section className="stack" aria-label={formatDateLong(date)}>
      <div className="day-nav">
        <button type="button" disabled={!prevDate} onClick={() => prevDate && onSelect(prevDate)}>
          <ChevronLeft size={20} aria-hidden="true" /> Día anterior
        </button>
        <button type="button" disabled={!nextDate} onClick={() => nextDate && onSelect(nextDate)}>
          Día siguiente <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>
      <DayHeader
        date={date}
        title={capitalize(formatDayLong(date))}
        day={day}
        dayNumber={dayNumber}
        totalDays={totalDays}
        cities={cities}
        prevCity={prevCity}
        bookings={allBookings}
      />
      <FlightDayCard flights={flights} />
      <TransferDayCard transfers={transfers} from={prevCity} to={day?.city} />
      <DayBookings bookings={dayBookings} />

      <div className="spread">
        <h3 className="section-title">
          Actividades del día
          {sorted.length > 0 && <span className="day-count"> · {doneCount} de {sorted.length} hechas</span>}
        </h3>
        {sorted.length > 1 && !isChronological(sorted) && (
          <Button
            small
            variant="secondary"
            icon={<ArrowDownUp size={16} />}
            onClick={() => sortDayByTime(getDb(), date).catch((e: unknown) => toast.error(errorMessage(e)))}
          >
            Ordenar por hora
          </Button>
        )}
      </div>
      {sorted.length === 0 ? (
        <EmptyState icon={<MapPin size={26} />} title="Aún no hay actividades este día">
          Una actividad es algo que haréis ese día: una visita, una comida o un traslado. Añádela con su hora y su lugar.
        </EmptyState>
      ) : (
        <div className="ac-list">
        <ReorderList
          label={`Actividades del ${formatDateShort(date)}`}
          items={sorted}
          onMove={move}
          renderItem={(a, i, handle) => (
            <ActivityCard
              activity={a}
              index={i}
              total={sorted.length}
              handle={handle}
              overlapsWith={(overlaps.get(a.id) ?? []).map((id) => activities.find((x) => x.id === id)?.title ?? '')}
              booking={a.bookingId ? (bookings.get(a.bookingId) ?? null) : null}
              onMove={move}
            />
          )}
        />
        </div>
      )}
      <LinkButton to={`/itinerario/nueva?fecha=${date}`} variant="primary" block icon={<Plus size={20} />}>
        Añadir actividad
      </LinkButton>
    </section>
  );
}

function ChronoList({ activities, overlaps, bookings }: ListProps & { activities: Activity[] }) {
  if (activities.length === 0)
    return (
      <EmptyState icon={<CalendarDays size={26} />} title="Aún no hay actividades" action={<LinkButton to="/itinerario/nueva" variant="primary" icon={<Plus size={18} />}>Añadir actividad</LinkButton>} />
    );
  const sorted = [...activities].sort(
    (a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '99:99').localeCompare(b.startTime ?? '99:99') || a.order - b.order,
  );
  const groups = new Map<string, Activity[]>();
  sorted.forEach((a) => groups.set(a.date, [...(groups.get(a.date) ?? []), a]));
  return (
    <div className="stack-lg">
      {[...groups.entries()].map(([date, list]) => (
        <section key={date} className="stack" aria-label={formatDateLong(date)}>
          <h2 className="section-title">{formatDateLong(date)}</h2>
          <ul className="reorder-list ac-list">
            {list.map((a) => (
              <li key={a.id} className="reorder-item">
                <ActivityCard
                  activity={a}
                  overlapsWith={(overlaps.get(a.id) ?? []).map((id) => activities.find((x) => x.id === id)?.title ?? '')}
                  booking={a.bookingId ? (bookings.get(a.bookingId) ?? null) : null}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

interface CardProps {
  activity: Activity;
  overlapsWith: string[];
  booking: Booking | null;
  index?: number;
  total?: number;
  handle?: HandleProps;
  onMove?: (id: string, to: number) => void;
}

function ActivityCard({ activity: a, overlapsWith, booking, index, total, handle, onMove }: CardProps) {
  const toast = useToast();
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const warnings = activityWarnings(a);
  const route = activityDirectionsUrl(a);
  const done = a.status === 'hecha';
  const reorderable = handle && onMove && index !== undefined && total !== undefined;

  const setStatus = async (status: Activity['status']) => {
    try {
      await setActivityStatus(getDb(), a.id, status);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const copy = async (text: string) => {
    try {
      await copyText(text);
      toast.show('Dirección copiada');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <article className={`ac status-${a.status}${done ? ' is-done' : ''}${a.status === 'omitida' ? ' is-skipped' : ''}${overlapsWith.length > 0 ? ' has-clash' : ''}`} aria-label={a.title}>
      <div className="ac-row">
        {reorderable && (
          <span className="drag-handle" {...handle} aria-hidden="true" title="Arrastrar para reordenar">
            <GripVertical size={18} />
          </span>
        )}
        <div className="ac-time" aria-label={a.allDay ? 'Todo el día' : a.startTime ? `Hora ${a.startTime}` : 'Sin hora'}>
          {a.allDay ? (
            <span className="allday-pill">Todo el día</span>
          ) : (
            <>
              <strong>{a.startTime ?? '--:--'}</strong>
              {a.endTime && <span>{a.endTime}</span>}
            </>
          )}
        </div>
        <button type="button" className="ac-main" onClick={() => setMenu(true)} aria-label={`Opciones de «${a.title}»`}>
          <span className="ac-title break">{a.title}</span>
          {(a.location || a.durationMin) && (
            <span className="ac-loc break">
              {a.location && (
                <>
                  <MapPin size={14} aria-hidden="true" /> {a.location}
                </>
              )}
              {a.durationMin ? `${a.location ? ' · ' : ''}${a.durationMin} min` : ''}
            </span>
          )}
        </button>
        <div className="ac-side">
          {route && (
            <a className="ac-go" href={route} target="_blank" rel="noopener noreferrer" aria-label={`Cómo llegar a «${a.title}»`}>
              <Navigation size={18} aria-hidden="true" />
            </a>
          )}
          <button
            type="button"
            className={`act-check${done ? ' is-done' : ''}`}
            aria-pressed={done}
            aria-label={done ? `Marcar «${a.title}» como pendiente` : `Marcar «${a.title}» como hecha`}
            onClick={() => void setStatus(done ? 'pendiente' : 'hecha')}
          >
            <Check size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
      {(booking || overlapsWith.length > 0 || warnings.length > 0 || a.status === 'omitida') && (
        <div className="ac-extra">
          {a.status === 'omitida' && <StatusTag tone="neutral">Omitida</StatusTag>}
          {booking && (
            <Link to={`/reservas/${booking.id}`} className="tag tag-info" style={{ textDecoration: 'none' }}>
              <Ticket size={12} aria-hidden="true" /> {booking.name}
            </Link>
          )}
          {overlapsWith.length > 0 && (
            <StatusTag tone="danger" icon={<AlertTriangle size={12} />}>
              Se solapa con {overlapsWith.map((t) => `«${t}»`).join(', ')}
            </StatusTag>
          )}
          {warnings.length > 0 && (
            <span className="ac-missing">
              <AlertTriangle size={12} aria-hidden="true" /> {warnings.join(' · ')}
            </span>
          )}
        </div>
      )}

      <BottomSheet open={menu} title={a.title} onClose={() => setMenu(false)}>
        <div className="stack">
          <LinkButton to={`/itinerario/${a.id}/editar`} block icon={<Pencil size={18} />}>
            Editar
          </LinkButton>
          {route && (
            <>
              <a className="btn btn-primary btn-block" href={route} target="_blank" rel="noopener noreferrer">
                <Navigation size={18} aria-hidden="true" /> Cómo llegar (Google Maps)
              </a>
              <a className="btn btn-secondary btn-block" href={activityDirectionsUrl(a, 'walking') ?? route} target="_blank" rel="noopener noreferrer">
                <Navigation size={18} aria-hidden="true" /> Cómo llegar a pie
              </a>
            </>
          )}
          {reorderable && (
            <div className="input-row">
              <Button icon={<ArrowUp size={18} />} disabled={index === 0} onClick={() => { onMove(a.id, index - 1); setMenu(false); }}>
                Subir
              </Button>
              <Button icon={<ArrowDown size={18} />} disabled={index === total - 1} onClick={() => { onMove(a.id, index + 1); setMenu(false); }}>
                Bajar
              </Button>
            </div>
          )}
          {a.address && (
            <Button block icon={<Copy size={18} />} onClick={() => { void copy(a.address); setMenu(false); }}>
              Copiar dirección
            </Button>
          )}
          {a.status !== 'omitida' ? (
            <Button block icon={<SkipForward size={18} />} onClick={() => { void setStatus('omitida'); setMenu(false); }}>
              Marcar como omitida
            </Button>
          ) : (
            <Button block icon={<RotateCcw size={18} />} onClick={() => { void setStatus('pendiente'); setMenu(false); }}>
              Volver a pendiente
            </Button>
          )}
          <Button block icon={<Trash2 size={18} />} style={{ color: 'var(--c-danger)' }} onClick={() => { setMenu(false); setConfirm(true); }}>
            Eliminar actividad
          </Button>
        </div>
      </BottomSheet>
      <ConfirmDialog
        open={confirm}
        title="¿Eliminar esta actividad?"
        message={<>Se borrará «{a.title}» del itinerario. No se puede deshacer.</>}
        confirmLabel="Eliminar"
        danger
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          try {
            await deleteActivity(getDb(), a.id);
            toast.show('Actividad eliminada');
          } catch (e) {
            toast.error(errorMessage(e));
          }
          setConfirm(false);
        }}
      />
    </article>
  );
}
