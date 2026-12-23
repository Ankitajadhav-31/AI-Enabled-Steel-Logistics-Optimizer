const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Role = require('../models/Role');

async function createSuperAdmin() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB\n');

        // Check if super-admin role exists
        let superAdminRole = await Role.findOne({ name: 'super-admin' });

        if (!superAdminRole) {
            console.log('⚠️  Super-admin role not found. Creating it...');
            superAdminRole = await Role.create({
                name: 'super-admin',
                displayName: 'Super Administrator',
                description: 'Full system access with all permissions',
                level: 100,
                permissions: [
                    // All permissions
                    'vessel:view', 'vessel:create', 'vessel:edit', 'vessel:delete', 'vessel:import',
                    'plan:view', 'plan:create', 'plan:edit', 'plan:delete', 'plan:submit', 'plan:approve',
                    'optimization:view', 'optimization:run', 'optimization:configure', 'optimization:whatif',
                    'port:view', 'port:create', 'port:edit', 'port:delete', 'port:manage',
                    'plant:view', 'plant:create', 'plant:edit', 'plant:delete', 'plant:manage',
                    'rake:view', 'rake:create', 'rake:edit', 'rake:delete', 'rake:allocate', 'rake:schedule',
                    'stock:view', 'stock:update', 'stock:check',
                    'cost:view', 'cost:analyze',
                    'user:view', 'user:create', 'user:edit', 'user:delete', 'user:approve',
                    'role:view', 'role:create', 'role:edit', 'role:delete',
                    'reports:view', 'reports:generate', 'reports:export',
                    'audit:view', 'audit:export',
                    'system:configure', 'system:manage',
                    'alerts:view', 'alerts:create', 'alerts:manage',
                    'dashboard:view', 'dashboard:admin',
                ],
                isActive: true
            });
            console.log('✅ Super-admin role created\n');
        }

        // Check if super-admin user already exists
        const existingSuperAdmin = await User.findOne({ email: 'admin@steellogistics.com' });

        if (existingSuperAdmin) {
            console.log('⚠️  Super Admin user already exists!');
            console.log('Email:', existingSuperAdmin.email);
            console.log('Name:', existingSuperAdmin.firstName, existingSuperAdmin.lastName);
            console.log('Role:', existingSuperAdmin.role);
            console.log('Active:', existingSuperAdmin.isActive);
            console.log('\nIf you want to reset the password, delete this user first.');
            await mongoose.connection.close();
            return;
        }

        // Create Super Admin user
        const superAdmin = await User.create({
            email: 'admin@steellogistics.com',
            password: 'Admin@123', // Will be hashed automatically by pre-save hook
            firstName: 'System',
            lastName: 'Administrator',
            role: 'super-admin',
            roles: [superAdminRole._id],
            isActive: true, // Active immediately, no approval needed
            plantAccess: [], // Access to all plants
            portAccess: [], // Access to all ports
        });

        console.log('=== SUPER ADMIN CREATED ===');
        console.log('Email:', superAdmin.email);
        console.log('Password: Admin@123');
        console.log('Name:', superAdmin.firstName, superAdmin.lastName);
        console.log('Role:', superAdmin.role);
        console.log('Active:', superAdmin.isActive);
        console.log('\n✅ Super Admin account created successfully!');
        console.log('\n🔐 Login Credentials:');
        console.log('   Email: admin@steellogistics.com');
        console.log('   Password: Admin@123');
        console.log('\n⚠️  Please change the password after first login!');

        await mongoose.connection.close();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

createSuperAdmin();
