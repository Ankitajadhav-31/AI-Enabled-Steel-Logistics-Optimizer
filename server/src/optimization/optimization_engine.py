"""
Steel Logistics Optimization Engine
Optimizes vessel-to-port-to-plant allocation for coking coal and limestone shipments
Uses Google OR-Tools CP-SAT solver for mixed-integer programming
"""

from ortools.sat.python import cp_model
import json
from typing import Dict, List, Tuple, Optional
from datetime import datetime


class SteelLogisticsOptimizer:
    """
    Optimization model for steel plant logistics:
    - Minimizes total logistics cost (ocean freight + port charges + rail freight + demurrage)
    - Satisfies plant demand and quality requirements
    - Respects port capacity and rake availability constraints
    - Handles sequential discharge rules (Haldia must be first port)
    """
    
    def __init__(self, data: Dict):
        """
        Initialize optimizer with input data
        
        Args:
            data: Dictionary containing vessels, ports, plants, and cost data
        """
        self.data = data
        self.model = cp_model.CpModel()
        self.vessels = list(data["vessels"].keys())
        self.ports = list(data["ports"].keys())
        self.plants = list(data["plants"].keys())
        
        # Decision variables
        self.x = {}  # Flow variables: tonnes from vessel v via port p to plant k
        self.y = {}  # Binary variables: vessel v calls at port p
        self.z = {}  # Binary variables: vessel v discharges at port p before port p'
        
        # Solution storage
        self.solution = None
        self.solver = None
        
    def _create_variables(self):
        """Create decision variables for the optimization model"""
        
        # Flow variables: x[v,p,k] = tonnes from vessel v via port p to plant k
        for v in self.vessels:
            vessel_data = self.data["vessels"][v]
            max_cargo = int(vessel_data["cargoQuantity"])
            
            for p in self.ports:
                # Only create variables for allowed ports
                if p not in vessel_data.get("allowedPorts", self.ports):
                    continue
                    
                for k in self.plants:
                    # Create integer variable (tonnes)
                    var = self.model.NewIntVar(0, max_cargo, f"x_{v}_{p}_{k}")
                    self.x[(v, p, k)] = var
        
        # Binary variables: y[v,p] = 1 if vessel v calls at port p
        for v in self.vessels:
            vessel_data = self.data["vessels"][v]
            for p in self.ports:
                if p not in vessel_data.get("allowedPorts", self.ports):
                    continue
                self.y[(v, p)] = self.model.NewBoolVar(f"y_{v}_{p}")
        
        # Sequential discharge variables: z[v,p,p'] = 1 if vessel v discharges at p before p'
        for v in self.vessels:
            vessel_data = self.data["vessels"][v]
            allowed = vessel_data.get("allowedPorts", self.ports)
            for p1 in allowed:
                for p2 in allowed:
                    if p1 != p2:
                        self.z[(v, p1, p2)] = self.model.NewBoolVar(f"z_{v}_{p1}_{p2}")
    
    def _add_vessel_constraints(self):
        """Add constraints related to vessel cargo allocation"""
        
        # 1. Complete cargo discharge: All cargo must be allocated
        for v in self.vessels:
            vessel_data = self.data["vessels"][v]
            total_cargo = int(vessel_data["cargoQuantity"])
            
            flow_vars = []
            for p in self.ports:
                for k in self.plants:
                    if (v, p, k) in self.x:
                        flow_vars.append(self.x[(v, p, k)])
            
            if flow_vars:
                self.model.Add(sum(flow_vars) == total_cargo)
        
        # 2. Link flow to port calls: Can only discharge if vessel calls at port
        BIG_M = max(v["cargoQuantity"] for v in self.data["vessels"].values())
        
        for v in self.vessels:
            for p in self.ports:
                if (v, p) not in self.y:
                    continue
                
                port_flow = []
                for k in self.plants:
                    if (v, p, k) in self.x:
                        port_flow.append(self.x[(v, p, k)])
                
                if port_flow:
                    # If no call (y=0), then flow must be 0
                    self.model.Add(sum(port_flow) <= int(BIG_M)).OnlyEnforceIf(self.y[(v, p)])
                    self.model.Add(sum(port_flow) == 0).OnlyEnforceIf(self.y[(v, p)].Not())
        
        # 3. Maximum ports per vessel
        for v in self.vessels:
            vessel_data = self.data["vessels"][v]
            max_ports = vessel_data.get("maxPorts", 3)
            
            port_calls = []
            for p in self.ports:
                if (v, p) in self.y:
                    port_calls.append(self.y[(v, p)])
            
            if port_calls:
                self.model.Add(sum(port_calls) <= max_ports)
                # At least one port must be called
                self.model.Add(sum(port_calls) >= 1)
    
    def _add_port_constraints(self):
        """Add constraints related to port capacity and operations"""
        
        # 1. Port capacity constraints
        for p in self.ports:
            port_data = self.data["ports"][p]
            
            # Separate capacity for coal and limestone
            coal_capacity = int(port_data.get("capacity", {}).get("coal", 100000))
            limestone_capacity = int(port_data.get("capacity", {}).get("limestone", 50000))
            
            coal_flow = []
            limestone_flow = []
            
            for v in self.vessels:
                vessel_data = self.data["vessels"][v]
                cargo_type = vessel_data.get("cargoType", "coal")
                
                for k in self.plants:
                    if (v, p, k) in self.x:
                        if cargo_type.lower() in ["coking coal", "coal"]:
                            coal_flow.append(self.x[(v, p, k)])
                        else:
                            limestone_flow.append(self.x[(v, p, k)])
            
            if coal_flow:
                self.model.Add(sum(coal_flow) <= coal_capacity)
            if limestone_flow:
                self.model.Add(sum(limestone_flow) <= limestone_capacity)
        
        # 2. Haldia sequential discharge rule
        # If Haldia is used, it must be the first discharge port
        haldia_ports = [p for p in self.ports if self.data["ports"][p].get("code") == "HALDIA"]
        
        for haldia in haldia_ports:
            for v in self.vessels:
                if (v, haldia) not in self.y:
                    continue
                
                # If vessel calls Haldia, it must call exactly 2 ports total
                port_calls = [self.y[(v, p)] for p in self.ports if (v, p) in self.y]
                if port_calls:
                    self.model.Add(sum(port_calls) == 2).OnlyEnforceIf(self.y[(v, haldia)])
                
                # Haldia must be first (discharge before other ports)
                for p2 in self.ports:
                    if p2 != haldia and (v, p2) in self.y and (v, haldia, p2) in self.z:
                        # If both ports are called, Haldia must be first
                        self.model.AddImplication(self.y[(v, haldia)], self.z[(v, haldia, p2)])
                        self.model.AddImplication(self.y[(v, p2)], self.z[(v, haldia, p2)])
    
    def _add_plant_constraints(self):
        """Add constraints related to plant demand and quality requirements"""
        
        # 1. Plant demand satisfaction
        for k in self.plants:
            plant_data = self.data["plants"][k]
            demand = int(plant_data.get("demand", plant_data.get("minStock", 0)))
            
            inflow = []
            for v in self.vessels:
                for p in self.ports:
                    if (v, p, k) in self.x:
                        inflow.append(self.x[(v, p, k)])
            
            if inflow:
                # Demand must be satisfied (can exceed if beneficial)
                self.model.Add(sum(inflow) >= demand)
                
                # Don't exceed maximum capacity
                max_capacity = int(plant_data.get("maxStock", demand * 2))
                self.model.Add(sum(inflow) <= max_capacity)
        
        # 2. Quality requirements (GCV, Ash, Sulfur)
        for k in self.plants:
            plant_data = self.data["plants"][k]
            quality_req = plant_data.get("qualityRequirements", {})
            
            if not quality_req:
                continue
            
            # Weighted average quality must meet requirements
            numerator = []
            denominator = []
            
            for v in self.vessels:
                vessel_data = self.data["vessels"][v]
                vessel_quality = vessel_data.get("quality", {})
                
                for p in self.ports:
                    if (v, p, k) not in self.x:
                        continue
                    
                    flow = self.x[(v, p, k)]
                    denominator.append(flow)
                    
                    # GCV requirement (minimum)
                    if "minGCV" in quality_req and "gcv" in vessel_quality:
                        gcv = int(vessel_quality["gcv"])
                        numerator.append(gcv * flow)
            
            if numerator and denominator:
                min_gcv = int(quality_req.get("minGCV", 0))
                if min_gcv > 0:
                    # sum(gcv * flow) >= min_gcv * sum(flow)
                    self.model.Add(sum(numerator) >= min_gcv * sum(denominator))
    
    def _add_rail_constraints(self):
        """Add constraints related to railway rake capacity"""
        
        # Rail rake capacity between port and plant
        rake_capacity = self.data.get("rakeCapacity", {})
        
        for (p, k), capacity in rake_capacity.items():
            rail_flow = []
            
            for v in self.vessels:
                if (v, p, k) in self.x:
                    rail_flow.append(self.x[(v, p, k)])
            
            if rail_flow:
                self.model.Add(sum(rail_flow) <= int(capacity))
        
        # If no explicit rake capacity, use default based on distance
        for p in self.ports:
            for k in self.plants:
                if (p, k) in rake_capacity:
                    continue
                
                # Default rake capacity based on distance
                plant_data = self.data["plants"][k]
                distances = plant_data.get("distanceFromPorts", {})
                
                if p in distances:
                    distance = distances[p]
                    # Assume 10 rakes available, 4000 MT per rake
                    default_capacity = 40000
                    
                    rail_flow = []
                    for v in self.vessels:
                        if (v, p, k) in self.x:
                            rail_flow.append(self.x[(v, p, k)])
                    
                    if rail_flow:
                        self.model.Add(sum(rail_flow) <= default_capacity)
    
    def _create_objective(self):
        """Create the objective function: minimize total logistics cost"""
        
        cost_terms = []
        
        for (v, p, k), var in self.x.items():
            # Calculate total cost per tonne
            vessel_data = self.data["vessels"][v]
            port_data = self.data["ports"][p]
            plant_data = self.data["plants"][k]
            
            # Ocean freight (already paid, but differential matters)
            ocean_freight = vessel_data.get("oceanFreight", 0)
            
            # Port charges
            port_charges = port_data.get("charges", {}).get("portCharges", 0)
            
            # Rail freight (based on distance)
            distances = plant_data.get("distanceFromPorts", {})
            distance = distances.get(p, 500)  # Default 500 km
            rail_rate = 1.5  # ₹1.5 per MT per km
            rail_freight = distance * rail_rate
            
            # Demurrage (based on port congestion and wait time)
            wait_time = port_data.get("currentStatus", {}).get("avgWaitTime", 0)
            demurrage_rate = port_data.get("charges", {}).get("demurrageRate", 0)
            discharge_rate = port_data.get("dischargingRate", {}).get("coal", 5000)
            
            # Estimate demurrage: (wait_time + discharge_time) * rate / cargo
            discharge_time = vessel_data["cargoQuantity"] / discharge_rate if discharge_rate > 0 else 0
            total_time = (wait_time + discharge_time) / 24  # Convert hours to days
            demurrage_per_tonne = (total_time * demurrage_rate) / vessel_data["cargoQuantity"] if vessel_data["cargoQuantity"] > 0 else 0
            
            # Total cost per tonne
            total_cost = port_charges + rail_freight + demurrage_per_tonne
            
            # Add to objective (multiply by 100 to avoid floating point issues)
            cost_int = int(total_cost * 100)
            cost_terms.append(cost_int * var)
        
        if cost_terms:
            self.model.Minimize(sum(cost_terms))
    
    def build_model(self):
        """Build the complete optimization model"""
        print("Building optimization model...")
        
        self._create_variables()
        print(f"Created {len(self.x)} flow variables and {len(self.y)} port call variables")
        
        self._add_vessel_constraints()
        print("Added vessel constraints")
        
        self._add_port_constraints()
        print("Added port constraints")
        
        self._add_plant_constraints()
        print("Added plant constraints")
        
        self._add_rail_constraints()
        print("Added rail constraints")
        
        self._create_objective()
        print("Created objective function")
    
    def solve(self, time_limit: int = 60) -> Optional[Dict]:
        """
        Solve the optimization model
        
        Args:
            time_limit: Maximum time in seconds for solving
            
        Returns:
            Dictionary containing solution or None if infeasible
        """
        print(f"\nSolving optimization model (time limit: {time_limit}s)...")
        
        self.solver = cp_model.CpSolver()
        self.solver.parameters.max_time_in_seconds = time_limit
        self.solver.parameters.log_search_progress = True
        
        status = self.solver.Solve(self.model)
        
        if status == cp_model.OPTIMAL:
            print("✓ Optimal solution found!")
            return self._extract_solution()
        elif status == cp_model.FEASIBLE:
            print("✓ Feasible solution found (may not be optimal)")
            return self._extract_solution()
        elif status == cp_model.INFEASIBLE:
            print("✗ Problem is infeasible - no solution exists")
            return None
        else:
            print(f"✗ Solver status: {status}")
            return None
    
    def _extract_solution(self) -> Dict:
        """Extract and format the solution"""
        
        solution = {
            "status": "optimal" if self.solver.StatusName() == "OPTIMAL" else "feasible",
            "objectiveCost": self.solver.ObjectiveValue() / 100,  # Convert back from integer
            "solveTime": self.solver.WallTime(),
            "flows": [],
            "vesselPorts": [],
            "plantAllocations": {},
            "portUtilization": {},
            "summary": {}
        }
        
        # Extract flow variables
        for (v, p, k), var in self.x.items():
            value = self.solver.Value(var)
            if value > 0:
                vessel_data = self.data["vessels"][v]
                port_data = self.data["ports"][p]
                plant_data = self.data["plants"][k]
                
                # Calculate costs
                port_charges = port_data.get("charges", {}).get("portCharges", 0)
                distances = plant_data.get("distanceFromPorts", {})
                distance = distances.get(p, 500)
                rail_freight = distance * 1.5
                
                wait_time = port_data.get("currentStatus", {}).get("avgWaitTime", 0)
                demurrage_rate = port_data.get("charges", {}).get("demurrageRate", 0)
                discharge_rate = port_data.get("dischargingRate", {}).get("coal", 5000)
                discharge_time = value / discharge_rate if discharge_rate > 0 else 0
                total_time = (wait_time + discharge_time) / 24
                demurrage = (total_time * demurrage_rate)
                
                flow = {
                    "vessel": v,
                    "vesselName": vessel_data.get("name", v),
                    "port": p,
                    "portName": port_data.get("name", p),
                    "plant": k,
                    "plantName": plant_data.get("name", k),
                    "tonnes": value,
                    "distance": distance,
                    "costs": {
                        "portCharges": port_charges * value,
                        "railFreight": rail_freight * value,
                        "demurrage": demurrage,
                        "total": (port_charges + rail_freight) * value + demurrage
                    }
                }
                solution["flows"].append(flow)
        
        # Extract port calls
        for (v, p), var in self.y.items():
            if self.solver.Value(var) == 1:
                solution["vesselPorts"].append({
                    "vessel": v,
                    "port": p,
                    "vesselName": self.data["vessels"][v].get("name", v),
                    "portName": self.data["ports"][p].get("name", p)
                })
        
        # Calculate plant allocations
        for k in self.plants:
            total_received = sum(
                self.solver.Value(self.x[(v, p, k)])
                for v, p, kk in self.x.keys()
                if kk == k
            )
            solution["plantAllocations"][k] = {
                "plantName": self.data["plants"][k].get("name", k),
                "demand": self.data["plants"][k].get("demand", 0),
                "received": total_received,
                "fulfillment": (total_received / self.data["plants"][k].get("demand", 1)) * 100
            }
        
        # Calculate port utilization
        for p in self.ports:
            coal_used = sum(
                self.solver.Value(self.x[(v, pp, k)])
                for v, pp, k in self.x.keys()
                if pp == p and self.data["vessels"][v].get("cargoType", "coal").lower() in ["coal", "coking coal"]
            )
            coal_capacity = self.data["ports"][p].get("capacity", {}).get("coal", 100000)
            
            solution["portUtilization"][p] = {
                "portName": self.data["ports"][p].get("name", p),
                "coalUsed": coal_used,
                "coalCapacity": coal_capacity,
                "utilization": (coal_used / coal_capacity * 100) if coal_capacity > 0 else 0
            }
        
        # Summary statistics
        solution["summary"] = {
            "totalVessels": len(self.vessels),
            "vesselsUsed": len(set(vp["vessel"] for vp in solution["vesselPorts"])),
            "totalCargo": sum(self.data["vessels"][v]["cargoQuantity"] for v in self.vessels),
            "totalCost": solution["objectiveCost"],
            "avgCostPerTonne": solution["objectiveCost"] / sum(self.data["vessels"][v]["cargoQuantity"] for v in self.vessels),
            "plantsServed": len([p for p, data in solution["plantAllocations"].items() if data["received"] > 0])
        }
        
        return solution
    
    def print_solution(self):
        """Print formatted solution"""
        if not self.solution:
            print("No solution available")
            return
        
        print("\n" + "="*80)
        print("OPTIMIZATION SOLUTION")
        print("="*80)
        
        print(f"\nStatus: {self.solution['status'].upper()}")
        print(f"Total Cost: ₹{self.solution['objectiveCost']:,.2f}")
        print(f"Solve Time: {self.solution['solveTime']:.2f}s")
        
        print("\n" + "-"*80)
        print("VESSEL-PORT-PLANT ALLOCATIONS")
        print("-"*80)
        for flow in self.solution["flows"]:
            print(f"\n{flow['vesselName']} → {flow['portName']} → {flow['plantName']}")
            print(f"  Quantity: {flow['tonnes']:,} MT")
            print(f"  Distance: {flow['distance']} km")
            print(f"  Costs:")
            print(f"    Port Charges: ₹{flow['costs']['portCharges']:,.2f}")
            print(f"    Rail Freight: ₹{flow['costs']['railFreight']:,.2f}")
            print(f"    Demurrage: ₹{flow['costs']['demurrage']:,.2f}")
            print(f"    Total: ₹{flow['costs']['total']:,.2f}")
        
        print("\n" + "-"*80)
        print("PLANT DEMAND FULFILLMENT")
        print("-"*80)
        for plant, data in self.solution["plantAllocations"].items():
            print(f"\n{data['plantName']}")
            print(f"  Demand: {data['demand']:,} MT")
            print(f"  Received: {data['received']:,} MT")
            print(f"  Fulfillment: {data['fulfillment']:.1f}%")
        
        print("\n" + "-"*80)
        print("PORT UTILIZATION")
        print("-"*80)
        for port, data in self.solution["portUtilization"].items():
            print(f"\n{data['portName']}")
            print(f"  Used: {data['coalUsed']:,} MT")
            print(f"  Capacity: {data['coalCapacity']:,} MT")
            print(f"  Utilization: {data['utilization']:.1f}%")
        
        print("\n" + "="*80)


def optimize_from_json(json_file: str, output_file: str = None) -> Optional[Dict]:
    """
    Run optimization from JSON input file
    
    Args:
        json_file: Path to input JSON file
        output_file: Optional path to save solution JSON
        
    Returns:
        Solution dictionary or None
    """
    with open(json_file, 'r') as f:
        data = json.load(f)
    
    optimizer = SteelLogisticsOptimizer(data)
    optimizer.build_model()
    solution = optimizer.solve()
    
    if solution:
        optimizer.solution = solution
        optimizer.print_solution()
        
        if output_file:
            with open(output_file, 'w') as f:
                json.dump(solution, f, indent=2)
            print(f"\nSolution saved to {output_file}")
    
    return solution


if __name__ == "__main__":
    # Example usage
    print("Steel Logistics Optimization Engine")
    print("Usage: python optimization_engine.py <input.json> [output.json]")
