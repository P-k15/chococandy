import { ROUTES } from '@/config/routes';
import type {
  AuthActionResult,
  AuthState,
  LoginCredentials,
  RegisterPayload,
  SessionFlash,
  User,
} from '@/types';
import { getDefaultStorage, readJsonStorage, writeJsonStorage, type StorageAdapter } from './storage';

export const AUTH_SESSION_STORAGE_KEY = 'decornxt_auth_v1';
export const AUTH_ACCOUNTS_STORAGE_KEY = 'decornxt_accounts_v1';

interface StoredAccount {
  readonly user: User;
  readonly password: string;
}

const EMPTY_AUTH_STATE: AuthState = {
  isAuthenticated: false,
  user: null,
  flash: null,
};

const PINCODE_PATTERN = /^\d{6}$/;

export function createAuthService(storage: StorageAdapter = getDefaultStorage()) {
  const loadAuth = (): AuthState => readJsonStorage<AuthState>(AUTH_SESSION_STORAGE_KEY, EMPTY_AUTH_STATE, storage);
  const saveAuth = (state: AuthState): AuthState => {
    writeJsonStorage(AUTH_SESSION_STORAGE_KEY, state, storage);
    return state;
  };
  const loadAccounts = (): readonly StoredAccount[] =>
    readJsonStorage<readonly StoredAccount[]>(AUTH_ACCOUNTS_STORAGE_KEY, [], storage);
  const saveAccounts = (accounts: readonly StoredAccount[]): void => {
    writeJsonStorage(AUTH_ACCOUNTS_STORAGE_KEY, accounts, storage);
  };

  return {
    getAuthState(): AuthState {
      return loadAuth();
    },

    isAuthenticated(): boolean {
      const state = loadAuth();
      return state.isAuthenticated && state.user !== null;
    },

    getCurrentUser(): User | null {
      return loadAuth().user;
    },

    register(payload: RegisterPayload): AuthActionResult {
      const name = payload.name.trim();
      const mobile = payload.mobile.trim();
      const email = (payload.email ?? '').trim().toLowerCase();
      const password = payload.password;
      const pincode = payload.pincode.trim();
      const address = payload.address.trim();

      if (!name || !mobile || !password || !pincode || !address) {
        return { success: false, message: 'Please complete all required fields.' };
      }
      if (!PINCODE_PATTERN.test(pincode)) {
        return { success: false, message: 'Pincode must be a 6-digit number.' };
      }

      const accounts = loadAccounts();
      const duplicate = accounts.some(
        (acc) =>
          (email.length > 0 && acc.user.email.toLowerCase() === email) ||
          acc.user.mobile === mobile,
      );
      if (duplicate) {
        return { success: false, message: 'An account with that email or mobile already exists.' };
      }

      const user: User = {
        id: `usr_${Date.now()}`,
        name,
        mobile,
        email,
        pincode,
        city: (payload.city ?? '').trim(),
        state: (payload.state ?? '').trim(),
        address,
      };

      saveAccounts([...accounts, { user, password }]);
      saveAuth({ isAuthenticated: true, user, flash: null });

      return {
        success: true,
        message: 'Registration successful.',
        user,
      };
    },

    login(credentials: LoginCredentials): AuthActionResult {
      const identifier = credentials.email.trim().toLowerCase();
      const password = credentials.password;

      if (!identifier || !password) {
        return { success: false, message: 'Please enter your email address and password.' };
      }

      const accounts = loadAccounts();
      const matched = accounts.find(
        (acc) =>
          (acc.user.email.toLowerCase() === identifier || acc.user.mobile === identifier) &&
          acc.password === password,
      );

      if (!matched) {
        return { success: false, message: 'Invalid email or password.' };
      }

      saveAuth({ isAuthenticated: true, user: matched.user, flash: null });
      return {
        success: true,
        message: 'Logged in successfully.',
        user: matched.user,
      };
    },

    logout(): AuthState {
      return saveAuth(EMPTY_AUTH_STATE);
    },

    setFlash(flash: SessionFlash | null): AuthState {
      const current = loadAuth();
      return saveAuth({ ...current, flash });
    },

    clearFlash(): AuthState {
      return this.setFlash(null);
    },

    /** Mirrors live 302 redirect + "Please login to continue." flash on /events and /checkout. */
    checkProtectedRoute(): { readonly allowed: true } | { readonly allowed: false; readonly redirectTo: string; readonly flash: SessionFlash } {
      if (this.isAuthenticated()) {
        return { allowed: true };
      }
      const flash: SessionFlash = {
        kind: 'danger',
        message: 'Please login to continue.',
      };
      this.setFlash(flash);
      return {
        allowed: false,
        redirectTo: ROUTES.LOGIN,
        flash,
      };
    },
  };
}

export const authService = createAuthService();
