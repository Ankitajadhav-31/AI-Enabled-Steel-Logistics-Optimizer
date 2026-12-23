/**
 * Optimizer Adapter
 * Handles communication with Python optimizer (local or service mode)
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const axios = require('axios');
const crypto = require('crypto');

const OPTIMIZER_RUN_MODE = process.env.OPTIMIZER_RUN_MODE || 'local'; // 'local' or 'service'
const PYTHON_PATH = process.env.PYTHON_PATH || 'python';

// Determine correct path to optimizer script
// If running from server directory, go up one level
const getOptimizerScriptPath = () => {
    const cwd = process.cwd();

    // If we're in the server directory, go up one level
    if (cwd.endsWith('server') || cwd.includes('server' + path.sep)) {
        return path.join(cwd, '..', 'optimization-service', 'optimizer_main.py');
    }

    // Otherwise assume we're in project root
    return path.join(cwd, 'optimization-service', 'optimizer_main.py');
};

const PYTHON_SCRIPT = process.env.PYTHON_SCRIPT || getOptimizerScriptPath();
const OPTIMIZER_SERVICE_URL = process.env.OPTIMIZER_SERVICE_URL || 'http://localhost:5001/optimize';
const OPTIMIZER_TIMEOUT_MS = Number(process.env.OPTIMIZER_TIMEOUT_MS || 120000);

function _writeTempJSON(obj) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'opt-'));
    const file = path.join(tmpDir, `in-${Date.now()}.json`);
    fs.writeFileSync(file, JSON.stringify(obj, null, 2));
    return { tmpDir, file };
}

function _readJSON(file) {
    const text = fs.readFileSync(file, 'utf8');
    return JSON.parse(text);
}

function _cleanup(tmpDir) {
    try {
        if (fs.existsSync(tmpDir)) {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    } catch (err) {
        console.warn('Failed to cleanup temp dir:', err.message);
    }
}

async function callPythonLocal(inputObj, opts = {}) {
    const startTime = Date.now();
    const { tmpDir, file } = _writeTempJSON(inputObj);
    const outFile = path.join(tmpDir, `out-${Date.now()}.json`);

    const args = [PYTHON_SCRIPT, '--input', file, '--output', outFile];
    if (opts.suggest) args.push('--suggest');

    return new Promise((resolve, reject) => {
        const child = spawn(PYTHON_PATH, args, {
            env: process.env,
            stdio: ['ignore', 'pipe', 'pipe']
        });

        let stdout = '';
        let stderr = '';

        child.stdout.on('data', d => (stdout += d.toString()));
        child.stderr.on('data', d => (stderr += d.toString()));

        const killTimer = setTimeout(() => {
            try { child.kill('SIGKILL'); } catch (e) { }
            _cleanup(tmpDir);
            reject(new Error('Python optimizer timed out'));
        }, OPTIMIZER_TIMEOUT_MS);

        child.on('close', (code) => {
            clearTimeout(killTimer);

            try {
                if (fs.existsSync(outFile)) {
                    const result = _readJSON(outFile);
                    _cleanup(tmpDir);

                    const runtimeMs = Date.now() - startTime;
                    result.runtimeMs = runtimeMs;
                    result.exitCode = code;

                    resolve(result);
                } else {
                    _cleanup(tmpDir);
                    reject(new Error(`Optimizer failed (code ${code}): ${stderr || stdout}`));
                }
            } catch (err) {
                _cleanup(tmpDir);
                reject(err);
            }
        });

        child.on('error', (err) => {
            clearTimeout(killTimer);
            _cleanup(tmpDir);
            reject(new Error(`Failed to spawn Python: ${err.message}`));
        });
    });
}

async function callOptimizerService(inputObj, opts = {}) {
    const startTime = Date.now();

    try {
        const response = await axios.post(OPTIMIZER_SERVICE_URL, inputObj, {
            timeout: OPTIMIZER_TIMEOUT_MS,
            headers: { 'Content-Type': 'application/json' }
        });

        const result = response.data;
        result.runtimeMs = Date.now() - startTime;

        return result;
    } catch (err) {
        if (err.response) {
            throw new Error(`Optimizer service error: ${err.response.status} ${err.response.statusText}`);
        } else if (err.code === 'ECONNREFUSED') {
            throw new Error(`Optimizer service not available at ${OPTIMIZER_SERVICE_URL}`);
        } else {
            throw new Error(`Optimizer service call failed: ${err.message}`);
        }
    }
}

/**
 * Main entry point - calls optimizer in configured mode
 */
async function runOptimizer(inputObj, opts = {}) {
    // Add request metadata
    if (!inputObj.requestMeta) {
        inputObj.requestMeta = {};
    }
    inputObj.requestMeta.runId = inputObj.requestMeta.runId || `RUN-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    inputObj.requestMeta.timestamp = new Date().toISOString();

    // Validate input
    if (!inputObj.planSnapshot) {
        throw new Error('Missing planSnapshot in optimizer input');
    }

    // Call optimizer based on mode
    let result;
    if (OPTIMIZER_RUN_MODE === 'service') {
        console.log(`Calling optimizer service at ${OPTIMIZER_SERVICE_URL}`);
        result = await callOptimizerService(inputObj, opts);
    } else {
        console.log(`Calling local Python optimizer: ${PYTHON_SCRIPT}`);
        result = await callPythonLocal(inputObj, opts);
    }

    // Normalize and validate output
    result = normalizeOptimizerResponse(result);
    validateOptimizerOutput(result);

    return result;
}

/**
 * Normalize optimizer response to standard format
 */
function normalizeOptimizerResponse(rawOutput) {
    return {
        status: rawOutput.status || 'ERROR',
        totalCostInr: rawOutput.totalCostInr || 0,
        components: rawOutput.components || {},
        perVessel: rawOutput.perVessel || [],
        explanations: rawOutput.explanations || [],
        feasibilityReasons: rawOutput.feasibilityReasons || [],
        mode: rawOutput.mode || 'unknown',
        optimizerVersion: rawOutput.optimizerVersion || 'unknown',
        runtimeMs: rawOutput.runtimeMs || 0,
        exitCode: rawOutput.exitCode
    };
}

/**
 * Validate optimizer output schema
 */
function validateOptimizerOutput(output) {
    if (!output.status) {
        throw new Error('Optimizer output missing status field');
    }

    if (!['OK', 'INFEASIBLE', 'ERROR'].includes(output.status)) {
        throw new Error(`Invalid optimizer status: ${output.status}`);
    }

    if (output.status === 'OK' && typeof output.totalCostInr !== 'number') {
        throw new Error('Optimizer output missing totalCostInr for OK status');
    }

    if (output.status === 'INFEASIBLE' && (!output.feasibilityReasons || output.feasibilityReasons.length === 0)) {
        console.warn('INFEASIBLE status but no feasibilityReasons provided');
    }
}

/**
 * Get quick suggestions without full optimization
 */
async function suggestAlternatives(planSnapshot) {
    const inputObj = {
        planSnapshot,
        constraints: {},
        costParameters: {},
        dynamicInputs: {},
        mode: 'fast'
    };

    return await runOptimizer(inputObj, { suggest: true });
}

module.exports = {
    runOptimizer,
    suggestAlternatives,
    normalizeOptimizerResponse,
    validateOptimizerOutput
};
