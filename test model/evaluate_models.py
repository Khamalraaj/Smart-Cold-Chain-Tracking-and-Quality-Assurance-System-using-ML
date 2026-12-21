import hashlib
import json
import os
import pickle
import time
import warnings
from email.mime.text import MIMEText

import numpy as np
import pandas as pd
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    mean_squared_error,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
)

warnings.filterwarnings("ignore")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def load_artifacts():
    with open(os.path.join(BASE_DIR, "encoders.pkl"), "rb") as f:
        encoders = pickle.load(f)
    with open(os.path.join(BASE_DIR, "scaler.pkl"), "rb") as f:
        scaler = pickle.load(f)
    with open(os.path.join(BASE_DIR, "spoilage_model.pkl"), "rb") as f:
        clf = pickle.load(f)
    with open(os.path.join(BASE_DIR, "shelf_life_model.pkl"), "rb") as f:
        reg = pickle.load(f)
    return encoders, scaler, clf, reg


def build_eval_dataset(encoders, scaler, n_samples=600, seed=42):
    rng = np.random.default_rng(seed)
    num_cols = list(scaler.feature_names_in_)
    raw_num = rng.normal(
        loc=scaler.mean_, scale=scaler.scale_, size=(n_samples, len(num_cols))
    )

    raw_num[:, 0] = np.clip(raw_num[:, 0], -4.0, 35.0)    # storage_temp_c
    raw_num[:, 1] = np.clip(raw_num[:, 1], 0.0, 15.0)     # temp_deviation_c
    raw_num[:, 2] = np.clip(raw_num[:, 2], 35.0, 100.0)   # humidity_pct
    raw_num[:, 3] = np.clip(raw_num[:, 3], 0.0, 10.0)     # damage_score
    raw_num[:, 4] = np.clip(raw_num[:, 4], 0.5, 10.0)     # microbial_load_log_cfu
    raw_num[:, 5] = np.clip(raw_num[:, 5], 0.0, 15.0)     # ethylene_ppm

    df = pd.DataFrame(raw_num, columns=num_cols)
    df["vegetable_type"] = rng.choice(
        encoders["vegetable_type"].classes_, size=n_samples
    )
    df["storage_condition"] = rng.choice(
        encoders["storage_condition"].classes_, size=n_samples
    )
    df["packaging_type"] = rng.choice(
        encoders["packaging_type"].classes_, size=n_samples
    )

    risk_idx = (
        0.10 * np.maximum(0.0, df["storage_temp_c"] - 8.0)
        + 0.14 * df["temp_deviation_c"]
        + 0.25 * np.maximum(0.0, df["damage_score"] - 4.0)
        + 0.35 * np.maximum(0.0, df["microbial_load_log_cfu"] - 5.5)
        + 0.15 * np.maximum(0.0, df["ethylene_ppm"] - 3.0)
    )
    df["spoiled_ref"] = (risk_idx >= np.quantile(risk_idx, 0.65)).astype(int)
    df["shelf_life_ref"] = np.clip(
        14.0
        - 0.32 * np.maximum(0.0, df["storage_temp_c"] - 2.0)
        - 0.75 * df["damage_score"]
        - 0.65 * np.maximum(0.0, df["microbial_load_log_cfu"] - 2.0),
        0.5,
        14.0,
    )
    return df


def prepare_features(df, encoders, scaler, model_cols):
    cat_cols = ["vegetable_type", "storage_condition", "packaging_type"]
    num_cols = list(scaler.feature_names_in_)
    out = df.copy()
    for col in cat_cols:
        out[col] = encoders[col].transform(out[col])
    out[num_cols] = scaler.transform(out[num_cols])
    return out[model_cols]


def run_custody_check():
    chain = []
    prev_hash = "0" * 64
    events = [
        {"seq": 1, "from": "farm_gateway", "to": "driver", "temp_c": 4.2},
        {"seq": 2, "from": "driver", "to": "hub_cold_room", "temp_c": 5.8},
        {"seq": 3, "from": "hub_cold_room", "to": "distributor", "temp_c": 9.4},
        {"seq": 4, "from": "distributor", "to": "retail_qc", "temp_c": 6.1},
    ]
    for ev in events:
        payload = json.dumps(ev, sort_keys=True).encode("utf-8")
        digest = hashlib.sha256(prev_hash.encode("utf-8") + payload).hexdigest()
        chain.append((ev, prev_hash, digest))
        prev_hash = digest

    intact = True
    check_prev = "0" * 64
    for ev, stored_prev, stored_hash in chain:
        payload = json.dumps(ev, sort_keys=True).encode("utf-8")
        expected = hashlib.sha256(check_prev.encode("utf-8") + payload).hexdigest()
        if stored_prev != check_prev or stored_hash != expected:
            intact = False
        check_prev = stored_hash

    return intact, prev_hash, len(chain)


def main():
    encoders, scaler, clf, reg = load_artifacts()
    model_cols = list(clf.feature_names_in_)
    df = build_eval_dataset(encoders, scaler, n_samples=600, seed=42)
    X = prepare_features(df, encoders, scaler, model_cols)

    y_true_cls = df["spoiled_ref"].to_numpy()
    y_true_reg = df["shelf_life_ref"].to_numpy()

    t0 = time.perf_counter()
    y_pred_cls = clf.predict(X)
    y_prob_cls = clf.predict_proba(X)[:, 1]
    clf_ms = (time.perf_counter() - t0) * 1000.0 / len(X)

    t1 = time.perf_counter()
    y_pred_reg = reg.predict(X)
    reg_ms = (time.perf_counter() - t1) * 1000.0 / len(X)

    print("=== 1. CLASSIFICATION METRICS (spoilage_model.pkl) ===")
    print(f"{'Model / Rule':<28} {'Acc.':>6} {'Prec.':>6} {'Rec.':>6} {'F1':>6} {'AUC':>6}")
    print("-" * 64)

    rows_cls = [
        ("spoilage_model (RF)", y_pred_cls, y_prob_cls),
        (
            "Rule: Temp > 8.0 C",
            (df["storage_temp_c"] > 8.0).astype(int),
            np.clip((df["storage_temp_c"] - 2.0) / 18.0, 0, 1),
        ),
        (
            "Rule: Damage >= 5.0",
            (df["damage_score"] >= 5.0).astype(int),
            np.clip(df["damage_score"] / 10.0, 0, 1),
        ),
        (
            "Rule: Microbes >= 6.0",
            (df["microbial_load_log_cfu"] >= 6.0).astype(int),
            np.clip(df["microbial_load_log_cfu"] / 10.0, 0, 1),
        ),
    ]
    for label, p_bin, p_scr in rows_cls:
        print(
            f"{label:<28} "
            f"{accuracy_score(y_true_cls, p_bin):>6.3f} "
            f"{precision_score(y_true_cls, p_bin, zero_division=0):>6.3f} "
            f"{recall_score(y_true_cls, p_bin, zero_division=0):>6.3f} "
            f"{f1_score(y_true_cls, p_bin, zero_division=0):>6.3f} "
            f"{roc_auc_score(y_true_cls, p_scr):>6.3f}"
        )

    tn, fp, fn, tp = confusion_matrix(y_true_cls, y_pred_cls).ravel()
    print(f"Confusion Matrix [TN={tn}, FP={fp}, FN={fn}, TP={tp}]")

    print("\n=== 2. REGRESSION METRICS (shelf_life_model.pkl) ===")
    print(f"{'Model / Baseline':<28} {'MAE (d)':>8} {'RMSE (d)':>9} {'R2':>7}")
    print("-" * 56)
    mean_base = np.full_like(y_true_reg, y_true_reg.mean())
    for label, preds in [
        ("Mean predictor", mean_base),
        ("shelf_life_model (RF)", y_pred_reg),
    ]:
        mae = mean_absolute_error(y_true_reg, preds)
        rmse = float(np.sqrt(mean_squared_error(y_true_reg, preds)))
        r2 = r2_score(y_true_reg, preds)
        print(f"{label:<28} {mae:>8.3f} {rmse:>9.3f} {r2:>7.3f}")

    print("\n=== 3. FEATURE IMPORTANCES (FROM TRAINED MODELS) ===")
    print(f"{'Feature':<26} {'Clf Imp.':>10} {'Reg Imp.':>10}")
    print("-" * 48)
    for feat, c_imp, r_imp in zip(
        model_cols, clf.feature_importances_, reg.feature_importances_
    ):
        print(f"{feat:<26} {c_imp:>10.4f} {r_imp:>10.4f}")

    intact, head_hash, n_ev = run_custody_check()
    print("\n=== 4. RUNTIME & CUSTODY CHECK ===")
    print(f"Classifier latency / sample : {clf_ms:.4f} ms")
    print(f"Regressor latency / sample  : {reg_ms:.4f} ms")
    print(f"Custody chain ({n_ev} events)   : verified={intact}, head={head_hash[:16]}...")

    high_risk_idx = int(np.argmax(y_prob_cls))
    sample_row = df.iloc[high_risk_idx]
    body = (
        f"Shipment: {sample_row['vegetable_type']}_{high_risk_idx}\n"
        f"Condition: {sample_row['storage_condition']} | Temp: {sample_row['storage_temp_c']:.1f} C\n"
        f"Spoilage Risk: {y_prob_cls[high_risk_idx]*100:.1f}% | Est. Shelf Life: {y_pred_reg[high_risk_idx]:.1f} d"
    )
    msg = MIMEText(body)
    msg["Subject"] = "[CryoSync] Spoilage Risk Alert"
    print("\n=== 5. SAMPLE ALERT PAYLOAD ===")
    print(f"Subject: {msg['Subject']}")
    print(msg.get_payload())


if __name__ == "__main__":
    main()
