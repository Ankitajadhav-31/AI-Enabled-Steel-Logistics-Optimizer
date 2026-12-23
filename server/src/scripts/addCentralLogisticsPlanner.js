const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const Role = require('../models/Role');

async function addCentralLogisticsPlanner() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB\n');

        const roleData = {
            name: 'central-logistics-planner',
            displayName: 'Central Logistics Planner',
            description: 'Core role responsible for creating the optimized dispatch plan. Primary user of the system.',
            level: 80, // High level - most important operational role
            permissions: [
                // Vessel Management - Full access
                'vessel:view',
                'vessel:create',
                'vessel:edit',
                'vessel:delete',
                'vessel:import',

                // Planning & Optimization - Full access
                'plan:view',
                'plan:create',
                'plan:edit',
                'plan:delete',
                'plan:submit',
                'plan:approve',

                // Optimization Engine - Full access
                'optimization:view',
                'optimization:run',
                'optimization:configure',
                'optimization:whatif',

                // Port Operations
                'port:view',
                'port:allocate',
                'port:assign',

                // Plant Operations
                'plant:view',
                'plant:allocate',

                // Rake Management
                'rake:view',
                'rake:allocate',
                'rake:schedule',

                // Stock Management
                'stock:view',
                'stock:check',

                // Cost Analysis
                'cost:view',
                'cost:analyze',

                // Scenarios & What-If Analysis
                'scenario:view',
                'scenario:create',
                'scenario:run',
                'scenario:compare',

                // Reports
                'reports:view',
                'reports:generate',
                'reports:export',

                // Alerts
                'alerts:view',

                // Dashboard
                'dashboard:view',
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

        console.log('\n✅ Central Logistics Planner role added successfully!\n');

        await mongoose.connection.close();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

addCentralLogisticsPlanner();
