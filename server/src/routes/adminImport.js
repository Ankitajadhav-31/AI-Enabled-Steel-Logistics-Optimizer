const express = require('express');
const router = express.Router();
const multer = require('multer');
const csv = require('csv-parse/sync');
const { requireAuth } = require('../middleware/auth');
const RateOcean = require('../models/RateOcean');
const RouteProfile = require('../models/RouteProfile');
const VesselCharter = require('../models/VesselCharter');
const BunkerPrice = require('../models/BunkerPrice');
const FxRate = require('../models/FxRate');

// Configure multer for file upload
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Middleware to check admin role
const requireAdmin = (req, res, next) => {
    if (!req.user || !['admin', 'super-admin'].includes(req.user.role)) {
        return res.status(403).json({
            success: false,
            message: 'Admin access required'
        });
    }
    next();
};

/**
 * Parse CSV file from buffer
 */
function parseCSV(buffer) {
    try {
        const records = csv.parse(buffer, {
            columns: true,
            skip_empty_lines: true,
            trim: true
        });
        return records;
    } catch (error) {
        throw new Error(`CSV parsing error: ${error.message}`);
    }
}

/**
 * @route   POST /api/admin/import/routeProfiles
 * @desc    Import route profiles from CSV
 * @access  Admin only
 */
router.post('/routeProfiles',
    requireAuth,
    requireAdmin,
    upload.single('file'),
    async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: 'No file uploaded'
                });
            }

            const records = parseCSV(req.file.buffer);
            const results = {
                total: records.length,
                success: 0,
                failed: 0,
                errors: []
            };

            for (let i = 0; i < records.length; i++) {
                const row = records[i];
                try {
                    // Validate required fields
                    if (!row.origin || !row.destination || !row.distanceNm || !row.typicalSpeedKts) {
                        throw new Error('Missing required fields: origin, destination, distanceNm, typicalSpeedKts');
                    }

                    const routeData = {
                        origin: row.origin.toUpperCase(),
                        destination: row.destination.toUpperCase(),
                        distanceNm: parseFloat(row.distanceNm),
                        typicalSpeedKts: parseFloat(row.typicalSpeedKts),
                        typicalHours: row.typicalHours ? parseFloat(row.typicalHours) : null,
                        effectiveFrom: row.effectiveFrom ? new Date(row.effectiveFrom) : new Date(),
                        effectiveTo: row.effectiveTo ? new Date(row.effectiveTo) : null
                    };

                    // Upsert (update if exists, insert if not)
                    await RouteProfile.findOneAndUpdate(
                        {
                            origin: routeData.origin,
                            destination: routeData.destination,
                            effectiveFrom: routeData.effectiveFrom
                        },
                        routeData,
                        { upsert: true, new: true }
                    );

                    results.success++;
                } catch (error) {
                    results.failed++;
                    results.errors.push({
                        row: i + 1,
                        data: row,
                        error: error.message
                    });
                }
            }

            res.json({
                success: true,
                message: `Imported ${results.success} route profiles`,
                results
            });

        } catch (error) {
            console.error('Route profile import error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to import route profiles'
            });
        }
    }
);

/**
 * @route   POST /api/admin/import/rateOceans
 * @desc    Import ocean freight rates from CSV
 * @access  Admin only
 */
router.post('/rateOceans',
    requireAuth,
    requireAdmin,
    upload.single('file'),
    async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: 'No file uploaded'
                });
            }

            const records = parseCSV(req.file.buffer);
            const results = {
                total: records.length,
                success: 0,
                failed: 0,
                errors: []
            };

            for (let i = 0; i < records.length; i++) {
                const row = records[i];
                try {
                    // Validate required fields
                    if (!row.loadPort || !row.toPort || !row.freightUsdPerTon) {
                        throw new Error('Missing required fields: loadPort, toPort, freightUsdPerTon');
                    }

                    const rateData = {
                        loadPortCode: row.loadPort.toUpperCase(),
                        toPortCode: row.toPort.toUpperCase(),
                        freightUsdPerTon: parseFloat(row.freightUsdPerTon),
                        freightType: row.freightType || 'PER_TON',
                        laneCode: row.laneCode ? row.laneCode.toUpperCase() : null,
                        effectiveFrom: row.effectiveFrom ? new Date(row.effectiveFrom) : new Date(),
                        effectiveTo: row.effectiveTo ? new Date(row.effectiveTo) : null,
                        notes: row.notes || null
                    };

                    // Validate freight type
                    if (!['PER_TON', 'FLAT', 'PER_VESSEL'].includes(rateData.freightType)) {
                        throw new Error('Invalid freightType. Must be PER_TON, FLAT, or PER_VESSEL');
                    }

                    // Upsert
                    await RateOcean.findOneAndUpdate(
                        {
                            loadPortCode: rateData.loadPortCode,
                            toPortCode: rateData.toPortCode,
                            effectiveFrom: rateData.effectiveFrom
                        },
                        rateData,
                        { upsert: true, new: true }
                    );

                    results.success++;
                } catch (error) {
                    results.failed++;
                    results.errors.push({
                        row: i + 1,
                        data: row,
                        error: error.message
                    });
                }
            }

            res.json({
                success: true,
                message: `Imported ${results.success} ocean freight rates`,
                results
            });

        } catch (error) {
            console.error('Rate ocean import error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to import ocean freight rates'
            });
        }
    }
);

/**
 * @route   POST /api/admin/import/vesselCharters
 * @desc    Import vessel charter rates from CSV
 * @access  Admin only
 */
router.post('/vesselCharters',
    requireAuth,
    requireAdmin,
    upload.single('file'),
    async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: 'No file uploaded'
                });
            }

            const records = parseCSV(req.file.buffer);
            const results = {
                total: records.length,
                success: 0,
                failed: 0,
                errors: []
            };

            for (let i = 0; i < records.length; i++) {
                const row = records[i];
                try {
                    if (!row.vesselType || !row.dailyCharterUsd || !row.fuelConsumptionTonsPerDay || !row.serviceSpeedKts) {
                        throw new Error('Missing required fields');
                    }

                    const charterData = {
                        vesselType: row.vesselType.toUpperCase(),
                        deadweight: parseFloat(row.deadweight || 0),
                        dailyCharterUsd: parseFloat(row.dailyCharterUsd),
                        fuelConsumptionTonsPerDay: parseFloat(row.fuelConsumptionTonsPerDay),
                        serviceSpeedKts: parseFloat(row.serviceSpeedKts),
                        slowSteamingSpeedKts: row.slowSteamingSpeedKts ? parseFloat(row.slowSteamingSpeedKts) : null,
                        effectiveFrom: row.effectiveFrom ? new Date(row.effectiveFrom) : new Date(),
                        effectiveTo: row.effectiveTo ? new Date(row.effectiveTo) : null
                    };

                    await VesselCharter.findOneAndUpdate(
                        {
                            vesselType: charterData.vesselType,
                            effectiveFrom: charterData.effectiveFrom
                        },
                        charterData,
                        { upsert: true, new: true }
                    );

                    results.success++;
                } catch (error) {
                    results.failed++;
                    results.errors.push({
                        row: i + 1,
                        data: row,
                        error: error.message
                    });
                }
            }

            res.json({
                success: true,
                message: `Imported ${results.success} vessel charters`,
                results
            });

        } catch (error) {
            console.error('Vessel charter import error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to import vessel charters'
            });
        }
    }
);

/**
 * @route   POST /api/admin/import/bunkerPrices
 * @desc    Import bunker prices from CSV
 * @access  Admin only
 */
router.post('/bunkerPrices',
    requireAuth,
    requireAdmin,
    upload.single('file'),
    async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: 'No file uploaded'
                });
            }

            const records = parseCSV(req.file.buffer);
            const results = {
                total: records.length,
                success: 0,
                failed: 0,
                errors: []
            };

            for (let i = 0; i < records.length; i++) {
                const row = records[i];
                try {
                    if (!row.date || !row.fuelType || !row.usdPerTon) {
                        throw new Error('Missing required fields: date, fuelType, usdPerTon');
                    }

                    const bunkerData = {
                        date: new Date(row.date),
                        fuelType: row.fuelType.toUpperCase(),
                        usdPerTon: parseFloat(row.usdPerTon),
                        port: row.port ? row.port.toUpperCase() : null
                    };

                    await BunkerPrice.findOneAndUpdate(
                        {
                            date: bunkerData.date,
                            fuelType: bunkerData.fuelType,
                            port: bunkerData.port
                        },
                        bunkerData,
                        { upsert: true, new: true }
                    );

                    results.success++;
                } catch (error) {
                    results.failed++;
                    results.errors.push({
                        row: i + 1,
                        data: row,
                        error: error.message
                    });
                }
            }

            res.json({
                success: true,
                message: `Imported ${results.success} bunker prices`,
                results
            });

        } catch (error) {
            console.error('Bunker price import error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to import bunker prices'
            });
        }
    }
);

/**
 * @route   POST /api/admin/import/fxRates
 * @desc    Import FX rates from CSV
 * @access  Admin only
 */
router.post('/fxRates',
    requireAuth,
    requireAdmin,
    upload.single('file'),
    async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: 'No file uploaded'
                });
            }

            const records = parseCSV(req.file.buffer);
            const results = {
                total: records.length,
                success: 0,
                failed: 0,
                errors: []
            };

            for (let i = 0; i < records.length; i++) {
                const row = records[i];
                try {
                    if (!row.date || !row.base || !row.target || !row.rate) {
                        throw new Error('Missing required fields: date, base, target, rate');
                    }

                    const fxData = {
                        date: new Date(row.date),
                        base: row.base.toUpperCase(),
                        target: row.target.toUpperCase(),
                        rate: parseFloat(row.rate)
                    };

                    await FxRate.findOneAndUpdate(
                        {
                            date: fxData.date,
                            base: fxData.base,
                            target: fxData.target
                        },
                        fxData,
                        { upsert: true, new: true }
                    );

                    results.success++;
                } catch (error) {
                    results.failed++;
                    results.errors.push({
                        row: i + 1,
                        data: row,
                        error: error.message
                    });
                }
            }

            res.json({
                success: true,
                message: `Imported ${results.success} FX rates`,
                results
            });

        } catch (error) {
            console.error('FX rate import error:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to import FX rates'
            });
        }
    }
);

module.exports = router;
