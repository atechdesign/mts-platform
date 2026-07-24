import { z } from 'zod';
import ApiClient from './ApiClient';
import { API_ENDPOINTS } from '@/shared/constants';
import { User } from '@/shared/types';

// Validation schemas
const loginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional().default(false),
});

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Invalid email format'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, 'Password must contain uppercase, lowercase, and number'),
  confirmPassword: z.string(),
  acceptTerms: z.boolean().refine(val => val === true, 'You must accept the terms and conditions'),
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, 'Password must contain uppercase, lowercase, and number'),
  confirmPassword: z.string(),
}).refine(data => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email format'),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, 'Password must contain uppercase, lowercase, and number'),
  confirmPassword: z.string(),
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

// Request/Response interfaces
export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

export interface AuthResponse {
  user: User;
  token: string;
  refreshToken: string;
  expiresIn: number;
}

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ForgotPasswordData {
  email: string;
}

export interface ResetPasswordData {
  token: string;
  password: string;
  confirmPassword: string;
}

export class AuthService {
  /**
   * Login user with email and password
   */
  static async login(credentials: LoginCredentials): Promise<AuthResponse> {
    // Validate input
    const validatedCredentials = loginSchema.parse(credentials);
    
    const response = await ApiClient.post<AuthResponse>(`${API_ENDPOINTS.AUTH}/login`, validatedCredentials);
    
    // Store auth data in localStorage
    if (typeof window !== 'undefined') {
      localStorage.setItem('auth_token', response.token);
      localStorage.setItem('refresh_token', response.refreshToken);
      localStorage.setItem('user', JSON.stringify(response.user));
    }
    
    return response;
  }

  /**
   * Register new user account
   */
  static async register(userData: RegisterData): Promise<AuthResponse> {
    // Validate input
    const validatedData = registerSchema.parse(userData);
    
    // Remove confirmPassword from request (not needed by API)
    const { confirmPassword, ...requestData } = validatedData;
    
    const response = await ApiClient.post<AuthResponse>(`${API_ENDPOINTS.AUTH}/register`, requestData);
    
    // Store auth data in localStorage
    if (typeof window !== 'undefined') {
      localStorage.setItem('auth_token', response.token);
      localStorage.setItem('refresh_token', response.refreshToken);
      localStorage.setItem('user', JSON.stringify(response.user));
    }
    
    return response;
  }

  /**
   * Logout current user
   */
  static async logout(): Promise<void> {
    try {
      // Call logout API to invalidate token on server
      await ApiClient.post<void>(`${API_ENDPOINTS.AUTH}/logout`);
    } catch (error) {
      // Continue with local logout even if API call fails
      console.warn('Logout API call failed:', error);
    } finally {
      // Clear local storage
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
      }
    }
  }

  /**
   * Get current user profile
   */
  static async getCurrentUser(): Promise<User> {
    return ApiClient.get<User>(`${API_ENDPOINTS.AUTH}/me`);
  }

  /**
   * Update user profile
   */
  static async updateProfile(userData: Partial<User>): Promise<User> {
    const updatedUser = await ApiClient.patch<User>(`${API_ENDPOINTS.AUTH}/profile`, userData);
    
    // Update user in localStorage
    if (typeof window !== 'undefined') {
      localStorage.setItem('user', JSON.stringify(updatedUser));
    }
    
    return updatedUser;
  }

  /**
   * Change user password
   */
  static async changePassword(passwordData: ChangePasswordData): Promise<void> {
    // Validate input
    const validatedData = changePasswordSchema.parse(passwordData);
    
    // Remove confirmPassword from request
    const { confirmPassword, ...requestData } = validatedData;
    
    return ApiClient.post<void>(`${API_ENDPOINTS.AUTH}/change-password`, requestData);
  }

  /**
   * Request password reset
   */
  static async forgotPassword(data: ForgotPasswordData): Promise<void> {
    // Validate input
    const validatedData = forgotPasswordSchema.parse(data);
    
    return ApiClient.post<void>(`${API_ENDPOINTS.AUTH}/forgot-password`, validatedData);
  }

  /**
   * Reset password with token
   */
  static async resetPassword(data: ResetPasswordData): Promise<void> {
    // Validate input
    const validatedData = resetPasswordSchema.parse(data);
    
    // Remove confirmPassword from request
    const { confirmPassword, ...requestData } = validatedData;
    
    return ApiClient.post<void>(`${API_ENDPOINTS.AUTH}/reset-password`, requestData);
  }

  /**
   * Refresh authentication token
   */
  static async refreshToken(): Promise<{ token: string; refreshToken?: string }> {
    const refreshToken = typeof window !== 'undefined' 
      ? localStorage.getItem('refresh_token') 
      : null;
      
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }
    
    const response = await ApiClient.post<{ token: string; refreshToken?: string }>(
      `${API_ENDPOINTS.AUTH}/refresh`,
      { refreshToken }
    );
    
    // Update tokens in localStorage
    if (typeof window !== 'undefined') {
      localStorage.setItem('auth_token', response.token);
      if (response.refreshToken) {
        localStorage.setItem('refresh_token', response.refreshToken);
      }
    }
    
    return response;
  }

  /**
   * Verify email with token
   */
  static async verifyEmail(token: string): Promise<void> {
    if (!token) {
      throw new Error('Verification token is required');
    }
    
    return ApiClient.post<void>(`${API_ENDPOINTS.AUTH}/verify-email`, { token });
  }

  /**
   * Resend email verification
   */
  static async resendVerification(): Promise<void> {
    return ApiClient.post<void>(`${API_ENDPOINTS.AUTH}/resend-verification`);
  }

  /**
   * Check if user is authenticated (client-side)
   */
  static isAuthenticated(): boolean {
    if (typeof window === 'undefined') return false;
    
    const token = localStorage.getItem('auth_token');
    const user = localStorage.getItem('user');
    
    return !!(token && user);
  }

  /**
   * Get stored user data (client-side)
   */
  static getStoredUser(): User | null {
    if (typeof window === 'undefined') return null;
    
    const userStr = localStorage.getItem('user');
    if (!userStr) return null;
    
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  }

  /**
   * Get stored auth token (client-side)
   */
  static getStoredToken(): string | null {
    if (typeof window === 'undefined') return null;
    
    return localStorage.getItem('auth_token');
  }
}