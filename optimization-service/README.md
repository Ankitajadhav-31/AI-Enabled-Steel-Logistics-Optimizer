# Steel Logistics Optimizer

Decision-quality optimizer for vessel dispatch planning with constraint enforcement and cost optimization.

## Features

- **Constraint Validation**
  - Sequential discharge (Haldia must be second)
  - Max port calls per vessel
  - Plant quality requirements
  - Rake availability (soft/hard modes)
  - Vessel draft restrictions

- **Cost Components**
  - Ocean freight (distance-based)
  - Port handling
  - Railway freight
  - Demurrage (AI-predicted delays)
  - Storage (after free days)
  - Detention/penalties
  - Quality penalties
  - Rake shortage penalties

- **Optimization Modes**
  - **FAST**: Quick estimation for candidate scoring (< 1 second)
  - **FULL**: Detailed optimization with all constraints (1-5 seconds)

- **Alternative Suggestions**
  - WAIT (12h, 24h)
  - DIVERT to alternate ports
  - TRANSHIP options

## Installation

### Prerequisites

- Python 3.8 or higher
- pip (Python package manager)

### Setup

```bash
# Create virtual environment (recommended)
python -m venv .venv

# Activate virtual environment
# Windows:
.venv\Scripts\activate
# Linux/Mac:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

## Usage

### Command Line Interface

```bash
python optimizer_main.py --input input.json --output output.json
```

### Input Schema

```json
{
  "planSnapshot": {
    "planId": "PLAN-001",
    "vesselCalls": [
      {
        "vesselId": "MV_PACIFIC_01",
        "eta": "2025-03-01T00:00:00Z",
        "draftM": 16.5,
        "calls": [
          {
            "portCode": "PARADIP",
            "callOrder": 1,
            "dischargeTons": 30000
          },
          {
            "portCode": "HALDIA",
            "callOrder": 2,
            "dischargeTons": 20000
          }
        ]
      }
    ],
    "rakeRequirements": [
      {
        "portCode": "PARADIP",
        "requiredRakes": 5
      }
    ]
  },
  "constraints": {
    "haldiaSequenceRequired": true,
    "maxPortCallsPerVessel": 5,
    "strictRake": false,
    "plantQualityRequirements": {}
  },
  "costParameters": {
    "bunkerUsdPerTon": 420,
    "exchangeRateUsdToInr": 83.5,
    "demurrageRatePerDayUsd": 18000,
    "storageRatePerTonPerDayInr": 25
  },
  "dynamicInputs": {
    "rakeAvailability": {},
    "aiDelayPredictions": {},
    "historicalPreBerthingStats": {}
  },
  "mode": "fast",
  "requestMeta": {
    "runId": "RUN-001",
    "originator": "user123"
  }
}
```

### Output Schema

```json
{
  "status": "OK",
  "totalCostInr": 56920000,
  "components": {
    "oceanFreightInr": 30300000,
    "portHandlingInr": 7400000,
    "railwayFreightInr": 12200000,
    "demurrageInr": 5400000,
    "storageInr": 1300000,
    "detentionInr": 0,
    "qualityPenaltyInr": 0,
    "otherInr": 1620000
  },
  "perVessel": [
    {
      "vesselId": "MV_PACIFIC_01",
      "totalInr": 56920000,
      "components": {...}
    }
  ],
  "explanations": [
    "MV_PACIFIC_01 at PARADIP: 18.0h wait + 1.1d discharge = ₹1,234,567 demurrage"
  ],
  "feasibilityReasons": [],
  "mode": "fast",
  "optimizerVersion": "2.0.0",
  "runtimeMs": 234
}
```

### Status Codes

- `OK` - Optimization successful
- `INFEASIBLE` - Plan violates hard constraints
- `ERROR` - Optimizer error

### Exit Codes

- `0` - Success
- `1` - Error
- `2` - Infeasible

## Examples

### Example 1: Valid Plan

```bash
# Create input
cat > input.json << 'EOF'
{
  "planSnapshot": {
    "vesselCalls": [{
      "vesselId": "MV_TEST",
      "calls": [
        {"portCode": "PARADIP", "callOrder": 1, "dischargeTons": 30000},
        {"portCode": "HALDIA", "callOrder": 2, "dischargeTons": 20000}
      ]
    }]
  },
  "constraints": {"haldiaSequenceRequired": true},
  "costParameters": {"exchangeRateUsdToInr": 83.5},
  "dynamicInputs": {},
  "mode": "fast"
}
EOF

# Run optimizer
python optimizer_main.py --input input.json --output output.json

# View results
cat output.json
```

### Example 2: Invalid Plan (Constraint Violation)

```bash
# Create invalid input (Haldia first)
cat > invalid.json << 'EOF'
{
  "planSnapshot": {
    "vesselCalls": [{
      "vesselId": "MV_TEST",
      "calls": [
        {"portCode": "HALDIA", "callOrder": 1, "dischargeTons": 20000},
        {"portCode": "PARADIP", "callOrder": 2, "dischargeTons": 30000}
      ]
    }]
  },
  "constraints": {"haldiaSequenceRequired": true},
  "costParameters": {},
  "dynamicInputs": {},
  "mode": "fast"
}
EOF

# Run optimizer (will return INFEASIBLE)
python optimizer_main.py --input invalid.json --output output.json

# Check exit code
echo $?  # Should be 2

# View reasons
cat output.json
```

### Example 3: Get Suggestions

```bash
python optimizer_main.py --input input.json --output suggestions.json --suggest
```

## Integration with Node.js

### Local Mode (Default)

The Node.js adapter spawns Python as a child process:

```javascript
const { runOptimizer } = require('./services/optimizer/optimizerAdapter');

const result = await runOptimizer({
  planSnapshot: {...},
  constraints: {...},
  costParameters: {...},
  dynamicInputs: {},
  mode: 'fast'
});
```

### Service Mode (Optional)

Run optimizer as HTTP service:

```bash
# TODO: Implement Flask/FastAPI wrapper
python optimizer_service.py
```

Set environment variable:
```bash
OPTIMIZER_RUN_MODE=service
OPTIMIZER_SERVICE_URL=http://localhost:5001/optimize
```

## Configuration

### Environment Variables

```bash
# Python executable
PYTHON_PATH=python

# Optimizer script path
PYTHON_SCRIPT=optimization-service/optimizer_main.py

# Timeout (milliseconds)
OPTIMIZER_TIMEOUT_MS=120000
```

## Cost Calculation Details

### Ocean Freight

```
freight_usd = baseRatePerTon * tons + extraSteamingNm * extraSteamingCostPerNmUsd
freight_inr = freight_usd * exchangeRateUsdToInr
```

### Demurrage

```
total_days = (preberthing_hours / 24) + (discharge_tons / unloading_rate_per_day)
demurrage_usd = total_days * demurrageRatePerDayUsd
demurrage_inr = demurrage_usd * exchangeRateUsdToInr
```

### Storage

```
storage_days = max(0, discharge_days - freeStorageDays)
storage_inr = storage_days * tons * storageRatePerTonPerDayInr
```

### Rake Shortage Penalty

```
shortage = required_rakes - available_rakes
penalty_inr = shortage * 500000  # ₹500,000 per rake
```

## Constraints

### Sequential Discharge (Haldia)

**Rule**: Haldia port must be visited second in vessel call sequence

**Reason**: Navigational restrictions in Hooghly River require vessels to discharge at Paradip first to reduce draft before entering Haldia

**Enforcement**: Hard constraint (blocks optimization)

**Override**: Admin only with `forceOverride=true`

### Max Port Calls

**Rule**: Maximum 5 port calls per vessel (configurable)

**Reason**: Operational efficiency and charter party agreements

**Enforcement**: Hard constraint

### Rake Availability

**Rule**: Sufficient rakes must be available at discharge ports

**Enforcement**: 
- Soft constraint (default): High penalty (₹500,000/rake)
- Hard constraint: Set `strictRake=true`

### Plant Quality

**Rule**: Discharged cargo must meet plant quality requirements

**Enforcement**: Soft constraint with quality penalty

## Troubleshooting

### "Python was not found"

Install Python 3.8+ from https://www.python.org/downloads/

### "No module named 'numpy'"

```bash
pip install -r requirements.txt
```

### "Optimizer timeout"

Increase timeout:
```bash
OPTIMIZER_TIMEOUT_MS=300000
```

### "Invalid JSON"

Validate input JSON:
```bash
python -m json.tool input.json
```

## Performance

### Typical Runtimes

- **FAST mode**: < 1 second
- **FULL mode**: 1-5 seconds
- **Two-phase (20 candidates, top-10)**: 20-60 seconds

### Optimization Tips

- Use FAST mode for candidate scoring
- Limit candidates to 20-30
- Use top-K selection (default: 10)
- Cache AI predictions
- Run optimizer as service for production

## Development

### Running Tests

```bash
# Python tests
python -m pytest tests/

# Node.js integration tests
npm test -- optimizer_integration.test.js
```

### Adding New Constraints

1. Add constraint check in `_validate_hard_constraints()`
2. Add to `constraints` input schema
3. Document in README
4. Add test case

### Adding New Cost Components

1. Add calculation in `_compute_vessel_costs_full()`
2. Add to `components` output schema
3. Update documentation
4. Add test case

## Support

For issues or questions:
- Check logs for error messages
- Validate input JSON schema
- Review constraint violations
- Check Python version compatibility

## License

Proprietary - Steel Logistics System

## Version

2.0.0 - December 2025
