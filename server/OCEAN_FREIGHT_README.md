# Ocean Freight Differential Engine

## Overview

The Ocean Freight Differential Engine calculates comprehensive ocean freight costs including base freight rates, bunker costs, and charter costs. It integrates with the existing cost service and provides APIs for the optimizer and frontend.

## Features

- ✅ Real-time ocean freight cost calculation
- ✅ Route distance lookup with Haversine fallback
- ✅ Bunker price integration
- ✅ Vessel charter rate management
- ✅ FX rate conversion (USD to INR)
- ✅ CSV import for bulk data upload
- ✅ In-memory caching with Redis support
- ✅ Precomputed cost matrix for optimizer
- ✅ Comprehensive unit tests

## Installation

### Backend Dependencies

```bash
cd server
npm install express-validator multer csv-parse node-cache redis
npm install --save-dev jest mongodb-memory-server
```

### Environment Variables

Add to `server/.env`:

```env
MONGODB_URI=mongodb://localhost:27017/steel-logistics
REDIS_URL=redis://localhost:6379
```

## Database Models

### 1. RateOcean
Ocean freight rates between port pairs.

```javascript
{
  loadPortCode: String,      // Loading port code
  toPortCode: String,         // Discharge port code
  freightUsdPerTon: Number,   // Freight rate in USD per ton
  freightType: String,        // PER_TON | FLAT | PER_VESSEL
  laneCode: String,           // Trade lane code
  effectiveFrom: Date,        // Effective start date
  effectiveTo: Date,          // Effective end date (optional)
  notes: String
}
```

### 2. RouteProfile
Shipping route distances and typical transit times.

```javascript
{
  origin: String,             // Origin port code
  destination: String,        // Destination port code
  distanceNm: Number,         // Distance in nautical miles
  typicalSpeedKts: Number,    // Typical vessel speed in knots
  typicalHours: Number,       // Typical transit time in hours
  effectiveFrom: Date
}
```

### 3. VesselCharter
Vessel charter rates and specifications.

```javascript
{
  vesselType: String,                    // CAPE, PANAMAX, etc.
  deadweight: Number,                    // DWT
  dailyCharterUsd: Number,               // Daily charter rate
  fuelConsumptionTonsPerDay: Number,     // Fuel consumption
  serviceSpeedKts: Number,               // Service speed
  slowSteamingSpeedKts: Number,          // Slow steaming speed
  effectiveFrom: Date
}
```

### 4. BunkerPrice
Bunker fuel prices.

```javascript
{
  date: Date,                 // Price date
  fuelType: String,           // VLSFO, HSFO, MGO, LNG
  usdPerTon: Number,          // Price per metric ton
  port: String                // Optional port-specific price
}
```

### 5. FxRate
Foreign exchange rates.

```javascript
{
  date: Date,                 // Rate date
  base: String,               // Base currency (USD)
  target: String,             // Target currency (INR)
  rate: Number                // Exchange rate
}
```

## API Endpoints

### Calculate Ocean Freight Estimate

```http
POST /api/costs/oceanEstimate
Authorization: Bearer <token>
Content-Type: application/json

{
  "loadPortCode": "AUS_HAYPOINT",
  "dischargePortCode": "PARADIP",
  "tons": 100000,
  "vesselType": "CAPE",
  "vesselDailyCharterUsd": 25500,  // Optional override
  "speedKts": 12.5,                // Optional override
  "extraDeviationNm": 0,           // Optional deviation
  "useDate": "2025-01-15",         // Optional date
  "fuelType": "VLSFO"              // Optional fuel type
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "usd": 2156789.50,
    "inr": 179302145.84,
    "breakdown": {
      "baseFreightUsd": 1425000,
      "baseFreightUsdPerTon": 14.25,
      "bunkerCostUsd": 341550,
      "bunkerUsdPerTon": 3.42,
      "charterCostUsd": 390239.50,
      "charterUsdPerTon": 3.90,
      "totalUsd": 2156789.50,
      "totalUsdPerTon": 21.57,
      "distanceNm": 4685,
      "totalDistanceNm": 4685,
      "steamingDays": 15.3,
      "fuelTons": 841.5,
      "fxRate": 83.12
    },
    "calculatedAt": "2025-01-15T10:30:00.000Z"
  }
}
```

### Get Route Distance

```http
GET /api/routes/distance?origin=AUS_HAYPOINT&dest=PARADIP&useDate=2025-01-15
Authorization: Bearer <token>
```

**Response:**

```json
{
  "success": true,
  "data": {
    "origin": "AUS_HAYPOINT",
    "destination": "PARADIP",
    "distanceNm": 4685,
    "typicalSpeedKts": 12.5,
    "typicalHours": 375,
    "source": "route_profile"
  }
}
```

## Admin CSV Import

### Import Route Profiles

```http
POST /api/admin/import/routeProfiles
Authorization: Bearer <admin-token>
Content-Type: multipart/form-data

file: route_profiles.csv
```

**CSV Format:**
```csv
origin,destination,distanceNm,typicalSpeedKts,effectiveFrom
AUS_HAYPOINT,PARADIP,4685,12.5,2025-01-01
AUS_HAYPOINT,HALDIA,4732,12.5,2025-01-01
```

### Import Ocean Freight Rates

```http
POST /api/admin/import/rateOceans
Authorization: Bearer <admin-token>
Content-Type: multipart/form-data

file: rate_oceans.csv
```

**CSV Format:**
```csv
loadPort,toPort,freightUsdPerTon,freightType,effectiveFrom
AUS_HAYPOINT,PARADIP,14.25,PER_TON,2025-01-01
AUS_HAYPOINT,HALDIA,15.10,PER_TON,2025-01-01
```

### Other Import Endpoints

- `POST /api/admin/import/vesselCharters`
- `POST /api/admin/import/bunkerPrices`
- `POST /api/admin/import/fxRates`

## Seeding Data

### Run Seed Script

```bash
cd server
node src/seed/seedOceanData.js
```

This will populate the database with sample data for:
- 4 ocean freight rates (Hay Point → Indian ports)
- 4 route profiles with real nautical distances
- 2 vessel charter rates (CAPE, PANAMAX)
- 2 bunker prices (VLSFO, HFO)
- 1 FX rate (USD to INR)

## Cost Calculation Formula

### Total Ocean Cost

```
Total Cost = Base Freight + Bunker Cost + Charter Cost
```

### Components

1. **Base Freight**
   ```
   Base Freight = Freight Rate ($/ton) × Cargo Quantity (tons)
   ```

2. **Steaming Days**
   ```
   Steaming Days = Total Distance (NM) / Speed (knots) / 24
   ```

3. **Fuel Consumption**
   ```
   Fuel Tons = Fuel Consumption (tons/day) × Steaming Days
   ```

4. **Bunker Cost**
   ```
   Bunker Cost = Fuel Tons × Bunker Price ($/ton)
   ```

5. **Charter Cost**
   ```
   Charter Cost = Daily Charter Rate ($/day) × Steaming Days
   ```

## Frontend Integration

### Import Ocean API

```javascript
import { estimateOceanCost, formatOceanCostBreakdown } from '@/services/apiCalls/oceanApi';
```

### Calculate Ocean Cost

```javascript
const result = await estimateOceanCost({
  loadPortCode: 'AUS_HAYPOINT',
  dischargePortCode: 'PARADIP',
  tons: 100000,
  vesselType: 'CAPE'
});

const breakdown = formatOceanCostBreakdown(result.data);
console.log(`Total Cost: $${breakdown.total.usd}`);
```

### Use Ocean Cost Panel Component

```jsx
import OceanCostPanel from '@/components/planner/OceanCostPanel';

<OceanCostPanel
  loadPort="AUS_HAYPOINT"
  dischargePort="PARADIP"
  tons={100000}
  vesselType="CAPE"
  onCostCalculated={(cost) => {
    console.log('Ocean cost calculated:', cost);
  }}
/>
```

## Optimizer Integration

### Precompute Cost Matrix

Run nightly to cache ocean costs in Redis:

```bash
node server/scripts/precomputeOceanMatrix.js
```

This precomputes costs for all port pairs and vessel types, storing them in Redis with 24-hour TTL.

### Use in Optimizer (Python/PuLP)

```python
import requests

def get_ocean_cost_per_ton(load_port, discharge_port, vessel_type='CAPE'):
    """Fetch precomputed ocean cost from API"""
    response = requests.post('http://localhost:5000/api/costs/oceanEstimate', 
        json={
            'loadPortCode': load_port,
            'dischargePortCode': discharge_port,
            'tons': 100000,
            'vesselType': vessel_type
        },
        headers={'Authorization': f'Bearer {token}'}
    )
    data = response.json()
    return data['data']['breakdown']['totalUsdPerTon']

# Use in objective function
ocean_cost_coeff = get_ocean_cost_per_ton('AUS_HAYPOINT', 'PARADIP')
objective += ocean_cost_coeff * vessel_allocation_var
```

## Testing

### Run Unit Tests

```bash
cd server
npm test src/__tests__/costService.ocean.test.js
```

### Test Coverage

- ✅ Basic ocean freight calculation
- ✅ Zero tons handling
- ✅ Extra deviation effect
- ✅ Missing rate handling
- ✅ Missing bunker price handling
- ✅ Missing vessel charter error
- ✅ Cache functionality
- ✅ Route distance lookup

## Performance & Caching

### In-Memory Cache

The service uses `node-cache` for in-memory caching with 1-hour TTL. Identical queries return cached results instantly.

### Redis Cache (Production)

For production, replace in-memory cache with Redis:

```javascript
// In costService.ocean.js
const Redis = require('redis');
const redisClient = Redis.createClient({ url: process.env.REDIS_URL });
```

### Cache Invalidation

Clear cache when rates are updated:

```javascript
const { clearCache } = require('./services/costService.ocean');
clearCache();
```

## Error Handling

### Missing Data Scenarios

1. **No Ocean Freight Rate**: Returns baseFreightUsd = 0 with warning
2. **No Route Profile**: Falls back to Haversine distance calculation
3. **No Bunker Price**: Returns bunkerCostUsd = 0 with warning
4. **No FX Rate**: Returns inr = null with warning
5. **No Vessel Charter**: Throws error (required data)

### Validation Errors

- Missing required fields (loadPortCode, dischargePortCode, vesselType)
- Negative tons value
- Invalid freight type
- Invalid fuel type

## Troubleshooting

### Issue: "No route information available"

**Solution**: Either add route profile or ensure portCoords.json has coordinates for both ports.

### Issue: "No vessel charter profile found"

**Solution**: Seed vessel charter data or import via CSV.

### Issue: FX conversion returns null

**Solution**: Seed FX rate data for USD to INR.

### Issue: Cache not working

**Solution**: Check Redis connection or verify node-cache is installed.

## Production Checklist

- [ ] Seed all required master data
- [ ] Set up Redis for caching
- [ ] Configure nightly cron job for precompute script
- [ ] Set up monitoring for API endpoints
- [ ] Configure rate limiting
- [ ] Set up alerts for missing data scenarios
- [ ] Backup master data regularly
- [ ] Document rate update procedures

## Support

For issues or questions, contact the development team or refer to the main PROJECT_OVERVIEW.md.

---

**Version**: 1.0.0  
**Last Updated**: November 30, 2024
