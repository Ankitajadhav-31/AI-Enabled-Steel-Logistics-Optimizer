#!/usr/bin/env python3
"""
Decision-Quality Optimizer for Steel Logistics
Accepts canonical JSON input and returns normalized cost breakdown
"""

import json
import sys
import argparse
import math
from typing import Dict, List, Any, Tuple
from datetime import datetime, timedelta

VERSION = "2.0.0"


class OptimizerEngine:
    """Main optimizer engine with constraint enforcement"""
    
    def __init__(self, input_data: Dict[str, Any]):
        self.plan_snapshot = input_data.get('planSnapshot', {})
        self.constraints = input_data.get('constraints', {})
        self.cost_params = input_data.get('costParameters', {})
        self.dynamic_inputs = input_data.get('dynamicInputs', {})
        self.mode = input_data.get('mode', 'fast')
        self.request_meta = input_data.get('requestMeta', {})
        
        self.feasibility_reasons = []
        self.explanations = []
        
    def optimize(self) -> Dict[str, Any]:
        """Main optimization entry point"""
        
        # Phase 1: Hard constraint validation
        if not self._validate_hard_constraints():
            return self._build_infeasible_response()
        
        # Phase 2: Cost computation
        if self.mode == 'fast':
            result = self._fast_optimization()
        else:
            result = self._full_optimization()
        
        return result
    
    def _validate_hard_constraints(self) -> bool:
        """Validate hard constraints - return False if infeasible"""
        
        # 1. Sequential discharge constraint (Haldia must be second)
        if self.constraints.get('haldiaSequenceRequired', False):
            if not self._check_haldia_sequence():
                self.feasibility_reasons.append({
                    'type': 'SEQUENCE_VIOLATION',
                    'message': 'Haldia port must be visited second in vessel call sequence',
                    'offendingItem': 'HALDIA',
                    'remediation': 'Reorder vessel calls to place Haldia as second port'
                })
                return False
        
        # 2. Max port calls per vessel
        max_calls = self.constraints.get('maxPortCallsPerVessel', 5)
        for vessel_call in self.plan_snapshot.get('vesselCalls', []):
            calls = vessel_call.get('calls', [])
            if len(calls) > max_calls:
                self.feasibility_reasons.append({
                    'type': 'MAX_CALLS_EXCEEDED',
                    'message': f'Vessel {vessel_call["vesselId"]} has {len(calls)} calls, max allowed is {max_calls}',
                    'offendingItem': vessel_call['vesselId'],
                    'remediation': f'Reduce port calls to {max_calls} or less'
                })
                return False
        
        # 3. Plant quality constraints
        if not self._check_plant_quality_constraints():
            return False
        
        # 4. Rake availability (soft constraint unless strictRake=true)
        if self.constraints.get('strictRake', False):
            if not self._check_rake_availability():
                return False
        
        return True
    
    def _check_haldia_sequence(self) -> bool:
        """Check if Haldia is second in any vessel that visits it"""
        for vessel_call in self.plan_snapshot.get('vesselCalls', []):
            calls = vessel_call.get('calls', [])
            for call in calls:
                if call['portCode'] == 'HALDIA':
                    if call.get('callOrder', 1) != 2:
                        return False
        return True
    
    def _check_plant_quality_constraints(self) -> bool:
        """Validate plant quality requirements can be met"""
        plant_reqs = self.constraints.get('plantQualityRequirements', {})
        
        for plant_id, requirements in plant_reqs.items():
            # Simplified check - in production, check against actual stock qualities
            for quality_key, min_value in requirements.items():
                # Placeholder: assume we can meet requirements
                # In full implementation, check against port stock qualities
                pass
        
        return True
    
    def _check_rake_availability(self) -> bool:
        """Check if rake capacity is sufficient"""
        rake_avail = self.dynamic_inputs.get('rakeAvailability', {})
        rake_reqs = self.plan_snapshot.get('rakeRequirements', [])
        
        for req in rake_reqs:
            port_code = req['portCode']
            required = req['requiredRakes']
            
            port_avail = rake_avail.get(port_code, {})
            available = port_avail.get('availableRakes', 0)
            
            if required > available:
                self.feasibility_reasons.append({
                    'type': 'RAKE_SHORTAGE',
                    'message': f'Port {port_code} requires {required} rakes but only {available} available',
                    'offendingItem': port_code,
                    'remediation': f'Reduce discharge at {port_code} or arrange additional rakes'
                })
                return False
        
        return True
    
    def _fast_optimization(self) -> Dict[str, Any]:
        """Fast mode - simplified cost estimation"""
        
        total_cost = 0
        components = {
            'oceanFreightInr': 0,
            'portHandlingInr': 0,
            'railwayFreightInr': 0,
            'demurrageInr': 0,
            'storageInr': 0,
            'detentionInr': 0,
            'qualityPenaltyInr': 0,
            'otherInr': 0
        }
        per_vessel = []
        
        for vessel_call in self.plan_snapshot.get('vesselCalls', []):
            vessel_costs = self._compute_vessel_costs_fast(vessel_call)
            per_vessel.append(vessel_costs)
            
            # Aggregate
            for key in components:
                components[key] += vessel_costs['components'].get(key, 0)
        
        total_cost = sum(components.values())
        
        return {
            'status': 'OK',
            'totalCostInr': round(total_cost, 2),
            'components': components,
            'perVessel': per_vessel,
            'explanations': self.explanations,
            'feasibilityReasons': [],
            'mode': 'fast',
            'optimizerVersion': VERSION
        }
    
    def _full_optimization(self) -> Dict[str, Any]:
        """Full mode - detailed optimization with all constraints"""
        
        total_cost = 0
        components = {
            'oceanFreightInr': 0,
            'portHandlingInr': 0,
            'railwayFreightInr': 0,
            'demurrageInr': 0,
            'storageInr': 0,
            'detentionInr': 0,
            'qualityPenaltyInr': 0,
            'otherInr': 0
        }
        per_vessel = []
        
        for vessel_call in self.plan_snapshot.get('vesselCalls', []):
            vessel_costs = self._compute_vessel_costs_full(vessel_call)
            per_vessel.append(vessel_costs)
            
            # Aggregate
            for key in components:
                components[key] += vessel_costs['components'].get(key, 0)
        
        # Add rake shortage penalties if soft constraint
        if not self.constraints.get('strictRake', False):
            rake_penalty = self._compute_rake_shortage_penalty()
            components['otherInr'] += rake_penalty
            if rake_penalty > 0:
                self.explanations.append(f'Rake shortage penalty: ₹{rake_penalty:,.0f}')
        
        total_cost = sum(components.values())
        
        return {
            'status': 'OK',
            'totalCostInr': round(total_cost, 2),
            'components': components,
            'perVessel': per_vessel,
            'explanations': self.explanations,
            'feasibilityReasons': [],
            'mode': 'full',
            'optimizerVersion': VERSION
        }
    
    def _compute_vessel_costs_fast(self, vessel_call: Dict) -> Dict:
        """Fast cost computation for a vessel"""
        
        vessel_id = vessel_call['vesselId']
        calls = vessel_call.get('calls', [])
        
        components = {
            'oceanFreightInr': 0,
            'portHandlingInr': 0,
            'railwayFreightInr': 0,
            'demurrageInr': 0,
            'storageInr': 0,
            'detentionInr': 0,
            'qualityPenaltyInr': 0,
            'otherInr': 0
        }
        
        for call in calls:
            port_code = call['portCode']
            tons = call['dischargeTons']
            
            # Ocean freight (simplified)
            ocean_freight_usd = tons * 25  # $25/ton baseline
            components['oceanFreightInr'] += ocean_freight_usd * self.cost_params.get('exchangeRateUsdToInr', 83.5)
            
            # Port handling
            components['portHandlingInr'] += tons * 50  # ₹50/ton baseline
            
            # Railway freight (simplified)
            components['railwayFreightInr'] += tons * 200  # ₹200/ton baseline
            
            # Demurrage (simplified - use historical mean)
            preberthing_hours = self._get_preberthing_estimate(port_code)
            discharge_days = tons / 20000  # 20k tons/day baseline
            total_days = (preberthing_hours / 24) + discharge_days
            demurrage_usd = total_days * self.cost_params.get('demurrageRatePerDayUsd', 18000)
            components['demurrageInr'] += demurrage_usd * self.cost_params.get('exchangeRateUsdToInr', 83.5)
        
        total = sum(components.values())
        
        return {
            'vesselId': vessel_id,
            'totalInr': round(total, 2),
            'components': components
        }
    
    def _compute_vessel_costs_full(self, vessel_call: Dict) -> Dict:
        """Full cost computation with all details"""
        
        vessel_id = vessel_call['vesselId']
        calls = vessel_call.get('calls', [])
        
        components = {
            'oceanFreightInr': 0,
            'portHandlingInr': 0,
            'railwayFreightInr': 0,
            'demurrageInr': 0,
            'storageInr': 0,
            'detentionInr': 0,
            'qualityPenaltyInr': 0,
            'otherInr': 0
        }
        
        prev_port = None
        
        for call in calls:
            port_code = call['portCode']
            tons = call['dischargeTons']
            
            # Ocean freight with distance calculation
            if prev_port:
                distance_nm = self._get_distance(prev_port, port_code)
                extra_steaming_cost = distance_nm * self.cost_params.get('extraSteamingCostPerNmUsd', 0.85)
                components['oceanFreightInr'] += extra_steaming_cost * self.cost_params.get('exchangeRateUsdToInr', 83.5)
            
            base_freight_usd = tons * 28  # $28/ton with full calculation
            components['oceanFreightInr'] += base_freight_usd * self.cost_params.get('exchangeRateUsdToInr', 83.5)
            
            # Port handling with actual rates
            port_rate = self._get_port_stevedoring_rate(port_code)
            components['portHandlingInr'] += tons * port_rate
            
            # Railway freight
            components['railwayFreightInr'] += tons * 220  # ₹220/ton with full calc
            
            # Demurrage with AI predictions
            predicted_wait = self._get_ai_predicted_wait(vessel_id, port_code)
            unloading_rate = self._get_port_unloading_rate(port_code)
            discharge_days = tons / unloading_rate
            total_days = (predicted_wait / 24) + discharge_days
            
            demurrage_usd = total_days * self.cost_params.get('demurrageRatePerDayUsd', 18000)
            components['demurrageInr'] += demurrage_usd * self.cost_params.get('exchangeRateUsdToInr', 83.5)
            
            self.explanations.append(
                f'{vessel_id} at {port_code}: {predicted_wait:.1f}h wait + {discharge_days:.1f}d discharge = ₹{demurrage_usd * 83.5:,.0f} demurrage'
            )
            
            # Storage costs
            free_days = self._get_port_free_storage_days(port_code)
            storage_days = max(0, discharge_days - free_days)
            storage_cost = storage_days * tons * self.cost_params.get('storageRatePerTonPerDayInr', 25)
            components['storageInr'] += storage_cost
            
            prev_port = port_code
        
        total = sum(components.values())
        
        return {
            'vesselId': vessel_id,
            'totalInr': round(total, 2),
            'components': components
        }
    
    def _get_preberthing_estimate(self, port_code: str) -> float:
        """Get preberthing wait estimate (hours)"""
        historical = self.dynamic_inputs.get('historicalPreBerthingStats', {})
        port_stats = historical.get(port_code, {'meanHours': 18})
        return port_stats.get('meanHours', 18)
    
    def _get_ai_predicted_wait(self, vessel_id: str, port_code: str) -> float:
        """Get AI-predicted preberthing wait (hours)"""
        predictions = self.dynamic_inputs.get('aiDelayPredictions', {})
        key = f'{vessel_id}_{port_code}'
        
        if key in predictions:
            return predictions[key].get('predictedPreBerthingHoursMean', 18)
        
        # Fallback to historical
        return self._get_preberthing_estimate(port_code)
    
    def _get_distance(self, port1: str, port2: str) -> float:
        """Get distance between ports in nautical miles"""
        # Simplified distance matrix
        distances = {
            ('PARADIP', 'HALDIA'): 420,
            ('HALDIA', 'PARADIP'): 420,
            ('PARADIP', 'VIZAG'): 280,
            ('VIZAG', 'PARADIP'): 280,
            ('VIZAG', 'GANGAVARAM'): 45,
            ('GANGAVARAM', 'VIZAG'): 45
        }
        return distances.get((port1, port2), 300)
    
    def _get_port_stevedoring_rate(self, port_code: str) -> float:
        """Get port stevedoring rate per ton"""
        rates = {
            'PARADIP': 45,
            'VIZAG': 48,
            'GANGAVARAM': 50,
            'HALDIA': 60,
            'KOLKATA': 70,
            'GOPALPUR': 44
        }
        return rates.get(port_code, 50)
    
    def _get_port_unloading_rate(self, port_code: str) -> float:
        """Get port unloading rate (tons/day)"""
        rates = {
            'PARADIP': 28000,
            'VIZAG': 24000,
            'GANGAVARAM': 22000,
            'HALDIA': 15000,
            'KOLKATA': 9000,
            'GOPALPUR': 18000
        }
        return rates.get(port_code, 20000)
    
    def _get_port_free_storage_days(self, port_code: str) -> int:
        """Get free storage days at port"""
        days = {
            'PARADIP': 7,
            'VIZAG': 5,
            'GANGAVARAM': 3,
            'HALDIA': 5,
            'KOLKATA': 4,
            'GOPALPUR': 6
        }
        return days.get(port_code, 5)
    
    def _compute_rake_shortage_penalty(self) -> float:
        """Compute penalty for rake shortages (soft constraint)"""
        rake_avail = self.dynamic_inputs.get('rakeAvailability', {})
        rake_reqs = self.plan_snapshot.get('rakeRequirements', [])
        
        total_penalty = 0
        
        for req in rake_reqs:
            port_code = req['portCode']
            required = req['requiredRakes']
            
            port_avail = rake_avail.get(port_code, {})
            available = port_avail.get('availableRakes', 0)
            
            if required > available:
                shortage = required - available
                # Very high penalty: ₹500,000 per rake short
                penalty = shortage * 500000
                total_penalty += penalty
                self.explanations.append(f'Rake shortage at {port_code}: {shortage} rakes × ₹500,000 = ₹{penalty:,.0f}')
        
        return total_penalty
    
    def _build_infeasible_response(self) -> Dict[str, Any]:
        """Build response for infeasible plan"""
        return {
            'status': 'INFEASIBLE',
            'totalCostInr': 0,
            'components': {},
            'perVessel': [],
            'explanations': [],
            'feasibilityReasons': self.feasibility_reasons,
            'mode': self.mode,
            'optimizerVersion': VERSION
        }
    
    def suggest_alternatives(self) -> List[Dict[str, Any]]:
        """Suggest alternative plans (WAIT, DIVERT, TRANSHIP)"""
        alternatives = []
        
        # Suggestion 1: WAIT 12 hours
        alternatives.append({
            'type': 'WAIT',
            'description': 'Wait 12 hours before berthing',
            'estimatedCostDeltaInr': -50000,
            'confidence': 0.7
        })
        
        # Suggestion 2: WAIT 24 hours
        alternatives.append({
            'type': 'WAIT',
            'description': 'Wait 24 hours before berthing',
            'estimatedCostDeltaInr': -120000,
            'confidence': 0.8
        })
        
        # Suggestion 3: Divert to alternate port
        alternatives.append({
            'type': 'DIVERT',
            'description': 'Divert from VIZAG to GANGAVARAM',
            'estimatedCostDeltaInr': 80000,
            'confidence': 0.6,
            'alternatePort': 'GANGAVARAM'
        })
        
        return alternatives


def main():
    """CLI entry point"""
    parser = argparse.ArgumentParser(description='Steel Logistics Optimizer')
    parser.add_argument('--input', required=True, help='Input JSON file path')
    parser.add_argument('--output', required=True, help='Output JSON file path')
    parser.add_argument('--suggest', action='store_true', help='Generate alternatives')
    
    args = parser.parse_args()
    
    try:
        # Read input
        with open(args.input, 'r') as f:
            input_data = json.load(f)
        
        # Run optimizer
        engine = OptimizerEngine(input_data)
        
        if args.suggest:
            result = {
                'status': 'OK',
                'alternatives': engine.suggest_alternatives()
            }
        else:
            result = engine.optimize()
        
        # Write output
        with open(args.output, 'w') as f:
            json.dump(result, f, indent=2)
        
        # Exit with appropriate code
        if result.get('status') == 'INFEASIBLE':
            sys.exit(2)
        elif result.get('status') == 'ERROR':
            sys.exit(1)
        else:
            sys.exit(0)
            
    except Exception as e:
        error_result = {
            'status': 'ERROR',
            'error': str(e),
            'optimizerVersion': VERSION
        }
        
        with open(args.output, 'w') as f:
            json.dump(error_result, f, indent=2)
        
        sys.exit(1)


if __name__ == '__main__':
    main()
