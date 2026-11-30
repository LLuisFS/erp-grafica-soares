'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FINANCIAL_RESTRICTED_ROLES, type PermissionKey, type RoleName } from '@soares/shared';
import {
  ApiError,
  apiRequest,
  clearSessionStorage,
  getAccessToken,
  getStoredUser,
  setSessionStorage,
} from '../lib/api-client';

export type ErpRole = RoleName | string;
export type UserPermissionsMap = Record<string, boolean | number>;

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  roleId?: string;
  role: ErpRole;
  roleName?: ErpRole;
  active?: boolean;
  maxDiscountPct?: string | number;
  permissions?: UserPermissionsMap | PermissionKey[];
}

interface RawApiUser {
  id: string;
  name: string;
  email: string;
  roleId?: string;
  role?: ErpRole;
  roleName?: ErpRole;
  active?: boolean;
  maxDiscountPct?: string | number;
  permissions?: UserPermissionsMap | PermissionKey[];
}

interface LoginResponse {
  accessToken?: string;
  access_token?: string;
  token?: string;
  user?: RawApiUser;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  isFactoryRole: boolean;
  hasPermission: (permission: PermissionKey) => boolean;
  login: (credentials: { email: string; password: string }) => Promise<AuthUser>;
  logout: () => void;
}

const FACTORY_ROLES = new Set<string>(FINANCIAL_RESTRICTED_ROLES);

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeUser(raw: RawApiUser): AuthUser {
  const role = raw.role ?? raw.roleName ?? 'ATENDENTE';
  return {
    ...raw,
    role,
    roleName: raw.roleName ?? role,
  };
}

function checkPermission(
  permissions: UserPermissionsMap | PermissionKey[] | undefined,
  permission: PermissionKey,
): boolean {
  if (!permissions) return false;

  const manageFallback = permission.endsWith('.view')
    ? (`${permission.slice(0, -'.view'.length)}.manage` as PermissionKey)
    : null;

  if (Array.isArray(permissions)) {
    return (
      permissions.includes('system.all') ||
      permissions.includes(permission) ||
      (manageFallback !== null && permissions.includes(manageFallback))
    );
  }

  return (
    permissions['system.all'] === true ||
    permissions[permission] === true ||
    (manageFallback !== null && permissions[manageFallback] === true)
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setToken(getAccessToken());
    const stored = getStoredUser<RawApiUser>();
    setUser(stored ? normalizeUser(stored) : null);
    setIsHydrated(true);
  }, []);

  const login = useCallback(async (credentials: { email: string; password: string }) => {
    const data = await apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: credentials,
      skipAuth: true,
    });

    const resolvedToken = data.accessToken || data.access_token || data.token;
    if (!resolvedToken) {
      throw new ApiError(500, 'Token de acesso não retornado pela API.');
    }

    const resolvedUser: AuthUser = data.user
      ? normalizeUser(data.user)
      : {
          id: 'current-user',
          name: credentials.email.split('@')[0] ?? credentials.email,
          email: credentials.email,
          role: 'ATENDENTE',
          roleName: 'ATENDENTE',
          active: true,
          permissions: {},
        };

    if (resolvedUser.active === false) {
      throw new ApiError(
        403,
        'Seu usuário está desativado. Procure a administração da Gráfica Soares.',
        'USER_INACTIVE',
      );
    }

    setSessionStorage(resolvedToken, resolvedUser);
    setToken(resolvedToken);
    setUser(resolvedUser);
    return resolvedUser;
  }, []);

  const logout = useCallback(() => {
    clearSessionStorage();
    setToken(null);
    setUser(null);
    router.push('/login');
  }, [router]);

  const isFactoryRole = useMemo(() => {
    const role = user?.role ?? user?.roleName;
    if (!role) return false;
    return FACTORY_ROLES.has(role);
  }, [user?.role, user?.roleName]);

  const hasPermission = useCallback(
    (permission: PermissionKey) => {
      if (!user) return false;
      const role = user.role ?? user.roleName;
      if (role === 'ADMIN') return true;
      return checkPermission(user.permissions, permission);
    },
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isHydrated,
      isFactoryRole,
      hasPermission,
      login,
      logout,
    }),
    [user, token, isHydrated, isFactoryRole, hasPermission, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return ctx;
}
