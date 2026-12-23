"""
Steel Logistics Optimization Microservice
Flask REST API for optimization engine with AI prediction integration
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import logging
from datetime import datetime
import traceback
import requests

from optimizer import SteelLogisticsOptimizer
from optimizer_simple import SimplifiedOptimizer

# AI Prediction Service URL
AI_SERVICE_URL = "http://localhost:5000/api/ai"

# Initialize Flask app
app = Flask(__name__)
CORS(app)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'service': 'Steel Logistics Optimization Service',
        'timestamp': datetime.utcnow().isoformat(),
        'version': '1.0.0'
    })


@app.route('/api/optimize', methods=['POST'])
def optimize():
    """
    Run optimization
    
    Request body:
    {
        "vessels": {...},
        "ports": {...},
        "plants": {...},
        "rakeCapacity": {...},
        "options": {
            "timeLimit": 60,
            "requireOptimal": false
        }
    }
    """
    try:
        # Get request data
        data = request.get_json()
        
        logger.info("=== OPTIMIZATION REQUEST RECEIVED ===")
        
        if not data:
            return jsonify({
                'success': False,
                'error': 'No data provided'
            }), 400
        
        # Validate required fields
        required_fields = ['vessels', 'ports', 'plants']
        missing_fields = [f for f in required_fields if f not in data]
        
        if missing_fields:
            return jsonify({
                'success': False,
                'error': f'Missing required fields: {", ".join(missing_fields)}'
            }), 400
        
        logger.info(f"Optimization requested with {len(data['vessels'])} vessels, "
                   f"{len(data['ports'])} ports, {len(data['plants'])} plants")
        
        # Log summary of data
        total_cargo = sum(v.get('cargoQuantity', 0) for v in data['vessels'].values())
        total_demand = sum(p.get('demand', 0) for p in data['plants'].values())
        logger.info(f"Total cargo: {total_cargo}, Total demand: {total_demand}")
        
        # Check if problem is feasible
        if total_demand > total_cargo * 1.2:
            logger.warning(f"Demand ({total_demand}) significantly exceeds cargo ({total_cargo})")
        
        # Log vessel details
        for v_id, vessel in data['vessels'].items():
            logger.info(f"Vessel {vessel.get('name', v_id)}: {vessel.get('cargoQuantity', 0)} MT, "
                       f"allowed ports: {len(vessel.get('allowedPorts', []))}")
        
        # Get options
        options = data.get('options', {})
        time_limit = options.get('timeLimit', 60)
        
        # Create SIMPLIFIED optimizer (use this for now)
        optimizer = SimplifiedOptimizer(data)
        
        # Build and solve model
        optimizer.build_model()
        solution = optimizer.solve(time_limit=time_limit)
        
        if solution:
            logger.info(f"Optimization completed: {solution['status']}, "
                       f"cost: ₹{solution['objectiveCost']:,.2f}")
            
            return jsonify({
                'success': True,
                'data': solution,
                'timestamp': datetime.utcnow().isoformat()
            })
        else:
            logger.warning("Optimization failed: No feasible solution")
            return jsonify({
                'success': False,
                'error': 'No feasible solution found',
                'message': 'The problem constraints cannot be satisfied. '
                          'Please check demand, capacity, and quality requirements.'
            }), 422
        
    except Exception as e:
        logger.error(f"Optimization error: {str(e)}")
        logger.error(traceback.format_exc())
        
        return jsonify({
            'success': False,
            'error': str(e),
            'traceback': traceback.format_exc() if app.debug else None
        }), 500


@app.route('/api/what-if', methods=['POST'])
def what_if_analysis():
    """
    Run what-if analysis with multiple scenarios
    
    Request body:
    {
        "scenarios": [
            {
                "name": "Base Case",
                "data": {...}
            },
            {
                "name": "High Demand",
                "data": {...}
            }
        ]
    }
    """
    try:
        data = request.get_json()
        scenarios = data.get('scenarios', [])
        
        if not scenarios:
            return jsonify({
                'success': False,
                'error': 'No scenarios provided'
            }), 400
        
        logger.info(f"What-if analysis requested with {len(scenarios)} scenarios")
        
        results = []
        baseline = None
        
        for i, scenario in enumerate(scenarios):
            scenario_name = scenario.get('name', f'Scenario {i+1}')
            scenario_data = scenario.get('data')
            
            if not scenario_data:
                continue
            
            logger.info(f"Running scenario: {scenario_name}")
            
            # Create optimizer
            optimizer = SteelLogisticsOptimizer(scenario_data)
            optimizer.build_model()
            solution = optimizer.solve(time_limit=30)
            
            if solution:
                result = {
                    'scenarioName': scenario_name,
                    'solution': solution
                }
                
                # Compare with baseline (first scenario)
                if baseline is None:
                    baseline = solution
                    result['comparison'] = None
                else:
                    result['comparison'] = {
                        'costDifference': solution['objectiveCost'] - baseline['objectiveCost'],
                        'costPercentage': ((solution['objectiveCost'] - baseline['objectiveCost']) 
                                         / baseline['objectiveCost'] * 100),
                        'timeDifference': solution['solveTime'] - baseline['solveTime']
                    }
                
                results.append(result)
        
        logger.info(f"What-if analysis completed: {len(results)} scenarios solved")
        
        return jsonify({
            'success': True,
            'data': results,
            'timestamp': datetime.utcnow().isoformat()
        })
        
    except Exception as e:
        logger.error(f"What-if analysis error: {str(e)}")
        logger.error(traceback.format_exc())
        
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/validate', methods=['POST'])
def validate_data():
    """
    Validate optimization input data without running optimization
    """
    try:
        data = request.get_json()
        
        errors = []
        warnings = []
        
        # Check required fields
        if 'vessels' not in data or not data['vessels']:
            errors.append('No vessels provided')
        
        if 'ports' not in data or not data['ports']:
            errors.append('No ports provided')
        
        if 'plants' not in data or not data['plants']:
            errors.append('No plants provided')
        
        # Validate vessels
        if 'vessels' in data:
            for v_id, vessel in data['vessels'].items():
                if 'cargoQuantity' not in vessel or vessel['cargoQuantity'] <= 0:
                    errors.append(f'Vessel {v_id}: Invalid cargo quantity')
                
                if 'allowedPorts' in vessel and not vessel['allowedPorts']:
                    warnings.append(f'Vessel {v_id}: No allowed ports specified')
        
        # Validate ports
        if 'ports' in data:
            for p_id, port in data['ports'].items():
                if 'capacity' not in port:
                    warnings.append(f'Port {p_id}: No capacity specified')
        
        # Validate plants
        if 'plants' in data:
            total_demand = sum(p.get('demand', 0) for p in data['plants'].values())
            total_cargo = sum(v.get('cargoQuantity', 0) for v in data['vessels'].values())
            
            if total_demand > total_cargo:
                warnings.append(f'Total demand ({total_demand}) exceeds total cargo ({total_cargo})')
        
        is_valid = len(errors) == 0
        
        return jsonify({
            'success': True,
            'valid': is_valid,
            'errors': errors,
            'warnings': warnings
        })
        
    except Exception as e:
        logger.error(f"Validation error: {str(e)}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


def fetch_ai_predictions(vessels_data, ports_data):
    """
    Fetch AI predictions for delay and demurrage from the AI service
    """
    predictions = {}
    
    try:
        # Prepare batch prediction request
        legs = []
        for v_id, vessel in vessels_data.items():
            for p_id, port in ports_data.items():
                if p_id in vessel.get('allowedPorts', list(ports_data.keys())):
                    legs.append({
                        'legId': f"{v_id}_{p_id}",
                        'vesselId': v_id,
                        'portId': p_id,
                        'parcelTons': vessel.get('cargoQuantity', 50000),
                        'vesselType': vessel.get('vesselType', 'CAPE'),
                        'dischargePort': p_id,
                        'berthOccupancyPct': port.get('currentStatus', {}).get('occupancy', 70) / 100,
                        'portCongestionScore': 0.8 if port.get('currentStatus', {}).get('congestion') == 'High' else 0.5
                    })
        
        if not legs:
            return predictions
        
        # Call AI batch prediction endpoint
        response = requests.post(
            f"{AI_SERVICE_URL}/predict/batch",
            json={'legs': legs},
            timeout=30
        )
        
        if response.status_code == 200:
            result = response.json()
            for pred in result.get('results', []):
                leg_id = pred.get('legId')
                if leg_id and pred.get('success'):
                    predictions[leg_id] = {
                        'predictedWaitHours': pred.get('delay', {}).get('predictedWaitHours', 0),
                        'riskBand': pred.get('delay', {}).get('riskBand', 'MEDIUM'),
                        'expectedDemurrageUsd': pred.get('demurrage', {}).get('expectedDemurrageUsd', 0),
                        'expectedDemurrageInr': pred.get('demurrage', {}).get('expectedDemurrageInr', 0)
                    }
            
            logger.info(f"AI predictions fetched for {len(predictions)} vessel-port combinations")
        else:
            logger.warning(f"AI prediction service returned status {response.status_code}")
            
    except requests.exceptions.RequestException as e:
        logger.warning(f"Failed to fetch AI predictions: {e}")
    except Exception as e:
        logger.warning(f"Error processing AI predictions: {e}")
    
    return predictions


@app.route('/api/optimize-with-ai', methods=['POST'])
def optimize_with_ai():
    """
    Run optimization with AI-predicted demurrage costs
    
    This endpoint:
    1. Fetches AI predictions for delay and demurrage
    2. Incorporates predicted demurrage into the optimization objective
    3. Returns solution with AI-enhanced cost estimates
    """
    try:
        data = request.get_json()
        
        logger.info("=== AI-ENHANCED OPTIMIZATION REQUEST ===")
        
        if not data:
            return jsonify({
                'success': False,
                'error': 'No data provided'
            }), 400
        
        # Validate required fields
        required_fields = ['vessels', 'ports', 'plants']
        missing_fields = [f for f in required_fields if f not in data]
        
        if missing_fields:
            return jsonify({
                'success': False,
                'error': f'Missing required fields: {", ".join(missing_fields)}'
            }), 400
        
        # Fetch AI predictions
        ai_predictions = fetch_ai_predictions(data['vessels'], data['ports'])
        
        # Enhance port data with AI-predicted wait times
        for p_id, port in data['ports'].items():
            # Calculate average predicted wait for this port
            port_predictions = [
                pred for leg_id, pred in ai_predictions.items() 
                if leg_id.endswith(f"_{p_id}")
            ]
            
            if port_predictions:
                avg_wait = sum(p['predictedWaitHours'] for p in port_predictions) / len(port_predictions)
                
                # Update port's current status with AI prediction
                if 'currentStatus' not in port:
                    port['currentStatus'] = {}
                
                port['currentStatus']['aiPredictedWaitHours'] = avg_wait
                port['currentStatus']['avgWaitTime'] = avg_wait  # Override with AI prediction
                
                # Calculate AI-predicted demurrage rate adjustment
                avg_demurrage = sum(p['expectedDemurrageUsd'] for p in port_predictions) / len(port_predictions)
                port['aiPredictedDemurrageUsd'] = avg_demurrage
        
        # Store predictions in data for solution extraction
        data['aiPredictions'] = ai_predictions
        
        # Get options
        options = data.get('options', {})
        time_limit = options.get('timeLimit', 60)
        
        # Create optimizer with AI-enhanced data
        optimizer = SteelLogisticsOptimizer(data)
        optimizer.build_model()
        solution = optimizer.solve(time_limit=time_limit)
        
        if solution:
            # Enhance solution with AI predictions
            solution['aiEnhanced'] = True
            solution['aiPredictions'] = {}
            
            # Add AI predictions to each flow
            for flow in solution.get('flows', []):
                leg_id = f"{flow['vessel']}_{flow['port']}"
                if leg_id in ai_predictions:
                    pred = ai_predictions[leg_id]
                    flow['aiPrediction'] = {
                        'predictedWaitHours': pred['predictedWaitHours'],
                        'riskBand': pred['riskBand'],
                        'expectedDemurrageUsd': pred['expectedDemurrageUsd'],
                        'expectedDemurrageInr': pred['expectedDemurrageInr']
                    }
                    
                    # Adjust demurrage cost with AI prediction
                    if pred['expectedDemurrageInr'] > 0:
                        flow['costs']['aiDemurrage'] = pred['expectedDemurrageInr'] * (flow['tonnes'] / data['vessels'][flow['vessel']].get('cargoQuantity', 1))
            
            # Calculate total AI-predicted demurrage
            total_ai_demurrage = sum(
                f.get('aiPrediction', {}).get('expectedDemurrageInr', 0) 
                for f in solution.get('flows', [])
            )
            
            solution['summary']['aiPredictedDemurrage'] = total_ai_demurrage
            solution['summary']['aiPredictionCount'] = len(ai_predictions)
            
            logger.info(f"AI-enhanced optimization completed: {solution['status']}, "
                       f"cost: ₹{solution['objectiveCost']:,.2f}, "
                       f"AI demurrage: ₹{total_ai_demurrage:,.2f}")
            
            return jsonify({
                'success': True,
                'data': solution,
                'aiPredictionsUsed': len(ai_predictions),
                'timestamp': datetime.utcnow().isoformat()
            })
        else:
            logger.warning("AI-enhanced optimization failed: No feasible solution")
            return jsonify({
                'success': False,
                'error': 'No feasible solution found',
                'aiPredictionsAvailable': len(ai_predictions)
            }), 422
        
    except Exception as e:
        logger.error(f"AI-enhanced optimization error: {str(e)}")
        logger.error(traceback.format_exc())
        
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.errorhandler(404)
def not_found(error):
    return jsonify({
        'success': False,
        'error': 'Endpoint not found'
    }), 404


@app.errorhandler(500)
def internal_error(error):
    return jsonify({
        'success': False,
        'error': 'Internal server error'
    }), 500


if __name__ == '__main__':
    port = 5001  # Different from Node.js backend (5000)
    logger.info(f"Starting Steel Logistics Optimization Service on port {port}")
    app.run(host='0.0.0.0', port=port, debug=False)
