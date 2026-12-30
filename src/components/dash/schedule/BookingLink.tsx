import { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useLanguage } from "@/contexts/LanguageContext";
import { useCalendarSettings } from "@/hooks/useCalendarSettings";
import { useToast } from "@/hooks/use-toast";
import { Loaded, Panel, PanelLink } from "../DashUI";
import { dayKey, fill, useDates } from "./time";
import { useOpenHours } from "./useSchedule";

const BASE = "startupfactoryhub.com/meet/";

/** The member's public booking page: its address, its rules, and whether it offers any hours. */
export default function BookingLink({ date, onHours, className }: { date: Date; onHours?: () => void; className?: string }) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const dates = useDates();
  const { settings, loading, createOrUpdateSettings } = useCalendarSettings();
  const hours = useOpenHours();
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState<"any" | "day" | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ booking_slug: "", default_duration: 30, buffer_minutes: 10, is_booking_enabled: true });

  useEffect(() => {
    if (!settings) return;
    const { booking_slug, default_duration, buffer_minutes, is_booking_enabled } = settings;
    setForm({ booking_slug, default_duration, buffer_minutes, is_booking_enabled });
  }, [settings]);

  const copy = async (which: "any" | "day") => {
    const url = `https://${BASE}${settings!.booking_slug}${which === "day" ? `?date=${dayKey(date)}` : ""}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(which);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      toast({ title: t("sched.copyFailed"), description: url });
    }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await createOrUpdateSettings({ ...form, booking_slug: form.booking_slug.replace(/^-+|-+$/g, "") });
    setSaving(false);
    setEditing(false);
  };
  const number = (key: "default_duration" | "buffer_minutes", options: number[]) => (
    <div className="space-y-2">
      <Label htmlFor={key}>{t(`sched.link.${key}`)}</Label>
      <select id={key} value={form[key]} onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })} className="sched-field">
        {[...new Set([...options, form[key]])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{fill(t("sched.min"), { n })}</option>)}
      </select>
    </div>
  );

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const open = hours.data?.some((h) => h.day_of_week === date.getDay()) && date >= today;

  return (
    <Panel
      title={t("sched.link")}
      className={className}
      action={!loading && settings && !editing && <PanelLink onClick={() => setEditing(true)}>{t("sched.link.edit")}</PanelLink>}
    >
      {loading && !settings ? <div aria-hidden="true" className="h-5 w-2/3 animate-pulse rounded bg-muted" /> : editing || !settings ? (
        <form onSubmit={save} className="space-y-4">
          {!settings && <p className="text-sm text-muted-foreground">{t("sched.link.none")}</p>}
          <div className="space-y-2">
            <Label htmlFor="booking-slug">{t("sched.link.slug")}</Label>
            <div className="sched-slug">
              <span className="max-sm:hidden">{BASE}</span>
              <input
                id="booking-slug"
                required
                value={form.booking_slug}
                onChange={(e) => setForm({ ...form, booking_slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {number("default_duration", [15, 30, 45, 60])}
            {number("buffer_minutes", [0, 5, 10, 15, 30])}
          </div>
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="booking-on">{t("sched.link.on")}</Label>
            <Switch id="booking-on" checked={form.is_booking_enabled} onCheckedChange={(on) => setForm({ ...form, is_booking_enabled: on })} />
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving || !form.booking_slug} className="sched-btn sched-btn-main">{t("sched.link.save")}</button>
            {settings && <button type="button" onClick={() => setEditing(false)} className="sched-btn">{t("sched.link.back")}</button>}
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <p dir="ltr" className="break-all font-mono text-sm">{BASE}<strong>{settings.booking_slug}</strong></p>
          {!settings.is_booking_enabled ? <p className="text-sm text-muted-foreground">{t("sched.link.off")}</p> : (
            <>
              <Loaded query={hours} lines={1}>
                {(all) => (
                  <p className="text-sm text-muted-foreground">
                    {all.length ? fill(t("sched.link.about"), { n: settings.default_duration }) : t("sched.link.noHours")}
                  </p>
                )}
              </Loaded>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => copy("any")} className="sched-btn sched-btn-main">{t(copied === "any" ? "sched.link.copied" : "sched.link.copy")}</button>
                {open && (
                  <button type="button" onClick={() => copy("day")} className="sched-btn">
                    {copied === "day" ? t("sched.link.copied") : fill(t("sched.link.copyDay"), { day: dates.short(date) })}
                  </button>
                )}
              </div>
            </>
          )}
          {onHours && <PanelLink onClick={onHours}>{t("sched.hoursEdit")}</PanelLink>}
        </div>
      )}
    </Panel>
  );
}
