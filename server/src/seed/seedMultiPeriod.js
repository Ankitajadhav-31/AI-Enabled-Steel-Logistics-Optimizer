/**
 * Multi-Period Planning Seeder
 * Seeds monthly plans, daily schedules, and exceptions
 */

const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const MonthlyPlan = require('../models/MonthlyPlan');
const MonthlyPlanVersion = require('../models/MonthlyPlanVersion');
const DailySchedule = require('../models/DailySchedule');
const DailyException = require('../models/DailyException');
const MonthlyToDailyLink = require('../models/MonthlyToDailyLink');

const SEED_DATA_PATH = path.join(__dirname, '../seed-data/multi_period');

async function loadJSON(filename) {
    const filePath = path.join(SEED_DATA_PATH, filename);
    const content = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(content);
}

async function seedMultiPeriod() {
    try {
        // Connect to MongoDB
        const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/steel-logistics';
        await mongoose.connect(mongoUri);
        console.log('✓ Connected to MongoDB');

        // Clear existing data
        console.log('Clearing existing multi-period data...');
        await MonthlyPlan.deleteMany({ planId: { $regex: /^MP-/ } });
        await MonthlyPlanVersion.deleteMany({ planId: { $regex: /^MP-/ } });
        await DailySchedule.deleteMany({ planId: { $regex: /^MP-/ } });
        await DailyException.deleteMany({ scheduleId: { $regex: /^SCHED-/ } });
        await MonthlyToDailyLink.deleteMany({ monthlyPlanId: { $regex: /^MP-/ } });

        // Load seed data
        console.log('Loading seed data...');
        const monthlyPlanData = await loadJSON('monthly_plan_seed.json');
        const rakeAvailability = await loadJSON('rake_availability_snapshot.json');
        const vesselRoster = await loadJSON('vessel_roster_snapshot.json');
        const portCapacity = await loadJSON('port_capacity_snapshot.json');
        const plantDemand = await loadJSON('plant_demand_curve.json');
        const dailyScheduleSample = await loadJSON('expected_daily_schedule_sample.json');
        const exceptionSamples = await loadJSON('daily_exception_samples.json');

        // Create Monthly Plan
        console.log('Creating monthly plan...');
        const monthlyPlan = new MonthlyPlan({
            ...monthlyPlanData,
            periodStart: new Date(monthlyPlanData.periodStart),
            periodEnd: new Date(monthlyPlanData.periodEnd),
            kpiSummary: {
                totalPlannedTons: monthlyPlanData.allocationLines.reduce((sum, l) => sum + l.monthlyTons, 0),
                totalActualTons: 0,
                variancePercent: 0,
                lastUpdated: new Date()
            }
        });
        await monthlyPlan.save();
        console.log(`✓ Created monthly plan: ${monthlyPlan.planId}`);

        // Create initial version
        const version = new MonthlyPlanVersion({
            versionId: `${monthlyPlan.planId}-v1`,
            planId: monthlyPlan.planId,
            versionNumber: 1,
            author: monthlyPlanData.createdBy,
            snapshot: {
                allocationLines: monthlyPlanData.allocationLines,
                constraints: {
                    rakeAvailability: rakeAvailability.rakesByPort,
                    berthCapacity: portCapacity.ports
                },
                costParams: {
                    oceanFreightRate: 15,
                    portHandlingRate: 8,
                    railFreightRate: 12,
                    storageRate: 2,
                    demurrageRate: 0.5
                }
            },
            statusLabel: 'DRAFT',
            notes: 'Initial version from seed data'
        });
        await version.save();
        console.log(`✓ Created version: ${version.versionId}`);

        // Update plan with version pointer
        monthlyPlan.versionPointer = version.versionId;
        await monthlyPlan.save();

        // Create sample daily schedule
        console.log('Creating sample daily schedule...');
        const dailySchedule = new DailySchedule({
            ...dailyScheduleSample,
            date: new Date(dailyScheduleSample.date),
            status: 'DRAFT',
            summary: {
                totalPlannedTons: dailyScheduleSample.dayAssignments.reduce((sum, a) => sum + a.plannedTons, 0),
                totalActualTons: 0,
                totalPlannedRakes: dailyScheduleSample.dayAssignments.reduce((sum, a) => sum + a.plannedRakes, 0),
                totalActualRakes: 0,
                assignmentCount: dailyScheduleSample.dayAssignments.length,
                completedCount: 0,
                delayedCount: 0,
                exceptionCount: 0
            },
            constraintsSnapshot: {
                rakeAvailability: rakeAvailability.rakesByPort,
                berthCapacity: portCapacity.ports,
                plantDemand: plantDemand.dailyDemandTons
            },
            generationMode: 'GREEDY',
            generationLog: [{
                timestamp: new Date(),
                action: 'SEEDED',
                details: 'Created from seed data'
            }]
        });
        await dailySchedule.save();
        console.log(`✓ Created daily schedule: ${dailySchedule.scheduleId}`);

        // Create traceability links
        console.log('Creating traceability links...');
        for (const assignment of dailyScheduleSample.dayAssignments) {
            if (assignment.plannedTons > 0) {
                const link = new MonthlyToDailyLink({
                    linkId: `LINK-${assignment.assignmentId}`,
                    monthlyPlanId: monthlyPlan.planId,
                    monthlyVersionId: version.versionId,
                    monthlyLineId: monthlyPlanData.allocationLines[0].lineId, // Link to first line
                    scheduleId: dailySchedule.scheduleId,
                    assignmentId: assignment.assignmentId,
                    date: new Date(dailyScheduleSample.date),
                    allocatedTons: assignment.plannedTons,
                    plannedTons: assignment.plannedTons,
                    status: 'PLANNED'
                });
                await link.save();
            }
        }
        console.log('✓ Created traceability links');

        // Create sample exceptions
        console.log('Creating sample exceptions...');
        for (const exData of exceptionSamples) {
            const exception = new DailyException({
                ...exData,
                date: new Date(exData.date),
                reportedAt: new Date(exData.reportedAt),
                status: 'OPEN',
                severity: exData.type === 'DELAY' ? 'MEDIUM' : 'HIGH',
                monthlyPlanId: monthlyPlan.planId,
                monthlyLineId: monthlyPlanData.allocationLines[0].lineId
            });
            await exception.save();
            console.log(`✓ Created exception: ${exception.exceptionId}`);
        }

        console.log('\n========================================');
        console.log('Multi-Period Planning Seed Complete!');
        console.log('========================================');
        console.log(`Monthly Plan: ${monthlyPlan.planId}`);
        console.log(`Version: ${version.versionId}`);
        console.log(`Daily Schedule: ${dailySchedule.scheduleId}`);
        console.log(`Exceptions: ${exceptionSamples.length}`);
        console.log('========================================\n');

        await mongoose.disconnect();
        console.log('✓ Disconnected from MongoDB');
        process.exit(0);
    } catch (error) {
        console.error('Error seeding multi-period data:', error);
        process.exit(1);
    }
}

// Run if called directly
if (require.main === module) {
    seedMultiPeriod();
}

module.exports = seedMultiPeriod;
