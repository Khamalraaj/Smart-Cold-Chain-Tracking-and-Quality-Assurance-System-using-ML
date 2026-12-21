"""
CryoSync ML Worker — loaded by mlWorker.js via stdin/stdout JSON IPC.
Loads the pre-trained RF+GB ensemble from cryosync_bundle.joblib instead
of training from scratch, so startup is instant.
"""
import json
import sys
from pathlib import Path

import cryosync_core as core

# The pre-trained bundle lives next to this file in the model/ sub-folder
BUNDLE_DIR = Path(__file__).resolve().parent / "model"


def reply(obj):
    sys.stdout.write(json.dumps(obj) + "\n")
    sys.stdout.flush()


def main():
    # ── Load pre-trained bundle ──────────────────────────────────────────
    try:
        bundle = core.load_bundle(str(BUNDLE_DIR))
    except Exception as exc:
        reply({"ready": False, "error": f"model load failed: {exc}"})
        return 1

    cfg = bundle["config"]
    reply({
        "ready": True,
        "meta": {
            "source":                 "pre-trained (cryosync_bundle.joblib)",
            "sklearn_ver":            cfg.get("sklearn_version", "1.6.1"),
            "products":               list(cfg.get("products", {}).keys()),
            "metrics":                cfg.get("metrics", {}),
            "trained_on":             "simulated shipments",
            "validated_on_real_data": False,
        }
    })

    # ── Request loop ─────────────────────────────────────────────────────
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        req = {}
        try:
            req = json.loads(line)
            f   = req["features"]

            if "temps" in f:
                result = core.predict(
                    bundle,
                    temps    = f["temps"],
                    rh       = f["rh"],
                    handoffs = int(f.get("handoffs", f.get("n_handoffs", 0))),
                    product  = f["product"],
                    dt_h     = float(f.get("dt_h", 10.0 / 60.0)),
                )
            else:
                result = core.predict_from_features(bundle, f)

            reply({
                "id":                 req.get("id"),
                "remaining_fraction": result["remaining_fraction"],
                "remaining_days":     result["remaining_days"],
                "risk":               result["risk"],
                "alert":              result["alert"],
                "elapsed_h":          result["elapsed_h"],
            })

        except Exception as exc:
            reply({
                "id":    req.get("id") if isinstance(req, dict) else None,
                "error": str(exc),
            })

    return 0


if __name__ == "__main__":
    sys.exit(main())
