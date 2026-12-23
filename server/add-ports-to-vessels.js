const mongoose = require('mongoose');
require('dotenv').config();

const Vessel = require('./src/models/Vessel');
const Port = require('./src/models/Port');

async function addPortAssignmentsToVessels() {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/steel-logistics');
        console.log('✅ Connected to MongoDB\n');

        // Get all vessels
        const vessels = await Vessel.find();
        console.log(`Found ${vessels.length} vessels in database`);

        if (vessels.length === 0) {
            console.log('\n⚠️  No vessels found in database!');
            process.exit(0);
        }

        // Get all ports
        const ports = await Port.find();
        console.log(`Found ${ports.length} ports in database\n`);

        if (ports.length === 0) {
            console.log('⚠️  No ports found in database!');
            process.exit(0);
        }

        // Check which vessels need port assignments
        const vesselsNeedingPorts = vessels.filter(v =>
            !v.portAssignments || v.portAssignments.length === 0
        );

        console.log(`${vesselsNeedingPorts.length} vessels need port assignments\n`);

        if (vesselsNeedingPorts.length === 0) {
            console.log('✅ All vessels already have port assignments!');
            process.exit(0);
        }

        // Assign ports to vessels
        console.log('🔧 Adding port assignments...\n');

        let updated = 0;

        for (const vessel of vesselsNeedingPorts) {
            // Find a suitable port (prefer Paradip for coking coal)
            let portName = 'Paradip';
            if (vessel.cargo?.type === 'limestone') {
                portName = 'Vizag';
            }

            const port = ports.find(p => p.name === portName) || ports[0];

            if (!port) {
                console.log(`⚠️  Skipping ${vessel.vesselName} - no suitable port found`);
                continue;
            }

            // Add port assignment
            vessel.portAssignments = [{
                port: port._id,
                quantity: vessel.cargo?.quantity || 50000,
                sequence: 1,
                estimatedDischargeTime: 48,
                status: 'pending'
            }];

            await vessel.save();
            updated++;

            console.log(`  ✅ ${vessel.vesselName} → ${port.name} (${vessel.cargo?.quantity || 50000} MT)`);
        }

        console.log(`\n✅ Updated ${updated} vessels with port assignments!`);
        console.log('\n📋 Final Status:\n');

        // Show all vessels with their ports
        const allVessels = await Vessel.find().populate('portAssignments.port', 'name');
        for (const vessel of allVessels) {
            const portNames = vessel.portAssignments.map(pa =>
                pa.port?.name || 'Unknown'
            ).join(', ');
            console.log(`  ${vessel.vesselName}: ${portNames || 'No ports'}`);
        }

        console.log('\n✅ Done! You can now use AI Predictions.\n');

    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await mongoose.connection.close();
        console.log('Disconnected from MongoDB');
        process.exit(0);
    }
}

// Run the script
addPortAssignmentsToVessels();
