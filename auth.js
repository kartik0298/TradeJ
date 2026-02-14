import { getState, setState } from './state.js';
import {
  auth,
  db,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  firebaseReady,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from './firebase.js';

function cloudPayload(state) {
  return {
    journalName: state.journalName,
    trades: state.trades,
    tradingPairs: state.tradingPairs,
    weeklyReview: state.reviews.weekly,
    monthlyReview: state.reviews.monthly,
    noTradeLogs: state.logs,
    ruleBook: state.ruleBook,
    themePreference: state.theme,
    updatedAt: state.updatedAt,
    syncedAt: serverTimestamp()
  };
}

export async function syncToCloud(force = false) {
  const state = getState();
  if (!firebaseReady || !state.user) return;
  const ref = doc(db, 'users', state.user.uid);
  const remote = await getDoc(ref);
  if (!force && remote.exists() && (remote.data().updatedAt || 0) > state.updatedAt) {
    const proceed = confirm('Cloud data is newer. Overwrite cloud with local data?');
    if (!proceed) return;
  }
  await setDoc(ref, cloudPayload(state), { merge: true });
  const ts = new Date().toLocaleString();
  setState((s) => ({ ...s, lastSynced: ts }));
}

export async function pullFromCloud(user) {
  if (!firebaseReady || !user) return;
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const d = snap.data();
  const local = getState();
  const remoteUpdated = d.updatedAt || 0;
  if (remoteUpdated < local.updatedAt) return;
  setState((s) => ({
    ...s,
    journalName: d.journalName ?? s.journalName,
    trades: d.trades ?? s.trades,
    tradingPairs: d.tradingPairs ?? s.tradingPairs,
    reviews: { weekly: d.weeklyReview ?? s.reviews.weekly, monthly: d.monthlyReview ?? s.reviews.monthly },
    logs: d.noTradeLogs ?? s.logs,
    ruleBook: d.ruleBook ?? s.ruleBook,
    theme: d.themePreference ?? s.theme,
    lastSynced: new Date().toLocaleString()
  }));
}

export function initAuth(onStateReady) {
  if (!firebaseReady) {
    document.getElementById('authStatus').textContent = 'Firebase not configured';
    return;
  }
  onAuthStateChanged(auth, async (user) => {
    setState((s) => ({ ...s, user: user || null }));
    document.getElementById('authStatus').textContent = user ? `Logged in: ${user.email}` : 'Not logged in';
    if (user) await pullFromCloud(user);
    onStateReady?.();
  });

  document.getElementById('loginBtn').onclick = async () => {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    await signInWithEmailAndPassword(auth, email, password);
  };
  document.getElementById('registerBtn').onclick = async () => {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    await createUserWithEmailAndPassword(auth, email, password);
  };
  document.getElementById('logoutBtn').onclick = async () => {
    await signOut(auth);
  };
}
