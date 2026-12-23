const RateOcean = require('../models/RateOcean');
const RouteProfile = require('../models/RouteProfile');
const VesselCharter = require('../models/VesselCharter');
const BunkerPrice = require('../models/BunkerPrice');
const FxRate = require('../models/FxRate');
const NodeCache = require('node-cache');

// Simple in-memory LRU cache (TTL: 1 hour)
// TODO: Replace with Redis for production
const cache = new NodeCache({ stdTTL: 3600, checkperiod: 600 });

/**
 * Haversine formula to calculate distance between two coordinates
 * @param {number} lat1 - Latitude of point 1
 * @param {number} lon1 - Longitude of point 1
 * @param {number} lat2 - Latitude of point 2
 * @param {number} lon2 - Longitude of point 2
 * @returns {number} Distance in nautical miles
 */
function haversineDistance(lat1, lon1, lat2, lon2) {
    const R = 3440.065; // Earth's radius in nautical miles
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

/**
 * Get port coordinates from portCoords.json
 * @param {string} portCode - Port code
 * @returns {object|null} {lat, lon} or null if not found
 */
function getPortCoordinates(portCode) {
    try {
        const portCoords = require('../data/portCoords.json');
        return portCoords[portCode.toUpperCase()] || null;
    } catch (error) {
        console.warn('portCoords.json not found, fallback distance calculation unavailable');
        return null;
    }
}

/**
 * Calculate fallback distance using Haversine formula
 * @param {string} origin - Origin port code
 * @param {string} destination - Destination port code
 * @returns {number|null} Distance in nautical miles or null
 */
function calculateFallbackDistance(origin, destination) {
    const originCoords = getPortCoordinates(origin);
    const destCoords = getPortCoordinates(destination);

    if (!originCoords || !destCoords) {
        return null;
    }

    return haversineDistance(
        originCoords.lat,
        originCoords.lon,
        destCoords.lat,
        destCoords.lon
    );
}

/**
 * Ocean Freight Estimate
 * Calculates total ocean freight cost including base freight, bunker, and charter costs
 * 
 * @param {Object} params - Estimation parameters
 * @param {string} params.loadPortCode - Loading port code
 * @param {string} params.dischargePortCode - Discharge port code
 * @param {number} params.tons - Cargo quantity in metric tons
 * @param {string} params.vesselType - Vessel type (e.g., HANDYSIZE, PANAMAX, CAPESIZE)
 * @param {number} [params.vesselDailyCharterUsd] - Override daily charter rate (optional)
 * @param {number} [params.speedKts] - Vessel speed in knots (optional, uses service speed if not provided)
 * @param {number} [params.extraDeviationNm] - Extra deviation distance in nautical miles (default: 0)
 * @param {Date} [params.useDate] - Date for rate lookup (default: current date)
 * @param {string} [params.fuelType] - Fuel type (default: 'VLSFO')
 * @returns {Promise<Object>} Cost breakdown with USD and INR totals
 */
async function oceanFreightEstimate(params) {
    const {
        loadPortCode,
        dischargePortCode,
        tons = 0,
        vesselType,
        vesselDailyCharterUsd = null,
        speedKts = null,
        extraDeviationNm = 0,
        useDate = new Date(),
        fuelType = 'VLSFO'
    } = params;

    // Validate inputs
    if (!loadPortCode || !dischargePortCode) {
        throw new Error('loadPortCode and dischargePortCode are required');
    }

    if (!vesselType) {
        throw new Error('vesselType is required');
    }

    if (tons < 0) {
        throw new Error('tons must be non-negative');
    }

    // Generate cache key
    const cacheKey = JSON.stringify({
        loadPortCode,
        dischargePortCode,
        tons,
        vesselType,
        vesselDailyCharterUsd,
        speedKts,
        extraDeviationNm,
        useDate: useDate.toISOString().split('T')[0],
        fuelType
    });

    // Check cache
    const cached = cache.get(cacheKey);
    if (cached) {
        return { ...cached, fromCache: true };
    }

    const warnings = [];
    const breakdown = {};

    try {
        // Step a) Lookup latest RateOcean for load→discharge
        const rateOcean = await RateOcean.findActiveRate(loadPortCode, dischargePortCode, useDate);

        if (!rateOcean) {
            warnings.push(`No ocean freight rate found for ${loadPortCode} → ${dischargePortCode}`);
            breakdown.baseFreightUsdPerTon = 0;
            breakdown.baseFreightUsd = 0;
        } else {
            breakdown.baseFreightUsdPerTon = rateOcean.freightUsdPerTon;

            // Calculate base freight based on freight type
            if (rateOcean.freightType === 'PER_TON') {
                breakdown.baseFreightUsd = rateOcean.freightUsdPerTon * tons;
            } else if (rateOcean.freightType === 'FLAT') {
                breakdown.baseFreightUsd = rateOcean.freightUsdPerTon;
            } else if (rateOcean.freightType === 'PER_VESSEL') {
                breakdown.baseFreightUsd = rateOcean.freightUsdPerTon;
            }

            breakdown.freightType = rateOcean.freightType;
        }

        // Step b) Lookup RouteProfile to get distanceNm & typical speed
        let distanceNm = 0;
        let defaultSpeedKts = 12; // Fallback speed

        const routeProfile = await RouteProfile.findActiveRoute(loadPortCode, dischargePortCode, useDate);

        if (routeProfile) {
            distanceNm = routeProfile.distanceNm;
            defaultSpeedKts = routeProfile.typicalSpeedKts;
        } else {
            // Fallback: Calculate distance using Haversine
            const fallbackDistance = calculateFallbackDistance(loadPortCode, dischargePortCode);

            if (fallbackDistance) {
                distanceNm = fallbackDistance;
                warnings.push(`No route profile found, using Haversine distance: ${distanceNm.toFixed(0)} NM`);
            } else {
                warnings.push(`No route profile or coordinates found for ${loadPortCode} → ${dischargePortCode}`);
                distanceNm = 0;
            }
        }

        // Add extra deviation
        const totalDistanceNm = distanceNm + extraDeviationNm;
        breakdown.distanceNm = distanceNm;
        breakdown.extraDeviationNm = extraDeviationNm;
        breakdown.totalDistanceNm = totalDistanceNm;

        // Step c) Lookup VesselCharter profile
        const vesselCharter = await VesselCharter.findActiveCharter(vesselType, useDate);

        if (!vesselCharter) {
            throw new Error(`No vessel charter profile found for ${vesselType}`);
        }

        const dailyCharterUsd = vesselDailyCharterUsd || vesselCharter.dailyCharterUsd;
        const fuelConsumptionTonsPerDay = vesselCharter.fuelConsumptionTonsPerDay;
        const vesselSpeedKts = speedKts || vesselCharter.serviceSpeedKts;

        breakdown.vesselType = vesselType;
        breakdown.dailyCharterUsd = dailyCharterUsd;
        breakdown.fuelConsumptionTonsPerDay = fuelConsumptionTonsPerDay;
        breakdown.speedKts = vesselSpeedKts;

        // Step d) Lookup latest BunkerPrice
        let bunkerUsdPerTon = 0;
        const bunkerPrice = await BunkerPrice.findLatestPrice(fuelType, useDate);

        if (bunkerPrice) {
            bunkerUsdPerTon = bunkerPrice.usdPerTon;
        } else {
            warnings.push(`No bunker price found for ${fuelType}, using 0`);
        }

        breakdown.fuelType = fuelType;
        breakdown.bunkerUsdPerTon = bunkerUsdPerTon;

        // Step e) Compute steamingDays
        let steamingDays = 0;
        if (vesselSpeedKts > 0 && totalDistanceNm > 0) {
            steamingDays = totalDistanceNm / vesselSpeedKts / 24;
        }
        breakdown.steamingDays = steamingDays;

        // Step f) Calculate fuel consumption
        const fuelTons = fuelConsumptionTonsPerDay * steamingDays;
        breakdown.fuelTons = fuelTons;

        // Step g) Calculate bunker cost
        const bunkerCostUsd = fuelTons * bunkerUsdPerTon;
        breakdown.bunkerCostUsd = bunkerCostUsd;

        // Step h) Calculate extra steaming cost (charter cost)
        const extraSteamingUsd = dailyCharterUsd * steamingDays;
        breakdown.charterCostUsd = extraSteamingUsd;

        // Step i) Base freight already calculated in step a
        // Step j) Calculate total USD
        const totalUsd = (breakdown.baseFreightUsd || 0) + bunkerCostUsd + extraSteamingUsd;
        breakdown.totalUsd = totalUsd;

        // Step k) Convert to INR using FX
        let totalInr = null;
        try {
            totalInr = await FxRate.convert(totalUsd, 'USD', 'INR', useDate);
            breakdown.fxRate = totalInr / totalUsd;
        } catch (error) {
            warnings.push(`FX conversion failed: ${error.message}`);
        }

        // Calculate per-ton costs for reference
        if (tons > 0) {
            breakdown.totalUsdPerTon = totalUsd / tons;
            breakdown.bunkerUsdPerTon = bunkerCostUsd / tons;
            breakdown.charterUsdPerTon = extraSteamingUsd / tons;

            if (totalInr) {
                breakdown.totalInrPerTon = totalInr / tons;
            }
        }

        const result = {
            usd: totalUsd,
            inr: totalInr,
            breakdown,
            warnings: warnings.length > 0 ? warnings : undefined,
            calculatedAt: new Date()
        };

        // Cache the result
        cache.set(cacheKey, result);

        return result;

    } catch (error) {
        console.error('Ocean freight estimation error:', error);
        throw error;
    }
}

/**
 * Get route distance (with fallback to Haversine)
 * @param {string} origin - Origin port code
 * @param {string} destination - Destination port code
 * @param {Date} useDate - Date for lookup
 * @returns {Promise<Object>} Distance information
 */
async function getRouteDistance(origin, destination, useDate = new Date()) {
    const routeProfile = await RouteProfile.findActiveRoute(origin, destination, useDate);

    if (routeProfile) {
        return {
            origin: routeProfile.origin,
            destination: routeProfile.destination,
            distanceNm: routeProfile.distanceNm,
            typicalSpeedKts: routeProfile.typicalSpeedKts,
            typicalHours: routeProfile.typicalHours,
            source: 'route_profile'
        };
    }

    // Fallback to Haversine
    const fallbackDistance = calculateFallbackDistance(origin, destination);

    if (fallbackDistance) {
        return {
            origin: origin.toUpperCase(),
            destination: destination.toUpperCase(),
            distanceNm: fallbackDistance,
            typicalSpeedKts: 12, // Default speed
            typicalHours: fallbackDistance / 12,
            source: 'haversine_fallback'
        };
    }

    throw new Error(`No route information available for ${origin} → ${destination}`);
}

/**
 * Clear cache (useful for testing or manual refresh)
 */
function clearCache() {
    cache.flushAll();
}

module.exports = {
    oceanFreightEstimate,
    getRouteDistance,
    clearCache
};
