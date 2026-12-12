import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  reauthenticateWithPopup,
  signInWithPopup,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const firestoreDatabaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-studyquestcozyst-4f6a5eb3-56e8-476e-bd2c-ac51d0909b64';
export const db = getFirestore(app, firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/documents',
] as const;

export const workspaceProvider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => {
  workspaceProvider.addScope(scope);
});
workspaceProvider.setCustomParameters({
  include_granted_scopes: 'true',
});

// Strict in-memory cache for Google Workspace OAuth access token (never persisted to Web Storage)
let cachedWorkspaceToken: string | null = null;
let cachedWorkspaceTokenTimestamp = 0;
const TOKEN_TTL_MS = 45 * 60 * 1000;

export function setWorkspaceAccessToken(token: string | null): void {
  if (token) {
    cachedWorkspaceToken = token;
    cachedWorkspaceTokenTimestamp = Date.now();
  } else {
    cachedWorkspaceToken = null;
    cachedWorkspaceTokenTimestamp = 0;
  }
}

export function getWorkspaceAccessToken(): string | null {
  if (!cachedWorkspaceToken) return null;
  if (Date.now() - cachedWorkspaceTokenTimestamp > TOKEN_TTL_MS) {
    cachedWorkspaceToken = null;
    cachedWorkspaceTokenTimestamp = 0;
    return null;
  }
  return cachedWorkspaceToken;
}

export function clearWorkspaceAccessToken(): void {
  cachedWorkspaceToken = null;
  cachedWorkspaceTokenTimestamp = 0;
}

export async function requestWorkspaceAccessToken(forceConsent = false): Promise<string> {
  const existing = !forceConsent ? getWorkspaceAccessToken() : null;
  if (existing) return existing;

  const provider = new GoogleAuthProvider();
  WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));
  provider.setCustomParameters({
    include_granted_scopes: 'true',
    ...(forceConsent ? { prompt: 'consent' } : {}),
  });

  const result = auth.currentUser
    ? await reauthenticateWithPopup(auth.currentUser, provider)
    : await signInWithPopup(auth, provider);

  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('WORKSPACE_TOKEN_UNAVAILABLE');
  }

  setWorkspaceAccessToken(credential.accessToken);
  return credential.accessToken;
}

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
