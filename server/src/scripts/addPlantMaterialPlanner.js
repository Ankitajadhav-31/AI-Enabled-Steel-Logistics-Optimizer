const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const Role = require('../models/Role');

async function addPlantMaterialPlanner() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB\n');

        const roleData = {
            name: 'plant-material-planner',
            displayName: 'Plant Material Planner',
            description: 'Handles plant stock and requirement planning including demand submission, quality requirements, stock capacity, and rake confirmations.',
            level: 50, // Mid-high operational level - critical for plant operations
            permissions: [
                // Plant Management - Full access for own plant
                'plant:view',
                'plant:edit',
                'plant:update-stock',
                'plant:update-capacity',
                'plant:update-demand',
                'plant:manage-own',

                // Demand & Requirements
                'demand:view',
                'demand:create',
                'demand:edit',
                'demand:submit',
                'demand:update-quality',
                'demand:update-blend',

                // Stock Management
                'stock:view',
                'stock:update',
                'stock:check',
                'stock:confirm-capacity',

                // Rake Operations at Plant
                'rake:view',
                'rake:approve-incoming',
                'rake:reject-incoming',
                'rake:confirm-arrival',
                'rake:confirm-unloading',
                'rake:update-unloading',

                // Planning (view only for coordination)
                'plan:view',

                // Quality & Specifications
                'quality:view',
                'quality:specify',
                'quality:approve',

                // Alerts & Notifications
                'alerts:view',
                'alerts:create',

                // Reports
                'reports:view',
                'reports:generate',
                'reports:plant-operations',

                // Dashboard
                'dashboard:view',
                'dashboard:plant',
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

        console.log('\n✅ Plant Material Planner role added successfully!\n');

        await mongoose.connection.close();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

addPlantMaterialPlanner();
