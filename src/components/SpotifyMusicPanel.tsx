import React, { useState } from 'react';
import { Icon } from './Icon';
import { parseSpotifyEmbedLink } from '../utils/spotify';
import type { SpotifyEmbed } from '../utils/spotify';

interface SpotifyMusicPanelProps {
  onPauseLocalPlayback: () => void;
  onEmbedActiveChange: (active: boolean) => void;
}

export const SpotifyMusicPanel: React.FC<SpotifyMusicPanelProps> = ({
  onPauseLocalPlayback,
  onEmbedActiveChange,
}) => {
  const [shareLink, setShareLink] = useState('');
  const [selectedEmbed, setSelectedEmbed] = useState<SpotifyEmbed | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleEmbed = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const embed = parseSpotifyEmbedLink(shareLink);
      onPauseLocalPlayback();
      setSelectedEmbed(embed);
      onEmbedActiveChange(true);
      setError(null);
    } catch (embedError: unknown) {
      setError(embedError instanceof Error ? embedError.message : 'Tautan Spotify tidak valid.');
    }
  };

  return (
    <section
      className={`flex flex-col gap-4 rounded-2xl border border-outline-variant/25 bg-surface-container-lowest shadow-sm ${
        selectedEmbed ? 'p-5 sm:p-6' : 'p-4'
      }`}
    >
      <div className="flex items-start gap-3">
        <Icon name="graphic_eq" className="mt-0.5 text-[20px] text-tertiary-container" />
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-[16px] font-semibold text-on-surface">Spotify</h2>
            <span className="rounded-md bg-surface-container-high px-2 py-0.5 text-[10px] font-semibold text-on-surface-variant">
              Embed
            </span>
          </div>
          <p className="mt-1 text-[12px] leading-relaxed text-on-surface-variant">
            Tempel tautan lagu atau playlist Spotify. Tidak perlu menghubungkan akun ke aplikasi.
          </p>
        </div>
      </div>

      <form onSubmit={handleEmbed} className="flex gap-2">
        <input
          type="text"
          inputMode="url"
          value={shareLink}
          onChange={(event) => {
            setShareLink(event.target.value);
            setError(null);
          }}
          placeholder="https://open.spotify.com/track/... atau /playlist/..."
          aria-label="Tautan lagu atau playlist Spotify"
          className="min-w-0 flex-1 rounded-xl bg-surface-container-low px-3.5 py-2.5 text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
        />
        <button
          type="submit"
          aria-label="Tampilkan Spotify Embed"
          className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary-container px-4 text-[13px] font-semibold text-on-primary hover:bg-primary"
        >
          <Icon name="open_in_new" className="text-[18px]" />
          Tampilkan
        </button>
      </form>

      {selectedEmbed && (
        <div className="overflow-hidden rounded-xl border border-outline-variant/25">
          <iframe
            title={`Spotify ${selectedEmbed.kind}`}
            src={`https://open.spotify.com/embed/${selectedEmbed.kind}/${encodeURIComponent(selectedEmbed.id)}?utm_source=generator`}
            width="100%"
            height={selectedEmbed.kind === 'playlist' ? 600 : 352}
            loading="lazy"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            className="block border-0"
          />
          <a
            href={`https://open.spotify.com/${selectedEmbed.kind}/${encodeURIComponent(selectedEmbed.id)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="block px-3 py-2 text-center text-[11px] font-semibold text-primary hover:underline"
          >
            Buka di Spotify
          </a>
          <button
            type="button"
            onClick={() => {
              setSelectedEmbed(null);
              onEmbedActiveChange(false);
            }}
            className="block w-full border-t border-outline-variant/20 px-3 py-2 text-center text-[11px] font-semibold text-on-surface-variant hover:bg-surface-container-low"
          >
            Kembali ke pemutar Light
          </button>
        </div>
      )}

      <p className="text-[10px] leading-relaxed text-on-surface-variant">
        Di Spotify, pilih Bagikan → Salin tautan. Pemutaran Embed mengikuti ketersediaan konten dan kebijakan Spotify.
      </p>

      {error && (
        <p role="alert" className="rounded-lg bg-error-container/40 px-3 py-2 text-[12px] text-on-error-container">
          {error}
        </p>
      )}
    </section>
  );
};
