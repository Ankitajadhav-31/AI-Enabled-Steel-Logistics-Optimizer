const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const StockLot = require('../models/StockLot');

// Optional auth - allow public access for now
// router.use(protect);

/**
 * @route   GET /api/port-stock/:portCode
 * @desc    Get stock data for a specific port grouped by quality
 * @access  Private
 */
router.get('/:portCode', async (req, res) => {
    try {
        const { portCode } = req.params;
        
        // Map UN/LOCODE to internal port codes
        const portCodeMapping = {
            'INPRD': 'PARADIP',
            'INVTZ': 'VIZAG',
            'INGGM': 'GANGAVARAM',
            'INHLD': 'HALDIA',
            'INCCU': 'KOLKATA',
            'INGPL': 'GOPALPUR',
            'INCHE': 'CHENNAI'
        };
        
        const mappedCode = portCodeMapping[portCode.toUpperCase()] || portCode;
        
        // Get all active stock lots for this port (case-insensitive status match)
        const stockLots = await StockLot.find({ 
            portCode: { $regex: new RegExp(`^${mappedCode}$`, 'i') },
            status: { $regex: /^(active|available|in_stock|ACTIVE|AVAILABLE|IN_STOCK)$/i }
        });

        // Group by quality grade
        const stockByQuality = {};
        
        stockLots.forEach(lot => {
            const quality = lot.qualityGrade || 'Ungraded';
            if (!stockByQuality[quality]) {
                stockByQuality[quality] = {
                    quality,
                    materialType: lot.materialType || 'Coking Coal',
                    quantity: 0,
                    lots: []
                };
            }
            const availableTons = lot.tons - (lot.usedTons || 0);
            stockByQuality[quality].quantity += availableTons;
            stockByQuality[quality].lots.push({
                lotId: lot.lotId,
                tons: lot.tons,
                availableTons,
                arrivalDate: lot.arrivalAtPort
            });
        });

        const stockData = Object.values(stockByQuality);

        res.json({
            success: true,
            portCode: portCode.toUpperCase(),
            data: stockData,
            totalStock: stockData.reduce((sum, item) => sum + item.quantity, 0)
        });

    } catch (error) {
        console.error('Failed to fetch port stock:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to fetch port stock data'
        });
    }
});

/**
 * @route   POST /api/port-stock/:portCode/update
 * @desc    Update stock for a port (add or remove)
 * @access  Private
 */
router.post('/:portCode/update', async (req, res) => {
    try {
        const { portCode } = req.params;
        const { quality, quantity, operation, materialType, updatedBy } = req.body;

        // Map UN/LOCODE to internal port codes
        const portCodeMapping = {
            'INPRD': 'PARADIP',
            'INVTZ': 'VIZAG',
            'INGGM': 'GANGAVARAM',
            'INHLD': 'HALDIA',
            'INCCU': 'KOLKATA',
            'INGPL': 'GOPALPUR',
            'INCHE': 'CHENNAI'
        };
        
        const mappedCode = portCodeMapping[portCode.toUpperCase()] || portCode;

        if (operation === 'add') {
            // Create a new stock lot
            const newLot = new StockLot({
                lotId: `LOT-${mappedCode}-${Date.now()}`,
                portCode: mappedCode.toUpperCase(),
                qualityGrade: quality,
                materialType: materialType || 'Coking Coal',
                tons: quantity,
                usedTons: 0,
                arrivalAtPort: new Date(),
                status: 'active',
                createdBy: updatedBy
            });
            
            await newLot.save();
            
            res.json({
                success: true,
                message: `Added ${quantity} MT of ${quality} to ${portCode}`,
                lot: newLot
            });
        } else if (operation === 'remove') {
            // Find lots with matching quality and reduce
            const lots = await StockLot.find({
                portCode: { $regex: new RegExp(`^${mappedCode}$`, 'i') },
                qualityGrade: quality,
                status: { $regex: /^(active|available|in_stock|ACTIVE|AVAILABLE|IN_STOCK)$/i }
            }).sort({ arrivalAtPort: 1 }); // FIFO

            let remaining = quantity;
            const updatedLots = [];

            for (const lot of lots) {
                if (remaining <= 0) break;
                
                const available = lot.tons - (lot.usedTons || 0);
                const toUse = Math.min(available, remaining);
                
                lot.usedTons = (lot.usedTons || 0) + toUse;
                if (lot.usedTons >= lot.tons) {
                    lot.status = 'consumed';
                }
                
                await lot.save();
                updatedLots.push(lot);
                remaining -= toUse;
            }

            res.json({
                success: true,
                message: `Removed ${quantity - remaining} MT of ${quality} from ${portCode}`,
                updatedLots
            });
        } else {
            res.status(400).json({
                success: false,
                message: 'Invalid operation. Use "add" or "remove"'
            });
        }

    } catch (error) {
        console.error('Failed to update port stock:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to update port stock'
        });
    }
});

module.exports = router;
