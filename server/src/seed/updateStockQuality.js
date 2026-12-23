/**
 * Update existing StockLots with quality attributes
 */

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const StockLot = require('../models/StockLot');

async function updateStockQuality() {
    try {
        const dbUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/logistics-db';
        console.log('Connecting to:', dbUri.includes('mongodb+srv') ? 'MongoDB Atlas' : 'Local MongoDB');

        await mongoose.connect(dbUri);
        console.log('📦 Connected to MongoDB\n');

        const stockQualityPath = path.join(__dirname, '../seed-data/PortStockQuality.json');
        const stockQualityData = JSON.parse(fs.readFileSync(stockQualityPath, 'utf8'));

        console.log('Updating stock lots with quality attributes...\n');

        for (const lot of stockQualityData) {
            const result = await StockLot.updateOne(
                { lotId: lot.lotId },
                {
                    $set: {
                        gradeCode: lot.gradeCode,
                        ash_pct: lot.ash_pct,
                        cv_kcal_kg: lot.cv_kcal_kg,
                        sulfur_pct: lot.sulfur_pct,
                        moisture_pct: lot.moisture_pct,
                        caO_pct: lot.caO_pct,
                        purity_pct: lot.purity_pct,
                        siO2_pct: lot.siO2_pct
                    }
                }
            );

            if (result.matchedCount > 0) {
                console.log(`✅ Updated ${lot.lotId} with quality attributes`);
            } else {
                console.log(`⚠️  Lot ${lot.lotId} not found, creating...`);
                await StockLot.create(lot);
                console.log(`✅ Created ${lot.lotId}`);
            }
        }

        console.log('\n✨ Stock quality update completed!');

        // Verify
        const lotsWithQuality = await StockLot.countDocuments({
            gradeCode: { $exists: true, $ne: null }
        });
        console.log(`\n📊 Lots with quality attributes: ${lotsWithQuality}`);

        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
}

updateStockQuality();
