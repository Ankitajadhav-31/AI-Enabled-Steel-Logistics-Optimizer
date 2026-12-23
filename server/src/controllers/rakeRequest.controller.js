const RakeRequest = require('../models/RakeRequest');
const Rake = require('../models/Rake');

// Get all rake requests
exports.getAllRequests = async (req, res) => {
    try {
        const { status, priority } = req.query;

        let query = {};
        if (status) query.status = status;
        if (priority) query.priority = priority;

        const requests = await RakeRequest.find(query)
            .populate('requestedBy', 'firstName lastName email')
            .populate('approvedBy', 'firstName lastName')
            .populate('assignedRakes')
            .sort({ priority: -1, requestDate: -1 });

        res.json({
            success: true,
            count: requests.length,
            data: requests
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error fetching rake requests',
            error: error.message
        });
    }
};

// Get pending requests
exports.getPendingRequests = async (req, res) => {
    try {
        const requests = await RakeRequest.find({ status: 'pending' })
            .populate('requestedBy', 'firstName lastName email')
            .sort({ priority: -1, requestDate: -1 });

        res.json({
            success: true,
            count: requests.length,
            data: requests
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error fetching pending requests',
            error: error.message
        });
    }
};

// Create rake request
exports.createRequest = async (req, res) => {
    try {
        const request = await RakeRequest.create({
            ...req.body,
            requestedBy: req.userId
        });

        await request.populate('requestedBy', 'firstName lastName email');

        res.status(201).json({
            success: true,
            data: request
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'Error creating rake request',
            error: error.message
        });
    }
};

// Approve rake request
exports.approveRequest = async (req, res) => {
    try {
        const { id } = req.params;
        const { assignedRakes, notes } = req.body;

        const request = await RakeRequest.findById(id);

        if (!request) {
            return res.status(404).json({
                success: false,
                message: 'Rake request not found'
            });
        }

        if (request.status !== 'pending') {
            return res.status(400).json({
                success: false,
                message: 'Request has already been processed'
            });
        }

        // Update request
        request.status = 'approved';
        request.approvedBy = req.userId;
        request.approvalDate = Date.now();
        if (assignedRakes) request.assignedRakes = assignedRakes;
        if (notes) request.notes = notes;

        await request.save();

        // Update assigned rakes if provided
        if (assignedRakes && assignedRakes.length > 0) {
            await Rake.updateMany(
                { _id: { $in: assignedRakes } },
                {
                    status: 'loading',
                    route: request.route,
                    updatedBy: req.userId
                }
            );
        }

        await request.populate(['requestedBy', 'approvedBy', 'assignedRakes']);

        res.json({
            success: true,
            message: 'Rake request approved successfully',
            data: request
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'Error approving rake request',
            error: error.message
        });
    }
};

// Reject rake request
exports.rejectRequest = async (req, res) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;

        const request = await RakeRequest.findById(id);

        if (!request) {
            return res.status(404).json({
                success: false,
                message: 'Rake request not found'
            });
        }

        if (request.status !== 'pending') {
            return res.status(400).json({
                success: false,
                message: 'Request has already been processed'
            });
        }

        request.status = 'rejected';
        request.approvedBy = req.userId;
        request.approvalDate = Date.now();
        request.rejectionReason = reason;

        await request.save();
        await request.populate(['requestedBy', 'approvedBy']);

        res.json({
            success: true,
            message: 'Rake request rejected',
            data: request
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'Error rejecting rake request',
            error: error.message
        });
    }
};

// Delete rake request
exports.deleteRequest = async (req, res) => {
    try {
        const request = await RakeRequest.findByIdAndDelete(req.params.id);

        if (!request) {
            return res.status(404).json({
                success: false,
                message: 'Rake request not found'
            });
        }

        res.json({
            success: true,
            message: 'Rake request deleted successfully'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error deleting rake request',
            error: error.message
        });
    }
};
