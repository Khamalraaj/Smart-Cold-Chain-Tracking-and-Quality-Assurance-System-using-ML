import argparse
import sys
import time
from pathlib import Path

import joblib
import pandas as pd

import cryosync_ml as ml


def main():
    parser = argparse.ArgumentParser(description="Train the CryoSync spoilage ensemble")
    parser.add_argument("--ships", type=int, default=None, help="simulated shipments (default 1500)")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--csv", help="labelled real data: model feature columns plus remaining_frac and at_risk")
    args = parser.parse_args()
    if args.csv:
        table = pd.read_csv(args.csv)
        missing = [c for c in ml.FEATS + ["remaining_frac", "at_risk"] if c not in table.columns]
        if missing:
            sys.exit(f"CSV is missing columns: {', '.join(missing)}")
        bundle = ml.fit(table, {"trained_on": f"labelled data from {Path(args.csv).name}", "n_rows": len(table),
                                "trained_at": time.time(), "validated_on_real_data": False})
    else:
        bundle = ml.train_bundle(args.ships, args.seed)
    ml.MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, ml.MODEL_PATH)
    print(f"saved {ml.MODEL_PATH}")
    print(bundle.meta)


if __name__ == "__main__":
    main()
