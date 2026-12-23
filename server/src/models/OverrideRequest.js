const mongoose = require('mongoose');

const overrideRequestSchema = new mongoose.Schema({
    planId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Plan',
        required: true,
        index: true
    },
    requestedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    violations: [{
        ruleCode: {
            type: String,
            required: true
        },
        ruleType: {
            type: String,
            enum: ['PORT_CALL', 'SEQUENCE', 'BUSINESS'],
            required: true
        },
        severity: {
            type: String,
            enum: ['HARD', 'SOFT'],
            required: true
        },
        message: {
            type: String,
            required: true
        },
        details: {
            type: mongoose.Schema.Types.Mixed
        }
    }],
    reason: {
        type: String,
        required: true,
        trim: true,
        comment: 'Justification for override request'
    },
    expectedCostImpactInr: {
        type: Number,
        comment: 'Estimated cost delta (INR)'
    },
    operationalJustification: {
        type: String,
        trim: true
    },
    supportingDocuments: [{
        filename: String,
        url: String,
        uploadedAt: Date
    }],
    planSnapshot: {
        type: mongoose.Schema.Types.Mixed,
        comment: 'Snapshot of plan at time of request'
    },
    status: {
        type: String,
        enum: ['PENDING', 'APPROVED', 'DENIED', 'CANCELLED', 'EXPIRED'],
        default: 'PENDING',
        index: true
    },
    approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    approvedAt: {
        type: Date
    },
    approvalReason: {
        type: String,
        trim: true
    },
    deniedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    deniedAt: {
        type: Date
    },
    denialReason: {
        type: String,
        trim: true
    },
    expiresAt: {
        type: Date,
        index: true,
        comment: 'Override request expiration time'
    },
    escalationLevel: {
        type: Number,
        default: 0,
        comment: 'Escalation level (0 = normal, 1+ = escalated)'
    },
    escalatedAt: {
        type: Date
    },
    escalatedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    comments: [{
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        comment: String,
        timestamp: {
            type: Date,
            default: Date.now
        }
    }],
    auditTrail: [{
        action: String,
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        timestamp: {
            type: Date,
            default: Date.now
        },
        details: mongoose.Schema.Types.Mixed
    }]
}, {
    timestamps: true
});

// Compound indexes
overrideRequestSchema.index({ planId: 1, status: 1 });
overrideRequestSchema.index({ requestedBy: 1, status: 1, createdAt: -1 });
overrideRequestSchema.index({ status: 1, expiresAt: 1 });

// Method to approve override
overrideRequestSchema.methods.approve = async function (approverId, reason) {
    this.status = 'APPROVED';
    this.approvedBy = approverId;
    this.approvedAt = new Date();
    this.approvalReason = reason;

    this.auditTrail.push({
        action: 'APPROVED',
        userId: approverId,
        timestamp: new Date(),
        details: { reason }
    });

    return this.save();
};

// Method to deny override
overrideRequestSchema.methods.deny = async function (deniedById, reason) {
    this.status = 'DENIED';
    this.deniedBy = deniedById;
    this.deniedAt = new Date();
    this.denialReason = reason;

    this.auditTrail.push({
        action: 'DENIED',
        userId: deniedById,
        timestamp: new Date(),
        details: { reason }
    });

    return this.save();
};

// Method to add comment
overrideRequestSchema.methods.addComment = async function (userId, comment) {
    this.comments.push({
        userId,
        comment,
        timestamp: new Date()
    });

    this.auditTrail.push({
        action: 'COMMENT_ADDED',
        userId,
        timestamp: new Date(),
        details: { comment }
    });

    return this.save();
};

// Method to escalate
overrideRequestSchema.methods.escalate = async function (escalatedToId) {
    this.escalationLevel += 1;
    this.escalatedAt = new Date();
    this.escalatedTo = escalatedToId;

    this.auditTrail.push({
        action: 'ESCALATED',
        timestamp: new Date(),
        details: { level: this.escalationLevel, escalatedTo: escalatedToId }
    });

    return this.save();
};

// Static method to get pending requests
overrideRequestSchema.statics.getPendingRequests = async function (approverId = null) {
    const query = {
        status: 'PENDING',
        $or: [
            { expiresAt: null },
            { expiresAt: { $gt: new Date() } }
        ]
    };

    return this.find(query)
        .populate('requestedBy', 'name email')
        .populate('planId')
        .sort({ createdAt: -1 });
};

module.exports = mongoose.model('OverrideRequest', overrideRequestSchema);
