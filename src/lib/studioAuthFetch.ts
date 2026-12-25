import { auth } from "@/lib/firebase";

/**
 * Wrapper fetch untuk endpoint serverless Tanabrew Studio (/api/studio-ai, /api/meta-sync).
 * Otomatis melampirkan Firebase Auth ID Token pada header Authorization
 * agar endpoint server menolak request anonim dari luar aplikasi.
 */
export async function studioAuthFetch(
  input: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers || {});
  const user = auth.currentUser;
  if (user) {
    try {
      const idToken = await user.getIdToken();
      if (idToken) {
        headers.set("Authorization", `Bearer ${idToken}`);
      }
    } catch {
      // Biarkan server menolak dengan 401 jika sesi tidak valid
    }
  }
  return fetch(input, { ...init, headers });
}
