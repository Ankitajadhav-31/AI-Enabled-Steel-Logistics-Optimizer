/**
 * Dispute Service
 * Handles demurrage disputes lifecycle
 */

const DisputeRecord = require('../models/DisputeRecord');
const PlannedActualMatch = require('../models/PlannedActualMatch');
const DemurrageInvoice = require('../models/DemurrageInvoice');
const { v4: uuidv4 } = require('uuid');

class DisputeService {
    /**
     * Create a new dispute
     */
    async createDispute(params) {
        const {
            matchId,
            invoiceId,
            type = 'DEMURRAGE',
            raisedBy,
            claimedAmount,
            disputedAmount,
            reason,
            evidenceFiles = []
        } = params;

        const disputeId = `DSP-${Date.now()}-${uuidv4().substring(0, 8)}`;

        const dispute = new DisputeRecord({
            disputeId,
            matchId,
            invoiceId,
            type,
            raisedBy,
            claimedAmount,
            disputedAmount,
            reason,
            evidenceFiles,
            status: 'OPEN'
        });

        await dispute.save();

        // Update match status
        if (matchId) {
            await PlannedActualMatch.updateOne(
                { matchId },
                { status: 'DISPUTED', disputeId }
            );
        }

        // Update invoice status
        if (invoiceId) {
            await DemurrageInvoice.updateOne(
                { invoiceId },
                { status: 'DISPUTED', disputeId }
            );
        }

        // Log audit
        await this.logAudit('DISPUTE_CREATED', { disputeId, matchId, raisedBy });

        return dispute;
    }

    /**
     * Add comment to dispute
     */
    async addComment(disputeId, user, comment) {
        const dispute = await DisputeRecord.findOne({ disputeId });
        if (!dispute) throw new Error('Dispute not found');

        dispute.comments.push({
            user,
            comment,
            timestamp: new Date()
        });

        await dispute.save();
        await this.logAudit('DISPUTE_COMMENT', { disputeId, user });

        return dispute;
    }

    /**
     * Add evidence files
     */
    async addEvidence(disputeId, files, user) {
        const dispute = await DisputeRecord.findOne({ disputeId });
        if (!dispute) throw new Error('Dispute not found');

        dispute.evidenceFiles.push(...files);
        await dispute.save();

        await this.logAudit('DISPUTE_EVIDENCE_ADDED', { disputeId, files, user });

        return dispute;
    }

    /**
     * Escalate dispute
     */
    async escalateDispute(disputeId, user, reason) {
        const dispute = await DisputeRecord.findOne({ disputeId });
        if (!dispute) throw new Error('Dispute not found');

        dispute.status = 'ESCALATED';
        dispute.comments.push({
            user,
            comment: `Escalated: ${reason}`,
            timestamp: new Date()
        });

        await dispute.save();
        await this.logAudit('DISPUTE_ESCALATED', { disputeId, user, reason });

        // Notify finance team
        await this.notifyFinance(dispute);

        return dispute;
    }

    /**
     * Resolve dispute
     */
    async resolveDispute(disputeId, params) {
        const { resolvedBy, resolution, acceptedAmount } = params;

        const dispute = await DisputeRecord.findOne({ disputeId });
        if (!dispute) throw new Error('Dispute not found');

        dispute.status = 'RESOLVED';
        dispute.resolution = resolution;
        dispute.acceptedAmount = acceptedAmount;
        dispute.resolvedBy = resolvedBy;
        dispute.resolvedAt = new Date();

        await dispute.save();

        // Update match status
        if (dispute.matchId) {
            await PlannedActualMatch.updateOne(
                { matchId: dispute.matchId },
                {
                    status: 'RECONCILED',
                    reconciledBy: resolvedBy,
                    reconciledAt: new Date(),
                    'actual.demurrageInr': acceptedAmount
                }
            );
        }

        // Update invoice status
        if (dispute.invoiceId) {
            await DemurrageInvoice.updateOne(
                { invoiceId: dispute.invoiceId },
                {
                    status: 'ACCEPTED',
                    acceptedInr: acceptedAmount,
                    reviewedBy: resolvedBy,
                    reviewedAt: new Date()
                }
            );
        }

        await this.logAudit('DISPUTE_RESOLVED', { disputeId, resolvedBy, acceptedAmount });

        return dispute;
    }

    /**
     * Reject dispute
     */
    async rejectDispute(disputeId, rejectedBy, reason) {
        const dispute = await DisputeRecord.findOne({ disputeId });
        if (!dispute) throw new Error('Dispute not found');

        dispute.status = 'REJECTED';
        dispute.resolution = `Rejected: ${reason}`;
        dispute.resolvedBy = rejectedBy;
        dispute.resolvedAt = new Date();

        await dispute.save();

        // Revert match to pending
        if (dispute.matchId) {
            await PlannedActualMatch.updateOne(
                { matchId: dispute.matchId },
                { status: 'PENDING_RECONCILE' }
            );
        }

        await this.logAudit('DISPUTE_REJECTED', { disputeId, rejectedBy, reason });

        return dispute;
    }

    /**
     * Get disputes by status
     */
    async getDisputesByStatus(status, limit = 50) {
        return await DisputeRecord.find({ status })
            .sort({ raisedAt: -1 })
            .limit(limit);
    }

    /**
     * Get disputes by match
     */
    async getDisputesByMatch(matchId) {
        return await DisputeRecord.find({ matchId }).sort({ raisedAt: -1 });
    }

    /**
     * Get dispute statistics
     */
    async getDisputeStats(params = {}) {
        const { startDate, endDate } = params;

        const query = {};
        if (startDate || endDate) {
            query.raisedAt = {};
            if (startDate) query.raisedAt.$gte = new Date(startDate);
            if (endDate) query.raisedAt.$lte = new Date(endDate);
        }

        const disputes = await DisputeRecord.find(query);

        return {
            total: disputes.length,
            byStatus: {
                OPEN: disputes.filter(d => d.status === 'OPEN').length,
                UNDER_REVIEW: disputes.filter(d => d.status === 'UNDER_REVIEW').length,
                ESCALATED: disputes.filter(d => d.status === 'ESCALATED').length,
                RESOLVED: disputes.filter(d => d.status === 'RESOLVED').length,
                REJECTED: disputes.filter(d => d.status === 'REJECTED').length
            },
            byType: this.groupBy(disputes, 'type'),
            totalClaimedAmount: disputes.reduce((sum, d) => sum + (d.claimedAmount || 0), 0),
            totalDisputedAmount: disputes.reduce((sum, d) => sum + (d.disputedAmount || 0), 0),
            totalAcceptedAmount: disputes.reduce((sum, d) => sum + (d.acceptedAmount || 0), 0),
            avgResolutionTimeMs: this.calculateAvgResolutionTime(disputes)
        };
    }

    /**
     * Group by field
     */
    groupBy(items, field) {
        const groups = {};
        items.forEach(item => {
            const key = item[field] || 'UNKNOWN';
            groups[key] = (groups[key] || 0) + 1;
        });
        return groups;
    }

    /**
     * Calculate average resolution time
     */
    calculateAvgResolutionTime(disputes) {
        const resolved = disputes.filter(d => d.resolvedAt && d.raisedAt);
        if (resolved.length === 0) return 0;

        const totalTime = resolved.reduce((sum, d) => {
            return sum + (new Date(d.resolvedAt) - new Date(d.raisedAt));
        }, 0);

        return totalTime / resolved.length;
    }

    /**
     * Notify finance team
     */
    async notifyFinance(dispute) {
        try {
            const alertService = require('./alertService');
            await alertService.fireAlert({
                type: 'DEMURRAGE',
                severity: 'WARN',
                title: `Dispute Escalated - ${dispute.disputeId}`,
                message: `Demurrage dispute escalated. Claimed: ₹${dispute.claimedAmount?.toLocaleString()}`,
                resourceId: dispute.matchId,
                payload: {
                    disputeId: dispute.disputeId,
                    claimedAmount: dispute.claimedAmount,
                    disputedAmount: dispute.disputedAmount
                }
            });
        } catch (error) {
            console.error('Error notifying finance:', error);
        }
    }

    /**
     * Log audit entry
     */
    async logAudit(action, data) {
        try {
            const AuditLog = require('../models/AuditLog');
            await AuditLog.create({
                action,
                module: 'DISPUTE',
                details: data,
                timestamp: new Date()
            });
        } catch (error) {
            console.error('Error logging audit:', error);
        }
    }
}

module.exports = new DisputeService();
