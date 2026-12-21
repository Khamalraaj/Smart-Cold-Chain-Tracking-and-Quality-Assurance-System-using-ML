import os
import threading
import time
from pathlib import Path
from dataclasses import dataclass

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import (GradientBoostingClassifier, GradientBoostingRegressor, RandomForestClassifier,
                              RandomForestRegressor, VotingClassifier)
from sklearn.metrics import f1_score, mean_absolute_error
from sklearn.model_selection import GroupShuffleSplit

PRODUCTS = {
    "leafy_greens": {"sl_days": 7.0, "q10": 3.0},
    "dairy": {"sl_days": 12.0, "q10": 2.5},
    "soft_fruit": {"sl_days": 8.0, "q10": 2.2},
}
T_REF = 4.0
T_THRESH = 6.0
STEP_MIN = 10
ROUTE = [(13.0827, 80.2707), (12.9165, 79.1325), (11.6643, 78.1460), (9.9252, 78.1198)]
FEATS = ["mean_temp", "max_temp", "std_temp", "degree_hours", "excursion_hours", "n_excursions", "longest_excursion_h",
         "mean_rh", "max_rh", "elapsed_h", "n_handoffs", "prod_leafy_greens", "prod_dairy", "prod_soft_fruit"]
MODEL_PATH = Path(os.getenv("CRYOSYNC_MODEL_PATH", Path(__file__).resolve().parent / "model" / "cryosync_model.joblib"))
DEFAULT_SHIPMENTS = int(os.getenv("CRYOSYNC_ML_SHIPMENTS", "1500"))
_lock = threading.Lock()
_bundle = None


def extract_features(temp, rh, dt_hours):
    temp = np.asarray(temp, dtype=float)
    rh = np.asarray(rh, dtype=float)
    if temp.size == 0:
        raise ValueError("empty sensor stream")
    dt = np.broadcast_to(np.asarray(dt_hours, dtype=float), temp.shape)
    above = temp > T_THRESH
    edges = np.diff(np.concatenate([[0], above.astype(int), [0]]))
    runs = [float(dt[a:b].sum()) for a, b in zip(np.where(edges == 1)[0], np.where(edges == -1)[0])]
    return {
        "mean_temp": float(temp.mean()), "max_temp": float(temp.max()), "std_temp": float(temp.std()),
        "degree_hours": float(np.sum(np.maximum(0.0, temp - T_THRESH) * dt)),
        "excursion_hours": float(dt[above].sum()), "n_excursions": len(runs),
        "longest_excursion_h": max(runs) if runs else 0.0,
        "mean_rh": float(rh.mean()), "max_rh": float(rh.max()), "elapsed_h": float(dt.sum()),
    }


def with_context(features, product, n_handoffs):
    out = dict(features)
    out["n_handoffs"] = n_handoffs
    for name in PRODUCTS:
        out["prod_" + name] = int(product == name)
    return out


def simulate_shipment(rng, sid, product=None, fault=None, hours=None):
    product = product or str(rng.choice(list(PRODUCTS)))
    hours = hours or float(rng.uniform(20, 60))
    n = int(hours * 60 / STEP_MIN)
    t_h = np.arange(n) * STEP_MIN / 60.0
    temp = np.empty(n)
    temp[0] = T_REF + rng.normal(0, 0.4)
    for i in range(1, n):
        temp[i] = T_REF + 0.92 * (temp[i - 1] - T_REF) + rng.normal(0, 0.18)
    n_handoffs = int(rng.integers(2, 5))
    for m in np.sort(rng.uniform(0.1, 0.9, n_handoffs)) * n:
        if rng.random() < 0.55:
            dur, amp, i0 = int(rng.integers(2, 9)), rng.uniform(2.0, 8.0), int(m)
            for k in range(dur):
                if i0 + k < n:
                    temp[i0 + k] += amp * np.exp(-k / (dur * 0.8))
    has_fault = rng.random() < 0.35 if fault is None else bool(fault)
    if has_fault:
        i0 = int(rng.uniform(0.1, 0.8) * n)
        dur, amp = int(rng.integers(8, 48)), rng.uniform(6.0, 18.0)
        ramp = np.minimum(1.0, np.arange(dur) / max(1, dur * 0.3))
        for k in range(dur):
            if i0 + k < n:
                temp[i0 + k] += amp * ramp[k]
    rh = np.clip(86 + rng.normal(0, 2.5, n) + 0.6 * (temp - T_REF), 60, 100)
    frac = np.linspace(0, 1, n)
    seg = np.minimum((frac * (len(ROUTE) - 1)).astype(int), len(ROUTE) - 2)
    w = frac * (len(ROUTE) - 1) - seg
    lat = np.array([ROUTE[s][0] * (1 - x) + ROUTE[s + 1][0] * x for s, x in zip(seg, w)]) + rng.normal(0, 0.003, n)
    lon = np.array([ROUTE[s][1] * (1 - x) + ROUTE[s + 1][1] * x for s, x in zip(seg, w)]) + rng.normal(0, 0.003, n)
    return {
        "sid": sid, "product": product, "t_h": t_h, "temp_true": temp, "rh_true": rh,
        "temp_obs": temp + rng.normal(0, 0.3, n), "rh_obs": np.clip(rh + rng.normal(0, 1.0, n), 0, 100),
        "lat": lat, "lon": lon, "n_handoffs": n_handoffs, "noise_mult": float(np.exp(rng.normal(0, 0.08))),
    }


def consumed_fraction(s, upto):
    p = PRODUCTS[s["product"]]
    rate = p["q10"] ** ((s["temp_true"][:upto] - T_REF) / 10.0)
    rate = rate * (1 + 0.02 * np.maximum(0, s["rh_true"][:upto] - 90))
    return float(np.sum(rate) * (STEP_MIN / 60.0) / (p["sl_days"] * 24.0) * s["noise_mult"])


def build_table(shipments, cuts=(0.25, 0.5, 0.75, 1.0)):
    rows = []
    dt = STEP_MIN / 60.0
    for s in shipments:
        n = len(s["t_h"])
        for c in cuts:
            k = max(12, int(n * c))
            f = with_context(extract_features(s["temp_obs"][:k], s["rh_obs"][:k], dt), s["product"], s["n_handoffs"])
            used = consumed_fraction(s, k)
            nominal = (k * dt) / (PRODUCTS[s["product"]]["sl_days"] * 24.0) * s["noise_mult"]
            f.update(sid=s["sid"], remaining_frac=float(np.clip(1.0 - used, 0.0, 1.0)), at_risk=int(used - nominal > 0.03))
            rows.append(f)
    return pd.DataFrame(rows)


def sl_days(df):
    return df[["prod_" + p for p in PRODUCTS]].values @ np.array([v["sl_days"] for v in PRODUCTS.values()])


@dataclass
class ModelBundle:
    reg_rf: object
    reg_gb: object
    clf: object
    meta: dict

    def predict(self, features):
        x = pd.DataFrame([features])[FEATS]
        frac = float(np.clip((self.reg_rf.predict(x)[0] + self.reg_gb.predict(x)[0]) / 2, 0.0, 1.0))
        return frac, float(self.clf.predict_proba(x)[0, 1])


def fit(table, meta=None):
    reg_rf = RandomForestRegressor(n_estimators=30, max_depth=8, random_state=3, n_jobs=1).fit(table[FEATS], table["remaining_frac"])
    reg_gb = GradientBoostingRegressor(n_estimators=100, max_depth=3, learning_rate=0.1, random_state=3).fit(table[FEATS], table["remaining_frac"])
    clf = VotingClassifier([
        ("rf", RandomForestClassifier(n_estimators=30, max_depth=6, random_state=3)),
        ("gb", GradientBoostingClassifier(n_estimators=60, max_depth=3, learning_rate=0.1, random_state=3)),
    ], voting="soft").fit(table[FEATS], table["at_risk"])
    return ModelBundle(reg_rf, reg_gb, clf, meta or {})


def train_bundle(n_ship=None, seed=42):
    n_ship = n_ship or DEFAULT_SHIPMENTS
    rng = np.random.default_rng(seed)
    table = build_table([simulate_shipment(rng, f"TRAIN-{i:04d}") for i in range(n_ship)])
    tr, te = next(GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=7).split(table, groups=table["sid"]))
    train, test = table.iloc[tr], table.iloc[te]
    probe = fit(train)
    pred_frac = (probe.reg_rf.predict(test[FEATS]) + probe.reg_gb.predict(test[FEATS])) / 2
    mae_days = float(mean_absolute_error(test["remaining_frac"] * sl_days(test), pred_frac * sl_days(test)))
    f1 = float(f1_score(test["at_risk"], (probe.clf.predict_proba(test[FEATS])[:, 1] >= 0.5).astype(int)))
    meta = {"trained_on": "simulated shipments", "n_shipments": n_ship, "seed": seed, "trained_at": time.time(),
            "holdout_mae_days": round(mae_days, 4), "holdout_f1": round(f1, 4), "validated_on_real_data": False}
    return fit(table, meta)


def load_bundle():
    global _bundle
    with _lock:
        if _bundle is None:
            if MODEL_PATH.exists():
                _bundle = joblib.load(MODEL_PATH)
            else:
                _bundle = train_bundle()
                MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
                joblib.dump(_bundle, MODEL_PATH)
        return _bundle


def reset_bundle():
    global _bundle
    with _lock:
        _bundle = None
