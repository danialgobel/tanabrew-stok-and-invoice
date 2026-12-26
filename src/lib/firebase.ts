import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
} from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyAuimcJrzqCAp1iBwp-5KrlSdQuSeLL2SQ",
  authDomain: "tanabrew.firebaseapp.com",
  projectId: "tanabrew",
  storageBucket: "tanabrew.firebasestorage.app",
  messagingSenderId: "753590637400",
  appId: "1:753590637400:web:481cc6f059a66ac8714b2d"
};

const app = initializeApp(firebaseConfig);

// Initialize auth with IndexedDB persistence and fallback to browserLocalPersistence for reliable native Webview session
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});

// Aktifkan cache lokal IndexedDB + auto-detect long polling agar PWA HP langsung tampil & tidak bengong di cold start
const createFirestoreInstance = (): Firestore => {
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    return getFirestore(app);
  }
};

export const db = createFirestoreInstance();
export const storage = getStorage(app);

