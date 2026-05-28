const jwt = require('jsonwebtoken');
const User = require('../models/User');

const authenticate = async (req, res, next) => {
  try {
    // Get all possible tokens
    const adminToken = req.cookies.adminToken;
    const customerToken = req.cookies.token;
    const headerToken = req.headers.authorization?.split(' ')[1];

    let token;
    let user;

    // Priority 1: Authorization header (for tab-specific sessions via sessionStorage)
    if (headerToken) {
      try {
        const decoded = jwt.verify(headerToken, process.env.JWT_SECRET);
        user = await User.findById(decoded.id).select('-password');
        if (user) {
          token = headerToken;
        }
      } catch (e) {
        // Header token is invalid, try cookies
      }
    }

    // Priority 2: Admin token cookie (if header didn't work)
    if (!token && adminToken) {
      try {
        const decoded = jwt.verify(adminToken, process.env.JWT_SECRET);
        user = await User.findById(decoded.id).select('-password');
        
        // Verify this is actually an admin/staff user
        if (user && ['admin', 'staff'].includes(user.role)) {
          token = adminToken;
        }
      } catch (e) {
        // adminToken is invalid
      }
    }

    // Priority 3: Customer token cookie (if previous didn't work)
    if (!token && customerToken) {
      try {
        const decoded = jwt.verify(customerToken, process.env.JWT_SECRET);
        user = await User.findById(decoded.id).select('-password');
        
        // Verify this is a customer user
        if (user && !['admin', 'staff'].includes(user.role)) {
          token = customerToken;
        }
      } catch (e) {
        // customerToken is invalid
      }
    }

    if (!token || !user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!user.isActive) {
      return res.status(401).json({ error: 'User not found or inactive' });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

const requireAdmin = (req, res, next) => {
  if (!req.user || !['admin', 'staff'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

const requireOwner = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Owner access required' });
  }
  next();
};

const optionalAuth = async (req, res, next) => {
  try {
    const token = req.cookies.token || req.headers.authorization?.split(' ')[1];
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (user && user.isActive) {
        req.user = user;
      }
    }
  } catch (error) {
    // silent fail
  }
  next();
};

module.exports = { authenticate, requireAdmin, requireOwner, optionalAuth };
