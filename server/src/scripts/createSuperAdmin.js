const mongoose = require('mongoose');
const readline = require('readline');
const User = require('../models/User');
const Role = require('../models/Role');
require('dotenv').config();

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function question(query) {
    return new Promise(resolve => rl.question(query, resolve));
}

async function createSuperAdmin() {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/steel-logistics');
        console.log('Connected to MongoDB\n');

        // Check if super-admin role exists
        let superAdminRole = await Role.findOne({ name: 'super-admin' });

        if (!superAdminRole) {
            console.log('⚠️  Super-admin role not found. Creating it...');
            superAdminRole = await Role.create({
                name: 'super-admin',
                displayName: 'Super Administrator',
                description: 'Full system control',
                level: 100,
                permissions: [
                    'vessel:view', 'vessel:create', 'vessel:edit', 'vessel:delete',
                    'plan:view', 'plan:create', 'plan:edit', 'plan:approve', 'plan:delete',
                    'optimization:run', 'optimization:view', 'optimization:override',
                    'rake:view', 'rake:schedule', 'rake:dispatch', 'rake:update',
                    'master:view', 'master:edit', 'port:manage', 'plant:manage',
                    'user:view', 'user:create', 'user:edit', 'user:delete', 'role:manage',
                    'audit:view', 'audit:export', 'system:settings', 'api:keys',
                    'report:view', 'report:export'
                ]
            });
            console.log('✅ Super-admin role created\n');
        }

        // Check if super-admin user already exists
        const existingSuperAdmin = await User.findOne({ role: 'super-admin' });
        if (existingSuperAdmin) {
            console.log('⚠️  A super-admin user already exists:');
            console.log(`   Email: ${existingSuperAdmin.email}`);
            console.log(`   Name: ${existingSuperAdmin.firstName} ${existingSuperAdmin.lastName}\n`);

            const overwrite = await question('Do you want to create another super-admin? (yes/no): ');
            if (overwrite.toLowerCase() !== 'yes') {
                console.log('Aborted.');
                rl.close();
                process.exit(0);
            }
        }

        console.log('=== Create Super Administrator ===\n');

        // Get user input
        const email = await question('Email: ');
        const password = await question('Password (min 6 characters): ');
        const firstName = await question('First Name: ');
        const lastName = await question('Last Name: ');

        // Validate input
        if (!email || !password || !firstName || !lastName) {
            console.log('❌ All fields are required');
            rl.close();
            process.exit(1);
        }

        if (password.length < 6) {
            console.log('❌ Password must be at least 6 characters');
            rl.close();
            process.exit(1);
        }

        // Check if email already exists
        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            console.log('❌ User with this email already exists');
            rl.close();
            process.exit(1);
        }

        // Create super-admin user
        const superAdmin = await User.create({
            email: email.toLowerCase(),
            password,
            firstName,
            lastName,
            role: 'super-admin',
            roles: [superAdminRole._id],
            isActive: true,
            plantAccess: [], // No restrictions
            portAccess: []   // No restrictions
        });

        console.log('\n✅ Super Administrator created successfully!');
        console.log(`   Email: ${superAdmin.email}`);
        console.log(`   Name: ${superAdmin.firstName} ${superAdmin.lastName}`);
        console.log(`   Role: ${superAdmin.role}`);
        console.log(`   ID: ${superAdmin._id}`);
        console.log('\n🔐 You can now login with these credentials.');

        rl.close();
        process.exit(0);
    } catch (error) {
        console.error('❌ Error creating super-admin:', error.message);
        rl.close();
        process.exit(1);
    }
}

// Run if called directly
if (require.main === module) {
    createSuperAdmin();
}

module.exports = createSuperAdmin;
