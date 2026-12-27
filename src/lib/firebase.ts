import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ADMIN_OWNER_EMAIL = 'mesginagebre@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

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
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

// ---------- Types ----------
export type UserStatus = 'pending' | 'approved' | 'suspended';
export type UserRole = 'user' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  status: UserStatus;
  role: UserRole;
  redeemedCodeHash?: string;
  adminNote?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  lastLoginAt?: Timestamp | null;
}

export interface AccessCodeDoc {
  codeHash: string;
  label: string;
  maxUses: number;
  usedCount: number;
  active: boolean;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AppConfig {
  welcomeTitle: string;
  welcomeMessage: string;
  contactNote: string;
  updatedBy?: string;
  updatedAt?: Timestamp | null;
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  welcomeTitle: 'Welcome to AXUM EC2 Beam Detailer(ETABS IMPORTED)',
  welcomeMessage:
    'Sign in to access Eurocode 2 (EN 1992-1-1) beam detailing, DXF plan import, 2-layer checks, and A2 PDF / DXF export. New users need admin approval or an access code provided by Engineer Mesgina.',
  contactNote:
    'Need access or help using the app? Contact Engineer Mesgina Gebreegziabiher Haftu (mesginagebre@gmail.com).',
};

// ---------- Helpers ----------
export function normalizeAccessCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export async function sha256Hex(raw: string): Promise<string> {
  const normalized = normalizeAccessCode(raw);
  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateAccessCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rand = new Uint8Array(8);
  crypto.getRandomValues(rand);
  const part = (start: number) =>
    Array.from(rand.slice(start, start + 4))
      .map((b) => chars[b % chars.length])
      .join('');
  return `AXUM-${part(0)}-${part(4)}`;
}

export function isVerifiedOwner(user: User | null): boolean {
  return Boolean(
    user &&
      user.email?.toLowerCase() === ADMIN_OWNER_EMAIL &&
      user.emailVerified
  );
}

// ---------- App Config ----------
export async function fetchAppConfig(): Promise<AppConfig> {
  const path = 'settings/appConfig';
  try {
    const snap = await getDoc(doc(db, 'settings', 'appConfig'));
    if (!snap.exists()) return DEFAULT_APP_CONFIG;
    const data = snap.data() as Partial<AppConfig>;
    return {
      welcomeTitle: data.welcomeTitle?.trim() || DEFAULT_APP_CONFIG.welcomeTitle,
      welcomeMessage: data.welcomeMessage?.trim() || DEFAULT_APP_CONFIG.welcomeMessage,
      contactNote: data.contactNote ?? DEFAULT_APP_CONFIG.contactNote,
      updatedBy: data.updatedBy,
      updatedAt: data.updatedAt ?? null,
    };
  } catch (error) {
    console.warn('Could not load appConfig notice:', error);
    return DEFAULT_APP_CONFIG;
  }
}

export async function saveAppConfig(
  adminUid: string,
  config: Pick<AppConfig, 'welcomeTitle' | 'welcomeMessage' | 'contactNote'>
): Promise<void> {
  const path = 'settings/appConfig';
  const payload = {
    welcomeTitle: config.welcomeTitle.trim().slice(0, 120) || DEFAULT_APP_CONFIG.welcomeTitle,
    welcomeMessage: config.welcomeMessage.trim().slice(0, 600) || DEFAULT_APP_CONFIG.welcomeMessage,
    contactNote: config.contactNote.trim().slice(0, 200),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'settings', 'appConfig'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- User Profile & Admin Check ----------
export async function ensureUserProfile(user: User): Promise<{
  profile: UserProfile;
  isAdmin: boolean;
}> {
  const userPath = `users/${user.uid}`;
  const owner = isVerifiedOwner(user);
  let profile: UserProfile | null = null;

  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (snap.exists()) {
      profile = snap.data() as UserProfile;
      // Update lastLoginAt (and displayName if missing) on returning sign-in
      const nextDisplayName = (
        profile.displayName ||
        user.displayName ||
        user.email?.split('@')[0] ||
        'Engineer'
      ).slice(0, 100);
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: nextDisplayName,
          lastLoginAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        profile = { ...profile, displayName: nextDisplayName };
      } catch (e) {
        console.warn('Could not refresh lastLoginAt:', e);
      }
    } else {
      const email = (user.email || '').trim().slice(0, 254);
      const displayName = (user.displayName || email.split('@')[0] || 'Engineer').slice(0, 100);
      const newDoc = {
        uid: user.uid,
        email,
        displayName,
        status: owner ? ('approved' as const) : ('pending' as const),
        role: owner ? ('admin' as const) : ('user' as const),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'users', user.uid), newDoc);
      profile = {
        uid: user.uid,
        email,
        displayName,
        status: newDoc.status,
        role: newDoc.role,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  let hasAdminMarker = false;
  if (!owner) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', user.uid));
      hasAdminMarker = adminSnap.exists();
    } catch {
      hasAdminMarker = false;
    }
  }

  return {
    profile,
    isAdmin: owner || hasAdminMarker,
  };
}

// ---------- Atomic Access Code Redemption ----------
export async function redeemAccessCode(
  uid: string,
  rawCode: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  const normalized = normalizeAccessCode(rawCode);
  if (normalized.length < 6) {
    return { ok: false, message: 'Please enter a valid access code (at least 6 characters).' };
  }

  const codeHash = await sha256Hex(normalized);
  const codePath = `accessCodes/${codeHash}`;
  const userPath = `users/${uid}`;

  try {
    const codeSnap = await getDoc(doc(db, 'accessCodes', codeHash));
    if (!codeSnap.exists()) {
      return { ok: false, message: 'That access code was not recognized. Check spelling and try again.' };
    }
    const codeData = codeSnap.data() as AccessCodeDoc;
    if (!codeData.active) {
      return { ok: false, message: 'This access code has been revoked by the admin.' };
    }
    if (codeData.usedCount >= codeData.maxUses) {
      return { ok: false, message: 'This access code has reached its maximum number of uses.' };
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      status: 'approved',
      redeemedCodeHash: codeHash,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'accessCodes', codeHash), {
      usedCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED')) {
      return {
        ok: false,
        message: 'Could not redeem code. Your account may already be approved or suspended, or the code expired.',
      };
    }
    console.warn('Code redemption error:', codePath, userPath, error);
    return { ok: false, message: 'Failed to redeem access code. Please try again.' };
  }
}

// ---------- Admin Actions ----------
export async function listAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserByAdmin(
  targetUid: string,
  patch: Partial<Pick<UserProfile, 'status' | 'role' | 'adminNote'>>
): Promise<void> {
  const path = `users/${targetUid}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.status !== undefined) clean.status = patch.status;
  if (patch.role !== undefined) clean.role = patch.role;
  if (patch.adminNote !== undefined) clean.adminNote = patch.adminNote.trim().slice(0, 300);
  try {
    await updateDoc(doc(db, 'users', targetUid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setAdminRole(
  adminUid: string,
  target: Pick<UserProfile, 'uid' | 'email'>,
  grant: boolean
): Promise<void> {
  const markerPath = `admins/${target.uid}`;
  const userPath = `users/${target.uid}`;
  try {
    const batch = writeBatch(db);
    if (grant) {
      batch.set(doc(db, 'admins', target.uid), {
        uid: target.uid,
        email: target.email.trim().slice(0, 254),
        grantedBy: adminUid,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', target.uid), {
        role: 'admin',
        status: 'approved',
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.delete(doc(db, 'admins', target.uid));
      batch.update(doc(db, 'users', target.uid), {
        role: 'user',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${markerPath}|${userPath}`);
  }
}

export async function listAccessCodes(): Promise<AccessCodeDoc[]> {
  const path = 'accessCodes';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AccessCodeDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAccessCode(
  adminUid: string,
  rawCode: string,
  label: string,
  maxUses: number
): Promise<AccessCodeDoc> {
  const normalized = normalizeAccessCode(rawCode);
  if (normalized.length < 6) {
    throw new Error('Access code must be at least 6 characters.');
  }
  const safeLabel = label.trim().slice(0, 80) || 'General access';
  const safeMax = Math.max(1, Math.min(500, Math.round(maxUses) || 1));
  const codeHash = await sha256Hex(normalized);
  const path = `accessCodes/${codeHash}`;
  const docData = {
    codeHash,
    label: safeLabel,
    maxUses: safeMax,
    usedCount: 0,
    active: true,
    createdBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'accessCodes', codeHash), docData);
    return {
      codeHash,
      label: safeLabel,
      maxUses: safeMax,
      usedCount: 0,
      active: true,
      createdBy: adminUid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAccessCode(
  codeHash: string,
  patch: Partial<Pick<AccessCodeDoc, 'active' | 'label' | 'maxUses'>>
): Promise<void> {
  const path = `accessCodes/${codeHash}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.active !== undefined) clean.active = patch.active;
  if (patch.label !== undefined) clean.label = patch.label.trim().slice(0, 80) || 'Access code';
  if (patch.maxUses !== undefined) clean.maxUses = Math.max(1, Math.min(500, Math.round(patch.maxUses) || 1));
  try {
    await updateDoc(doc(db, 'accessCodes', codeHash), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAccessCode(codeHash: string): Promise<void> {
  const path = `accessCodes/${codeHash}`;
  try {
    await deleteDoc(doc(db, 'accessCodes', codeHash));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
