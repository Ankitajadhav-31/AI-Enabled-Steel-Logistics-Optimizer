const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    index: true
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: 6,
    select: false,
  },
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
  },
  // RBAC: Multiple roles support
  roles: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Role'
  }],
  // Legacy role field (for backward compatibility)
  role: {
    type: String,
    default: 'planner',
  },
  // Plant-level access control
  plantAccess: [{
    type: String,
    trim: true,
    uppercase: true
  }], // Plant codes: ['JSR', 'RKL', 'BSL', 'DSP', 'BSP']
  // Port-level access control
  portAccess: [{
    type: String,
    trim: true,
    uppercase: true
  }], // Port codes: ['PARADIP', 'VIZAG', 'HALDIA']
  // Organization/Company (for multi-tenant)
  organization: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization'
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  lastLogin: Date,
  loginAttempts: {
    type: Number,
    default: 0
  },
  lockUntil: Date,
  // Two-Factor Authentication
  twoFAEnabled: {
    type: Boolean,
    default: false
  },
  twoFASecret: {
    type: String,
    select: false
  },
  // Password reset (token-based)
  resetPasswordToken: String,
  resetPasswordExpires: Date,
  // Password reset (OTP-based)
  resetOtpHash: {
    type: String,
    select: false
  },
  resetOtpExpiresAt: Date,
  resetOtpAttempts: {
    type: Number,
    default: 0
  },
  // Refresh tokens
  refreshTokens: [{
    token: String,
    createdAt: Date,
    expiresAt: Date,
    ip: String,
    userAgent: String
  }],
  preferences: {
    theme: {
      type: String,
      default: 'light',
    },
    notifications: {
      email: { type: Boolean, default: true },
      push: { type: Boolean, default: true },
      slack: { type: Boolean, default: false }
    },
    language: {
      type: String,
      default: 'en',
    },
    dashboardLayout: mongoose.Schema.Types.Mixed
  },
  metadata: {
    phone: String,
    department: String,
    designation: String,
    reportingTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }
}, {
  timestamps: true,
});

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);

// Check if user has specific permission
userSchema.methods.hasPermission = async function (permission) {
  if (!this.populated('roles')) {
    await this.populate('roles');
  }

  if (!this.roles || this.roles.length === 0) return false;

  return this.roles.some(role =>
    role.isActive && role.permissions.includes(permission)
  );
};

// Check if user has any of the permissions
userSchema.methods.hasAnyPermission = async function (permissions) {
  if (!this.populated('roles')) {
    await this.populate('roles');
  }

  if (!this.roles || this.roles.length === 0) return false;

  const userPermissions = this.roles
    .filter(role => role.isActive)
    .flatMap(role => role.permissions);

  return permissions.some(perm => userPermissions.includes(perm));
};

// Check if user has access to specific plant
userSchema.methods.hasPlantAccess = function (plantCode) {
  if (!this.plantAccess || this.plantAccess.length === 0) return true; // No restriction
  return this.plantAccess.includes(plantCode.toUpperCase());
};

// Check if user has access to specific port
userSchema.methods.hasPortAccess = function (portCode) {
  if (!this.portAccess || this.portAccess.length === 0) return true; // No restriction
  return this.portAccess.includes(portCode.toUpperCase());
};

// Check if account is locked
userSchema.methods.isLocked = function () {
  return !!(this.lockUntil && this.lockUntil > Date.now());
};

// Increment login attempts
userSchema.methods.incLoginAttempts = function () {
  // Reset attempts if lock has expired
  if (this.lockUntil && this.lockUntil < Date.now()) {
    return this.updateOne({
      $set: { loginAttempts: 1 },
      $unset: { lockUntil: 1 }
    });
  }

  const updates = { $inc: { loginAttempts: 1 } };
  const maxAttempts = 5;
  const lockTime = 2 * 60 * 60 * 1000; // 2 hours

  // Lock account after max attempts
  if (this.loginAttempts + 1 >= maxAttempts && !this.isLocked()) {
    updates.$set = { lockUntil: Date.now() + lockTime };
  }

  return this.updateOne(updates);
};

// Reset login attempts
userSchema.methods.resetLoginAttempts = function () {
  return this.updateOne({
    $set: { loginAttempts: 0 },
    $unset: { lockUntil: 1 }
  });
};

// Virtual for full name
userSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`;
});

// Ensure virtuals are included in JSON
userSchema.set('toJSON', { virtuals: true });
userSchema.set('toObject', { virtuals: true });
