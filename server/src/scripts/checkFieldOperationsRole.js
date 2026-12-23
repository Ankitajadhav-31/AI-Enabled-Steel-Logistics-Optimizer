const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const Role = require('../models/Role');

async function checkFieldOperationsRole() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB\n');

        const role = await Role.findOne({ name: 'field-operations' });

        if (!role) {
            console.log('Field Operations role not found!');
            await mongoose.connection.close();
            return;
        }

        console.log('=== FIELD OPERATIONS ROLE ===');
        console.log(`Name: ${role.name}`);
        console.log(`Display Name: ${role.displayName}`);
        console.log(`Description: ${role.description}`);
        console.log(`Level: ${role.level}`);
        console.log(`\nPermissions (${role.permissions.length}):`);

        // Group permissions by category
        const categories = {};
        role.permissions.forEach(perm => {
            const [category] = perm.split(':');
            if (!categories[category]) categories[category] = [];
            categories[category].push(perm);
        });

        Object.entries(categories).forEach(([category, perms]) => {
            console.log(`\n  ${category.toUpperCase()}:`);
            perms.forEach(perm => console.log(`    - ${perm}`));
        });

        await mongoose.connection.close();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

checkFieldOperationsRole();
