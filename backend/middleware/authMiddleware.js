import User from '../models/User.js';

export function getAdminEmails() {
  const envAdmin = process.env.ADMIN_EMAIL || 'scripts464@gmail.com';
  return envAdmin.split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
}

export function getModeratorEmails() {
  const envMod = process.env.MODERATOR_EMAIL || 'ahmiimod@gmail.com,gillahmii539@gmail.com';
  return envMod.split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
}

export function getRoleForEmail(email) {
  if (!email) return 'user';
  const clean = email.trim().toLowerCase();
  if (getAdminEmails().includes(clean)) return 'admin';
  if (getModeratorEmails().includes(clean)) return 'moderator';
  return 'user';
}

export async function resolveUser(req) {
  let email = req.body?.userEmail || req.body?.requesterEmail || req.body?.email;

  if (!email && req.headers['authorization']) {
    const authHeader = req.headers['authorization'].replace(/^Bearer\s+/i, '').trim();
    try {
      const decoded = Buffer.from(authHeader, 'base64').toString('utf-8');
      const match = decoded.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
      if (match) email = match[1].toLowerCase();
    } catch (e) {}

    if (!email) {
      const match = authHeader.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
      if (match) email = match[1].toLowerCase();
    }
  }

  if (!email && req.headers['x-user-email']) {
    email = String(req.headers['x-user-email']).trim().toLowerCase();
  }

  if (!email) return null;

  const clean = email.trim().toLowerCase();
  let user = await User.findOne({ email: clean });
  if (user) {
    const assignedRole = getRoleForEmail(clean);
    if (assignedRole !== 'user' && user.role !== assignedRole) {
      user.role = assignedRole;
      await user.save();
    }
  }
  return user;
}

export async function requireAuth(req, res, next) {
  const user = await resolveUser(req);
  if (!user) {
    return res.status(401).json({
      success: false,
      error: "Authentication required. Please sign in or register."
    });
  }
  if (!user.isActive) {
    return res.status(403).json({
      success: false,
      blocked: true,
      error: "Account Suspended: Your account has been blocked by an administrator."
    });
  }
  req.user = user;
  next();
}

export async function requireStaff(req, res, next) {
  const user = await resolveUser(req);
  const role = user?.role || (req.body?.requesterRole) || (user?.email && getRoleForEmail(user.email));

  if (role !== 'admin' && role !== 'moderator') {
    return res.status(403).json({
      success: false,
      error: "Access Denied: Only Admin or Moderator can perform this action."
    });
  }
  req.user = user;
  req.staffRole = role;
  next();
}

export async function requireAdmin(req, res, next) {
  const user = await resolveUser(req);
  const role = user?.role || (req.body?.requesterRole) || (user?.email && getRoleForEmail(user.email));

  if (role !== 'admin') {
    return res.status(403).json({
      success: false,
      error: "Access Denied: Only Admin accounts can perform this action! Moderators can only Accept or Reject trade reviews."
    });
  }
  req.user = user;
  next();
}
