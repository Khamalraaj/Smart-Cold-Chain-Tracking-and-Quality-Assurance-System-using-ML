"""
Train the Electronic Nose (E-Nose) Fruit Freshness Model
Dataset: 50 daily tracking files (Day 1 - Day 5) across multiple fruits
Sensors: MQ2, MQ3, MQ4, MQ5, MQ6, MQ7, MQ8, MQ9, MQ135
Target:
  - Freshness Class: Fresh (D1-D2), Caution (D3), Spoiled (D4-D5)
  - Spoilage Decay Index: 1.0 (Pristine) to 5.0 (Severely Rotting)
"""
import glob
import json
import os
import re
import sys
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor, RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split

DATASET_DIR = "C:/Users/admin/.gemini/antigravity/brain/4fecfc9a-e96d-4102-98a9-e32b37176efc/scratch/enose_dataset/AllSmaples-Report"
MODEL_DIR = Path(__file__).resolve().parent / "model"
SENSORS = ["MQ2", "MQ3", "MQ4", "MQ5", "MQ6", "MQ7", "MQ8", "MQ9", "MQ135"]


def load_dataset():
    files = glob.glob(os.path.join(DATASET_DIR, "*D[1-5].csv"))
    if not files:
        raise FileNotFoundError(f"No daily CSV files found in {DATASET_DIR}")

    print(f"Loading {len(files)} daily fruit monitoring files...")
    records = []
    fruit_stats = {}

    for fpath in files:
        fname = os.path.basename(fpath)
        m = re.match(r"^(.*?)\s*[dD]([1-5])\.csv$", fname)
        if not m:
            continue
        fruit = m.group(1).strip().lower()
        day = int(m.group(2))

        df = pd.read_csv(fpath)
        # Sample up to 350 rows per daily recording to create a balanced, fast dataset
        sample = df[SENSORS].dropna().sample(n=min(len(df), 350), random_state=42).copy()
        sample["fruit"] = fruit
        sample["day"] = float(day)
        # 3-tier classification:
        # Days 1-2: Fresh
        # Day 3: Caution (Ripening, starting decay)
        # Days 4-5: Spoiled (High off-gas, alcohol & VOCs)
        sample["freshness_class"] = "Fresh" if day <= 2 else ("Caution" if day == 3 else "Spoiled")
        records.append(sample)

        fruit_stats[fruit] = fruit_stats.get(fruit, 0) + len(sample)

    data = pd.concat(records, ignore_index=True)
    print(f"Total compiled dataset: {len(data)} readings across {len(fruit_stats)} fruit varieties.")
    return data, fruit_stats


def train():
    data, fruit_stats = load_dataset()
    X = data[SENSORS]
    y_class = data["freshness_class"]
    y_decay = data["day"]

    X_train, X_test, yc_train, yc_test, yd_train, yd_test = train_test_split(
        X, y_class, y_decay, test_size=0.2, random_state=42, stratify=y_class
    )

    print("\n--- Training Random Forest Freshness Classifier ---")
    clf = RandomForestClassifier(n_estimators=60, max_depth=12, random_state=42, n_jobs=-1)
    clf.fit(X_train, yc_train)

    yc_pred = clf.predict(X_test)
    acc = float(accuracy_score(yc_test, yc_pred))
    print(f"Classifier Accuracy: {acc * 100:.2f}%")
    report = classification_report(yc_test, yc_pred, output_dict=True)

    print("\n--- Training Gradient Boosting Decay Index Regressor ---")
    reg = GradientBoostingRegressor(n_estimators=80, max_depth=4, learning_rate=0.1, random_state=42)
    reg.fit(X_train, yd_train)

    yd_pred = reg.predict(X_test)
    mae = float(mean_absolute_error(yd_test, yd_pred))
    r2 = float(r2_score(yd_test, yd_pred))
    print(f"Regressor MAE: {mae:.3f} days | R2: {r2:.3f}")

    # Calculate typical baseline values for each class for reference & demo presets
    means_by_class = data.groupby("freshness_class")[SENSORS].mean().to_dict(orient="index")
    means_by_fruit_day = data.groupby(["fruit", "day"])[SENSORS].mean().reset_index()

    bundle = {
        "classifier": clf,
        "regressor": reg,
        "sensors": SENSORS,
        "classes": list(clf.classes_),
        "feature_importances": dict(zip(SENSORS, [round(float(v), 4) for v in clf.feature_importances_])),
        "created_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    bundle_path = MODEL_DIR / "enose_bundle.joblib"
    joblib.dump(bundle, bundle_path)
    print(f"\nSaved E-Nose Model Bundle -> {bundle_path}")

    # Build reference sample profiles for demo/testing
    demo_profiles = {}
    for fruit in ["banana", "tomato", "strawberry", "grape", "blueberry"]:
        sub = means_by_fruit_day[means_by_fruit_day["fruit"] == fruit]
        if not sub.empty:
            d1 = sub[sub["day"] == 1.0]
            d3 = sub[sub["day"] == 3.0]
            d5 = sub[sub["day"] == 5.0]
            demo_profiles[fruit] = {
                "fresh": d1[SENSORS].iloc[0].to_dict() if not d1.empty else None,
                "caution": d3[SENSORS].iloc[0].to_dict() if not d3.empty else None,
                "spoiled": d5[SENSORS].iloc[0].to_dict() if not d5.empty else None,
            }

    config = {
        "model_name": "E-Nose Fruit Freshness Dual Model",
        "sensors": SENSORS,
        "classes": ["Fresh", "Caution", "Spoiled"],
        "metrics": {
            "classification_accuracy": round(acc, 4),
            "decay_mae_days": round(mae, 4),
            "decay_r2": round(r2, 4),
            "classification_report": report,
        },
        "feature_importances": bundle["feature_importances"],
        "class_sensor_averages": means_by_class,
        "demo_profiles": demo_profiles,
        "sample_count": len(data),
    }

    config_path = MODEL_DIR / "enose_config.json"
    with open(config_path, "w") as f:
        json.dump(config, f, indent=2)
    print(f"Saved E-Nose Model Config -> {config_path}")

    return bundle, config


if __name__ == "__main__":
    train()

