import type { StudyMaterial } from '../types';

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleIdentity {
  accounts: {
    oauth2: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (response: GoogleTokenResponse) => void;
        error_callback: (error: { type: string; message?: string }) => void;
      }) => { requestAccessToken: (options?: { prompt?: string }) => void };
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

interface GoogleDocResult {
  id: string;
  url: string;
}

let identityScript: Promise<void> | null = null;
let cachedAccessToken: { value: string; expiresAt: number } | null = null;

export function isGoogleDocsConfigured(): boolean {
  return Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim());
}

function loadGoogleIdentity(): Promise<void> {
  if (window.google?.accounts.oauth2) return Promise.resolve();
  if (identityScript) return identityScript;

  identityScript = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      identityScript = null;
      reject(new Error('Google Sign-In gagal dimuat. Periksa koneksi lalu coba lagi.'));
    };
    document.head.appendChild(script);
  });

  return identityScript;
}

async function getGoogleAccessToken(): Promise<string> {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    throw new Error('Integrasi Google belum dikonfigurasi. Isi VITE_GOOGLE_CLIENT_ID terlebih dahulu.');
  }

  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedAccessToken.value;
  }

  await loadGoogleIdentity();
  const googleIdentity = window.google;
  if (!googleIdentity?.accounts.oauth2) {
    throw new Error('Google Sign-In tidak tersedia di browser ini.');
  }

  return new Promise<string>((resolve, reject) => {
    const tokenClient = googleIdentity.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/documents https://www.googleapis.com/auth/drive.file',
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new Error(response.error_description || 'Akses Google Docs tidak berhasil diberikan.'));
          return;
        }

        cachedAccessToken = {
          value: response.access_token,
          expiresAt: Date.now() + (response.expires_in ?? 3600) * 1000,
        };
        resolve(response.access_token);
      },
      error_callback: (error) => reject(new Error(error.message || 'Google Sign-In tidak dapat dibuka.')),
    });

    tokenClient.requestAccessToken({ prompt: 'select_account' });
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function googleApiRequest(url: string, accessToken: string, init: RequestInit = {}): Promise<unknown> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('Google API mengembalikan respons yang tidak dapat dibaca.');
  }

  if (!response.ok) {
    const errorPayload = isRecord(payload) && isRecord(payload.error) ? payload.error : null;
    const message = errorPayload && typeof errorPayload.message === 'string'
      ? errorPayload.message
      : `Permintaan Google API gagal (${response.status}).`;
    throw new Error(message);
  }

  return payload;
}

function getDocumentEndIndex(payload: unknown): number | null {
  if (!isRecord(payload) || !isRecord(payload.body) || !Array.isArray(payload.body.content)) return null;
  const lastElement = payload.body.content[payload.body.content.length - 1];
  if (!isRecord(lastElement) || typeof lastElement.endIndex !== 'number') return null;
  return lastElement.endIndex;
}

function makeDocumentText(material: StudyMaterial): string {
  return [
    material.title.trim(),
    '',
    `Mata pelajaran: ${material.subject.trim()}`,
    `Bab: ${material.chapter.trim()}`,
    '',
    'Rangkuman',
    material.summary.trim(),
    '',
    `Diperbarui dari Light: ${new Date(material.updatedAt).toLocaleString('id-ID')}`,
    '',
  ].join('\n');
}

export async function syncStudyMaterialToGoogleDocs(material: StudyMaterial): Promise<GoogleDocResult> {
  const accessToken = await getGoogleAccessToken();
  const title = `${material.subject.trim()} — ${material.chapter.trim()} — ${material.title.trim()}`;
  let documentId = material.googleDocId;

  if (documentId) {
    await googleApiRequest(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(documentId)}?fields=id`,
      accessToken,
      {
        method: 'PATCH',
        body: JSON.stringify({ name: title }),
      },
    );
  } else {
    const created = await googleApiRequest('https://docs.googleapis.com/v1/documents', accessToken, {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
    if (!isRecord(created) || typeof created.documentId !== 'string') {
      throw new Error('Google Docs tidak mengembalikan ID dokumen.');
    }
    documentId = created.documentId;
  }

  const requests: Array<Record<string, unknown>> = [];
  if (material.googleDocId) {
    const existing = await googleApiRequest(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`,
      accessToken,
    );
    const endIndex = getDocumentEndIndex(existing);
    if (endIndex && endIndex > 2) {
      requests.push({ deleteContentRange: { range: { startIndex: 1, endIndex: endIndex - 1 } } });
    }
  }
  requests.push({
    insertText: {
      location: { index: 1 },
      text: makeDocumentText(material),
    },
  });

  await googleApiRequest(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ requests }),
    },
  );

  return {
    id: documentId,
    url: `https://docs.google.com/document/d/${encodeURIComponent(documentId)}/edit`,
  };
}
