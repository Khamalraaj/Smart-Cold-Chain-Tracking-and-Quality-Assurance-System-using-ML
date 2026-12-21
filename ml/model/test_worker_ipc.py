import subprocess, json, time

worker = subprocess.Popen(
    ["K:\\downloads\\logiq\\.venv\\Scripts\\python.exe", "worker.py"],
    cwd="K:\\downloads\\logiq\\logiq\\ml",
    stdin=subprocess.PIPE,
    stdout=subprocess.PIPE,
    text=True
)

# Read ready signal
ready_line = worker.stdout.readline()
ready = json.loads(ready_line)
print("Worker ready signal:", json.dumps(ready, indent=2))

# Send a predict request (same format mlWorker.js sends)
req = {
    "id": 1,
    "features": {
        "product": "dairy",
        "temps": [4.0]*60 + [7.5]*20,
        "rh": [85.0]*80,
        "handoffs": 2,
        "dt_h": 0.1667
    }
}
worker.stdin.write(json.dumps(req) + "\n")
worker.stdin.flush()

result_line = worker.stdout.readline()
result = json.loads(result_line)
print("\nPrediction result:", json.dumps(result, indent=2))

worker.terminate()
print("\nWorker IPC test PASSED!")

