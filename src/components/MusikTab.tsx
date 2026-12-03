import React, { useState } from 'react';
import type { FocusTrack } from '../types';
import { Icon } from './Icon';
import { SpotifyMusicPanel } from './SpotifyMusicPanel';

interface MusikTabProps {
  tracks: FocusTrack[];
  currentTrackIdx: number;
  isPlaying: boolean;
  progressSeconds: number;
  volume: number;
  shuffle: boolean;
  repeat: boolean;
  likedTracks: Record<string, boolean>;
  onTogglePlay: () => void;
  onSelectTrack: (idx: number) => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSeek: (secs: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onToggleLike: (trackId: string) => void;
  onMinimizeToHome: () => void;
  onShowToast: (msg: string) => void;
}

function formatTime(secs: number) {
  const m = String(Math.floor(secs / 60)).padStart(2, '0');
  const s = String(Math.floor(secs % 60)).padStart(2, '0');
  return `${m}:${s}`;
}

export const MusikTab: React.FC<MusikTabProps> = ({
  tracks,
  currentTrackIdx,
  isPlaying,
  progressSeconds,
  volume,
  shuffle,
  repeat,
  likedTracks,
  onTogglePlay,
  onSelectTrack,
  onPrevTrack,
  onNextTrack,
  onSeek,
  onVolumeChange,
  onToggleShuffle,
  onToggleRepeat,
  onToggleLike,
  onMinimizeToHome,
  onShowToast,
}) => {
  const [showQueue, setShowQueue] = useState(false);
  const [fullscreenLyrics, setFullscreenLyrics] = useState(false);
  const [visualizerActive, setVisualizerActive] = useState(true);
  const [showDevices, setShowDevices] = useState(false);
  const [spotifyEmbedActive, setSpotifyEmbedActive] = useState(false);

  const track = tracks[currentTrackIdx] || tracks[0];
  const isLiked = Boolean(likedTracks[track.id]);
  const pct = Math.min(100, (progressSeconds / track.durationSeconds) * 100);

  // Sync active lyric line with playback progress
  const activeLyricIdx = Math.min(
    track.lyrics.length - 1,
    Math.floor((progressSeconds / track.durationSeconds) * track.lyrics.length)
  );

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(Math.floor(ratio * track.durationSeconds));
  };

  const handleSeekKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      onSeek(Math.max(0, Math.min(track.durationSeconds, progressSeconds + direction * 5)));
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      onSeek(event.key === 'Home' ? 0 : track.durationSeconds);
    }
  };

  return (
    <div
      className={`flex flex-col w-full mx-auto gap-5 pb-6 ${
        spotifyEmbedActive ? 'max-w-6xl' : 'max-w-4xl'
      }`}
    >
      {!spotifyEmbedActive && (
        <div className="flex items-center justify-between px-1">
        <button
          type="button"
          aria-label="Minimize player"
          onClick={onMinimizeToHome}
          className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container transition-transform active:scale-90"
        >
          <Icon name="keyboard_arrow_down" className="text-[24px]" />
        </button>

        <div className="flex flex-col items-center text-center min-w-0 px-2">
          <span className="text-[10px] uppercase tracking-wider text-on-surface-variant font-semibold">
            Memutar Dari Playlist
          </span>
          <span className="text-[14px] text-on-surface truncate font-semibold">{track.playlist}</span>
        </div>

        <button
          type="button"
          aria-label="Antrean & Pengaturan"
          onClick={() => setShowQueue((v) => !v)}
          className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container transition-transform active:scale-90"
        >
          <Icon name="more_horiz" className="text-[22px]" />
        </button>
        </div>
      )}

      <SpotifyMusicPanel
        onPauseLocalPlayback={() => {
          if (isPlaying) onTogglePlay();
        }}
        onEmbedActiveChange={setSpotifyEmbedActive}
      />

      {/* Main Responsive Player Grid */}
      {!spotifyEmbedActive && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Album Art Presentation */}
        <div className="lg:col-span-5 relative w-full max-w-sm mx-auto aspect-square">
          <div className="absolute inset-4 rounded-3xl bg-primary/20 blur-2xl -z-10 opacity-70" />
          <div className="relative w-full h-full rounded-3xl overflow-hidden shadow-xl bg-gradient-to-br from-primary/15 via-secondary-fixed to-surface-container">
            <img
              src={track.coverUrl}
              alt={`Cover album ${track.title}`}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover select-none transition-transform duration-700 ${
                isPlaying && visualizerActive ? 'scale-[1.03]' : 'scale-100'
              }`}
            />

            {/* Audio Format Label */}
            <div className="absolute top-3.5 left-3.5 flex items-center gap-1.5 bg-surface/90 backdrop-blur-md px-3 py-1 rounded-lg shadow-sm text-on-surface">
              <Icon name="graphic_eq" className="text-primary-container text-[15px]" />
              <span className="font-mono text-[10px] tracking-tight uppercase font-semibold">
                Web Audio · Sintetis
              </span>
            </div>

            {/* Visualizer Toggle */}
            <button
              type="button"
              aria-label="Toggle Visualizer"
              onClick={() => setVisualizerActive((v) => !v)}
              className={`absolute bottom-3.5 right-3.5 w-10 h-10 rounded-full backdrop-blur-md flex items-center justify-center shadow-sm transition-all ${
                visualizerActive ? 'bg-primary text-on-primary' : 'bg-surface/85 text-on-surface'
              }`}
            >
              <Icon name="waves" className="text-[19px]" />
            </button>
          </div>
        </div>

        {/* Right Controls & Lyrics Column */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Track Meta & Favorite */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col min-w-0 pr-2">
              <div className="flex items-center gap-2">
                <h2 className="text-[22px] font-bold text-on-surface truncate tracking-tight">{track.title}</h2>
                <span className="px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant font-mono text-[10px] font-semibold shrink-0">
                  SINTETIS
                </span>
              </div>
              <p className="text-[13px] text-on-surface-variant truncate pt-0.5">{track.artist}</p>
            </div>

            <button
              type="button"
              aria-label="Simpan ke Favorit"
              onClick={() => {
                onToggleLike(track.id);
                onShowToast(!isLiked ? `${track.title} ditambahkan ke favorit` : `${track.title} dihapus dari favorit`);
              }}
              className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-error transition-all active:scale-90 shrink-0"
            >
              <Icon
                name={isLiked ? 'favorite' : 'favorite_border'}
                filled={isLiked}
                className={`text-[26px] ${isLiked ? 'text-error' : ''}`}
              />
            </button>
          </div>

          {/* Audio Progress Scrubber */}
          <div className="flex flex-col gap-1.5">
            <div
              onClick={handleScrub}
              role="slider"
              aria-label="Posisi lagu"
              onKeyDown={handleSeekKey}
              aria-valuenow={progressSeconds}
              aria-valuemin={0}
              aria-valuemax={track.durationSeconds}
              aria-valuetext={`${formatTime(progressSeconds)} dari ${formatTime(track.durationSeconds)}`}
              tabIndex={0}
              className="relative w-full flex items-center h-6 group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-container rounded-full"
            >
              <div className="w-full h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary-container rounded-full transition-all duration-100"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div
                className="absolute -translate-x-1/2 w-3.5 h-3.5 bg-primary-container rounded-full shadow-md group-hover:scale-125 transition-transform"
                style={{ left: `${pct}%` }}
              />
            </div>

            <div className="flex justify-between items-center text-on-surface-variant font-mono text-[11px] tabular-nums">
              <span>{formatTime(progressSeconds)}</span>
              <span className="text-[10px] text-tertiary-container font-semibold">
                {isPlaying && visualizerActive ? 'SINTETIS AKTIF' : isPlaying ? 'JEDA VISUALIZER' : 'JEDA'}
              </span>
              <span>{formatTime(track.durationSeconds)}</span>
            </div>
          </div>

          {/* Primary Playback Controls */}
          <div className="flex items-center justify-between px-2">
            <button
              type="button"
              aria-label="Acak"
              onClick={onToggleShuffle}
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                shuffle ? 'text-primary-container bg-primary-fixed/40' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Icon name="shuffle" className="text-[22px]" />
            </button>

            <button
              type="button"
              aria-label="Lagu Sebelumnya"
              onClick={onPrevTrack}
              className="w-12 h-12 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-90 transition-all"
            >
              <Icon name="skip_previous" className="text-[32px]" />
            </button>

            <button
              type="button"
              aria-label={isPlaying ? 'Jeda' : 'Putar'}
              onClick={onTogglePlay}
              className="w-16 h-16 rounded-full bg-primary-container hover:bg-primary text-on-primary flex items-center justify-center shadow-lg active:scale-95 transition-all"
            >
              <Icon name={isPlaying ? 'pause' : 'play_arrow'} filled className="text-[36px]" />
            </button>

            <button
              type="button"
              aria-label="Lagu Berikutnya"
              onClick={onNextTrack}
              className="w-12 h-12 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-90 transition-all"
            >
              <Icon name="skip_next" className="text-[32px]" />
            </button>

            <button
              type="button"
              aria-label="Ulangi"
              onClick={onToggleRepeat}
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${
                repeat ? 'text-primary-container bg-primary-fixed/40' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Icon name="repeat" className="text-[22px]" />
            </button>
          </div>

          {/* Volume + Output Device Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowDevices((v) => !v)}
                className="flex items-center gap-2 bg-surface-container-low hover:bg-surface-container px-3.5 py-2 rounded-xl transition-all text-left"
              >
                <Icon name="speaker_group" className="text-[18px] text-tertiary-container" />
                  <div className="flex flex-col">
                    <span className="text-[11px] text-tertiary-container font-semibold leading-none">
                      Output perangkat
                    </span>
                    <span className="font-mono text-[10px] text-on-surface-variant leading-tight mt-0.5">
                      Web Audio · Bawaan Browser
                    </span>
                  </div>
              </button>

              {showDevices && (
                <div className="absolute left-0 bottom-14 z-20 w-56 bg-surface-container-lowest rounded-xl shadow-xl border border-outline-variant/30 p-2 flex flex-col gap-1">
                <p className="px-3 py-2 text-[12px] leading-relaxed text-on-surface-variant">
                  Audio menggunakan perangkat output bawaan browser. Ubah perangkat dari pengaturan sistem atau browser.
                </p>
                <p className="px-3 pb-2 text-[11px] leading-relaxed text-on-surface-variant">
                  Audio disintesis langsung dengan Web Audio, bukan berkas MP3.
                </p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Icon name="volume_up" className="text-[18px] text-on-surface-variant" />
              <input
                type="range"
                aria-label="Volume musik"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                className="w-20 h-1.5 bg-surface-container-highest rounded-lg appearance-none cursor-pointer accent-primary-container"
              />
              <button
                type="button"
                aria-label="Antrean Lagu"
                onClick={() => setShowQueue((v) => !v)}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                  showQueue ? 'bg-primary-fixed text-primary' : 'text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                <Icon name="queue_music" className="text-[20px]" />
              </button>
            </div>
          </div>

          {/* Synced Lyrics Preview Card */}
          <div className="w-full bg-surface-container-low rounded-2xl p-4 shadow-xs space-y-3 border border-outline-variant/20">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-on-surface-variant font-semibold flex items-center gap-1.5">
                <Icon name="lyrics" className="text-[16px] text-primary-container" />
                Lirik Panduan Fokus
              </span>
              <button
                type="button"
                onClick={() => setFullscreenLyrics(true)}
                className="flex items-center gap-1 text-primary-container text-[11px] font-semibold hover:underline"
              >
                <span>Layar Penuh</span>
                <Icon name="open_in_full" className="text-[15px]" />
              </button>
            </div>

            <div className="space-y-1.5 select-none">
              {track.lyrics.slice(Math.max(0, activeLyricIdx - 1), activeLyricIdx + 2).map((line, i) => {
                const realIdx = Math.max(0, activeLyricIdx - 1) + i;
                const isActiveLine = realIdx === activeLyricIdx;
                return (
                  <p
                    key={line}
                    className={
                      isActiveLine
                        ? 'text-[16px] font-bold text-primary-container tracking-tight'
                        : 'text-[13px] text-on-surface-variant/65'
                    }
                  >
                    {line}
                  </p>
                );
              })}
            </div>

            {/* Equalizer bars */}
            <div className="flex items-end gap-1 h-4 pt-1 opacity-70">
              {[0, 0.15, 0.3, 0.2, 0.4].map((delay, i) => (
                <span
                  key={i}
                  className={`w-1 bg-primary-container rounded-full ${isPlaying && visualizerActive ? 'animate-eq' : ''}`}
                  style={{
                    height: isPlaying ? `${10 + (i % 3) * 4}px` : '4px',
                    animationDelay: `${delay}s`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
        </div>
      )}

      {/* Playlist Queue Drawer / Section */}
      {showQueue && !spotifyEmbedActive && (
        <section className="rounded-2xl bg-surface-container-lowest p-4 shadow-sm border border-outline-variant/25 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-on-surface">Antrean Playlist · {track.playlist}</h3>
            <button
              type="button"
              onClick={() => setShowQueue(false)}
              className="text-[12px] text-primary font-semibold"
            >
              Tutup
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {tracks.map((item, idx) => {
              const active = idx === currentTrackIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTrack(idx)}
                  className={`flex items-center gap-3 p-2.5 rounded-xl text-left transition-colors ${
                    active ? 'bg-primary-fixed/60 ring-1 ring-primary-container/30' : 'bg-surface-container-low hover:bg-surface-container'
                  }`}
                >
                  <img
                    src={item.coverUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <span className={`text-[13px] block truncate ${active ? 'font-bold text-primary' : 'font-semibold text-on-surface'}`}>
                      {item.title}
                    </span>
                    <span className="text-[11px] text-on-surface-variant block truncate">{item.badge}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Fullscreen Lyrics Modal */}
      {fullscreenLyrics && !spotifyEmbedActive && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/95 text-inverse-on-surface p-6 flex flex-col justify-between"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex items-center justify-between max-w-xl mx-auto w-full">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-inverse-primary font-semibold">
                {track.playlist} · Panduan Fokus
              </span>
              <h3 className="text-[18px] font-bold">{track.title}</h3>
            </div>
            <button
              type="button"
              aria-label="Tutup Layar Penuh"
              onClick={() => setFullscreenLyrics(false)}
              className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20"
            >
              <Icon name="close" />
            </button>
          </div>

          <div className="max-w-xl mx-auto w-full flex flex-col gap-5 my-auto py-8">
            {track.lyrics.map((line, idx) => (
              <p
                key={line}
                className={`text-[22px] sm:text-[26px] leading-snug transition-opacity ${
                  idx === activeLyricIdx ? 'font-bold text-white opacity-100' : 'font-medium text-white/45'
                }`}
              >
                {line}
              </p>
            ))}
          </div>

          <div className="max-w-xl mx-auto w-full flex items-center justify-center gap-6 pb-4">
            <button type="button" onClick={onPrevTrack} className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
              <Icon name="skip_previous" className="text-[28px]" />
            </button>
            <button type="button" onClick={onTogglePlay} className="w-16 h-16 rounded-full bg-primary-container text-white flex items-center justify-center shadow-lg">
              <Icon name={isPlaying ? 'pause' : 'play_arrow'} filled className="text-[34px]" />
            </button>
            <button type="button" onClick={onNextTrack} className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
              <Icon name="skip_next" className="text-[28px]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
