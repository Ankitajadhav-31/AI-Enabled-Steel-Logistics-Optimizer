# Steel Logistics Optimization Engine

## Overview
This optimization engine uses Google OR-Tools CP-SAT solver to find the optimal allocation of vessels to ports and plants, minimizing total logistics costs while satisfying all constraints.

## Features

### Objective
- Minimize total logistics cost (port charges + rail freight + demurrage)

### Constraints
1. **Vessel Constraints:**
   - Complete cargo discharge (all cargo must be allocated)
   - Maximum ports per vessel (typically 2-3)
   - Only discharge at allowed ports

2. **Port Constraints:**
   - Port capacity limits (separate for coal and limestone)
   - Haldia sequential discharge rule (must be first port if used)
   - Berth availability

3. **Plant Constraints:**
   - Minimum demand satisfaction
   - Maximum capacity limits
   - Quality requirements (GCV, Ash, Sulfur)

4. **Rail Constraints:**
   - Rake capacity between port and plant
   - Distance-based freight costs

## Installation

### Prerequisites
```bash
# Install Python 3.8+
python --version

# Install OR-Tools
pip install ortools

# Or using requirements.txt
pip install -r requirements.txt
```

### Requirements File
Create `requirements.txt`:
```
ortools>=9.7.0
```

## Usage

### From Command Line
```bash
# Run optimization with input JSON
python optimization_engine.py input.json output.json
```

### From Node.js API
```javascript
// POST /api/optimization/run
{
  "demand": {
    "plant_id_1": 50000,
    "plant_id_2": 40000
  }
}
```

### Input Format
```json
{
  "vessels": {
    "vessel_id": {
      "name": "MV Ocean Star",
      "cargoQuantity": 55000,
      "cargoType": "Coking Coal",
      "maxPorts": 2,
      "allowedPorts": ["port_id_1", "port_id_2"],
      "quality": {
        "gcv": 6500,
        "ash": 12.5,
        "sulfur": 0.8
      }
    }
  },
  "ports": {
    "port_id": {
      "name": "Paradip",
      "code": "PARADIP",
      "capacity": {
        "coal": 100000,
        "limestone": 50000
      },
      "charges": {
        "portCharges": 50,
        "demurrageRate": 15000
      },
      "dischargingRate": {
        "coal": 5000
      },
      "currentStatus": {
        "avgWaitTime": 8,
        "railRakesAvailable": 10
      }
    }
  },
  "plants": {
    "plant_id": {
      "name": "Jamshedpur Steel Plant",
      "demand": 50000,
      "qualityRequirements": {
        "minGCV": 6400
      },
      "distanceFromPorts": {
        "port_id": 320
      }
    }
  },
  "rakeCapacity": {
    "port_id,plant_id": 40000
  }
}
```

### Output Format
```json
{
  "status": "optimal",
  "objectiveCost": 5250000,
  "solveTime": 2.5,
  "flows": [
    {
      "vessel": "vessel_id",
      "vesselName": "MV Ocean Star",
      "port": "port_id",
      "portName": "Paradip",
      "plant": "plant_id",
      "plantName": "Jamshedpur",
      "tonnes": 55000,
      "distance": 320,
      "costs": {
        "portCharges": 2750000,
        "railFreight": 26400000,
        "demurrage": 120000,
        "total": 29270000
      }
    }
  ],
  "vesselPorts": [
    {
      "vessel": "vessel_id",
      "port": "port_id"
    }
  ],
  "plantAllocations": {
    "plant_id": {
      "plantName": "Jamshedpur",
      "demand": 50000,
      "received": 55000,
      "fulfillment": 110
    }
  },
  "portUtilization": {
    "port_id": {
      "portName": "Paradip",
      "coalUsed": 55000,
      "coalCapacity": 100000,
      "utilization": 55
    }
  },
  "summary": {
    "totalVessels": 1,
    "vesselsUsed": 1,
    "totalCargo": 55000,
    "totalCost": 5250000,
    "avgCostPerTonne": 95.45,
    "plantsServed": 1
  }
}
```

## Cost Calculation

### Components
1. **Port Charges:** Fixed per tonne
2. **Rail Freight:** Distance × Rate (₹1.5/MT/km)
3. **Demurrage:** (Wait Time + Discharge Time) × Daily Rate

### Formula
```
Total Cost = Σ (Port Charges + Rail Freight + Demurrage) × Tonnes
```

## Optimization Model

### Decision Variables
- `x[v,p,k]`: Tonnes from vessel v via port p to plant k (integer ≥ 0)
- `y[v,p]`: Binary, 1 if vessel v calls at port p
- `z[v,p1,p2]`: Binary, 1 if vessel v discharges at p1 before p2

### Key Constraints
```python
# Complete discharge
Σ x[v,p,k] = vessel_cargo[v]  ∀v

# Port capacity
Σ x[v,p,k] ≤ port_capacity[p]  ∀p

# Plant demand
Σ x[v,p,k] ≥ plant_demand[k]  ∀k

# Quality requirement
Σ (quality[v] × x[v,p,k]) ≥ min_quality[k] × Σ x[v,p,k]  ∀k

# Rake capacity
Σ x[v,p,k] ≤ rake_capacity[p,k]  ∀(p,k)
```

## Performance

### Typical Solve Times
- Small (1-2 vessels, 3 ports, 5 plants): < 1 second
- Medium (5-10 vessels, 4 ports, 5 plants): 1-5 seconds
- Large (20+ vessels, 5 ports, 5 plants): 5-30 seconds

### Scalability
- Variables: O(V × P × K)
- Constraints: O(V × P × K)
- Memory: ~100 MB for typical problems

## Troubleshooting

### Infeasible Solutions
If the model is infeasible, check:
1. Plant demand exceeds total vessel cargo
2. Port capacity too small
3. Quality requirements too strict
4. Rake capacity insufficient

### Slow Solving
If solving is slow:
1. Reduce time limit
2. Simplify quality constraints
3. Reduce number of vessels/ports/plants
4. Use feasible solution instead of optimal

## API Integration

### Run Optimization
```bash
curl -X POST http://localhost:5000/api/optimization/run \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "demand": {
      "plant_id": 50000
    }
  }'
```

### Check Status
```bash
curl http://localhost:5000/api/optimization/status \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## Future Enhancements

1. **Multi-objective optimization:**
   - Minimize cost AND time
   - Pareto frontier analysis

2. **Stochastic optimization:**
   - Uncertain demand
   - Weather delays
   - Port congestion

3. **Dynamic optimization:**
   - Real-time updates
   - Rolling horizon

4. **Advanced constraints:**
   - Vessel scheduling
   - Crew constraints
   - Maintenance windows

## References

- [Google OR-Tools Documentation](https://developers.google.com/optimization)
- [CP-SAT Solver](https://developers.google.com/optimization/cp/cp_solver)
- [Mixed Integer Programming](https://en.wikipedia.org/wiki/Integer_programming)
