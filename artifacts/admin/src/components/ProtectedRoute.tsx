import React from "react";
import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "../context/AuthContext";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [location, navigate] = useLocation();

  useEffect(() => {
    if (!isAuthenticated && location !== "/login") {
      navigate("/login");
    }
  }, [isAuthenticated, location, navigate]);

  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
