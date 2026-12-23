/**
 * Seed Approval Data
 * 
 * Loads sample policies, plan versions, and approval requests
 */

const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const ApprovalPolicy = require('../models/ApprovalPolicy');
const ApprovalRequest = require('../models/ApprovalRequest');
const ApprovalAudit = require('../models/ApprovalAudit');
const PlanVersion = require('../models/PlanVersion');

const SEED_DIR = path.join(__dirname, '..', 'seed-data', 'approval');

async function seedApprovalData() {
    console.log('Seeding approval data...');

    try {
        // Load and seed policies
        const policiesPath = path.join(SEED_DIR, 'policies_default.json');
        if (fs.existsSync(policiesPath)) {
            const { policies } = JSON.parse(fs.readFileSync(policiesPath, 'utf8'));

            for (const policy of policies) {
                await ApprovalPolicy.findOneAndUpdate(
                    { policyId: policy.policyId },
                    policy,
                    { upsert: true, new: true }
                );
                console.log(`  Seeded policy: ${policy.policyId}`);
            }
        }

        // Load and seed plan versions
        const versionsPath = path.join(SEED_DIR, 'plan_versions_sample.json');
        if (fs.existsSync(versionsPath)) {
            const { planVersions } = JSON.parse(fs.readFileSync(versionsPath, 'utf8'));

            for (const version of planVersions) {
                await PlanVersion.findOneAndUpdate(
                    { versionId: version.versionId },
                    version,
                    { upsert: true, new: true }
                );
                console.log(`  Seeded plan version: ${version.versionId}`);
            }
        }

        // Load and seed approval requests
        const requestsPath = path.join(SEED_DIR, 'sample_pending_requests.json');
        if (fs.existsSync(requestsPath)) {
            const { approvalRequests } = JSON.parse(fs.readFileSync(requestsPath, 'utf8'));

            for (const request of approvalRequests) {
                await ApprovalRequest.findOneAndUpdate(
                    { requestId: request.requestId },
                    request,
                    { upsert: true, new: true }
                );
                console.log(`  Seeded approval request: ${request.requestId}`);
            }
        }

        // Load and seed audit logs
        const auditsPath = path.join(SEED_DIR, 'sample_audit_log.json');
        if (fs.existsSync(auditsPath)) {
            const { audits } = JSON.parse(fs.readFileSync(auditsPath, 'utf8'));

            for (const audit of audits) {
                await ApprovalAudit.findOneAndUpdate(
                    { auditId: audit.auditId },
                    audit,
                    { upsert: true, new: true }
                );
                console.log(`  Seeded audit: ${audit.auditId}`);
            }
        }

        console.log('Approval data seeding complete!');
        return { success: true };
    } catch (error) {
        console.error('Error seeding approval data:', error);
        return { success: false, error: error.message };
    }
}

// Run if called directly
if (require.main === module) {
    require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

    mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/steel-logistics')
        .then(() => {
            console.log('Connected to MongoDB');
            return seedApprovalData();
        })
        .then(() => {
            console.log('Done');
            process.exit(0);
        })
        .catch(err => {
            console.error('Error:', err);
            process.exit(1);
        });
}

module.exports = { seedApprovalData };
