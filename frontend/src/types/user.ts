// User types for the frontend

export interface User {
  id: string;
  email?: string;
  name?: string;
  image?: string;
  phoneNumber?: string;
  phoneVerified: boolean;
  isVerified: boolean;
  emailVerified?: Date | string;
  role?: string;
}

export interface VerificationStatus {
  phoneNumber?: string;
  phoneVerified: boolean;
  isVerified: boolean;
}

export interface SendVerificationCodeRequest {
  phoneNumber: string;
}

export interface SendVerificationCodeResponse {
  success: boolean;
  message: string;
}

export interface VerifyPhoneRequest {
  phoneNumber: string;
  code: string;
}

export interface VerifyPhoneResponse {
  success: boolean;
  message: string;
  user?: User;
}

export interface VerificationStatusResponse {
  success: boolean;
  data?: VerificationStatus;
  message?: string;
}
