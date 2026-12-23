const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const Role = require('../models/Role');

async function addRailMovementController() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB\n');

        const roleData = {
            name: 'rail-movement-controller',
            displayName: 'Rail Movement Controller',
            description: 'Manages rake logistics from port to plant including availability, tracking, delays, and rail capacity constraints.',
            level: 55, // High operational level - critical for rail logistics
            permissions: [
                // Rake Management - Full access
                'rake:view',
                'rake:create',
                'rake:edit',
                'rake:delete',
                'rake:allocate',
                'rake:schedule',
                'rake:track',
                'rake:approve-request',
                'rake:reject-request',

                // Rake Operations
                'rake-ops:update-availability',
                'rake-ops:update-location',
                'rake-ops:update-status',
                'rake-ops:record-delays',
                'rake-ops:record-diversions',
                'rake-ops:update-loading',
                'rake-ops:update-unloading',
                'rake-ops:manage-blocks',

                // Rail Capacity & Constraints
                'rail:view-capacity',
                'rail:update-capacity',
                'rail:update-constraints',
                'rail:manage-routes',

                // Port & Plant (view only for coordination)
                'port:view',
                'plant:view',

                // Planning (view only)
                'plan:view',

                // Alerts & Notifications
                'alerts:view',
                'alerts:create',

                // Reports
                'reports:view',
                'reports:generate',
                'reports:rail-operations',

                // Dashboard
                'dashboard:view',
                'dashboard:rail',
            ],
            isActive: true
        };

        // Check if role already exists
        const existingRole = await Role.findOne({ name: roleData.name });
        if (existingRole) {
            console.log(`⚠️  Role "${roleData.name}" already exists!`);
            await mongoose.connection.close();
            return;
        }

        // Create the role
        const role = await Role.create(roleData);

        console.log('=== ROLE CREATED ===');
        console.log(`Name: ${role.name}`);
        console.log(`Display Name: ${role.displayName}`);
        console.log(`Description: ${role.description}`);
        console.log(`Level: ${role.level}`);
        console.log(`\nPermissions (${role.permissions.length}):`);

        // Group permissions by category
        const categories = {};
        role.permissions.forEach(perm => {
            const [category] = perm.split(':');
            if (!categories[category]) categories[category] = [];
            categories[category].push(perm);
        });

        Object.entries(categories).forEach(([category, perms]) => {
            console.log(`\n  ${category.toUpperCase()}:`);
            perms.forEach(perm => console.log(`    - ${perm}`));
        });

        console.log('\n✅ Rail Movement Controller role added successfully!\n');

        await mongoose.connection.close();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

addRailMovementController();
