/** Authentication, registration, and session flash banner types observed on login.php and register.php */
export interface User {
  readonly id: string;
  readonly name: string;
  readonly mobile: string;
  readonly email: string;
  readonly pincode: string;
  readonly city: string;
  readonly state: string;
  readonly address: string;
}

export interface LoginCredentials {
  readonly email: string;
  readonly password: string;
}

export interface RegisterPayload {
  readonly name: string;
  readonly mobile: string;
  readonly email?: string;
  readonly password: string;
  readonly pincode: string;
  readonly city?: string;
  readonly state?: string;
  readonly address: string;
}

export interface SessionFlash {
  readonly kind: 'danger' | 'success' | 'warning' | 'info';
  readonly message: string;
}

export interface AuthState {
  readonly isAuthenticated: boolean;
  readonly user: User | null;
  readonly flash: SessionFlash | null;
}

export interface AuthActionResult {
  readonly success: boolean;
  readonly message: string;
  readonly user?: User;
}

/** Normalized customer account mapped from Django GET/PATCH /api/auth/me/, login, and register. */
export interface AuthenticatedUser {
  readonly id: string;
  readonly backendId: number;
  readonly email: string;
  readonly first_name: string;
  readonly last_name: string;
  readonly name: string;
  readonly phone_number: string | null;
  readonly mobile: string;
  readonly date_of_birth: string | null;
  readonly profile_picture: string | null;
  readonly role: string;
  readonly date_joined: string;
}

export interface ApiAuthActionResult {
  readonly success: boolean;
  readonly message: string;
  readonly user?: AuthenticatedUser;
  readonly fieldErrors?: Readonly<Record<string, string>>;
  readonly status?: number | null;
}
