import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type UserRole = "teacher" | "parent" | "student" | "school_admin";

export interface AuthUser {
  token: string;
  role: UserRole;
  firstName: string;
  lastName: string;
  schoolId: string;
  schoolName?: string;
  staffId?: string | null;
  guardianId?: string | null;
  studentId?: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const STORAGE_KEY = "auth_user";
const TOKEN_KEY = "auth_token";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) {
        try {
          setUser(JSON.parse(raw));
        } catch {}
      }
      setIsLoading(false);
    });
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const DOMAIN = process.env.EXPO_PUBLIC_DOMAIN ?? "";
    const baseUrl = DOMAIN ? `https://${DOMAIN}` : "";
    const res = await fetch(`${baseUrl}/api/auth/mobile-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: username.trim(), password: password.trim() }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: "Login failed" }));
      throw new Error(err.error ?? "Login failed");
    }
    const data = await res.json();
    const authUser: AuthUser = {
      token: data.token,
      role: data.role as UserRole,
      firstName: data.firstName ?? "",
      lastName: data.lastName ?? "",
      schoolId: data.schoolId ?? "",
      schoolName: data.schoolName ?? "",
      staffId: data.staffId ?? null,
      guardianId: data.guardianId ?? null,
      studentId: data.studentId ?? null,
    };
    await AsyncStorage.setItem(TOKEN_KEY, data.token);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(authUser));
    setUser(authUser);
  }, []);

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(TOKEN_KEY);
    await AsyncStorage.removeItem(STORAGE_KEY);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
