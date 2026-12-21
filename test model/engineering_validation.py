import os
import pickle
import time
import warnings

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split

from evaluate_models import build_eval_dataset, load_artifacts, prepare_features

warnings.filterwarnings("ignore")


def evaluate_model(name, model, X_test, y_test, threshold):
    t0 = time.perf_counter()
    probabilities = model.predict_proba(X_test)[:, 1]
    latency_ms = (time.perf_counter() - t0) * 1000.0 / len(X_test)
    predictions = (probabilities >= threshold).astype(int)

    acc = accuracy_score(y_test, predictions)
    prec = precision_score(y_test, predictions, zero_division=0)
    rec = recall_score(y_test, predictions, zero_division=0)
    f1 = f1_score(y_test, predictions, zero_division=0)
    roc_auc = roc_auc_score(y_test, probabilities)
    pr_auc = average_precision_score(y_test, probabilities)
    cm = confusion_matrix(y_test, predictions)

    print(f"\n=== {name} (threshold={threshold:.2f}) ===")
    print(f"Accuracy  : {acc:.4f}")
    print(f"Precision : {prec:.4f}")
    print(f"Recall    : {rec:.4f}")
    print(f"F1 Score  : {f1:.4f}")
    print(f"ROC-AUC   : {roc_auc:.4f}")
    print(f"PR-AUC    : {pr_auc:.4f}")
    print(f"Latency   : {latency_ms:.4f} ms/sample")
    print("Confusion Matrix:")
    print(cm)
    return {
        "name": name,
        "threshold": threshold,
        "accuracy": acc,
        "precision": prec,
        "recall": rec,
        "f1": f1,
        "roc_auc": roc_auc,
        "pr_auc": pr_auc,
        "latency_ms": latency_ms,
        "cm": cm,
    }


def find_best_threshold(model, X_val, y_val, min_precision=0.80):
    val_probabilities = model.predict_proba(X_val)[:, 1]
    best_threshold = 0.50
    best_recall = -1.0
    found = False

    for threshold in np.arange(0.05, 0.96, 0.01):
        predictions = (val_probabilities >= threshold).astype(int)
        precision = precision_score(y_val, predictions, zero_division=0)
        recall = recall_score(y_val, predictions, zero_division=0)
        if precision >= min_precision and recall > best_recall:
            best_recall = recall
            best_threshold = float(threshold)
            found = True

    return best_threshold, best_recall, found


def main():
    encoders, scaler, pretrained_clf, _ = load_artifacts()
    model_cols = list(pretrained_clf.feature_names_in_)

    df = build_eval_dataset(encoders, scaler, n_samples=600, seed=42)
    X = prepare_features(df, encoders, scaler, model_cols)
    y = df["spoiled_ref"].to_numpy()

    # Split dataset into training (60%), validation (20%), and testing (20%)
    X_train, X_temp, y_train, y_temp = train_test_split(
        X, y, test_size=0.40, stratify=y, random_state=42
    )
    X_val, X_test, y_val, y_test = train_test_split(
        X_temp, y_temp, test_size=0.50, stratify=y_temp, random_state=42
    )

    print(f"Dataset split: train={len(X_train)}, val={len(X_val)}, test={len(X_test)}")
    print(f"Positive class rate (spoiled=1): train={y_train.mean():.3f}, val={y_val.mean():.3f}, test={y_test.mean():.3f}")

    # 1. Pre-trained existing artifact (spoilage_model.pkl) on X_test
    pre_thr, pre_val_rec, pre_found = find_best_threshold(pretrained_clf, X_val, y_val, min_precision=0.80)
    print(f"\nPre-trained spoilage_model.pkl best threshold (prec>=0.80): {pre_thr:.2f} (val recall={pre_val_rec:.4f}, found={pre_found})")
    evaluate_model("Pre-trained spoilage_model.pkl (Default 0.50)", pretrained_clf, X_test, y_test, 0.50)
    evaluate_model("Pre-trained spoilage_model.pkl (Threshold-Tuned)", pretrained_clf, X_test, y_test, pre_thr)

    # 2. Original Random Forest model trained on X_train (Section 12.4)
    original_model = RandomForestClassifier(
        n_estimators=150,
        random_state=42,
    )
    original_model.fit(X_train, y_train)

    # 3. Class-weighted Random Forest model trained on X_train (Section 12.4)
    improved_model = RandomForestClassifier(
        n_estimators=150,
        class_weight={0: 1, 1: 4},
        random_state=42,
    )
    improved_model.fit(X_train, y_train)

    best_threshold, best_recall, found = find_best_threshold(improved_model, X_val, y_val, min_precision=0.80)
    print(f"\nImproved RF selected threshold (prec>=0.80): {best_threshold:.2f} (val recall={best_recall:.4f}, found={found})")

    evaluate_model("Original Random Forest (same split, thr=0.50)", original_model, X_test, y_test, 0.50)
    evaluate_model("Improved Random Forest (weighted + tuned thr)", improved_model, X_test, y_test, best_threshold)


if __name__ == "__main__":
    main()
