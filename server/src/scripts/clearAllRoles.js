const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const Role = require('../models/Role');
const User = require('../models/User');

async function clearAllRoles() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB\n');

        // Get current roles count
        const rolesCount = await Role.countDocuments();
        console.log(`Found ${rolesCount} roles in database\n`);

        if (rolesCount === 0) {
            console.log('No roles to delete.');
            await mongoose.connection.close();
            return;
        }

        // Show all roles before deletion
        const roles = await Role.find();
        console.log('=== ROLES TO BE DELETED ===');
        roles.forEach(role => {
            console.log(`- ${role.name} (${role.displayName}) - ${role.permissions.length} permissions`);
        });
        console.log('');

        // Delete all roles
        const deleteResult = await Role.deleteMany({});
        console.log(`✅ Deleted ${deleteResult.deletedCount} roles\n`);

        // Clear roles array from all users
        const updateResult = await User.updateMany(
            {},
            { $set: { roles: [] } }
        );
        console.log(`✅ Cleared roles from ${updateResult.modifiedCount} users\n`);

        console.log('=== CLEANUP COMPLETE ===');
        console.log('All roles have been removed from the database.');
        console.log('All users have had their roles array cleared.');
        console.log('\nYou can now add new roles one by one.\n');

        await mongoose.connection.close();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

clearAllRoles();
