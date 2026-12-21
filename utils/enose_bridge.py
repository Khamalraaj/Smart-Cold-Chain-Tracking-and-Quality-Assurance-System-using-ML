"""
E-Nose Bridge: Called by Node.js backend (enosePredictor.js)
"""
import json
import os
import sys
import warnings

warnings.filterwarnings("ignore")

# Add ml folder to path
ML_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ml")
sys.path.insert(0, ML_DIR)

import enose_core as core

try:
    loaded = core.load_enose_bundle(os.path.join(ML_DIR, "model"))
except Exception as e:
    sys.stdout.write(json.dumps({"error": f"Failed to load E-Nose model: {str(e)}"}) + "\n")
    sys.exit(1)


def main():
    if len(sys.argv) > 1:
        raw = sys.argv[1]
    else:
        raw = sys.stdin.read()

    if not raw or not raw.strip():
        sys.stdout.write(json.dumps({"error": "No input provided to E-Nose bridge"}) + "\n")
        sys.exit(1)

    try:
        data = json.loads(raw)
        result = core.predict_enose(loaded, data)
        # Also return preset demo samples if requested
        if data.get("include_presets"):
            result["demo_profiles"] = loaded["config"].get("demo_profiles", {})
            result["sensor_averages"] = loaded["config"].get("class_sensor_averages", {})
        sys.stdout.write(json.dumps(result) + "\n")
        sys.exit(0)
    except Exception as exc:
        sys.stdout.write(json.dumps({"error": str(exc)}) + "\n")
        sys.exit(1)


if __name__ == "__main__":
    main()

