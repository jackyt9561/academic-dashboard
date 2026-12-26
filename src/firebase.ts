import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  doc,
  getDoc,
  initializeFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { AcademicState, GpaScale, InternshipApplication, SemesterTerm } from './types';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  {
    ignoreUndefinedProperties: true,
  },
  firebaseConfig.firestoreDatabaseId,
);
export const auth = getAuth(app);

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
} as const;

export type OperationType = (typeof OperationType)[keyof typeof OperationType];

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function formatFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): FirestoreErrorInfo {
  const u = auth.currentUser;
  return {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId ?? null,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo = formatFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function ensureLocalhostNotLoopbackIp(): boolean {
  if (typeof window === 'undefined') return false;
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return true;
  }
  return false;
}

export function getStandaloneBrowserUrl(): string {
  if (typeof window === 'undefined') return '';
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
  }
  return standaloneUrl.toString();
}

export function isEmbeddedPreviewIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export interface SignInOutcome {
  user: User | null;
  needsExternalBrowserLink: boolean;
  message: string | null;
}

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
  'auth/unauthorized-domain',
]);

export async function signInWithGooglePopup(): Promise<SignInOutcome> {
  if (ensureLocalhostNotLoopbackIp()) {
    return {
      user: null,
      needsExternalBrowserLink: false,
      message: 'Redirecting to localhost for Google Sign-In...',
    };
  }

  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    return {
      user: cred.user,
      needsExternalBrowserLink: false,
      message: null,
    };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    const msg = err instanceof Error ? err.message : String(err);

    if (POPUP_FALLBACK_CODES.has(code) || isEmbeddedPreviewIframe()) {
      const friendly =
        code === 'auth/unauthorized-domain'
          ? 'This domain is still finishing sign-in setup (takes up to 60 seconds) or requires opening in a standalone browser tab.'
          : 'Google Sign-In popup could not complete inside this window. Open StudyDesk in a full browser tab to sign in.';
      return {
        user: null,
        needsExternalBrowserLink: true,
        message: friendly,
      };
    }

    return {
      user: null,
      needsExternalBrowserLink: isEmbeddedPreviewIframe(),
      message: msg || 'Google Sign-In could not complete.',
    };
  }
}

export async function signOutGoogleAccount(): Promise<void> {
  await signOut(auth);
}

export interface WorkspaceFirestoreDoc {
  ownerId: string;
  studentName: string;
  gpaScale: GpaScale;
  activeSemesterId: string;
  semesterTitle: string;
  semesters: SemesterTerm[];
  internships: InternshipApplication[];
  createdAt?: Timestamp | ReturnType<typeof serverTimestamp>;
  updatedAt?: Timestamp | ReturnType<typeof serverTimestamp>;
}

function clampString(val: string, fallback: string, maxLen: number): string {
  const trimmed = (val || '').trim() || fallback;
  return trimmed.slice(0, maxLen);
}

function stripUndefinedDeep<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function sanitizeStateForWorkspaceWrite(
  state: AcademicState,
  uid: string,
  existingCreatedAt?: Timestamp | null,
): WorkspaceFirestoreDoc {
  const safeSemesters = stripUndefinedDeep(state.semesters).slice(0, 40);
  const safeInternships = stripUndefinedDeep(state.internships).slice(0, 300);
  const activeSem =
    safeSemesters.find((s) => s.id === state.activeSemesterId) || safeSemesters[0];

  const studentName = clampString(state.studentName, 'My StudyDesk', 120);
  const gpaScale: GpaScale = state.gpaScale === '4.3' ? '4.3' : '4.0';
  const activeSemesterId = clampString(
    activeSem?.id || state.activeSemesterId,
    'sem-default',
    120,
  );
  const semesterTitle = clampString(
    activeSem?.title || state.semesterTitle,
    'Fall 2026',
    120,
  );

  return {
    ownerId: uid,
    studentName,
    gpaScale,
    activeSemesterId,
    semesterTitle,
    semesters: safeSemesters,
    internships: safeInternships,
    createdAt: existingCreatedAt || serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function readUserWorkspaceOnce(
  uid: string,
): Promise<{ exists: boolean; data: WorkspaceFirestoreDoc | null }> {
  const path = `workspaces/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'workspaces', uid));
    if (!snap.exists()) {
      return { exists: false, data: null };
    }
    return { exists: true, data: snap.data() as WorkspaceFirestoreDoc };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function writeUserWorkspace(
  uid: string,
  state: AcademicState,
  existingCreatedAt?: Timestamp | null,
): Promise<void> {
  const path = `workspaces/${uid}`;
  const ref = doc(db, 'workspaces', uid);
  try {
    let createdAtToPreserve = existingCreatedAt ?? null;
    if (!createdAtToPreserve) {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        const rawCreated = existingSnap.data()?.createdAt;
        if (rawCreated instanceof Timestamp) {
          createdAtToPreserve = rawCreated;
        }
      }
    }
    const payload = sanitizeStateForWorkspaceWrite(state, uid, createdAtToPreserve);
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(
      err,
      existingCreatedAt ? OperationType.UPDATE : OperationType.WRITE,
      path,
    );
  }
}

export function subscribeAuthAndWorkspace(callbacks: {
  onAuthResolved: (user: User | null) => void;
  onWorkspaceSnapshot: (
    docData: WorkspaceFirestoreDoc | null,
    exists: boolean,
    createdAt: Timestamp | null,
  ) => void;
  onSyncError: (errInfo: FirestoreErrorInfo) => void;
}): Unsubscribe {
  let workspaceUnsub: Unsubscribe | null = null;

  const authUnsub = onAuthStateChanged(auth, (user) => {
    workspaceUnsub?.();
    workspaceUnsub = null;
    callbacks.onAuthResolved(user);

    if (!user) {
      return;
    }

    const path = `workspaces/${user.uid}`;
    const ref = doc(db, 'workspaces', user.uid);
    workspaceUnsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          callbacks.onWorkspaceSnapshot(null, false, null);
          return;
        }
        const data = snap.data() as WorkspaceFirestoreDoc;
        const createdAt = data.createdAt instanceof Timestamp ? data.createdAt : null;
        callbacks.onWorkspaceSnapshot(data, true, createdAt);
      },
      (err) => {
        const info = formatFirestoreErrorInfo(err, OperationType.GET, path);
        console.error('Firestore Error: ', JSON.stringify(info));
        callbacks.onSyncError(info);
      },
    );
  });

  return () => {
    workspaceUnsub?.();
    workspaceUnsub = null;
    authUnsub();
  };
}
