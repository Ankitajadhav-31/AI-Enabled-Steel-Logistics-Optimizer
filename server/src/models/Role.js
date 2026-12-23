const mongoose = require('mongoose');

const roleSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true,
        index: true
    },
    displayName: {
        type: String,
        required: true
    },
    description: String,
    permissions: [{
        type: String,
        trim: true
    }],
    level: {
        type: Number,
        default: 0
    }, // 0=planner, 50=admin, 100=super-admin
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

// Predefined permissions
roleSchema.statics.PERMISSIONS = {
    // Vessel permissions
    VESSEL_VIEW: 'vessel:view',
    VESSEL_CREATE: 'vessel:create',
    VESSEL_EDIT: 'vessel:edit',
    VESSEL_DELETE: 'vessel:delete',

    // Plan permissions
    PLAN_VIEW: 'plan:view',
    PLAN_CREATE: 'plan:create',
    PLAN_EDIT: 'plan:edit',
    PLAN_APPROVE: 'plan:approve',
    PLAN_DELETE: 'plan:delete',

    // Optimization permissions
    OPTIMIZATION_RUN: 'optimization:run',
    OPTIMIZATION_VIEW: 'optimization:view',
    OPTIMIZATION_OVERRIDE: 'optimization:override',

    // Rake permissions
    RAKE_VIEW: 'rake:view',
    RAKE_SCHEDULE: 'rake:schedule',
    RAKE_DISPATCH: 'rake:dispatch',
    RAKE_UPDATE: 'rake:update',

    // Master data permissions
    MASTER_VIEW: 'master:view',
    MASTER_EDIT: 'master:edit',
    PORT_MANAGE: 'port:manage',
    PLANT_MANAGE: 'plant:manage',

    // User management
    USER_VIEW: 'user:view',
    USER_CREATE: 'user:create',
    USER_EDIT: 'user:edit',
    USER_DELETE: 'user:delete',
    ROLE_MANAGE: 'role:manage',

    // System permissions
    AUDIT_VIEW: 'audit:view',
    AUDIT_EXPORT: 'audit:export',
    SYSTEM_SETTINGS: 'system:settings',
    API_KEYS: 'api:keys',

    // Reports
    REPORT_VIEW: 'report:view',
    REPORT_EXPORT: 'report:export'
};

// Predefined roles
roleSchema.statics.ROLES = {
    SUPER_ADMIN: 'super-admin',
    ADMIN: 'admin',
    PLANNER: 'planner',
    SENIOR_PLANNER: 'senior-planner',
    OPS_EXECUTIVE: 'ops-executive',
    AUDITOR: 'auditor'
};

// Method to check if role has permission
roleSchema.methods.hasPermission = function (permission) {
    return this.permissions.includes(permission);
};

module.exports = mongoose.model('Role', roleSchema);
