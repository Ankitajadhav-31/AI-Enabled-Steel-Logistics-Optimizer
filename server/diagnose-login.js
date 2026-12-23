/**
 * Diagnose Login Issues
 */

require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

async function diagnoseLogin() {
    try {
        console.log('\n🔍 DIAGNOSING LOGIN ISSUE\n');
        console.log('═══════════════════════════════════════════════════════\n');

        await mongoose.connect(process.env.MONGODB_URI);
        console.log('✅ Connected to MongoDB\n');

        const User = require('./src/models/User');

        // Find admin user
        console.log('1️⃣  Searching for admin user...\n');
        const admin = await User.findOne({ email: 'admin@steellogistics.com' }).select('+password');

        if (!admin) {
            console.log('❌ Admin user NOT FOUND!\n');
            console.log('Creating admin user now...\n');

            const hashedPassword = await bcrypt.hash('admin123', 10);

            const newAdmin = await User.create({
                firstName: 'System',
                lastName: 'Administrator',
                email: 'admin@steellogistics.com',
                password: hashedPassword,
                role: 'super-admin',
                isActive: true,
                loginAttempts: 0
            });

            console.log('✅ Admin user created successfully!\n');
            console.log('═══════════════════════════════════════════════════════');
            console.log('📧 Email: admin@steellogistics.com');
            console.log('🔑 Password: admin123');
            console.log('═══════════════════════════════════════════════════════\n');
            process.exit(0);
        }

        console.log('✅ Admin user found!\n');
        console.log('2️⃣  User Details:\n');
        console.log(`   Email: ${admin.email}`);
        console.log(`   Name: ${admin.firstName} ${admin.lastName}`);
        console.log(`   Role: ${admin.role}`);
        console.log(`   Active: ${admin.isActive}`);
        console.log(`   Login Attempts: ${admin.loginAttempts}`);
        console.log(`   Locked: ${admin.isLocked ? admin.isLocked() : false}`);
        console.log(`   Lock Until: ${admin.lockUntil || 'Not locked'}\n`);

        // Check if account is locked
        if (admin.lockUntil && admin.lockUntil > Date.now()) {
            console.log('⚠️  Account is LOCKED!\n');
            console.log('   Unlocking account...\n');
            admin.loginAttempts = 0;
            admin.lockUntil = undefined;
            await admin.save();
            console.log('✅ Account unlocked!\n');
        }

        // Check if account is inactive
        if (!admin.isActive) {
            console.log('⚠️  Account is INACTIVE!\n');
            console.log('   Activating account...\n');
            admin.isActive = true;
            await admin.save();
            console.log('✅ Account activated!\n');
        }

        // Test password
        console.log('3️⃣  Testing password "admin123"...\n');

        const testPassword = 'admin123';
        const isMatch = await bcrypt.compare(testPassword, admin.password);

        if (isMatch) {
            console.log('✅ Password is CORRECT!\n');
            console.log('   The password "admin123" matches the stored hash.\n');
        } else {
            console.log('❌ Password does NOT match!\n');
            console.log('   Resetting password to "admin123"...\n');

            // Reset password
            admin.password = 'admin123'; // Will be hashed by pre-save hook
            admin.loginAttempts = 0;
            admin.lockUntil = undefined;
            await admin.save();

            console.log('✅ Password reset successfully!\n');

            // Verify again
            const adminUpdated = await User.findOne({ email: 'admin@steellogistics.com' }).select('+password');
            const finalCheck = await bcrypt.compare('admin123', adminUpdated.password);

            if (finalCheck) {
                console.log('✅ Verification: Password now works!\n');
            } else {
                console.log('❌ Verification: Password still not working!\n');
                console.log('   This is a critical issue. Check the User model pre-save hook.\n');
            }
        }

        console.log('4️⃣  Testing comparePassword method...\n');

        const methodTest = await admin.comparePassword('admin123');
        console.log(`   Result: ${methodTest ? '✅ Works!' : '❌ Failed!'}\n`);

        console.log('═══════════════════════════════════════════════════════');
        console.log('✅ DIAGNOSIS COMPLETE\n');
        console.log('Login Credentials:');
        console.log('   Email: admin@steellogistics.com');
        console.log('   Password: admin123\n');

        console.log('Next Steps:');
        console.log('   1. Make sure backend server is running: npm start');
        console.log('   2. Try logging in from the frontend');
        console.log('   3. Check browser console for errors');
        console.log('   4. Check backend logs for login attempts\n');
        console.log('═══════════════════════════════════════════════════════\n');

        process.exit(0);
    } catch (error) {
        console.error('\n❌ Error:', error.message);
        console.error(error.stack);
        process.exit(1);
    }
}

diagnoseLogin();
