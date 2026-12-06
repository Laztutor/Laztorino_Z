import { getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = ['https://www.googleapis.com/auth/blogger'] as const;

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'select_account',
});

let isSigningIn = false;
let cachedAccessToken: string | null = null;
let directOAuthSession = false;

export class BloggerAuthError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'BloggerAuthError';
    this.code = code;
  }
}

function mapFirebaseAuthError(error: unknown): BloggerAuthError {
  const code =
    typeof (error as { code?: unknown })?.code === 'string'
      ? (error as { code: string }).code
      : 'auth/unknown';
  const rawMsg = error instanceof Error ? error.message : String(error ?? '');

  if (code === 'auth/popup-closed-by-user' || rawMsg.includes('popup-closed-by-user')) {
    return new BloggerAuthError(
      'auth/popup-closed-by-user',
      'Jendela masuk Google tertutup sebelum proses selesai (auth/popup-closed-by-user). Hal ini biasanya terjadi karena pemblokir pop-up/cookie pihak ketiga di browser (terutama mode Incognito atau di dalam iframe preview AI Studio), atau karena layar izin OAuth Google belum mengizinkan akun Anda.'
    );
  }

  if (code === 'auth/popup-blocked' || rawMsg.includes('popup-blocked')) {
    return new BloggerAuthError(
      'auth/popup-blocked',
      'Browser memblokir jendela pop-up masuk Google. Klik ikon blokir pop-up di bilah alamat browser untuk mengizinkan pop-up, lalu coba lagi.'
    );
  }

  if (code === 'auth/cancelled-popup-request' || rawMsg.includes('cancelled-popup-request')) {
    return new BloggerAuthError(
      'auth/cancelled-popup-request',
      'Permintaan masuk sebelumnya dibatalkan karena tombol diklik berulang kali. Tunggu sebentar lalu klik satu kali saja.'
    );
  }

  if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
    return new BloggerAuthError(
      'auth/unauthorized-domain',
      `Domain "${window.location.hostname}" belum terdaftar di Firebase Authentication → Authorized domains. Tambahkan domain ini pada pengaturan Firebase Console.`
    );
  }

  if (code === 'auth/operation-not-allowed' || rawMsg.includes('operation-not-allowed')) {
    return new BloggerAuthError(
      'auth/operation-not-allowed',
      'Metode masuk Google belum diaktifkan di Firebase Authentication → Sign-in method.'
    );
  }

  if (code === 'auth/network-request-failed' || rawMsg.includes('network-request-failed')) {
    return new BloggerAuthError(
      'auth/network-request-failed',
      'Koneksi jaringan ke layanan autentikasi Google terganggu. Periksa koneksi internet Anda lalu coba kembali.'
    );
  }

  return new BloggerAuthError(
    code,
    rawMsg || 'Gagal masuk menggunakan akun Google Admin Blogger.'
  );
}

export function initAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (directOAuthSession && cachedAccessToken) {
      return;
    }
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(user);
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.(null);
    }
  });
}

export async function googleSignIn(): Promise<{
  user: User;
  accessToken: string;
} | null> {
  try {
    isSigningIn = true;
    directOAuthSession = false;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new BloggerAuthError(
        'auth/missing-access-token',
        'Login berhasil tetapi token izin akses Blogger tidak diterima. Pastikan izin Blogger dicentang saat menyetujui akses.'
      );
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err) {
    if (err instanceof BloggerAuthError) {
      throw err;
    }
    throw mapFirebaseAuthError(err);
  } finally {
    isSigningIn = false;
  }
}

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    prompt?: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => {
    requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
  };
  revoke?: (token: string, done?: () => void) => void;
}

function loadGoogleIdentityScript(): Promise<void> {
  const existing = (window as unknown as { google?: { accounts?: { oauth2?: GoogleAccountsOAuth2 } } })
    .google?.accounts?.oauth2;
  if (existing) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(), { once: true });
      existingScript.addEventListener(
        'error',
        () => reject(new Error('Gagal memuat skrip Google Identity Services.')),
        { once: true }
      );
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Gagal memuat skrip Google Identity Services.'));
    document.head.appendChild(script);
  });
}

export async function googleOAuthDirectSignIn(): Promise<{ accessToken: string }> {
  const clientId = firebaseConfig.oAuthClientId;
  if (!clientId) {
    throw new BloggerAuthError(
      'gis/missing-client-id',
      'OAuth Client ID belum tersedia di konfigurasi aplikasi.'
    );
  }

  try {
    await loadGoogleIdentityScript();
  } catch (err) {
    throw new BloggerAuthError(
      'gis/script-failed',
      err instanceof Error ? err.message : 'Gagal memuat layanan Google OAuth.'
    );
  }

  const oauth2 = (
    window as unknown as { google?: { accounts?: { oauth2?: GoogleAccountsOAuth2 } } }
  ).google?.accounts?.oauth2;

  if (!oauth2) {
    throw new BloggerAuthError(
      'gis/unavailable',
      'Layanan Google Identity Services tidak tersedia di browser ini.'
    );
  }

  return new Promise((resolve, reject) => {
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES.join(' '),
      prompt: 'consent select_account',
      callback: (res) => {
        if (res.error || !res.access_token) {
          reject(
            new BloggerAuthError(
              'gis/auth-error',
              res.error_description ||
                res.error ||
                'Otorisasi Google OAuth dibatalkan atau gagal memperoleh token Blogger.'
            )
          );
          return;
        }
        directOAuthSession = true;
        cachedAccessToken = res.access_token;
        resolve({ accessToken: res.access_token });
      },
      error_callback: (err) => {
        const type = err?.type || 'popup_closed';
        if (type === 'popup_failed_to_open') {
          reject(
            new BloggerAuthError(
              'auth/popup-blocked',
              'Pop-up Google OAuth diblokir oleh browser. Izinkan pop-up pada bilah alamat lalu coba lagi.'
            )
          );
          return;
        }
        reject(
          new BloggerAuthError(
            'gis/popup-closed',
            'Pop-up Google OAuth langsung tertutup atau Origin URL preview belum terdaftar di Authorized JavaScript Origins pada OAuth Client Google Cloud.'
          )
        );
      },
    });

    tokenClient.requestAccessToken({ prompt: 'consent' });
  });
}

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export function isDirectOAuthActive(): boolean {
  return directOAuthSession && Boolean(cachedAccessToken);
}

export async function logout(): Promise<void> {
  const tokenToRevoke = cachedAccessToken;
  cachedAccessToken = null;
  const wasDirect = directOAuthSession;
  directOAuthSession = false;

  if (wasDirect && tokenToRevoke) {
    const oauth2 = (
      window as unknown as { google?: { accounts?: { oauth2?: GoogleAccountsOAuth2 } } }
    ).google?.accounts?.oauth2;
    oauth2?.revoke?.(tokenToRevoke);
  }
  await auth.signOut().catch(() => {});
}
