const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const Role = require('../models/Role');

async function addFieldOperations() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB\n');

        const roleData = {
            name: 'field-operations',
            displayName: 'Field Operations',
            description: 'Updates real-time movement statuses, exceptions, and actual timestamps for rakes and vessels to ensure system has current data for re-optimization.',
            level: 40, // Operational level - real-time execution tracking
            permissions: [
                // Rake Status Updates - Real-time
                'rake:view',
                'rake:update-status',
                'rake:mark-loaded',
                'rake:mark-departed',
                'rake:mark-arrived',
                'rake:mark-unloaded',
                'rake:update-timestamps',

                // Vessel Status Updates - Real-time
                'vessel:view',
                'vessel:update-status',
                'vessel:update-discharge-time',
                'vessel:mark-discharge-complete',

                // Exceptions & Issues
                'exception:create',
                'exception:update',
                'exception:weather-hold',
                'exception:siding-blockage',
                'exception:equipment-failure',
                'exception:other',

                // Port Operations (limited)
                'port:view',
                'port:update-discharge-progress',

                // Plant Operations (limited)
                'plant:view',
                'plant:update-unloading-progress',

                // Real-time Tracking
                'tracking:update-location',
                'tracking:update-eta',
                'tracking:record-delay',

                // Demurrage Related
                'demurrage:update-actual-time',

                // Alerts
                'alerts:view',
                'alerts:create',

                // Reports (view only)
                'reports:view',

                // Dashboard
                'dashboard:view',
                'dashboard:operations',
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

        console.log('\n✅ Field Operations role added successfully!\n');

        await mongoose.connection.close();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

addFieldOperations();
