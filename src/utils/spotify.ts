export interface SpotifyEmbed {
  id: string;
  kind: 'track' | 'playlist';
}

export function parseSpotifyEmbedLink(value: string): SpotifyEmbed {
  const input = value.trim();
  const uriMatch = /^spotify:(track|playlist):([A-Za-z0-9]+)$/.exec(input);
  if (uriMatch) {
    const kind = uriMatch[1] === 'track' ? 'track' : 'playlist';
    return { kind, id: uriMatch[2] };
  }

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error('Masukkan tautan Spotify atau URI track/playlist yang valid.');
  }

  if (url.protocol !== 'https:' || url.hostname !== 'open.spotify.com') {
    throw new Error('Gunakan tautan HTTPS dari open.spotify.com.');
  }

  const path = url.pathname.split('/').filter(Boolean);
  if (path[0] === 'embed') path.shift();
  if (path[0]?.startsWith('intl-')) path.shift();

  const kind = path[0];
  const id = path[1];
  if ((kind !== 'track' && kind !== 'playlist') || !id || !/^[A-Za-z0-9]+$/.test(id)) {
    throw new Error('Tautan harus mengarah ke lagu atau playlist Spotify.');
  }

  return { kind, id };
}
