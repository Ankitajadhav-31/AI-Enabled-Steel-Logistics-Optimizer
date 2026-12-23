const OperationalUpdate = require('../models/OperationalUpdate');
const Rake = require('../models/Rake');
const Vessel = require('../models/Vessel');

// Get operational statistics
exports.getOperationalStats = async (req, res) => {
    try {
        const rakesInTransit = await Rake.countDocuments({ status: 'in-transit' });
        const vesselsDischarging = await Vessel.countDocuments({ status: 'discharging' });

        // Count pending updates (items not updated in last 4 hours)
        const fourHoursAgo = new Date(Date.now() - 4 * 60 * 60 * 1000);
        const pendingUpdates = await Rake.countDocuments({
            status: { $in: ['loading', 'in-transit', 'unloading'] },
            lastUpdate: { $lt: fourHoursAgo }
        });

        // Count exceptions today
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const exceptionsToday = await OperationalUpdate.countDocuments({
            type: 'exception',
            timestamp: { $gte: startOfDay },
            'exception.resolvedAt': null
        });

        res.json({
            success: true,
            data: {
                rakesInTransit,
                vesselsDischarging,
                pendingUpdates,
                exceptionsToday
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error fetching operational statistics',
            error: error.message
        });
    }
};

// Get recent activities
exports.getRecentActivities = async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 20;

        const activities = await OperationalUpdate.find()
            .populate('updatedBy', 'firstName lastName')
            .populate('itemId')
            .sort({ timestamp: -1 })
            .limit(limit);

        // Format activities for display
        const formattedActivities = activities.map(activity => {
            let item = 'Unknown';
            let action = '';
            let status = 'success';

            if (activity.itemModel === 'Rake' && activity.itemId) {
                item = activity.itemId.rakeId || 'Rake';
            } else if (activity.itemModel === 'Vessel' && activity.itemId) {
                item = activity.itemId.name || 'Vessel';
            }

            // Determine action description
            if (activity.updateType === 'status') {
                action = `Status changed from ${activity.oldValue} to ${activity.newValue}`;
            } else if (activity.updateType === 'location') {
                action = `Location updated to ${activity.location?.name || 'new location'}`;
            } else if (activity.updateType === 'progress') {
                action = `Progress updated to ${activity.newValue}%`;
            } else if (activity.type === 'exception') {
                action = activity.exception?.description || 'Exception reported';
                status = 'warning';
            }

            // Calculate time ago
            const timeAgo = getTimeAgo(activity.timestamp);

            return {
                id: activity._id,
                type: activity.itemModel?.toLowerCase() || activity.type,
                item,
                action,
                time: timeAgo,
                status
            };
        });

        res.json({
            success: true,
            count: formattedActivities.length,
            data: formattedActivities
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error fetching recent activities',
            error: error.message
        });
    }
};

// Get pending updates
exports.getPendingUpdates = async (req, res) => {
    try {
        const fourHoursAgo = new Date(Date.now() - 4 * 60 * 60 * 1000);

        const rakes = await Rake.find({
            status: { $in: ['loading', 'in-transit', 'unloading'] },
            lastUpdate: { $lt: fourHoursAgo }
        }).limit(10);

        const vessels = await Vessel.find({
            status: 'discharging',
            lastUpdate: { $lt: fourHoursAgo }
        }).limit(5);

        const pendingItems = [
            ...rakes.map(rake => ({
                id: rake._id,
                type: 'rake',
                item: rake.rakeId,
                status: rake.status,
                lastUpdate: getTimeAgo(rake.lastUpdate),
                action: getActionForStatus(rake.status)
            })),
            ...vessels.map(vessel => ({
                id: vessel._id,
                type: 'vessel',
                item: vessel.name,
                status: vessel.status,
                lastUpdate: getTimeAgo(vessel.lastUpdate),
                action: 'Update discharge progress'
            }))
        ];

        res.json({
            success: true,
            count: pendingItems.length,
            data: pendingItems
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error fetching pending updates',
            error: error.message
        });
    }
};

// Submit status update
exports.submitStatusUpdate = async (req, res) => {
    try {
        const { type, itemId, updateType, newValue, location, notes } = req.body;

        let item;
        let itemModel;

        if (type === 'rake') {
            item = await Rake.findById(itemId);
            itemModel = 'Rake';
        } else if (type === 'vessel') {
            item = await Vessel.findById(itemId);
            itemModel = 'Vessel';
        }

        if (!item) {
            return res.status(404).json({
                success: false,
                message: `${type} not found`
            });
        }

        const oldValue = item[updateType];

        // Update the item
        item[updateType] = newValue;
        if (location) item.currentLocation = location;
        item.lastUpdate = Date.now();
        item.updatedBy = req.userId;

        await item.save();

        // Create operational update log
        const update = await OperationalUpdate.create({
            type,
            itemId,
            itemModel,
            updateType,
            oldValue,
            newValue,
            updatedBy: req.userId,
            location,
            notes
        });

        res.json({
            success: true,
            message: 'Status updated successfully',
            data: {
                item,
                update
            }
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'Error submitting status update',
            error: error.message
        });
    }
};

// Report exception
exports.reportException = async (req, res) => {
    try {
        const { type, itemId, exceptionType, severity, description, estimatedDelay } = req.body;

        let itemModel = type === 'rake' ? 'Rake' : 'Vessel';

        const exception = await OperationalUpdate.create({
            type: 'exception',
            itemId,
            itemModel,
            updateType: 'exception',
            updatedBy: req.userId,
            exception: {
                type: exceptionType,
                severity,
                description,
                estimatedDelay
            },
            notes: req.body.notes
        });

        await exception.populate('updatedBy', 'firstName lastName');

        res.status(201).json({
            success: true,
            message: 'Exception reported successfully',
            data: exception
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'Error reporting exception',
            error: error.message
        });
    }
};

// Get exceptions
exports.getExceptions = async (req, res) => {
    try {
        const { resolved, severity } = req.query;

        let query = { type: 'exception' };

        if (resolved === 'false') {
            query['exception.resolvedAt'] = null;
        } else if (resolved === 'true') {
            query['exception.resolvedAt'] = { $ne: null };
        }

        if (severity) {
            query['exception.severity'] = severity;
        }

        const exceptions = await OperationalUpdate.find(query)
            .populate('updatedBy', 'firstName lastName')
            .populate('itemId')
            .sort({ timestamp: -1 })
            .limit(50);

        res.json({
            success: true,
            count: exceptions.length,
            data: exceptions
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error fetching exceptions',
            error: error.message
        });
    }
};

// Resolve exception
exports.resolveException = async (req, res) => {
    try {
        const { id } = req.params;
        const { resolution } = req.body;

        const exception = await OperationalUpdate.findById(id);

        if (!exception || exception.type !== 'exception') {
            return res.status(404).json({
                success: false,
                message: 'Exception not found'
            });
        }

        exception.exception.resolution = resolution;
        exception.exception.resolvedAt = Date.now();

        await exception.save();

        res.json({
            success: true,
            message: 'Exception resolved successfully',
            data: exception
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'Error resolving exception',
            error: error.message
        });
    }
};

// Helper functions
function getTimeAgo(date) {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);

    if (seconds < 60) return `${seconds} seconds ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
    return `${Math.floor(seconds / 86400)} days ago`;
}

function getActionForStatus(status) {
    const actions = {
        'loading': 'Confirm loaded',
        'in-transit': 'Update location',
        'unloading': 'Confirm unloaded'
    };
    return actions[status] || 'Update status';
}

module.exports = exports;
