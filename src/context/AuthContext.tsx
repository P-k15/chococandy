import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ROUTES } from '@/config/routes';
import {
  AUTH_TOKENS_STORAGE_KEY,
  authTransport as defaultAuthTransport,
  extractApiErrorDetails,
  isApiError,
  mapApiUserProfile,
  tokenStore as defaultTokenStore,
  type ApiChangePasswordPayload,
  type ApiForgotPasswordPayload,
  type ApiLoginPayload,
  type ApiProfileUpdatePayload,
  type ApiRegisterPayload,
  type ApiResetPasswordPayload,
  type AuthTransport,
  type TokenStore,
} from '@/services/api';
import type { ApiAuthActionResult, AuthenticatedUser, SessionFlash } from '@/types';

export interface ProtectedRouteCheck {
  readonly allowed: boolean;
  readonly redirectTo?: string;
  readonly flash?: SessionFlash;
}

export interface AuthContextValue {
  readonly isAuthenticated: boolean;
  readonly isInitializing: boolean;
  readonly user: AuthenticatedUser | null;
  readonly flash: SessionFlash | null;
  readonly login: (credentials: ApiLoginPayload) => Promise<ApiAuthActionResult>;
  readonly register: (payload: ApiRegisterPayload) => Promise<ApiAuthActionResult>;
  readonly logout: () => Promise<void>;
  readonly refreshProfile: () => Promise<ApiAuthActionResult>;
  readonly updateProfile: (payload: ApiProfileUpdatePayload) => Promise<ApiAuthActionResult>;
  readonly forgotPassword: (payload: ApiForgotPasswordPayload) => Promise<ApiAuthActionResult>;
  readonly resetPassword: (payload: ApiResetPasswordPayload) => Promise<ApiAuthActionResult>;
  readonly changePassword: (payload: ApiChangePasswordPayload) => Promise<ApiAuthActionResult>;
  readonly setFlash: (flash: SessionFlash | null) => void;
  readonly clearFlash: () => void;
  readonly checkProtectedRoute: () => ProtectedRouteCheck;
}

export interface AuthProviderProps {
  readonly children: ReactNode;
  readonly transport?: AuthTransport;
  readonly tokenStore?: TokenStore;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  transport = defaultAuthTransport,
  tokenStore = defaultTokenStore,
}: AuthProviderProps) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(
    () => tokenStore.getTokens() !== null,
  );
  const [flash, setFlashState] = useState<SessionFlash | null>(null);

  const sessionRevisionRef = useRef(0);
  const inFlightProfileRef = useRef<Promise<ApiAuthActionResult> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const restoreSessionUser = useCallback((): Promise<ApiAuthActionResult> => {
    if (!tokenStore.getTokens()) {
      if (mountedRef.current) {
        setUser(null);
        setIsInitializing(false);
      }
      return Promise.resolve({
        success: false,
        message: 'No authentication tokens found.',
      });
    }

    if (inFlightProfileRef.current) {
      return inFlightProfileRef.current;
    }

    const requestRevision = sessionRevisionRef.current;
    const promise = (async (): Promise<ApiAuthActionResult> => {
      try {
        const profile = await transport.getCurrentUser();
        if (mountedRef.current && sessionRevisionRef.current === requestRevision) {
          const mappedUser = mapApiUserProfile(profile);
          setUser(mappedUser);
          setIsInitializing(false);
          return {
            success: true,
            message: 'Session restored.',
            user: mappedUser,
          };
        }
        return {
          success: false,
          message: 'Session changed before profile restoration completed.',
        };
      } catch (error) {
        if (
          isApiError(error) &&
          (error.status === 401 || error.status === 403 || error.isAuthError)
        ) {
          tokenStore.clearTokens();
          if (mountedRef.current && sessionRevisionRef.current === requestRevision) {
            setUser(null);
          }
        }
        if (mountedRef.current && sessionRevisionRef.current === requestRevision) {
          setIsInitializing(false);
        }
        const extracted = extractApiErrorDetails(error, 'Unable to load customer profile.');
        return {
          success: false,
          message: extracted.message,
          fieldErrors: extracted.fieldErrors,
          status: extracted.status,
        };
      } finally {
        inFlightProfileRef.current = null;
      }
    })();

    inFlightProfileRef.current = promise;
    return promise;
  }, [transport, tokenStore]);

  // Startup restoration when JWT tokens already exist in storage
  useEffect(() => {
    if (tokenStore.getTokens()) {
      void restoreSessionUser();
    } else {
      setIsInitializing(false);
    }
  }, [restoreSessionUser, tokenStore]);

  // Synchronize auth state if underlying refresh fails definitively or another browser tab changes tokens
  useEffect(() => {
    const unsubscribeFailure = transport.subscribeAuthFailure(() => {
      sessionRevisionRef.current += 1;
      inFlightProfileRef.current = null;
      if (mountedRef.current) {
        setUser(null);
        setIsInitializing(false);
      }
    });

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== AUTH_TOKENS_STORAGE_KEY) {
        return;
      }
      sessionRevisionRef.current += 1;
      inFlightProfileRef.current = null;
      if (tokenStore.getTokens() === null) {
        setUser(null);
        setIsInitializing(false);
      } else {
        setIsInitializing(true);
        void restoreSessionUser();
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      unsubscribeFailure();
      window.removeEventListener('storage', handleStorage);
    };
  }, [transport, tokenStore, restoreSessionUser]);

  const login = useCallback(
    async (credentials: ApiLoginPayload): Promise<ApiAuthActionResult> => {
      sessionRevisionRef.current += 1;
      inFlightProfileRef.current = null;
      try {
        const response = await transport.login(credentials);
        const mappedUser = mapApiUserProfile(response.user);
        if (mountedRef.current) {
          setUser(mappedUser);
          setFlashState(null);
          setIsInitializing(false);
        }
        return {
          success: true,
          message: response.message || 'Login successful.',
          user: mappedUser,
        };
      } catch (error) {
        const extracted = extractApiErrorDetails(
          error,
          'Unable to sign in. Please verify your email and password.',
        );
        return {
          success: false,
          message: extracted.message,
          fieldErrors: extracted.fieldErrors,
          status: extracted.status,
        };
      }
    },
    [transport],
  );

  const register = useCallback(
    async (payload: ApiRegisterPayload): Promise<ApiAuthActionResult> => {
      sessionRevisionRef.current += 1;
      inFlightProfileRef.current = null;
      try {
        const response = await transport.register(payload);
        const mappedUser = mapApiUserProfile(response.user);
        if (mountedRef.current) {
          setUser(mappedUser);
          setFlashState(null);
          setIsInitializing(false);
        }
        return {
          success: true,
          message: response.message || 'Registration successful.',
          user: mappedUser,
        };
      } catch (error) {
        const extracted = extractApiErrorDetails(
          error,
          'Registration failed. Please review your details and try again.',
        );
        return {
          success: false,
          message: extracted.message,
          fieldErrors: extracted.fieldErrors,
          status: extracted.status,
        };
      }
    },
    [transport],
  );

  const logout = useCallback(async (): Promise<void> => {
    sessionRevisionRef.current += 1;
    inFlightProfileRef.current = null;
    try {
      await transport.logout();
    } finally {
      if (mountedRef.current) {
        setUser(null);
        setFlashState(null);
        setIsInitializing(false);
      }
    }
  }, [transport]);

  const refreshProfile = useCallback(async (): Promise<ApiAuthActionResult> => {
    return restoreSessionUser();
  }, [restoreSessionUser]);

  const updateProfile = useCallback(
    async (payload: ApiProfileUpdatePayload): Promise<ApiAuthActionResult> => {
      const requestRevision = sessionRevisionRef.current;
      try {
        const response = await transport.updateProfile(payload);
        const mappedUser = mapApiUserProfile(response.user);
        if (mountedRef.current && sessionRevisionRef.current === requestRevision) {
          setUser(mappedUser);
        }
        return {
          success: true,
          message: response.message || 'Profile updated successfully.',
          user: mappedUser,
        };
      } catch (error) {
        const extracted = extractApiErrorDetails(error, 'Unable to update profile.');
        return {
          success: false,
          message: extracted.message,
          fieldErrors: extracted.fieldErrors,
          status: extracted.status,
        };
      }
    },
    [transport],
  );

  const forgotPassword = useCallback(
    async (payload: ApiForgotPasswordPayload): Promise<ApiAuthActionResult> => {
      try {
        const response = await transport.forgotPassword(payload);
        return {
          success: true,
          message: response.message,
        };
      } catch (error) {
        const extracted = extractApiErrorDetails(
          error,
          'Unable to submit password reset request.',
        );
        return {
          success: false,
          message: extracted.message,
          fieldErrors: extracted.fieldErrors,
          status: extracted.status,
        };
      }
    },
    [transport],
  );

  const resetPassword = useCallback(
    async (payload: ApiResetPasswordPayload): Promise<ApiAuthActionResult> => {
      try {
        const response = await transport.resetPassword(payload);
        // Backend revokes all active refresh tokens upon password reset.
        sessionRevisionRef.current += 1;
        inFlightProfileRef.current = null;
        tokenStore.clearTokens();
        if (mountedRef.current) {
          setUser(null);
          setIsInitializing(false);
        }
        return {
          success: true,
          message: response.message,
        };
      } catch (error) {
        const extracted = extractApiErrorDetails(error, 'Unable to reset password.');
        return {
          success: false,
          message: extracted.message,
          fieldErrors: extracted.fieldErrors,
          status: extracted.status,
        };
      }
    },
    [transport, tokenStore],
  );

  const changePassword = useCallback(
    async (payload: ApiChangePasswordPayload): Promise<ApiAuthActionResult> => {
      try {
        const response = await transport.changePassword(payload);
        return {
          success: true,
          message: response.message || 'Password changed successfully.',
        };
      } catch (error) {
        const extracted = extractApiErrorDetails(error, 'Unable to change password.');
        return {
          success: false,
          message: extracted.message,
          fieldErrors: extracted.fieldErrors,
          status: extracted.status,
        };
      }
    },
    [transport],
  );

  const setFlash = useCallback((nextFlash: SessionFlash | null) => {
    setFlashState(nextFlash);
  }, []);

  const clearFlash = useCallback(() => {
    setFlashState(null);
  }, []);

  const checkProtectedRoute = useCallback((): ProtectedRouteCheck => {
    if (isInitializing || user !== null) {
      return { allowed: true };
    }
    const nextFlash: SessionFlash = {
      kind: 'danger',
      message: 'Please login to continue.',
    };
    setFlashState(nextFlash);
    return {
      allowed: false,
      redirectTo: ROUTES.LOGIN,
      flash: nextFlash,
    };
  }, [isInitializing, user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: user !== null,
      isInitializing,
      user,
      flash,
      login,
      register,
      logout,
      refreshProfile,
      updateProfile,
      forgotPassword,
      resetPassword,
      changePassword,
      setFlash,
      clearFlash,
      checkProtectedRoute,
    }),
    [
      user,
      isInitializing,
      flash,
      login,
      register,
      logout,
      refreshProfile,
      updateProfile,
      forgotPassword,
      resetPassword,
      changePassword,
      setFlash,
      clearFlash,
      checkProtectedRoute,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
