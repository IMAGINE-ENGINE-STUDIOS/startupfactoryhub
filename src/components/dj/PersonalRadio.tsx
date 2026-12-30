import { useState, useRef, useEffect } from "react";
import { Radio, Play, Pause, Volume2, VolumeX, ChevronLeft, ChevronRight, Minimize2 } from "lucide-react";
import { PLAYLISTS } from "@/hooks/useDJBroadcast";

/**
 * Personal Radio — individual radio player for each user.
 * Plays only for the local user. Doesn't affect broadcast.
 * Floating mini-player in bottom corner.
 */
const PersonalRadio = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(60);
  const [playlistIdx, setPlaylistIdx] = useState(0);
  const [trackIdx, setTrackIdx] = useState(0);
  const [muted, setMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!audioRef.current) audioRef.current = new Audio();
    return () => { audioRef.current?.pause(); };
  }, []);

  const playlist = PLAYLISTS[playlistIdx];
  const track = playlist?.tracks[trackIdx];

  useEffect(() => {
    if (!audioRef.current || !track) return;
    const needsNewSrc = audioRef.current.src !== track.url;
    if (needsNewSrc) audioRef.current.src = track.url;
    audioRef.current.volume = muted ? 0 : volume / 100;
    if (isPlaying) audioRef.current.play().catch(() => {});
    else audioRef.current.pause();
  }, [isPlaying, track, volume, muted]);

  const nextTrack = () => {
    const pl = PLAYLISTS[playlistIdx];
    if (trackIdx < pl.tracks.length - 1) setTrackIdx(trackIdx + 1);
    else {
      const nextPl = (playlistIdx + 1) % PLAYLISTS.length;
      setPlaylistIdx(nextPl);
      setTrackIdx(0);
    }
  };

  const prevTrack = () => {
    if (trackIdx > 0) setTrackIdx(trackIdx - 1);
    else {
      const prevPl = (playlistIdx - 1 + PLAYLISTS.length) % PLAYLISTS.length;
      setPlaylistIdx(prevPl);
      setTrackIdx(PLAYLISTS[prevPl].tracks.length - 1);
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 left-4 z-50 w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-all hover:scale-110"
        style={{
          background: 'hsl(var(--primary))',
        }}
        title="My radio"
        aria-label="My radio"
      >
        <Radio className="w-5 h-5 text-primary-foreground" />
        {isPlaying && (
          <div className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-green-500 animate-pulse border-2 border-black" />
        )}
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 left-4 z-50 w-72 rounded-xl overflow-hidden shadow-2xl" style={{
      background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))',
    }}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2" style={{
        borderBottom: '1px solid hsl(var(--border))',
      }}>
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-accent" />
          <span className="text-sm font-semibold">My radio</span>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setIsOpen(false)} className="p-1 rounded hover:bg-white/10 transition-colors">
            <Minimize2 className="w-3 h-3 text-muted-foreground" />
          </button>
        </div>
      </div>

      {/* Station selector */}
      <div className="flex gap-1 px-2 py-1.5 overflow-x-auto" style={{ borderBottom: '1px solid #222' }}>
        {PLAYLISTS.map((pl, i) => (
          <button key={i} onClick={() => { setPlaylistIdx(i); setTrackIdx(0); }}
            className="px-2 py-0.5 rounded whitespace-nowrap text-xs font-bold transition-all"
            style={{
              background: playlistIdx === i ? 'hsl(var(--primary))' : '#1a1a1a',
              color: playlistIdx === i ? '#fff' : '#666',
              border: `1px solid ${playlistIdx === i ? 'hsl(var(--primary))' : '#333'}`,
            }}>{pl.name}</button>
        ))}
      </div>

      {/* Now playing */}
      <div className="px-3 py-2">
        <p className="text-xs text-muted-foreground mb-0.5">Now playing</p>
        <p className="text-sm font-bold text-white truncate">{track?.name || '—'}</p>
        <p className="text-xs text-muted-foreground">{track?.genre} · {track?.bpm} BPM</p>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-3 px-3 py-2">
        <button onClick={prevTrack} className="p-1.5 rounded-full hover:bg-white/10 transition-colors">
          <ChevronLeft className="w-4 h-4 text-gray-400" />
        </button>
        <button onClick={() => setIsPlaying(!isPlaying)}
          className="w-10 h-10 rounded-full flex items-center justify-center transition-all"
          style={{
            background: isPlaying ? 'radial-gradient(circle, #ef4444, #991b1b)' : 'radial-gradient(circle, #22c55e, #15803d)',
            boxShadow: isPlaying ? '0 0 12px rgba(239,68,68,0.4)' : '0 0 12px rgba(34,197,94,0.4)',
          }}>
          {isPlaying ? <Pause className="w-4 h-4 text-white" /> : <Play className="w-4 h-4 text-white ml-0.5" />}
        </button>
        <button onClick={nextTrack} className="p-1.5 rounded-full hover:bg-white/10 transition-colors">
          <ChevronRight className="w-4 h-4 text-gray-400" />
        </button>
      </div>

      {/* Volume */}
      <div className="flex items-center gap-2 px-3 py-2" style={{ borderTop: '1px solid #222' }}>
        <button onClick={() => setMuted(!muted)} className="p-1 rounded hover:bg-white/10">
          {muted ? <VolumeX className="w-3.5 h-3.5 text-muted-foreground" /> : <Volume2 className="w-3.5 h-3.5 text-accent" />}
        </button>
        <input type="range" min={0} max={100} value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer"
          style={{ background: `linear-gradient(90deg, hsl(var(--primary)) 0%, hsl(var(--primary)) ${volume}%, #2a2a2a ${volume}%, #2a2a2a 100%)` }}
        />
        <span className="text-xs font-mono text-muted-foreground w-6 text-right">{volume}</span>
      </div>

      {/* Track list */}
      <div className="max-h-32 overflow-y-auto" style={{ borderTop: '1px solid #222' }}>
        {playlist?.tracks.map((t, i) => (
          <button key={i} onClick={() => setTrackIdx(i)}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-left transition-all hover:bg-white/5"
            style={{ background: trackIdx === i ? 'rgba(249,115,22,0.1)' : 'transparent', borderBottom: '1px solid #1a1a1a' }}>
            {trackIdx === i && isPlaying ? (
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            ) : (
              <span className="text-xs font-mono text-muted-foreground w-2 text-center">{i + 1}</span>
            )}
            <span className="text-[10px] truncate flex-1" style={{ color: trackIdx === i ? 'hsl(var(--primary))' : '#888' }}>{t.name}</span>
            <span className="text-xs font-mono text-muted-foreground">{t.bpm}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default PersonalRadio;
