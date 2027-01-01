import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  getDocs,
  serverTimestamp,
  orderBy,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AiHistoryItem, ExportHistoryItem, StudioProject } from '../types/studio';

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const ADMIN_EMAIL = 'arslanazizman@gmail.com';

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

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  await ensureUserProfile(cred.user);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeToAuth(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.uid || !user.emailVerified) return;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'Creator').slice(0, 120),
        email: (user.email || '').slice(0, 200),
        photoURL: (user.photoURL || '').slice(0, 500),
        plan: 'free',
        preferredLanguage: 'en',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function syncProjectMetadataToCloud(project: StudioProject): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified) return;
  const safeId = project.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) || `proj-${Date.now()}`;
  const path = `projects/${safeId}`;
  try {
    const ref = doc(db, 'projects', safeId);
    const existingSnap = await getDoc(ref);
    const payload = {
      ownerId: uid,
      title: (project.title || 'Untitled Project').slice(0, 160),
      aspectRatio: project.aspectRatio,
      resolution: project.resolution,
      fps: project.fps,
      duration: Math.max(0, Math.min(86400, Number(project.duration) || 0)),
      clipCount: Math.min(500, project.clips.length),
      thumbnailUrl: (project.thumbnailUrl || '').startsWith('data:')
        ? ''
        : (project.thumbnailUrl || '').slice(0, 500),
      status: project.status,
      updatedAt: serverTimestamp(),
    };
    if (!existingSnap.exists()) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, {
        title: payload.title,
        aspectRatio: payload.aspectRatio,
        resolution: payload.resolution,
        fps: payload.fps,
        duration: payload.duration,
        clipCount: payload.clipCount,
        thumbnailUrl: payload.thumbnailUrl,
        status: payload.status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudProject(projectId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = projectId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  try {
    await deleteDoc(doc(db, 'projects', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${safeId}`);
  }
}

export async function fetchUserProjectsFromCloud(uid: string) {
  try {
    const q = query(collection(db, 'projects'), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'projects');
  }
}

export async function logExportToCloud(item: ExportHistoryItem): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified) return;
  const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  const safeProjId = item.projectId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) || 'default';
  try {
    await setDoc(doc(db, 'exports', safeId), {
      ownerId: uid,
      projectId: safeProjId,
      filename: item.filename.slice(0, 180),
      format: item.format,
      resolution: item.resolution.slice(0, 32),
      fps: item.fps,
      sizeBytes: Math.max(0, item.sizeBytes),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `exports/${safeId}`);
  }
}

export async function logAiHistoryToCloud(item: AiHistoryItem): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified) return;
  const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  try {
    await setDoc(doc(db, 'aiHistory', safeId), {
      ownerId: uid,
      tool: item.tool.slice(0, 64),
      prompt: item.prompt.slice(0, 1000),
      summary: item.summary.slice(0, 2000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `aiHistory/${safeId}`);
  }
}

export async function submitSupportTicket(data: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified) {
    throw new Error('Please sign in with Google to submit a verified support ticket.');
  }
  const ticketId = `ticket-${Date.now()}`;
  try {
    await setDoc(doc(db, 'supportTickets', ticketId), {
      ownerId: uid,
      name: data.name.trim().slice(0, 120),
      email: data.email.trim().slice(0, 200),
      subject: data.subject.trim().slice(0, 160),
      message: data.message.trim().slice(0, 2000),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `supportTickets/${ticketId}`);
  }
}

export async function fetchAdminOverview() {
  try {
    const [usersSnap, projectsSnap, ticketsSnap, exportsSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(50))),
      getDocs(query(collection(db, 'projects'), limit(50))),
      getDocs(query(collection(db, 'supportTickets'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'exports'), limit(50))),
    ]);
    return {
      users: usersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })),
      projects: projectsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })),
      tickets: ticketsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })),
      exports: exportsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin');
  }
}

export async function resolveSupportTicket(ticketId: string, status: 'open' | 'resolved'): Promise<void> {
  try {
    await updateDoc(doc(db, 'supportTickets', ticketId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `supportTickets/${ticketId}`);
  }
}
