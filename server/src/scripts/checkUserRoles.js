const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Role = require('../models/Role');

async function checkUserRoles() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB\n');

        // Get all users
        const users = await User.find().populate('roles');

        console.log('=== USER ROLES CHECK ===\n');

        for (const user of users) {
            console.log(`User: ${user.email}`);
            console.log(`  Legacy role field: ${user.role}`);
            console.log(`  Roles array: ${user.roles?.length || 0} roles`);

            if (user.roles && user.roles.length > 0) {
                user.roles.forEach(role => {
                    console.log(`    - ${role.name} (${role.displayName})`);
                    console.log(`      Permissions: ${role.permissions.slice(0, 5).join(', ')}${role.permissions.length > 5 ? '...' : ''}`);
                });
            } else {
                console.log(`    ⚠️  NO ROLES ASSIGNED!`);
                console.log(`    This user will not have any permissions.`);
            }
            console.log('');
        }

        console.log('\n=== AVAILABLE ROLES ===\n');
        const roles = await Role.find({ isActive: true });
        roles.forEach(role => {
            console.log(`${role.name} (${role.displayName})`);
            console.log(`  Level: ${role.level}`);
            console.log(`  Permissions: ${role.permissions.length} total`);
            console.log('');
        });

        await mongoose.connection.close();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

checkUserRoles();
