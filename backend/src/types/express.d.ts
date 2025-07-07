import { User } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      user?: Partial<User> & {
        role?: string | null;
        jti?: string | null;
        exp?: number | null;
      };
    }
  }
}

export {};