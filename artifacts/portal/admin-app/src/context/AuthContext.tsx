import React, { createContext, useContext, useState, useEffect } from "react";

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (token: string, userData: User) => void;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    // Check local storage for existing session
    const storedToken = localStorage.getItem("mts_token"); // allowed: auth session state — must be local
    const storedUser = localStorage.getItem("mts_user"); // allowed: auth session state — must be local

    if (storedToken && storedUser) {
      try {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem("mts_token"); // allowed: auth session state — must be local
        localStorage.removeItem("mts_user"); // allowed: auth session state — must be local
      }
    }
  }, []);

  const login = (newToken: string, userData: User) => {
    setToken(newToken);
    setUser(userData);
    localStorage.setItem("mts_token", newToken); // allowed: auth session state — must be local
    localStorage.setItem("mts_user", JSON.stringify(userData)); // allowed: auth session state — must be local
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("mts_token"); // allowed: auth session state — must be local
    localStorage.removeItem("mts_user"); // allowed: auth session state — must be local
    window.location.href = "/";
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
