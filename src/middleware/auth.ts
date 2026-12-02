import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/users.ts';
import { readBearerToken } from '../server/authz.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: {
    id: number;
    uid: string;
    email: string;
    createdAt: Date;
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const token = readBearerToken(req.headers.authorization);

  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Missing bearer token' });
    return;
  }

  let decodedToken: DecodedIdToken;
  try {
    decodedToken = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
    return;
  }

  req.user = decodedToken;
  try {
    const dbUser = await getOrCreateUser(
      decodedToken.uid,
      decodedToken.email || `${decodedToken.uid}@users.local`,
      typeof decodedToken.name === 'string' ? decodedToken.name : undefined,
      typeof decodedToken.picture === 'string' ? decodedToken.picture : undefined
    );

    req.dbUser = dbUser;
    next();
  } catch (error) {
    console.error('Failed to synchronize authenticated user:', error);
    res.status(500).json({ error: 'Unable to load your account. Please try again.' });
  }
};
