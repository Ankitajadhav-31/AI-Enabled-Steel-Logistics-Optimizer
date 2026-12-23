const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const Role = require('../models/Role');

async function addPortOperationsManager() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB\n');

        const roleData = {
            name: 'port-operations-manager',
            displayName: 'Port Operations Manager',
            description: 'Manages all port activities including vessel arrivals, berthing, discharge progress, stock levels, and port constraints.',
            level: 60, // High operational level - critical for port operations
            permissions: [
                // Vessel Operations at Port
                'vessel:view',
                'vessel:edit',
                'vessel:update-arrival',
                'vessel:update-berthing',
                'vessel:update-discharge',
                'vessel:track',

                // Port Management - Full access
                'port:view',
                'port:edit',
                'port:update-stock',
                'port:update-capacity',
                'port:update-congestion',
                'port:update-schedule',
                'port:manage',

                // Port Operations
                'port-ops:update-unloading-rate',
                'port-ops:update-storage-days',
                'port-ops:record-delays',
                'port-ops:confirm-discharge',
                'port-ops:manage-yard',

                // Stock Management at Port
                'stock:view',
                'stock:update',
                'stock:check',

                // Cost Related (for demurrage tracking)
                'cost:view',
                'demurrage:view',
                'demurrage:update',

                // Alerts & Notifications
                'alerts:view',
                'alerts:create',

                // Reports
                'reports:view',
                'reports:generate',
                'reports:port-operations',

                // Dashboard
                'dashboard:view',
                'dashboard:port',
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

        console.log('\n✅ Port Operations Manager role added successfully!\n');

        await mongoose.connection.close();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

addPortOperationsManager();
