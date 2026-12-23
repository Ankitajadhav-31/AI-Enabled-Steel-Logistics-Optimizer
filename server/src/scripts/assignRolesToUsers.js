const mongoose = require('mongoose');
const User = require('../models/User');
const Role = require('../models/Role');
require('dotenv').config();

async function assignRolesToUsers() {
    try {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/steel-logistics');
        console.log('Connected to MongoDB\n');

        // Get all roles
        const superAdminRole = await Role.findOne({ name: 'super-admin' });
        const adminRole = await Role.findOne({ name: 'admin' });
        const plannerRole = await Role.findOne({ name: 'planner' });
        const seniorPlannerRole = await Role.findOne({ name: 'senior-planner' });
        const opsRole = await Role.findOne({ name: 'ops-executive' });
        const auditorRole = await Role.findOne({ name: 'auditor' });

        if (!superAdminRole || !adminRole || !plannerRole) {
            console.log('❌ Roles not found. Please run seedRoles.js first.');
            process.exit(1);
        }

        // Update users based on their legacy role field
        const users = await User.find();
        let updated = 0;

        for (const user of users) {
            if (user.roles && user.roles.length > 0) {
                console.log(`⏭️  Skipping ${user.email} - already has roles assigned`);
                continue;
            }

            let roleToAssign;
            switch (user.role) {
                case 'super-admin':
                    roleToAssign = superAdminRole;
                    break;
                case 'admin':
                    roleToAssign = adminRole;
                    break;
                case 'senior-planner':
                    roleToAssign = seniorPlannerRole;
                    break;
                case 'planner':
                    roleToAssign = plannerRole;
                    break;
                case 'ops-executive':
                    roleToAssign = opsRole;
                    break;
                case 'auditor':
                    roleToAssign = auditorRole;
                    break;
                default:
                    roleToAssign = plannerRole; // Default to planner
            }

            user.roles = [roleToAssign._id];
            await user.save();
            updated++;
            console.log(`✅ Updated ${user.email} with role: ${roleToAssign.displayName}`);
        }

        console.log(`\n✅ Updated ${updated} users with RBAC roles`);
        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
}

if (require.main === module) {
    assignRolesToUsers();
}

module.exports = assignRolesToUsers;
