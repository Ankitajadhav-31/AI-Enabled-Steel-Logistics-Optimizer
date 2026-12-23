const mongoose = require('mongoose');
require('dotenv').config({ path: '../server/.env' });

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/steel-logistics')
    .then(() => console.log('✅ Connected to MongoDB'))
    .catch(err => {
        console.error('❌ MongoDB connection error:', err);
        process.exit(1);
    });

const Vessel = require('../server/src/models/Vessel');
const Port = require('../server/src/models/Port');

async function addPortAssignmentsToVessels() {
    try {
        console.log('\n🔍 Checking vessels...\n');

        // Get all vessels
        const vessels = await Vessel.find();
        console.log(`Found ${vessels.length} vessels in database`);

        if (vessels.length === 0) {
            console.log('\n⚠️  No vessels found in database!');
            console.log('Please add vessels first using the Vessel Input page or seed script.');
            process.exit(0);
        }

        // Get all ports
        const ports = await Port.find();
        console.log(`Found ${ports.length} ports in database\n`);

        if (ports.length === 0) {
            console.log('⚠️  No ports found in database!');
            console.log('Please add ports first.');
            process.exit(0);
        }

        // Check which vessels need port assignments
        const vesselsNeedingPorts = vessels.filter(v =>
            !v.portAssignments || v.portAssignments.length === 0
        );

        console.log(`${vesselsNeedingPorts.length} vessels need port assignments\n`);

        if (vesselsNeedingPorts.length === 0) {
            console.log('✅ All vessels already have port assignments!');

            // Show current assignments
            console.log('\n📋 Current Port Assignments:\n');
            for (const vessel of vessels) {
                const portNames = await Promise.all(
                    vessel.portAssignments.map(async pa => {
                        const port = await Port.findById(pa.port);
                        return port ? port.name : 'Unknown';
                    })
                );
                console.log(`  ${vessel.vesselName}: ${portNames.join(', ')}`);
            }

            process.exit(0);
        }

        // Assign ports to vessels that don't have them
        console.log('🔧 Adding port assignments...\n');

        const portList = ['Paradip', 'Haldia', 'Vizag', 'Chennai', 'Kolkata'];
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
                estimatedDischargeTime: 48, // 48 hours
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
