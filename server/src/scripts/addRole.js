const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const Role = require('../models/Role');

async function addRole(roleData) {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB\n');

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
        console.log(`Permissions (${role.permissions.length}):`);
        role.permissions.forEach(perm => {
            console.log(`  - ${perm}`);
        });
        console.log('\n✅ Role added successfully!\n');

        await mongoose.connection.close();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

// Example usage - you can modify this or pass data as command line args
const roleData = {
    name: 'example-role',
    displayName: 'Example Role',
    description: 'This is an example role',
    level: 10,
    permissions: [
        'vessel:view',
        'plan:view'
    ],
    isActive: true
};

// If you want to use this script, uncomment the line below and modify roleData
// addRole(roleData);

module.exports = addRole;
