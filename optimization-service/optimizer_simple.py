"""
Simplified Steel Logistics Optimizer - Minimal Constraints
Uses Google OR-Tools CP-SAT Solver
"""

from ortools.sat.python import cp_model
from typing import Dict, Optional
import logging

logger = logging.getLogger(__name__)


class SimplifiedOptimizer:
    """Simplified optimization model with minimal constraints"""
    
    def __init__(self, data: Dict):
        self.data = data
        self.model = cp_model.CpModel()
        self.vessels = list(data["vessels"].keys())
        self.ports = list(data["ports"].keys())
        self.plants = list(data["plants"].keys())
        
        self.x = {}
        self.y = {}
        
        logger.info(f"Initializing: {len(self.vessels)} vessels, {len(self.ports)} ports, {len(self.plants)} plants")
    
    def _create_variables(self):
        """Create decision variables"""
        for v in self.vessels:
            vessel_data = self.data["vessels"][v]
            max_cargo = int(vessel_data.get("cargoQuantity", 50000))
            allowed_ports = vessel_data.get("allowedPorts", self.ports)
            
            for p in self.ports:
                if p not in allowed_ports:
                    continue
                    
                for k in self.plants:
                    var = self.model.NewIntVar(0, max_cargo, f"flow_{v}_{p}_{k}")
                    self.x[(v, p, k)] = var
        
        for v in self.vessels:
            vessel_data = self.data["vessels"][v]
            allowed_ports = vessel_data.get("allowedPorts", self.ports)
            
            for p in self.ports:
                if p not in allowed_ports:
                    continue
                self.y[(v, p)] = self.model.NewBoolVar(f"port_{v}_{p}")
        
        logger.info(f"Created {len(self.x)} flow vars, {len(self.y)} port vars")
    
    def _add_constraints(self):
        """Add minimal constraints"""
        # Vessel must discharge 80-100% of cargo
        for v in self.vessels:
            vessel_data = self.data["vessels"][v]
            cargo = int(vessel_data.get("cargoQuantity", 50000))
            
            flows = [self.x[(v, p, k)] for p in self.ports for k in self.plants if (v, p, k) in self.x]
            
            if flows:
                self.model.Add(sum(flows) >= int(cargo * 0.8))
                self.model.Add(sum(flows) <= cargo)
        
        # Link flow to port calls
        for v in self.vessels:
            for p in self.ports:
                if (v, p) not in self.y:
                    continue
                
                port_flow = [self.x[(v, p, k)] for k in self.plants if (v, p, k) in self.x]
                
                if port_flow:
                    self.model.Add(sum(port_flow) <= 100000).OnlyEnforceIf(self.y[(v, p)])
                    self.model.Add(sum(port_flow) == 0).OnlyEnforceIf(self.y[(v, p)].Not())
        
        # Max 3 ports per vessel
        for v in self.vessels:
            port_calls = [self.y[(v, p)] for p in self.ports if (v, p) in self.y]
            if port_calls:
                self.model.Add(sum(port_calls) <= 3)
                self.model.Add(sum(port_calls) >= 1)
        
        logger.info("Constraints added")
    
    def _create_objective(self):
        """Simple objective"""
        cost_terms = []
        
        for (v, p, k), var in self.x.items():
            plant_data = self.data["plants"][k]
            distances = plant_data.get("distanceFromPorts", {})
            distance = distances.get(p, 500)
            cost_terms.append(int(distance * 2) * var)
        
        for (v, p), var in self.y.items():
            cost_terms.append(50000 * var)
        
        if cost_terms:
            self.model.Minimize(sum(cost_terms))
    
    def build_model(self):
        """Build model"""
        logger.info("Building simplified model...")
        
        total_cargo = sum(int(v.get("cargoQuantity", 0)) for v in self.data["vessels"].values())
        total_demand = sum(int(p.get("demand", p.get("minStock", 0))) for p in self.data["plants"].values())
        
        logger.info(f"Cargo: {total_cargo:,} MT, Demand: {total_demand:,} MT")
        
        if total_demand == 0:
            raise ValueError("Plant demands are 0!")
        
        self._create_variables()
        self._add_constraints()
        self._create_objective()
        
        logger.info("Model built!")
    
    def solve(self, time_limit: int = 60):
        """Solve"""
        logger.info(f"Solving (limit: {time_limit}s)...")
        
        solver = cp_model.CpSolver()
        solver.parameters.max_time_in_seconds = time_limit
        
        status = solver.Solve(self.model)
        
        if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            logger.info(f"Solution found: {solver.StatusName()}")
            return self._extract_solution(solver)
        else:
            logger.error(f"No solution: {solver.StatusName()}")
            return None
    
    def _extract_solution(self, solver):
        """Extract solution"""
        solution = {
            "status": solver.StatusName().lower(),
            "objectiveCost": solver.ObjectiveValue(),
            "solveTime": solver.WallTime(),
            "flows": [],
            "vesselPorts": [],
            "plantAllocations": {},
            "summary": {}
        }
        
        for (v, p, k), var in self.x.items():
            value = solver.Value(var)
            if value > 0:
                solution["flows"].append({
                    "vessel": v,
                    "vesselName": self.data["vessels"][v].get("name", v),
                    "port": p,
                    "portName": self.data["ports"][p].get("name", p),
                    "plant": k,
                    "plantName": self.data["plants"][k].get("name", k),
                    "tonnes": value,
                    "distance": self.data["plants"][k].get("distanceFromPorts", {}).get(p, 500),
                    "costs": {"total": value * 1000}
                })
        
        for (v, p), var in self.y.items():
            if solver.Value(var) == 1:
                solution["vesselPorts"].append({"vessel": v, "port": p})
        
        for k in self.plants:
            total = sum(solver.Value(self.x[(v, p, k)]) for v, p, kk in self.x.keys() if kk == k)
            demand = self.data["plants"][k].get("demand", self.data["plants"][k].get("minStock", 0))
            solution["plantAllocations"][k] = {
                "plantName": self.data["plants"][k].get("name", k),
                "demand": demand,
                "received": total,
                "fulfillment": (total / demand * 100) if demand > 0 else 0
            }
        
        solution["summary"] = {
            "totalVessels": len(self.vessels),
            "vesselsUsed": len(set(vp["vessel"] for vp in solution["vesselPorts"])),
            "totalCargo": sum(int(self.data["vessels"][v].get("cargoQuantity", 0)) for v in self.vessels),
            "totalCost": solution["objectiveCost"]
        }
        
        return solution
