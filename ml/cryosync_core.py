"""CryoSync core: feature extraction and prediction. Used by the training notebook AND the app."""
import json
import os
import numpy as np

T_THR = 6.0     # degree-hours / excursion threshold (deg C)
T_REF = 4.0     # reference (set-point) temperature
PRODUCT_ORDER = ["leafy_greens", "dairy", "soft_fruit"]
PRODUCTS = {"leafy_greens": 7.0, "dairy": 12.0, "soft_fruit": 8.0}   # shelf life at 4 C (days), ASSUMED
Q10 = {"leafy_greens": 3.0, "dairy": 2.5, "soft_fruit": 2.2}         # ASSUMED
FEATURE_NAMES = ["degree_hours", "excursion_hours", "n_excursions", "longest_excursion_h",
                 "mean_temp", "max_temp", "std_temp", "mean_rh", "max_rh",
                 "elapsed_h", "handoffs",
                 "prod_leafy_greens", "prod_dairy", "prod_soft_fruit"]


def _run_lengths(mask):
    lens, c = [], 0
    for m in mask:
        if m:
            c += 1
        elif c:
            lens.append(c)
            c = 0
    if c:
        lens.append(c)
    return lens


def extract_features(temps, rh, handoffs, product, dt_h=10.0 / 60.0, t_thr=T_THR):
    """14 features from the sensor stream observed so far (temps in C, rh in %, one value per dt_h hours)."""
    temps = np.asarray(temps, dtype=float)
    rh = np.asarray(rh, dtype=float)
    if temps.size == 0:
        raise ValueError("empty sensor stream")
    over = temps > t_thr
    runs = _run_lengths(over)
    degree_hours = float(np.sum(np.maximum(0.0, temps - t_thr)) * dt_h)
    onehot = [1.0 if product == p else 0.0 for p in PRODUCT_ORDER]
    if sum(onehot) != 1.0:
        raise ValueError("unknown product class: %s" % product)
    return np.array([degree_hours, float(over.sum() * dt_h), float(len(runs)),
                     float(max(runs) * dt_h if runs else 0.0),
                     float(temps.mean()), float(temps.max()), float(temps.std()),
                     float(rh.mean()), float(rh.max()),
                     float(temps.size * dt_h), float(handoffs)] + onehot, dtype=float)


def load_bundle(folder="."):
    import joblib
    models = joblib.load(os.path.join(folder, "cryosync_bundle.joblib"))
    with open(os.path.join(folder, "config.json")) as f:
        cfg = json.load(f)
    return {"models": models, "config": cfg}


def predict(bundle, temps, rh, handoffs, product, dt_h=10.0 / 60.0):
    """Remaining shelf life (fraction and days), spoilage risk, and alert flag for one shipment so far."""
    x = extract_features(temps, rh, handoffs, product, dt_h).reshape(1, -1)
    m = bundle["models"]
    frac = float(np.clip((m["rf_reg"].predict(x)[0] + m["gb_reg"].predict(x)[0]) / 2.0, 0.0, 1.0))
    risk = float((m["rf_clf"].predict_proba(x)[0, 1] + m["gb_clf"].predict_proba(x)[0, 1]) / 2.0)
    thr = bundle["config"]["alert_threshold"]
    return {"remaining_fraction": frac, "remaining_days": frac * PRODUCTS[product],
            "risk": risk, "alert": bool(risk >= thr), "elapsed_h": float(len(temps) * dt_h)}


def predict_from_features(bundle, features):
    """Predict from a pre-summarised feature dict (e.g. shared/cryosyncCore.summarise().features)."""
    values = []
    for name in FEATURE_NAMES:
        if name == "handoffs":
            val = features.get("handoffs", features.get("n_handoffs", 0.0))
        else:
            if name not in features:
                raise KeyError(f"missing feature: {name}")
            val = features[name]
        values.append(float(val))
    product = next((p for p in PRODUCT_ORDER if float(features.get(f"prod_{p}", 0.0)) == 1.0), "leafy_greens")
    x = np.array(values, dtype=float).reshape(1, -1)
    m = bundle["models"]
    frac = float(np.clip((m["rf_reg"].predict(x)[0] + m["gb_reg"].predict(x)[0]) / 2.0, 0.0, 1.0))
    risk = float((m["rf_clf"].predict_proba(x)[0, 1] + m["gb_clf"].predict_proba(x)[0, 1]) / 2.0)
    thr = bundle["config"]["alert_threshold"]
    return {"remaining_fraction": frac, "remaining_days": frac * PRODUCTS[product],
            "risk": risk, "alert": bool(risk >= thr), "elapsed_h": float(features.get("elapsed_h", 0.0))}
