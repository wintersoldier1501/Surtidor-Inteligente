import { initializeApp } from 'firebase/app';
import { getDatabase, ref, onValue, set } from 'firebase/database';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';

// Sergio's official Firebase Project credentials (surtido-almacen)
const firebaseConfig = {
  apiKey: "AIzaSyARENsoTbMgm-K6jm6qqb9BLyYIE4-w4v4",
  authDomain: "surtido-almacen.firebaseapp.com",
  databaseURL: "https://surtido-almacen-default-rtdb.firebaseio.com",
  projectId: "surtido-almacen",
  storageBucket: "surtido-almacen.firebasestorage.app",
  messagingSenderId: "604387811149",
  appId: "1:604387811149:web:d785270930d3064963e104",
  measurementId: "G-49VG79TB1C"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
export const auth = getAuth(app);

// Singleton auth readiness promise so RTDB listeners/writes always satisfy "auth != null"
let authPromise = null;
export const ensureFirebaseAuth = () => {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  if (!authPromise) {
    authPromise = new Promise((resolve) => {
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        if (user) {
          unsubscribe();
          resolve(user);
        }
      });
      signInAnonymously(auth).catch((error) => {
        console.warn("Firebase Anonymous Auth warning:", error);
        authPromise = null;
        unsubscribe();
        resolve(null);
      });
    });
  }
  return authPromise;
};

// Kick off auth immediately on load
ensureFirebaseAuth();

// Realtime DB reference for live product sync
export const productsRef = ref(db, 'surtido/products');

// Subscribe to real-time changes across all connected devices (waits for Auth first)
export const subscribeToLiveProducts = (onUpdateCallback, onStatusCallback) => {
  let unsubscribeSnapshot = null;
  let cancelled = false;

  ensureFirebaseAuth().then(() => {
    if (cancelled) return;
    try {
      unsubscribeSnapshot = onValue(
        productsRef,
        (snapshot) => {
          const data = snapshot.val();
          if (onStatusCallback) onStatusCallback('synced');
          if (data && Array.isArray(data)) {
            onUpdateCallback(data);
          } else if (data && typeof data === 'object') {
            onUpdateCallback(Object.values(data));
          }
        },
        (error) => {
          console.warn("Realtime DB read warning:", error);
          if (onStatusCallback) onStatusCallback('error');
        }
      );
    } catch (err) {
      console.warn("Realtime DB error:", err);
      if (onStatusCallback) onStatusCallback('error');
    }
  });

  return () => {
    cancelled = true;
    if (typeof unsubscribeSnapshot === 'function') {
      unsubscribeSnapshot();
    }
  };
};

// Push updated products list to Firebase Realtime DB (waits for Auth first)
export const pushProductsToCloud = async (products, onStatusCallback) => {
  try {
    if (onStatusCallback) onStatusCallback('saving');
    await ensureFirebaseAuth();
    await set(productsRef, products);
    if (onStatusCallback) onStatusCallback('synced');
    return true;
  } catch (err) {
    console.warn("Realtime DB push warning:", err);
    if (onStatusCallback) onStatusCallback('error');
    return false;
  }
};
