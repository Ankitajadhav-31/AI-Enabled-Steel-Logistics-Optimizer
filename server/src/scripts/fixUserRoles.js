const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Role = require('../models/Role');

async function fixUserRoles() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB\n');

        // Get all users
        const users = await User.find();

        console.log('=== FIXING USER ROLES ===\n');

        for (const user of users) {
            console.log(`User: ${user.email} (${user.role})`);

            // Check if user already has roles assigned
            if (user.roles && user.roles.length > 0) {
                console.log(`  ✓ Already has ${user.roles.length} role(s) assigned`);
                continue;
            }

            // Find the matching role document
            const roleDoc = await Role.findOne({ name: user.role });

            if (!roleDoc) {
                console.log(`  ⚠️  Role "${user.role}" not found in database!`);
                console.log(`  Creating basic role...`);

                // Create a basic role if it doesn't exist
                const newRole = await Role.create({
                    name: user.role,
                    displayName: user.role.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
                    description: `Auto-created role for ${user.role}`,
                    level: 50,
                    permissions: ['dashboard:view'],
                    isActive: true
                });

                user.roles = [newRole._id];
                await user.save();
                console.log(`  ✅ Created and assigned role: ${newRole.name}`);
                continue;
            }

            // Assign the role
            user.roles = [roleDoc._id];
            await user.save();

            console.log(`  ✅ Assigned role: ${roleDoc.name} (${roleDoc.displayName})`);
            console.log(`     Permissions: ${roleDoc.permissions.length} total`);
        }

        console.log('\n=== VERIFICATION ===\n');

        // Verify all users now have roles
        const updatedUsers = await User.find().populate('roles');
        for (const user of updatedUsers) {
            console.log(`${user.email}:`);
            console.log(`  Legacy role: ${user.role}`);
            console.log(`  Active: ${user.isActive}`);
            if (user.roles && user.roles.length > 0) {
                user.roles.forEach(role => {
                    console.log(`  ✓ ${role.name} - ${role.permissions.length} permissions`);
                });
            } else {
                console.log(`  ⚠️  Still no roles!`);
            }
            console.log('');
        }

        console.log('✅ Role assignment complete!');
        console.log('\n⚠️  IMPORTANT: Users must logout and login again to get updated permissions!\n');

        await mongoose.connection.close();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

fixUserRoles();
