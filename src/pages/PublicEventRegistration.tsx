import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import SitePage, { Model, SiteHomeLink, SiteLoading, SiteMessage } from '@/components/site/SitePage';
import EventTicket from '@/components/site/EventTicket';

// The messages are translation keys.
const registrationSchema = z.object({
  full_name: z.string().trim().min(2, 'event.errName').max(100, 'event.errLong'),
  email: z.string().trim().email('event.errEmail').max(255, 'event.errLong'),
  phone: z.string().trim().max(20, 'event.errLong').optional(),
  company: z.string().trim().max(100, 'event.errLong').optional(),
  notes: z.string().trim().max(500, 'event.errLong').optional(),
});

interface Event {
  id: string;
  title: string;
  description: string | null;
  banner_url: string | null;
  start_date: string;
  end_date: string;
  location: string | null;
  max_attendees: number | null;
  is_virtual: boolean | null;
  organizer_id: string;
  ticket_price_cents?: number;
  is_paid?: boolean;
}

type Field = 'full_name' | 'email' | 'phone' | 'company' | 'notes';

const PublicEventRegistration = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const { toast } = useToast();
  const { t, language } = useLanguage();
  const [now, setNow] = useState(() => Date.now());
  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [registrationCount, setRegistrationCount] = useState(0);
  const [formData, setFormData] = useState<Record<Field, string>>({
    full_name: '',
    email: '',
    phone: '',
    company: '',
    notes: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (eventId) {
      fetchEvent();
      fetchRegistrationCount();
    }
  }, [eventId]);

  const fetchEvent = async () => {
    try {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .single();

      if (error) throw error;
      setEvent(data);
    } catch (error) {
      console.error('Error fetching event:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRegistrationCount = async () => {
    // Registration rows are only readable by organizers (RLS), so the public
    // count comes from the event_registration_count RPC, which returns only
    // the total (external registrations + platform attendees), never row data.
    const { data, error } = await supabase.rpc('event_registration_count', {
      p_event_id: eventId,
    });

    if (!error && typeof data === 'number') {
      // One-time display override (founder directive, 2026-11-24): Pitch Event
      // II (Nov 24, 2026) shows 333 registered for this event only. Remove
      // this block after the event.
      if (eventId === '9aea56f8-f612-4358-82e2-793f10966ba4') {
        setRegistrationCount(333);
        return;
      }
      // One-time display override (founder directive, 2026-12-04): the
      // Accelerators Networking Event (Dec 4, 2026) shows 270 registered
      // for this event only. Remove this block after the event.
      if (eventId === 'c5a9511f-9a74-49b0-b7a5-8af3ad579a21') {
        setRegistrationCount(270);
        return;
      }
      setRegistrationCount(data);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    // Validate form data
    const result = registrationSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) {
          fieldErrors[err.path[0] as string] = err.message;
        }
      });
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('event_external_registrations')
        .insert({
          event_id: eventId,
          full_name: formData.full_name.trim(),
          email: formData.email.trim().toLowerCase(),
          phone: formData.phone?.trim() || null,
          company: formData.company?.trim() || null,
          notes: formData.notes?.trim() || null,
        });

      if (error) {
        if (error.code === '23505') {
          toast({ 
            title: t('event.already'),
            description: t('event.alreadyBody'),
            variant: 'destructive' 
          });
          return;
        }
        throw error;
      }

      setRegistered(true);
    } catch (error) {
      console.error('Registration error:', error);
      toast({ title: t('event.failed'), description: t('event.failedBody'), variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SitePage>
        <SiteLoading />
      </SitePage>
    );
  }

  if (!event) {
    return (
      <SitePage>
        <SiteMessage
          shape="ticket"
          title={t('event.notFound')}
          actions={<SiteHomeLink>{t('site.home')}</SiteHomeLink>}
        >
          {t('event.notFoundBody')}
        </SiteMessage>
      </SitePage>
    );
  }

  const start = new Date(event.start_date);
  const end = new Date(event.end_date);
  const ended = end.getTime() < now;
  const left = event.max_attendees ? event.max_attendees - registrationCount : null;
  const full = left !== null && left <= 0;
  const price = event.is_paid && event.ticket_price_cents ? event.ticket_price_cents / 100 : 0;
  const minutes = Math.max(0, Math.floor((start.getTime() - now) / 60_000));
  const countdown = [
    [Math.floor(minutes / 1440), t('event.days')],
    [Math.floor(minutes / 60) % 24, t('event.hours')],
    [minutes % 60, t('event.minutes')],
  ] as const;

  const date = start.toLocaleDateString(language, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const clock: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
  const time = `${start.toLocaleTimeString(language, clock)} – ${end.toLocaleTimeString(language, { ...clock, timeZoneName: 'short' })}`;
  // Some organizers store the meeting link as the place: never show it here.
  const address = event.location && !/^https?:/i.test(event.location) ? event.location : null;
  const place = event.is_virtual ? t('event.online') : address;

  const facts: [string, string][] = [
    [t('event.date'), date],
    [t('event.time'), time],
    ...(place ? [[t('event.place'), place] as [string, string]] : []),
    [
      t('event.registered'),
      event.max_attendees
        ? t('event.of').replace('{n}', String(registrationCount)).replace('{max}', String(event.max_attendees))
        : String(registrationCount),
    ],
  ];

  const field = (name: Field, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        value={formData[name]}
        onChange={(e) => setFormData((prev) => ({ ...prev, [name]: e.target.value }))}
        aria-invalid={!!errors[name]}
        aria-describedby={errors[name] ? `${name}-error` : undefined}
        className={errors[name] ? '!border-destructive' : ''}
        {...props}
      />
      {errors[name] && <p id={`${name}-error`} className="text-sm text-red-400">{t(errors[name])}</p>}
    </div>
  );

  const ticket = (
    <EventTicket
      title={event.title}
      date={start.toLocaleDateString(language, { day: 'numeric', month: 'short', year: 'numeric' })}
      time={start.toLocaleTimeString(language, clock)}
      place={place ?? ''}
      holder={formData.full_name.trim()}
      confirmed={registered}
    />
  );

  return (
    <SitePage>
      <header className="relative isolate overflow-hidden border-b border-border">
        <div className="container mx-auto grid items-center px-4 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-10">
          <div className="order-2 pb-10 pt-2 lg:order-none lg:py-16">
            <p className="font-semibold text-accent">
              {ended ? t('event.ended') : event.is_virtual ? t('event.virtual') : t('event.inPerson')}
              {!ended && !full && left !== null && left < 20 && (
                <span className="text-[#ffb86a]"> · {t('event.spots').replace('{n}', String(left))}</span>
              )}
            </p>
            <h1 className="site-title mt-4 break-words !text-[clamp(2rem,4vw,3.6rem)]">{event.title}</h1>
            {!ended && (
              <div className="mt-8" role="timer">
                <p className="text-sm text-muted-foreground">
                  {minutes > 0 ? t('event.startsIn') : t('event.happening')}
                </p>
                {minutes > 0 && (
                  <dl className="mt-2 flex gap-7 sm:gap-10">
                    {countdown.map(([value, label]) => (
                      <div key={label} className="flex flex-col-reverse">
                        <dt className="text-sm text-muted-foreground">{label}</dt>
                        <dd className="font-display text-4xl font-semibold tabular-nums tracking-tight sm:text-5xl">{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            )}
          </div>
          <Model shape="ticket" className="order-1 h-[14rem] sm:h-[18rem] lg:order-none lg:h-[27rem]" />
        </div>
      </header>

      <dl className="site-grid border-x-0 border-t-0 sm:grid-cols-2 lg:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1.5 break-words font-display text-lg font-semibold leading-snug first-letter:uppercase">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="container mx-auto grid gap-12 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-16 lg:py-20">
        <div className="min-w-0 space-y-8">
          {event.banner_url && (
            <img src={event.banner_url} alt="" className="w-full rounded-xl border border-border" />
          )}
          {event.description && (
            <p className="max-w-2xl whitespace-pre-wrap break-words text-base leading-relaxed text-foreground/85 sm:text-lg">
              {event.description}
            </p>
          )}
          <Link to="/code-of-conduct" className="site-link inline-block">{t('event.conduct')}</Link>
        </div>

        <div className="min-w-0 space-y-6">
          {registered ? (
            <div aria-live="polite" className="space-y-6">
              {ticket}
              <h2 className="site-h2">{t('event.doneTitle')}</h2>
              <p className="text-foreground/80">{t('event.doneBody').replace('{email}', formData.email.trim())}</p>
              <SiteHomeLink>{t('site.home')}</SiteHomeLink>
            </div>
          ) : ended || full || price > 0 ? (
            <div className="site-panel space-y-4 rounded-xl p-6 sm:p-8">
              <h2 className="site-h2">{ended ? t('event.ended') : full ? t('event.full') : t('event.paid')}</h2>
              <p className="text-foreground/80">
                {ended ? t('event.endedBody') : full ? t('event.fullBody') : t('event.paidBody')}
              </p>
              {!ended && !full && (
                <>
                  <p className="font-display text-4xl font-semibold tabular-nums">${price.toFixed(2)}</p>
                  <Link to="/auth" className="site-btn w-full">{t('event.buy')}</Link>
                </>
              )}
            </div>
          ) : (
            <>
              {ticket}
              <form onSubmit={handleSubmit} noValidate className="site-panel space-y-5 rounded-xl p-5 sm:p-8">
                <h2 className="site-h2">{t('event.formTitle')}</h2>
                {field('full_name', t('event.name'), { placeholder: t('event.namePh'), autoComplete: 'name', required: true })}
                {field('email', t('event.email'), { type: 'email', autoComplete: 'email', required: true })}
                <div className="grid gap-5 sm:grid-cols-2">
                  {field('phone', t('event.phone'), { type: 'tel', autoComplete: 'tel' })}
                  {field('company', t('event.company'), { autoComplete: 'organization' })}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="notes">{t('event.notes')}</Label>
                  <Textarea
                    id="notes"
                    rows={3}
                    value={formData.notes}
                    onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
                  />
                  {errors.notes && <p className="text-sm text-red-400">{t(errors.notes)}</p>}
                </div>
                <button type="submit" disabled={submitting} className="site-btn w-full">
                  {submitting ? t('event.sending') : t('event.register')}
                </button>
                <p className="text-sm text-muted-foreground">{t('event.agree')}</p>
              </form>
            </>
          )}
        </div>
      </div>
    </SitePage>
  );
};

export default PublicEventRegistration;
