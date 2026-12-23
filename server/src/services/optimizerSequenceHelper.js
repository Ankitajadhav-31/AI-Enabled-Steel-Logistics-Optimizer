/**
 * Optimizer Sequence Helper
 * 
 * Integrates sequence validation into optimization process
 * Filters invalid sequences and adds penalties for SOFT violations
 */

const sequenceRuleEngine = require('./sequenceRuleEngine');

/**
 * Filter candidate sequences to remove HARD violations
 * @param {Array} candidateSequences - Array of candidate port sequences
 * @param {string} vesselType - Vessel type
 * @param {string} laneCode - Lane code
 * @returns {Promise<Array>} Filtered sequences (only valid ones)
 */
async function filterValidSequences(candidateSequences, vesselType, laneCode) {
    const validSequences = [];

    for (const sequence of candidateSequences) {
        const isValid = await sequenceRuleEngine.isSequenceValid(
            sequence.ports,
            vesselType,
            laneCode
        );

        if (isValid) {
            validSequences.push(sequence);
        } else {
            console.log(`Filtered out invalid sequence: ${sequence.ports.join(' → ')}`);
        }
    }

    return validSequences;
}

/**
 * Calculate penalty for SOFT rule violations
 * @param {Object} plan - Plan with vesselCalls
 * @returns {Promise<number>} Total penalty in INR
 */
async function calculateSequencePenalty(plan) {
    try {
        const validation = await sequenceRuleEngine.checkSequentialRulesForPlan(plan);

        // Sum up penalties from SOFT violations
        const totalPenalty = validation.softViolations.reduce(
            (sum, violation) => sum + (violation.penaltyInr || 0),
            0
        );

        return totalPenalty;

    } catch (error) {
        console.error('Calculate sequence penalty error:', error);
        return 0; // Return 0 penalty on error to avoid breaking optimization
    }
}

/**
 * Preprocess optimization candidates
 * Removes HARD violations and calculates SOFT penalties
 * @param {Array} candidates - Array of optimization candidates
 * @param {string} vesselType - Vessel type
 * @param {string} laneCode - Lane code
 * @returns {Promise<Array>} Processed candidates with penalties
 */
async function preprocessOptimizationCandidates(candidates, vesselType, laneCode) {
    const processedCandidates = [];

    for (const candidate of candidates) {
        // Quick validation
        const isValid = await sequenceRuleEngine.isSequenceValid(
            candidate.portSequence,
            vesselType,
            laneCode
        );

        if (!isValid) {
            console.log(`Skipping candidate with invalid sequence: ${candidate.portSequence.join(' → ')}`);
            continue;
        }

        // Calculate penalty for SOFT violations
        const penalty = await calculateSequencePenalty({
            vesselCalls: candidate.vesselCalls || [],
            vesselType,
            laneCode,
            totalCargoTons: candidate.totalCargoTons || 0
        });

        processedCandidates.push({
            ...candidate,
            sequencePenalty: penalty,
            totalCost: (candidate.totalCost || 0) + penalty
        });
    }

    return processedCandidates;
}

/**
 * Validate optimization result before returning to user
 * @param {Object} optimizationResult - Optimization result
 * @returns {Promise<Object>} Result with validation info
 */
async function validateOptimizationResult(optimizationResult) {
    try {
        if (!optimizationResult.plan) {
            return optimizationResult;
        }

        const validation = await sequenceRuleEngine.checkSequentialRulesForPlan(
            optimizationResult.plan
        );

        return {
            ...optimizationResult,
            sequenceValidation: validation,
            hasSequenceViolations: !validation.valid,
            sequencePenalty: validation.summary?.totalPenaltyInr || 0
        };

    } catch (error) {
        console.error('Validate optimization result error:', error);
        return optimizationResult;
    }
}

/**
 * Generate Haldia-compliant sequences
 * Helper for optimizer to generate valid sequences when Haldia is included
 * @param {Array} allPorts - All ports to consider
 * @param {boolean} includeHaldia - Whether to include Haldia
 * @returns {Array} Array of valid sequences
 */
function generateHaldiaCompliantSequences(allPorts, includeHaldia = true) {
    const sequences = [];

    if (!includeHaldia) {
        // Generate all permutations without Haldia
        return generatePermutations(allPorts.filter(p => p !== 'HALDIA'));
    }

    // Valid deep-water ports that can come before Haldia
    const validPrePorts = ['PARADIP', 'GANGAVARAM', 'VIZAG'];
    const otherPorts = allPorts.filter(p => p !== 'HALDIA' && !validPrePorts.includes(p));

    // Generate sequences with Haldia at position 2
    for (const prePort of validPrePorts) {
        if (allPorts.includes(prePort)) {
            // Two-port sequence: [PrePort, HALDIA]
            sequences.push([prePort, 'HALDIA']);

            // Three-port sequences: [PrePort, HALDIA, OtherPort]
            for (const otherPort of otherPorts) {
                if (allPorts.includes(otherPort)) {
                    sequences.push([prePort, 'HALDIA', otherPort]);
                }
            }
        }
    }

    return sequences;
}

/**
 * Simple permutation generator (for small sets)
 */
function generatePermutations(arr) {
    if (arr.length <= 1) return [arr];

    const result = [];
    for (let i = 0; i < arr.length; i++) {
        const current = arr[i];
        const remaining = arr.slice(0, i).concat(arr.slice(i + 1));
        const remainingPerms = generatePermutations(remaining);

        for (const perm of remainingPerms) {
            result.push([current].concat(perm));
        }
    }

    return result;
}

module.exports = {
    filterValidSequences,
    calculateSequencePenalty,
    preprocessOptimizationCandidates,
    validateOptimizationResult,
    generateHaldiaCompliantSequences
};
