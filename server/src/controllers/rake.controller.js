const Rake = require('../models/Rake');
const RakeRequest = require('../models/RakeRequest');
const OperationalUpdate = require('../models/OperationalUpdate');

// Get all rakes
exports.getAllRakes = async (req, res) => {
    try {
        const { status, route } = req.query;

        let query = {};
        if (status) query.status = status;
        if (route) query['route.to'] = route;

        // Simple query without populate to avoid errors with missing fields
        const rakes = await Rake.find(query)
            .sort({ createdAt: -1 })
            .lean();

        res.json({
            success: true,
            count: rakes.length,
            data: rakes
        });
    } catch (error) {
        console.error('Error fetching rakes:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching rakes',
            error: error.message
        });
    }
};

// Get rake statistics
exports.getRakeStats = async (req, res) => {
    try {
        const stats = await Rake.aggregate([
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 }
                }
            }
        ]);

        const total = await Rake.countDocuments();

        const statsObj = {
            total,
            available: 0,
            loading: 0,
            inTransit: 0,
            unloading: 0,
            maintenance: 0,
            outOfService: 0
        };

        stats.forEach(stat => {
            if (stat._id === 'available') statsObj.available = stat.count;
            else if (stat._id === 'loading') statsObj.loading = stat.count;
            else if (stat._id === 'in-transit') statsObj.inTransit = stat.count;
            else if (stat._id === 'unloading') statsObj.unloading = stat.count;
            else if (stat._id === 'maintenance') statsObj.maintenance = stat.count;
            else if (stat._id === 'out-of-service') statsObj.outOfService = stat.count;
        });

        res.json({
            success: true,
            data: statsObj
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error fetching rake statistics',
            error: error.message
        });
    }
};

// Get active movements
exports.getActiveMovements = async (req, res) => {
    try {
        const movements = await Rake.find({
            status: { $in: ['loading', 'in-transit', 'unloading'] }
        })
            .populate('assignedTo.vessel', 'name')
            .populate('assignedTo.plant', 'name')
            .sort({ lastUpdate: -1 })
            .limit(20);

        res.json({
            success: true,
            count: movements.length,
            data: movements
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error fetching active movements',
            error: error.message
        });
    }
};

// Create rake
exports.createRake = async (req, res) => {
    try {
        const rake = await Rake.create({
            ...req.body,
            updatedBy: req.userId
        });

        res.status(201).json({
            success: true,
            data: rake
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'Error creating rake',
            error: error.message
        });
    }
};

// Update rake status
exports.updateRakeStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, location, progress, cargo } = req.body;

        const rake = await Rake.findById(id);
        if (!rake) {
            return res.status(404).json({
                success: false,
                message: 'Rake not found'
            });
        }

        const oldStatus = rake.status;

        // Update rake
        if (status) rake.status = status;
        if (location) rake.currentLocation = location;
        if (progress !== undefined) rake.progress = progress;
        if (cargo) rake.cargo = { ...rake.cargo, ...cargo };
        rake.lastUpdate = Date.now();
        rake.updatedBy = req.userId;

        await rake.save();

        // Log operational update
        await OperationalUpdate.create({
            type: 'rake',
            itemId: rake._id,
            itemModel: 'Rake',
            updateType: 'status',
            oldValue: oldStatus,
            newValue: status,
            updatedBy: req.userId,
            location: location,
            notes: req.body.notes
        });

        res.json({
            success: true,
            data: rake
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'Error updating rake status',
            error: error.message
        });
    }
};

// Update rake location
exports.updateRakeLocation = async (req, res) => {
    try {
        const { id } = req.params;
        const { coordinates, name, progress } = req.body;

        const rake = await Rake.findByIdAndUpdate(
            id,
            {
                currentLocation: {
                    type: 'Point',
                    coordinates,
                    name
                },
                progress: progress || rake.progress,
                lastUpdate: Date.now(),
                updatedBy: req.userId
            },
            { new: true }
        );

        if (!rake) {
            return res.status(404).json({
                success: false,
                message: 'Rake not found'
            });
        }

        // Log location update
        await OperationalUpdate.create({
            type: 'location',
            itemId: rake._id,
            itemModel: 'Rake',
            updateType: 'location',
            newValue: { coordinates, name },
            updatedBy: req.userId,
            location: {
                type: 'Point',
                coordinates,
                name
            }
        });

        res.json({
            success: true,
            data: rake
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: 'Error updating rake location',
            error: error.message
        });
    }
};

// Delete rake
exports.deleteRake = async (req, res) => {
    try {
        const rake = await Rake.findByIdAndDelete(req.params.id);

        if (!rake) {
            return res.status(404).json({
                success: false,
                message: 'Rake not found'
            });
        }

        res.json({
            success: true,
            message: 'Rake deleted successfully'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error deleting rake',
            error: error.message
        });
    }
};
