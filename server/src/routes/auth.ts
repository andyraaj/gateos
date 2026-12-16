import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import {
  LoginSchema,
  RegisterSchema,
  UpdateSettingsSchema,
} from '@gate-os/shared';
import { UserModel } from '../models/User.js';
import { validateBody } from '../middleware/validate.js';
import {
  AuthedRequest,
  requireAuth,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../middleware/auth.js';
import { seedSyllabusForUser } from '../services/seedUserSyllabus.js';
import { env } from '../config/env.js';

export const authRouter = Router();

function setRefreshCookie(res: Response, token: string): void {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 14 * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  });
}

function serializeUser(user: InstanceType<typeof UserModel>) {
  return {
    id: String(user._id),
    email: user.email,
    name: user.name,
    examTargets: user.examTargets,
    sprintConfig: user.sprintConfig,
    streak: user.streak,
    commandments: user.commandments,
    implementationIntentions: user.implementationIntentions,
    gamificationProfile: user.gamificationProfile,
    __v: user.__v,
  };
}

authRouter.post('/register', validateBody(RegisterSchema), async (req, res, next) => {
  try {
    const { email, password, name } = req.body;
    const existing = await UserModel.findOne({ email: email.toLowerCase() });
    if (existing) {
      res.status(409).json({
        success: false,
        data: null,
        error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists' },
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await UserModel.create({
      email: email.toLowerCase(),
      passwordHash,
      name,
    });

    await seedSyllabusForUser(user._id);

    const payload = { userId: String(user._id), email: user.email };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);
    user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
    await user.save();

    setRefreshCookie(res, refreshToken);
    res.status(201).json({
      success: true,
      data: { accessToken, user: serializeUser(user) },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', validateBody(LoginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await UserModel.findOne({ email: email.toLowerCase() });
    if (!user) {
      res.status(401).json({
        success: false,
        data: null,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
      });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({
        success: false,
        data: null,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
      });
      return;
    }

    await seedSyllabusForUser(user._id);

    const payload = { userId: String(user._id), email: user.email };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);
    user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
    await user.save();

    setRefreshCookie(res, refreshToken);
    res.json({
      success: true,
      data: { accessToken, user: serializeUser(user) },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) {
      res.status(401).json({
        success: false,
        data: null,
        error: { code: 'NO_REFRESH_TOKEN', message: 'Refresh cookie missing' },
      });
      return;
    }

    let decoded: { userId: string; email: string };
    try {
      decoded = verifyRefreshToken(token);
    } catch {
      res.status(401).json({
        success: false,
        data: null,
        error: { code: 'INVALID_REFRESH_TOKEN', message: 'Refresh token invalid or expired' },
      });
      return;
    }

    const user = await UserModel.findById(decoded.userId);
    if (!user || !user.refreshTokenHash) {
      res.status(401).json({
        success: false,
        data: null,
        error: { code: 'SESSION_REVOKED', message: 'Session revoked' },
      });
      return;
    }

    const matches = await bcrypt.compare(token, user.refreshTokenHash);
    if (!matches) {
      res.status(401).json({
        success: false,
        data: null,
        error: { code: 'SESSION_REVOKED', message: 'Refresh token mismatch' },
      });
      return;
    }

    const payload = { userId: String(user._id), email: user.email };
    const newAccessToken = signAccessToken(payload);
    const newRefreshToken = signRefreshToken(payload);
    user.refreshTokenHash = await bcrypt.hash(newRefreshToken, 10);
    await user.save();

    setRefreshCookie(res, newRefreshToken);
    res.json({
      success: true,
      data: { accessToken: newAccessToken, user: serializeUser(user) },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (token) {
    try {
      const decoded = verifyRefreshToken(token);
      await UserModel.updateOne(
        { _id: decoded.userId },
        { $set: { refreshTokenHash: null } }
      );
    } catch {
      // ignore invalid token on logout
    }
  }
  res.clearCookie('refreshToken', { path: '/api/v1/auth' });
  res.json({ success: true, data: { loggedOut: true } });
});

authRouter.get('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const user = await UserModel.findById(req.user!.userId);
    if (!user) {
      res.status(404).json({
        success: false,
        data: null,
        error: { code: 'NOT_FOUND', message: 'User not found' },
      });
      return;
    }
    res.json({ success: true, data: serializeUser(user) });
  } catch (err) {
    next(err);
  }
});

authRouter.patch(
  '/settings',
  requireAuth,
  validateBody(UpdateSettingsSchema),
  async (req: AuthedRequest, res, next) => {
    try {
      const user = await UserModel.findById(req.user!.userId);
      if (!user) {
        res.status(404).json({
          success: false,
          data: null,
          error: { code: 'NOT_FOUND', message: 'User not found' },
        });
        return;
      }

      if (req.body.name) user.name = req.body.name;
      if (req.body.examTargets) user.examTargets = req.body.examTargets;
      if (req.body.sprintConfig) {
        user.sprintConfig = {
          ...user.sprintConfig,
          ...req.body.sprintConfig,
        };
      }
      if (req.body.commandments) user.commandments = req.body.commandments;
      if (req.body.implementationIntentions) {
        user.implementationIntentions = req.body.implementationIntentions;
      }
      if (req.body.gamificationProfile) {
        user.gamificationProfile = {
          ...user.gamificationProfile,
          ...req.body.gamificationProfile,
        };
      }
      if (req.body.streak?.freezesRemaining !== undefined) {
        user.streak.freezesRemaining = req.body.streak.freezesRemaining;
      }

      await user.save();
      res.json({ success: true, data: serializeUser(user) });
    } catch (err) {
      next(err);
    }
  }
);
