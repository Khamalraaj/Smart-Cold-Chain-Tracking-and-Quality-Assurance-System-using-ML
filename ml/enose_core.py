"""
E-Nose Core: Inference engine for Electronic Nose Fruit Freshness
Evaluates 9 MQ Gas Sensors: MQ2, MQ3, MQ4, MQ5, MQ6, MQ7, MQ8, MQ9, MQ135
"""
import json
import os
from pathlib import Path
import joblib
import numpy as np

SENSORS = ["MQ2", "MQ3", "MQ4", "MQ5", "MQ6", "MQ7", "MQ8", "MQ9", "MQ135"]
DEFAULT_DIR = Path(__file__).resolve().parent / "model"


def load_enose_bundle(model_dir=None):
    folder = Path(model_dir) if model_dir else DEFAULT_DIR
    bundle_path = folder / "enose_bundle.joblib"
    config_path = folder / "enose_config.json"

    if not bundle_path.exists():
        raise FileNotFoundError(f"E-Nose model bundle not found at {bundle_path}")

    bundle = joblib.load(bundle_path)
    config = {}
    if config_path.exists():
        with open(config_path, "r") as f:
            config = json.load(f)

    return {"bundle": bundle, "config": config}


def predict_enose(loaded_model, gas_dict):
    """
    Predict freshness from gas readings dict.
    gas_dict can have keys: 'MQ2'..'MQ135' (case-insensitive) or lowercase 'mq2'..'mq135'
    """
    bundle = loaded_model["bundle"]
    clf = bundle["classifier"]
    reg = bundle["regressor"]

    # Normalize keys
    normalized = {}
    for k, v in gas_dict.items():
        normalized[k.upper()] = float(v)

    # Check for missing sensors and apply smart defaults if partial
    vector = []
    for s in SENSORS:
        if s in normalized:
            vector.append(normalized[s])
        else:
            # fallback to average baseline
            vector.append(50.0)

    import pandas as pd
    X = pd.DataFrame([vector], columns=SENSORS)

    # 1. Classification (Fresh / Caution / Spoiled)
    freshness = str(clf.predict(X)[0])
    probs = clf.predict_proba(X)[0]
    class_indices = {cls: idx for idx, cls in enumerate(clf.classes_)}
    confidence = float(probs[class_indices.get(freshness, 0)])

    # 2. Decay score (1.0 = Day 1 fresh to 5.0 = Day 5 rotten)
    decay_score = float(np.clip(reg.predict(X)[0], 1.0, 5.0))

    # 3. Status color
    if freshness == "Fresh":
        status = "green"
        recommendation = "Optimal Freshness. Approved for storage, distribution, or shelf display."
    elif freshness == "Caution":
        status = "amber"
        recommendation = "Ripening / Early Decay detected. Expedite delivery or prioritize immediate sale."
    else:
        status = "red"
        recommendation = "Severe spoilage / off-gassing detected (high alcohol & VOCs). Reject shipment."

    # 4. Dominant gas signatures
    # MQ3 = Alcohol / Fermentation
    # MQ135 = VOCs / Ammonia / General Spoilage
    # MQ4 = Methane / Anaerobic breakdown
    mq3 = normalized.get("MQ3", 0.0)
    mq135 = normalized.get("MQ135", 0.0)
    mq4 = normalized.get("MQ4", 0.0)

    gas_analysis = {
        "alcohol_fermentation_level": "High" if mq3 > 150 else ("Moderate" if mq3 > 90 else "Low"),
        "microbial_voc_level": "Elevated" if mq135 > 550 else "Normal",
        "mq3_ethanol": round(mq3, 1),
        "mq135_air_quality": round(mq135, 1),
        "mq4_methane": round(mq4, 1),
    }

    return {
        "freshness": freshness,
        "confidence_pct": round(confidence * 100, 1),
        "confidence": round(confidence, 4),
        "decay_score": round(decay_score, 2),
        "decay_day_estimate": round(decay_score, 1),
        "status": status,
        "recommendation": recommendation,
        "gas_analysis": gas_analysis,
        "sensors_evaluated": SENSORS,
        "input_readings": {s: round(normalized.get(s, 0.0), 1) for s in SENSORS},
    }


if __name__ == "__main__":
    loaded = load_enose_bundle()
    # Test sample: Fresh Day 1
    test_fresh = {"MQ2": 54, "MQ3": 82, "MQ4": 79, "MQ5": 19, "MQ6": 70, "MQ7": 36, "MQ8": 63, "MQ9": 61, "MQ135": 493}
    res1 = predict_enose(loaded, test_fresh)
    print("Test 1 (Fresh Sample):", json.dumps(res1, indent=2))

    # Test sample: Spoiled Day 5
    test_spoiled = {"MQ2": 180, "MQ3": 380, "MQ4": 210, "MQ5": 75, "MQ6": 190, "MQ7": 95, "MQ8": 150, "MQ9": 140, "MQ135": 720}
    res2 = predict_enose(loaded, test_spoiled)
    print("\nTest 2 (Spoiled Sample):", json.dumps(res2, indent=2))
