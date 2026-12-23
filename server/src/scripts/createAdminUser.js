const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Role = require('../models/Role');

// Customize these values to create different admin users
const ADMIN_DATA = {
    email: 'orgadmin@steellogistics.com',
    password: 'OrgAdmin@123',
    firstName: 'Organization',
    lastName: 'Admin',
    role: 'admin', // Can be 'admin', 'super-admin', or any other role
};

async function createAdminUser() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB\n');

        // Check if user already exists
        const existingUser = await User.findOne({ email: ADMIN_DATA.email });

        if (existingUser) {
            console.log('⚠️  User already exists!');
            console.log('Email:', existingUser.email);
            console.log('Name:', existingUser.firstName, existingUser.lastName);
            console.log('Role:', existingUser.role);
            console.log('\nIf you want to create a new user, change the email in the script.');
            await mongoose.connection.close();
            return;
        }

        // Find the role
        const roleDoc = await Role.findOne({ name: ADMIN_DATA.role });

        if (!roleDoc) {
            console.log(`⚠️  Role "${ADMIN_DATA.role}" not found in database!`);
            console.log('Available roles:');
            const roles = await Role.find();
            roles.forEach(r => console.log(`  - ${r.name}`));
            await mongoose.connection.close();
            return;
        }

        // Create admin user
        const adminUser = await User.create({
            email: ADMIN_DATA.email,
            password: ADMIN_DATA.password,
            firstName: ADMIN_DATA.firstName,
            lastName: ADMIN_DATA.lastName,
            role: ADMIN_DATA.role,
            roles: [roleDoc._id],
            isActive: true, // Active immediately
            plantAccess: [],
            portAccess: [],
        });

        console.log('=== ADMIN USER CREATED ===');
        console.log('Email:', adminUser.email);
        console.log('Password:', ADMIN_DATA.password);
        console.log('Name:', adminUser.firstName, adminUser.lastName);
        console.log('Role:', adminUser.role);
        console.log('Active:', adminUser.isActive);
        console.log('\n✅ Admin user created successfully!');
        console.log('\n🔐 Login Credentials:');
        console.log('   Email:', ADMIN_DATA.email);
        console.log('   Password:', ADMIN_DATA.password);
        console.log('\n⚠️  Please change the password after first login!');

        await mongoose.connection.close();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

createAdminUser();
