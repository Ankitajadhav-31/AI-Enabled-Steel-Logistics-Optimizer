const mongoose = require('mongoose');
const Role = require('../models/Role');
require('dotenv').config();

const defaultRoles = [
    {
        name: 'super-admin',
        displayName: 'Super Administrator',
        description: 'Full system control with all permissions',
        level: 100,
        permissions: [
            // All permissions
            'vessel:view', 'vessel:create', 'vessel:edit', 'vessel:delete',
            'plan:view', 'plan:create', 'plan:edit', 'plan:approve', 'plan:delete',
            'optimization:run', 'optimization:view', 'optimization:override',
            'rake:view', 'rake:schedule', 'rake:dispatch', 'rake:update',
            'master:view', 'master:edit', 'port:manage', 'plant:manage',
            'user:view', 'user:create', 'user:edit', 'user:delete', 'role:manage',
            'audit:view', 'audit:export', 'system:settings', 'api:keys',
            'report:view', 'report:export'
        ]
    },
    {
        name: 'admin',
        displayName: 'Administrator',
        description: 'Manage master data, users, and business rules',
        level: 50,
        permissions: [
            'vessel:view', 'vessel:create', 'vessel:edit',
            'plan:view', 'plan:create', 'plan:edit', 'plan:approve',
            'optimization:run', 'optimization:view', 'optimization:override',
            'rake:view', 'rake:schedule', 'rake:dispatch', 'rake:update',
            'master:view', 'master:edit', 'port:manage', 'plant:manage',
            'user:view', 'user:create', 'user:edit',
            'audit:view', 'audit:export',
            'report:view', 'report:export'
        ]
    },
    {
        name: 'senior-planner',
        displayName: 'Senior Planner',
        description: 'Create and approve plans, override optimizer',
        level: 30,
        permissions: [
            'vessel:view', 'vessel:create', 'vessel:edit',
            'plan:view', 'plan:create', 'plan:edit', 'plan:approve',
            'optimization:run', 'optimization:view', 'optimization:override',
            'rake:view', 'rake:schedule', 'rake:dispatch',
            'master:view',
            'report:view', 'report:export'
        ]
    },
    {
        name: 'planner',
        displayName: 'Planner',
        description: 'Day-to-day logistics planning',
        level: 20,
        permissions: [
            'vessel:view', 'vessel:create', 'vessel:edit',
            'plan:view', 'plan:create', 'plan:edit',
            'optimization:run', 'optimization:view',
            'rake:view', 'rake:schedule',
            'master:view',
            'report:view'
        ]
    },
    {
        name: 'ops-executive',
        displayName: 'Operations Executive',
        description: 'Monitor and update rake dispatch operations',
        level: 10,
        permissions: [
            'vessel:view',
            'plan:view',
            'rake:view', 'rake:dispatch', 'rake:update',
            'master:view',
            'report:view'
        ]
    },
    {
        name: 'auditor',
        displayName: 'Auditor',
        description: 'Read-only access to logs and reports',
        level: 5,
        permissions: [
            'vessel:view',
            'plan:view',
            'optimization:view',
            'rake:view',
            'master:view',
            'audit:view', 'audit:export',
            'report:view', 'report:export'
        ]
    },
    {
        name: 'port-planner',
        displayName: 'Port Planner',
        description: 'Specialized in port operations and vessel scheduling',
        level: 22,
        permissions: [
            'vessel:view', 'vessel:create', 'vessel:edit',
            'plan:view', 'plan:create', 'plan:edit',
            'optimization:run', 'optimization:view',
            'rake:view',
            'master:view',
            'report:view'
        ]
    },
    {
        name: 'rail-planner',
        displayName: 'Rail Planner',
        description: 'Specialized in railway rake scheduling and dispatch',
        level: 22,
        permissions: [
            'vessel:view',
            'plan:view', 'plan:create', 'plan:edit',
            'rake:view', 'rake:schedule', 'rake:dispatch',
            'master:view',
            'report:view'
        ]
    }
];

async function seedRoles() {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/steel-logistics');
        console.log('Connected to MongoDB');

        // Clear existing roles
        await Role.deleteMany({});
        console.log('Cleared existing roles');

        // Insert default roles
        const roles = await Role.insertMany(defaultRoles);
        console.log(`✅ Created ${roles.length} default roles:`);
        roles.forEach(role => {
            console.log(`   - ${role.displayName} (${role.name}): ${role.permissions.length} permissions`);
        });

        console.log('\n✅ Role seeding completed successfully!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Error seeding roles:', error);
        process.exit(1);
    }
}

// Run if called directly
if (require.main === module) {
    seedRoles();
}

module.exports = seedRoles;
