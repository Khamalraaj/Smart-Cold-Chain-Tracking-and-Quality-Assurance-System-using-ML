require('dotenv').config();
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const VENV_WIN = path.join(__dirname, '..', '..', '.venv', 'Scripts', 'python.exe');
const VENV_POSIX = path.join(__dirname, '..', '..', '.venv', 'bin', 'python');
const DEFAULT_PYTHON = fs.existsSync(VENV_WIN) ? VENV_WIN : (fs.existsSync(VENV_POSIX) ? VENV_POSIX : 'python3');
const PYTHON_BIN = process.env.PYTHON_BIN || DEFAULT_PYTHON;
const BRIDGE_PATH = path.join(__dirname, 'enose_bridge.py');

/**
 * Predict freshness and gas risk from Electronic Nose (MQ sensor readings)
 * @param {Object} gasReadings - { MQ2, MQ3, MQ4, MQ5, MQ6, MQ7, MQ8, MQ9, MQ135 }
 */
function predictEnose(gasReadings) {
  return new Promise((resolve, reject) => {
    const proc = spawn(PYTHON_BIN, [BRIDGE_PATH, JSON.stringify(gasReadings)], {
      env: process.env,
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    proc.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`E-Nose bridge failed (code ${code}): ${stderr || stdout}`));
      }
      try {
        const parsed = JSON.parse(stdout.trim());
        if (parsed.error) return reject(new Error(parsed.error));
        resolve(parsed);
      } catch (err) {
        reject(new Error(`Failed to parse E-Nose output: ${stdout}`));
      }
    });
  });
}

module.exports = { predictEnose };
