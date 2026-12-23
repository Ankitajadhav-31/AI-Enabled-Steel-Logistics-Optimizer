const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Role = require('../models/Role');

async function assignRoles() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB\n');

        // Get all users
        const users = await User.find();

        console.log('=== ASSIGNING ROLES ===\n');

        for (const user of users) {
            console.log(`Processing: ${user.email} (legacy role: ${user.role})`);

            // Find the matching role document
            const roleDoc = await Role.findOne({ name: user.role });

            if (!roleDoc) {
                console.log(`  ⚠️  Role "${user.role}" not found in database!`);
                continue;
            }

            // Check if user already has this role
            if (user.roles && user.roles.some(r => r.toString() === roleDoc._id.toString())) {
                console.log(`  ✓ Already has role "${roleDoc.name}"`);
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
            if (user.roles && user.roles.length > 0) {
                user.roles.forEach(role => {
                    console.log(`  ✓ ${role.name} - ${role.permissions.length} permissions`);
                });
            } else {
                console.log(`  ⚠️  Still no roles!`);
            }
        }

        console.log('\n✅ Role assignment complete!');
        await mongoose.connection.close();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

assignRoles();
