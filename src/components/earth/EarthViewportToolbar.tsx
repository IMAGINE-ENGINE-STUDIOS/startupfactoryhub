import { mt } from '@/translations/map';
import { format, getDaysInMonth } from 'date-fns';
import { Play, Pause, SkipBack, SkipForward, Calendar, ChevronLeft, ChevronRight, Sun, Moon, CalendarDays, Radio, Clock, Zap, CheckCircle2, XCircle, Loader2, Satellite, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TemporalMode, DayNightMode, GibsTime } from '@/hooks/useEarthIntelligence';

interface EarthViewportToolbarProps {
  // Timeline (precipitation real-time)
  isTimelineVisible: boolean;
  isPlaying: boolean;
  onTogglePlayback: () => void;
  onStepFrame: (direction: 1 | -1) => void;
  currentFrameTime: Date | null;
  frameCount: number;
  currentFrameIndex: number;
  onFrameChange: (index: number) => void;
  // Date selection (GIBS layers)
  isDatePickerVisible: boolean;
  selectedDate: Date;
  selectedMonth: Date;
  onDateChange: (date: Date) => void;
  onMonthChange: (date: Date) => void;
  // Time-of-day selection
  selectedTime: GibsTime;
  onTimeChange: (time: GibsTime) => void;
  // Temporal controls
  temporalMode: TemporalMode;
  onTemporalModeChange: (mode: TemporalMode) => void;
  dayNightMode: DayNightMode;
  onDayNightModeChange: (mode: DayNightMode) => void;
  precipMode: 'realtime' | 'monthly';
  onPrecipModeChange: (mode: 'realtime' | 'monthly') => void;
  // Active dataset capabilities
  activeHasDayNight: boolean;
  activeHasDaily: boolean;
  activeHasMonthly: boolean;
  activeHasTimelineOption: boolean;
  onJumpToLatest?: () => void;
  onRefreshNow?: () => void;
  isRefreshing?: boolean;
  // NOAA data availability indicator
  noaaDataStatus?: 'idle' | 'checking' | 'available' | 'unavailable' | 'latest';
  noaaProbedAt?: Date | null;
  activeNoaaDatasetName?: string | null;
}


export const EarthViewportToolbar = ({
  isTimelineVisible,
  isPlaying,
  onTogglePlayback,
  onStepFrame,
  currentFrameTime,
  frameCount,
  currentFrameIndex,
  onFrameChange,
  isDatePickerVisible,
  selectedDate,
  selectedMonth,
  onDateChange,
  onMonthChange,
  selectedTime,
  onTimeChange,
  temporalMode,
  onTemporalModeChange,
  dayNightMode,
  onDayNightModeChange,
  precipMode,
  onPrecipModeChange,
  activeHasDayNight,
  activeHasDaily,
  activeHasMonthly,
  activeHasTimelineOption,
  onJumpToLatest,
  onRefreshNow,
  isRefreshing = false,
  noaaDataStatus = 'idle',
  noaaProbedAt = null,
  activeNoaaDatasetName = null,

}: EarthViewportToolbarProps) => {
  const hasAnyActive = isTimelineVisible || isDatePickerVisible || activeHasDayNight || (activeHasDaily && activeHasMonthly) || activeHasTimelineOption || (noaaDataStatus !== 'idle' && !!activeNoaaDatasetName) || !!onRefreshNow;
  if (!hasAnyActive) return null;

  const stepDay = (dir: number) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + dir);
    onDateChange(d);
  };

  const stepMonth = (dir: number) => {
    const d = new Date(selectedMonth);
    d.setMonth(d.getMonth() + dir);
    d.setDate(1); // GIBS monthly layers require 1st of month
    onMonthChange(d);
  };

  const handleMonthSelect = (monthIndex: string) => {
    const m = parseInt(monthIndex, 10);
    if (temporalMode === 'daily') {
      const d = new Date(selectedDate);
      d.setMonth(m);
      const maxDay = getDaysInMonth(d);
      if (d.getDate() > maxDay) d.setDate(maxDay);
      onDateChange(d);
    } else {
      const d = new Date(selectedMonth);
      d.setMonth(m);
      d.setDate(1);
      onMonthChange(d);
    }
  };

  const handleDaySelect = (day: string) => {
    const d = new Date(selectedDate);
    d.setDate(parseInt(day, 10));
    onDateChange(d);
  };

  const handleYearSelect = (year: string) => {
    const y = parseInt(year, 10);
    if (temporalMode === 'daily') {
      const d = new Date(selectedDate);
      d.setFullYear(y);
      const maxDay = getDaysInMonth(d);
      if (d.getDate() > maxDay) d.setDate(maxDay);
      onDateChange(d);
    } else {
      const d = new Date(selectedMonth);
      d.setFullYear(y);
      d.setDate(1);
      onMonthChange(d);
    }
  };

  const currentMonthIndex = temporalMode === 'daily' ? selectedDate.getMonth() : selectedMonth.getMonth();
  const currentYear = temporalMode === 'daily' ? selectedDate.getFullYear() : selectedMonth.getFullYear();
  const daysInMonth = temporalMode === 'daily' ? getDaysInMonth(selectedDate) : 1;
  const thisYear = new Date().getFullYear();
  const YEARS = Array.from({ length: thisYear - 1999 }, (_, i) => thisYear - i); // 2000..now

  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // Determine which date stepper to show based on temporal mode and dataset capabilities
  const effectiveMode: TemporalMode = activeHasDaily && !activeHasMonthly
    ? 'daily'
    : !activeHasDaily && activeHasMonthly
    ? 'monthly'
    : temporalMode;
  const showMonthlyStepper = isDatePickerVisible && effectiveMode === 'monthly' && activeHasMonthly;
  const showDailyStepper = isDatePickerVisible && effectiveMode === 'daily' && activeHasDaily;

  // NOAA data availability status (icon + label + color)
  const noaaStatusMeta = (() => {
    switch (noaaDataStatus) {
      case 'checking':
        return { icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />, label: mt("Checking NOAA"), color: 'bg-white/10 border-white/20 text-white/80' };
      case 'available':
        return { icon: <CheckCircle2 className="w-3.5 h-3.5" />, label: mt("NOAA data available"), color: 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200' };
      case 'unavailable':
        return { icon: <XCircle className="w-3.5 h-3.5" />, label: mt("No NOAA data for this time"), color: 'bg-red-500/20 border-red-400/40 text-red-200' };
      case 'latest':
        return { icon: <Satellite className="w-3.5 h-3.5" />, label: mt("Showing latest NOAA frame"), color: 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200' };
      default:
        return null;
    }
  })();
  const noaaSubLabel = (() => {
    if (!activeNoaaDatasetName) return '';
    if (temporalMode === 'monthly') return `${activeNoaaDatasetName} • ${format(selectedMonth, 'MMM yyyy')}`;
    return `${activeNoaaDatasetName} • ${format(selectedDate, 'MMM d, yyyy')} ${String(selectedTime.hour).padStart(2, '0')}:${String(selectedTime.minute).padStart(2, '0')}Z`;
  })();

  return (
    <div className="absolute bottom-[11.75rem] lg:bottom-20 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 sm:gap-2 flex-wrap justify-center max-w-[calc(100vw-0.5rem)] sm:max-w-[95vw] px-1">
      {/* NOAA data availability indicator */}
      {noaaStatusMeta && activeNoaaDatasetName && (
        <div
          title={noaaProbedAt ? `Checked ${format(noaaProbedAt, 'HH:mm:ss')} • ${noaaSubLabel}` : noaaSubLabel}
          className={cn(
            "flex items-center gap-1.5 px-3 h-9 rounded-2xl backdrop-blur-3xl border text-xs font-medium shadow-lg",
            noaaStatusMeta.color
          )}
        >
          {noaaStatusMeta.icon}
          <span>{noaaStatusMeta.label}</span>
        </div>
      )}

      {/* Mode toggles */}
      {activeHasDayNight && (
        <div className="flex items-center gap-0.5 px-1 py-1 rounded-2xl backdrop-blur-3xl bg-black/40 border border-white/10">
          <TogglePill
            active={dayNightMode === 'day'}
            onClick={() => onDayNightModeChange('day')}
            icon={<Sun className="w-3.5 h-3.5" />}
            label={mt('Day')}
          />
          <TogglePill
            active={dayNightMode === 'night'}
            onClick={() => onDayNightModeChange('night')}
            icon={<Moon className="w-3.5 h-3.5" />}
            label={mt('Night')}
          />
        </div>
      )}

      {activeHasDaily && activeHasMonthly && (
        <div className="flex items-center gap-0.5 px-1 py-1 rounded-2xl backdrop-blur-3xl bg-black/40 border border-white/10">
          <TogglePill
            active={temporalMode === 'daily'}
            onClick={() => onTemporalModeChange('daily')}
            icon={<CalendarDays className="w-3.5 h-3.5" />}
            label={mt('Daily')}
          />
          <TogglePill
            active={temporalMode === 'monthly'}
            onClick={() => onTemporalModeChange('monthly')}
            icon={<Calendar className="w-3.5 h-3.5" />}
            label={mt('Monthly')}
          />
        </div>
      )}

      {activeHasTimelineOption && (
        <div className="flex items-center gap-0.5 px-1 py-1 rounded-2xl backdrop-blur-3xl bg-black/40 border border-white/10">
          <TogglePill
            active={precipMode === 'realtime'}
            onClick={() => onPrecipModeChange('realtime')}
            icon={<Radio className="w-3.5 h-3.5" />}
            label={mt('Live')}
          />
          <TogglePill
            active={precipMode === 'monthly'}
            onClick={() => onPrecipModeChange('monthly')}
            icon={<Calendar className="w-3.5 h-3.5" />}
            label={mt('Monthly')}
          />
        </div>
      )}

      {/* Monthly date picker */}
      {/* Jump to Latest — only useful when a date-driven layer is active */}
      {isDatePickerVisible && onJumpToLatest && (
        <button
          onClick={onJumpToLatest}
          title={mt("Jump to latest available imagery")}
          className="flex items-center gap-1.5 px-3 h-9 rounded-2xl backdrop-blur-3xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30 hover:text-white text-xs font-medium transition-all shadow-lg"
        >
          <Zap className="w-3.5 h-3.5" />
          {mt('Jump to Latest')}
        </button>
      )}

      {/* Refresh now — force re-fetch of all NOAA/NASA tiles immediately */}
      {onRefreshNow && (
        <button
          onClick={onRefreshNow}
          disabled={isRefreshing}
          title={mt("Force re-fetch of latest NOAA/NASA frames")}
          className={cn(
            "flex items-center gap-1.5 px-3 h-9 rounded-2xl backdrop-blur-3xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-100 hover:bg-emerald-500/30 hover:text-white text-xs font-medium transition-all shadow-lg",
            isRefreshing && "opacity-70 cursor-wait"
          )}
        >
          <RefreshCw className={cn("w-3.5 h-3.5", isRefreshing && "animate-spin")} />
          {isRefreshing ? mt('Refreshing…') : mt("Refresh now")}
        </button>
      )}


      {showMonthlyStepper && (

        <div className="flex items-center gap-1 px-2 py-1.5 rounded-2xl backdrop-blur-3xl bg-black/40 border border-white/10">
          <ToolbarButton
            icon={<ChevronLeft className="w-3.5 h-3.5" />}
            onClick={() => stepMonth(-1)}
            label="Previous month"
            small
          />
          <Select value={String(currentMonthIndex)} onValueChange={handleMonthSelect}>
            <SelectTrigger className="h-7 w-[76px] bg-black/40 border-white/10 text-white/80 text-xs rounded-lg focus:ring-0 focus:ring-offset-0 px-2">
              <Calendar className="w-3 h-3 text-white/60 mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-black/80 border-white/10 backdrop-blur-xl">
              {MONTH_NAMES.map((name, idx) => (
                <SelectItem key={idx} value={String(idx)} className="text-xs text-white/80 focus:bg-white/10 focus:text-white">
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(currentYear)} onValueChange={handleYearSelect}>
            <SelectTrigger className="h-7 w-[68px] bg-black/40 border-white/10 text-white/80 text-xs rounded-lg focus:ring-0 focus:ring-offset-0 px-2">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-black/80 border-white/10 backdrop-blur-xl max-h-60">
              {YEARS.map((y) => (
                <SelectItem key={y} value={String(y)} className="text-xs text-white/80 focus:bg-white/10 focus:text-white">
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ToolbarButton
            icon={<ChevronRight className="w-3.5 h-3.5" />}
            onClick={() => stepMonth(1)}
            label="Next month"
            small
          />
        </div>
      )}

      {/* Daily date picker */}
      {showDailyStepper && (
        <div className="flex items-center gap-1 px-2 py-1.5 rounded-2xl backdrop-blur-3xl bg-black/40 border border-white/10">
          <ToolbarButton
            icon={<ChevronLeft className="w-3.5 h-3.5" />}
            onClick={() => stepDay(-1)}
            label="Previous day"
            small
          />
          <Select value={String(currentMonthIndex)} onValueChange={handleMonthSelect}>
            <SelectTrigger className="h-7 w-[74px] bg-black/40 border-white/10 text-white/80 text-xs rounded-lg focus:ring-0 focus:ring-offset-0 px-2">
              <Calendar className="w-3 h-3 text-white/60 mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-black/80 border-white/10 backdrop-blur-xl">
              {MONTH_NAMES.map((name, idx) => (
                <SelectItem key={idx} value={String(idx)} className="text-xs text-white/80 focus:bg-white/10 focus:text-white">
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(selectedDate.getDate())} onValueChange={handleDaySelect}>
            <SelectTrigger className="h-7 w-[56px] bg-black/40 border-white/10 text-white/80 text-xs rounded-lg focus:ring-0 focus:ring-offset-0 px-2">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-black/80 border-white/10 backdrop-blur-xl max-h-60">
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => (
                <SelectItem key={day} value={String(day)} className="text-xs text-white/80 focus:bg-white/10 focus:text-white">
                  {day}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(currentYear)} onValueChange={handleYearSelect}>
            <SelectTrigger className="h-7 w-[68px] bg-black/40 border-white/10 text-white/80 text-xs rounded-lg focus:ring-0 focus:ring-offset-0 px-2">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-black/80 border-white/10 backdrop-blur-xl max-h-60">
              {YEARS.map((y) => (
                <SelectItem key={y} value={String(y)} className="text-xs text-white/80 focus:bg-white/10 focus:text-white">
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {/* Time-of-day selector */}
          <div className="flex items-center gap-0.5">
            <Clock className="w-3 h-3 text-white/40" />
            <Select
              value={String(selectedTime.hour)}
              onValueChange={(h) => onTimeChange({ ...selectedTime, hour: parseInt(h, 10) })}
            >
              <SelectTrigger className="h-7 w-[52px] bg-black/40 border-white/10 text-white/80 text-xs rounded-lg focus:ring-0 focus:ring-offset-0 px-1.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-black/80 border-white/10 backdrop-blur-xl max-h-60">
                {Array.from({ length: 24 }, (_, i) => i).map((h) => (
                  <SelectItem key={h} value={String(h)} className="text-xs text-white/80 focus:bg-white/10 focus:text-white">
                    {String(h).padStart(2, '0')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-xs text-white/40">:</span>
            <Select
              value={String(selectedTime.minute)}
              onValueChange={(m) => onTimeChange({ ...selectedTime, minute: parseInt(m, 10) })}
            >
              <SelectTrigger className="h-7 w-[52px] bg-black/40 border-white/10 text-white/80 text-xs rounded-lg focus:ring-0 focus:ring-offset-0 px-1.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-black/80 border-white/10 backdrop-blur-xl max-h-60">
                {Array.from({ length: 12 }, (_, i) => i * 5).map((m) => (
                  <SelectItem key={m} value={String(m)} className="text-xs text-white/80 focus:bg-white/10 focus:text-white">
                    {String(m).padStart(2, '0')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <ToolbarButton
            icon={<ChevronRight className="w-3.5 h-3.5" />}
            onClick={() => stepDay(1)}
            label="Next day"
            small
          />
        </div>
      )}

      {/* Timeline timestamp */}
      {isTimelineVisible && currentFrameTime && (
        <div className="px-2 py-1.5 rounded-xl backdrop-blur-3xl bg-black/40 border border-white/10 text-xs text-white/80 font-mono">
          {format(currentFrameTime, 'MM-dd HH:mm')} UTC
        </div>
      )}

      {/* Timeline slider */}
      {isTimelineVisible && frameCount > 1 && (
        <div className="w-40 px-3 py-1.5 rounded-xl backdrop-blur-3xl bg-black/40 border border-white/10">
          <Slider
            value={[currentFrameIndex]}
            min={0}
            max={frameCount - 1}
            step={1}
            onValueChange={([val]) => onFrameChange(val)}
            className="w-full"
          />
        </div>
      )}

      {/* Playback controls */}
      {isTimelineVisible && (
        <>
          <ToolbarButton
            icon={<SkipBack className="w-4 h-4" />}
            onClick={() => onStepFrame(-1)}
            label="Previous frame"
          />
          <ToolbarButton
            icon={isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            onClick={onTogglePlayback}
            label={isPlaying ? 'Pause' : 'Play'}
            active={isPlaying}
          />
          <ToolbarButton
            icon={<SkipForward className="w-4 h-4" />}
            onClick={() => onStepFrame(1)}
            label="Next frame"
          />
        </>
      )}
    </div>
  );
};

const TogglePill = ({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) => (
  <button
    onClick={onClick}
    className={cn(
      "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all",
      active
        ? "bg-white/15 text-white"
        : "text-white/50 hover:text-white/70"
    )}
  >
    {icon}
    {label}
  </button>
);

const ToolbarButton = ({
  icon,
  onClick,
  label,
  active = false,
  small = false,
}: {
  icon: React.ReactNode;
  onClick: () => void;
  label: string;
  active?: boolean;
  small?: boolean;
}) => (
  <button
    onClick={onClick}
    title={label}
    className={cn(
      "rounded-2xl backdrop-blur-3xl flex items-center justify-center transition-all",
      "border shadow-lg",
      small ? "w-7 h-7 rounded-lg" : "w-11 h-11",
      active
        ? "bg-primary/30 border-primary/50 text-primary-foreground"
        : "bg-black/40 border-white/15 text-white/80 hover:bg-white/10 hover:text-white"
    )}
  >
    {icon}
  </button>
);
