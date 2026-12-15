import { useEffect, useRef, useState } from 'react';
import { Loader2, Music, Pause, Play } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  BW_GLASS_BUTTON,
  BW_GLASS_CARD,
  BW_GLASS_DASHED,
  BW_GLASS_PANEL,
} from '@/components/build-week/glass';
import { PLAYLISTS, type TrackInfo } from '@/hooks/useDJBroadcast';

/**
 * The lobby's Music section (Step 7) — Build Week Radio.
 *
 * Built on what the platform already runs: there is NO Spotify
 * integration, player or playlist anywhere in this codebase (searched
 * src, supabase and public — the only music system SFH has is its DJ
 * deck). So this section reuses that deck's own data — the PLAYLISTS
 * station lists exported by src/hooks/useDJBroadcast.ts, the same
 * SomaFM streams the Hot Deals DJ console plays — behind a compact
 * lobby player. No account, no connect step, nothing invented.
 *
 * The Spotify piece is stated honestly in the section itself: the
 * official Build Week Spotify playlist drops soon; until then the
 * radio is the music. No playlist is fabricated and no embed points
 * at something that does not exist.
 */
export default function MusicSection() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playlistIdx, setPlaylistIdx] = useState(0);
  const [current, setCurrent] = useState<TrackInfo | null>(null);
  const [playing, setPlaying] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // One shared element; leaving the lobby silences the radio.
  useEffect(() => {
    const a = new Audio();
    a.preload = 'none';
    // SomaFM's ice servers refuse (HTTP 403) any stream request that
    // carries a foreign Referer — their anti-hotlink rule. A browser
    // playing these URLs from startupfactoryhub.com sends that Referer
    // by default, so every station failed to load (founder report,
    // 2026-12-15: "music it's not working"). Sending no Referer is the
    // fix: verified with curl — with the site Referer every channel
    // returns 403/0 bytes; with no Referer every channel returns 200
    // and streams audio. Do not remove this line.
    a.setAttribute('referrerpolicy', 'no-referrer');
    audioRef.current = a;
    return () => {
      a.pause();
      a.removeAttribute('src');
      audioRef.current = null;
    };
  }, []);

  const toggleTrack = async (track: TrackInfo) => {
    const a = audioRef.current;
    if (!a) return;
    if (current?.url === track.url) {
      if (playing) {
        a.pause();
        setPlaying(false);
      } else {
        setStarting(true);
        try {
          await a.play();
          setPlaying(true);
          setError(null);
        } catch {
          setError(
            'That station would not start — your browser or network blocked it. Try another station.',
          );
        } finally {
          setStarting(false);
        }
      }
      return;
    }
    setCurrent(track);
    setError(null);
    setStarting(true);
    // Re-assert before every load: the no-Referer policy above is what
    // lets SomaFM's servers accept the request at all.
    a.setAttribute('referrerpolicy', 'no-referrer');
    a.src = track.url;
    try {
      await a.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
      setError(
        'That station would not load from your network right now. The streams are live — try another station.',
      );
    } finally {
      setStarting(false);
    }
  };

  const playlist = PLAYLISTS[playlistIdx];

  return (
    <Card className={BW_GLASS_CARD}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 min-w-0">
          <Music className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 break-words">Build Week Radio</span>
          <Badge
            variant="secondary"
            className="ml-auto shrink-0 border border-cyan-300/30 bg-cyan-400/10 text-cyan-200"
          >
            Live streams
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm text-muted-foreground break-words">
          Code needs a soundtrack. These are the platform&apos;s own
          station decks — the same streams the SFH DJ console runs. Pick
          a deck, pick a station, build.
        </p>

        {/* Deck selector — the DJ system's own playlists */}
        <div className="flex flex-wrap gap-2">
          {PLAYLISTS.map((p, i) => (
            <button
              key={p.name}
              onClick={() => setPlaylistIdx(i)}
              className={`rounded-[2px] border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.2em] transition-all ${
                i === playlistIdx
                  ? 'border-cyan-300/50 bg-cyan-400/15 text-cyan-200 shadow-[0_0_18px_rgba(34,211,238,0.25)]'
                  : 'border-white/25 bg-white/[0.05] text-muted-foreground hover:text-foreground'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>

        {/* Stations on the selected deck */}
        <ul className="space-y-1">
          {playlist.tracks.map((track) => {
            const isCurrent = current?.url === track.url;
            return (
              <li
                key={track.url + track.name}
                className={`flex items-center justify-between gap-3 rounded-[2px] border ${BW_GLASS_PANEL} px-3 py-2`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium break-words">
                    {track.name}
                    {isCurrent && playing && (
                      <span className="ml-2 text-xs font-medium text-emerald-300">
                        on air
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {track.genre} · {track.bpm} BPM
                  </p>
                </div>
                <button
                  onClick={() => void toggleTrack(track)}
                  aria-label={`${isCurrent && playing ? 'Pause' : 'Play'} ${track.name}`}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border ${BW_GLASS_BUTTON}`}
                >
                  {isCurrent && starting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isCurrent && playing ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        {error && (
          <p className="text-sm text-amber-300 break-words">{error}</p>
        )}

        {/* The Spotify piece, stated plainly — no invented playlist. */}
        <div
          className={`rounded-[2px] border border-dashed ${BW_GLASS_DASHED} p-4`}
        >
          <p className="text-sm break-words">
            <span className="font-medium">Spotify:</span>{' '}
            <span className="text-muted-foreground">
              the official Build Week playlist drops soon. Until it
              lands, the radio above is the soundtrack — live, free, and
              already on the platform&apos;s own deck.
            </span>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
