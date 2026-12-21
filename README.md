<div align="center">

<img src="docs/screenshots/hero-banner.jpg" alt="CryoSync Smart Cold Chain Banner" width="100%" />

# ❄️ CryoSync (ChainProof)

### Smart Cold Chain Tracking & Quality Assurance System using Machine Learning

**Real-time thermal risk monitoring • ML spoilage prediction • E-Nose gas scanning • SHA-256 tamper-evident custody chain • Interactive 3D diorama**

[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A518-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19.2-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8.0-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Express](https://img.shields.io/badge/Express-4.18-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%207-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Python](https://img.shields.io/badge/Python-scikit--learn%201.6.1-3776AB?style=flat-square&logo=python&logoColor=white)](https://scikit-learn.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.186-000000?style=flat-square&logo=three.js&logoColor=white)](https://threejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

[Features](#-key-features) • [Screenshots](#-visual-preview--screenshots) • [Architecture](#-system-architecture) • [Quick Start](#-quick-start) • [ML Performance](#-ml-model-performance) • [API](#-api-overview) • [Tests](#-running-tests)

</div>

---

## 📖 Overview

**CryoSync** (formerly ChainProof) tracks temperature-sensitive goods across a cold-chain logistics network, continuously estimates spoilage risk in transit, and maintains a **tamper-evident SHA-256 hash-chained custody record** of every handoff, approval, reroute, and delivery.

This version implements the design from *CryoSync: a lightweight smart cold chain tracking and quality assurance system using machine learning and tamper-evident custody verification* — replacing legacy blockchain/MetaMask contracts with a lightweight, verifiable hash-chain store and QR-anchored consumer truth trail.

---

## ✨ Key Features

| Feature | Description |
| :--- | :--- |
| **🌡️ Thermal Exposure Engine** | Computes degree-hours above 6 °C, excursion time, excursion count, longest excursion, humidity stats, and elapsed transit time (`shared/cryosyncCore.js`). |
| **🤖 ML Spoilage Prediction** | Lightweight **Random Forest + Gradient Boosting** ensemble served via a persistent Python worker (`ml/` + `utils/mlWorker.js`) returning remaining shelf life and at-risk probability. |
| **⚗️ Q10 Kinetic Fallback** | Automatically falls back to the physics-based Q10 kinetic exposure model when the Python worker is unavailable or disabled. |
| **👃 E-Nose Gas Scan Panel** | Evaluates MQ-series electronic nose sensor readings (`MQ2`–`MQ135`) via `utils/enosePredictor.js` and `utils/enose_bridge.py` to estimate freshness and gas risk. |
| **🔗 Tamper-Evident Custody Chain** | Write-once SHA-256 hash-chained events (`created`, `creation_approved`, `handoff`, `signoff`, `reroute`, `delivered`) detecting edits and mid-chain deletions. |
| **📱 QR Public Truth Trail** | Generates QR codes carrying a head-hash prefix pointing to `/trail/:id` so consumers can verify thermal history and chain integrity with no login or exposed identities. |
| **🚨 3-Level Alert Escalation** | Triggers alerts at risk ≥ 70% (`CRYOSYNC_RISK_THRESHOLD`): Level 1 (Warning), Level 2 (Breach + reroute suggestion), Level 3 (Critical escalation after 15 min). Stored in outbox with optional Twilio WhatsApp delivery. |
| **🏝️ Interactive 3D Diorama** | Procedural Three.js floating-island supply-chain scene (farm, warehouse, highway, customs gate, cold storage, retailer hub, harbor, moving reefer trucks, animated water, bloom, and live risk lighting). |
| **🔄 Dual Run Modes** | Works standalone in the browser (`localStorage` + browser engine) **or** with the full Express + MongoDB + Python ML backend (including zero-config in-memory MongoDB demo mode when `MONGO_URI` is unset). |

---

## 🖼️ Visual Preview & Screenshots

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/cold-chain-loading.jpg" alt="Cold chain loading scene" width="100%" />
      <br /><sub><b>Origin Loading</b> — Farm-to-reefer transition frame from the 3D scroll sequence</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/reefer-interior.jpg" alt="Refrigerated truck interior" width="100%" />
      <br /><sub><b>Active Cold Storage</b> — Temperature-controlled transit interior</sub>
    </td>
  </tr>
</table>

### Capturing Live App Screenshots

Want to add live dashboard, truth-trail, and 3D diorama screenshots to this README?

1. Start the app locally (see [Quick Start](#-quick-start)) and open `http://localhost:5173`.
2. Capture screenshots of the key views:
   - `docs/screenshots/home.png` — Landing page (`/`)
   - `docs/screenshots/dashboard.png` — Live route map & CryoSync risk panel (`/dashboard`)
   - `docs/screenshots/shipment-details.png` — Shipment details, E-Nose scan & custody chain (`/shipment/:id`)
   - `docs/screenshots/truth-trail.png` — Consumer QR truth trail (`/trail/:id`)
   - `docs/screenshots/about-3d.png` — Interactive 3D floating island diorama (`/about`)
3. Save them under `docs/screenshots/` and reference them with standard Markdown:
   ```markdown
   ![CryoSync Dashboard](docs/screenshots/dashboard.png)
   ```

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    IoT["IoT Sensors / Simulator\n(Temp, Humidity, GPS)"] -->|POST /api/sensor/:id/readings| API["Express API Server\n(server.js :5000)"]
    ENose["MQ E-Nose Readings"] -->|POST /api/sensor/enose-scan| API
    API --> Core["Exposure Core\n(shared/cryosyncCore.js)"]
    Core --> ML["Python ML Worker\n(RF + GB Ensemble)"]
    Core -.->|Fallback| Q10["Q10 Kinetic Model"]
    ML --> Risk["Risk Engine\n(green / amber / red)"]
    Q10 --> Risk
    Risk --> Alerts["Alert Outbox &\nOptional Twilio WhatsApp"]
    API --> Chain["SHA-256 Custody Chain\n(CustodyEvent)"]
    API --> DB[("MongoDB\n(or In-Memory Demo DB)")]
    Chain --> QR["QR Code + Head Prefix\n(/trail/:id)"]
    UI["React 19 + Vite + Three.js\n(frontend/ :5173)"] --> API
    QR --> UI
```

---

## 🧰 Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router 7, Three.js 0.186, Leaflet / React-Leaflet, `html5-qrcode`, `qrcode`, `lucide-react`, `react-signature-canvas` |
| **Backend** | Node.js (≥ 18), Express 4, Mongoose 7, `mongodb-memory-server` (demo fallback), JWT (`jsonwebtoken`), `bcryptjs`, `multer`, `node-cron`, `nodemailer`, Twilio |
| **Machine Learning** | Python 3, `scikit-learn` 1.6.1, `numpy`, `joblib` (RF + Gradient Boosting ensemble + MQ E-Nose bridge) |
| **Testing** | Node.js built-in test runner (`node --test`) — shared logic, custody chain, REST routes, Python worker, browser engine, and headless 3D island tests |

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** `>= 18` and `npm`
- **Python 3** (optional — without Python, the backend automatically uses `method: kinetic_fallback`)
- **MongoDB** (optional — if `MONGO_URI` is not set, `config/db.js` automatically starts an in-memory MongoDB instance via `mongodb-memory-server` for demo mode)

### 1. Clone the repository

```bash
git clone https://github.com/Khamalraaj/Smart-Cold-Chain-Tracking-and-Quality-Assurance-System-using-ML.git
cd Smart-Cold-Chain-Tracking-and-Quality-Assurance-System-using-ML
```

### 2. Backend Setup

```bash
cp .env.example .env    # Edit secrets, DEVICE_KEY, MONGO_URI, and PYTHON_BIN as needed
npm install
npm start               # Runs on http://localhost:5000
```

For auto-reload during development:

```bash
npm run dev
```

Verify the server is healthy:

```bash
curl http://localhost:5000/api/health
```

### 3. Python ML Worker Setup (Optional)

```bash
pip install -r ml/requirements.txt
npm run train-model     # Trains on 1,500 simulated shipments (also happens on first use)
```

> **Windows tip:** If using a virtual environment, set `PYTHON_BIN` in `.env` (or your shell) to your venv interpreter, e.g. `.venv\Scripts\python.exe`.

### 4. Frontend Setup

```bash
cd frontend
npm install
npm run dev             # Runs on http://localhost:5173
```

To expose the dev server on your local network:

```bash
npm run dev -- --host 0.0.0.0
```

### 5. Simulate Sensor Telemetry

Send a realistic stream of temperature/humidity readings (with `--fault` to trigger a refrigeration failure and test alert escalation):

```bash
node scripts/send-readings.js SHP-XXXX --fault --key <DEVICE_KEY>
```

---

## 🧭 App Routes

| Route | Access | Purpose |
| :--- | :--- | :--- |
| `/` | Public | Landing page (`HomePage`) |
| `/about` | Public | CryoSync overview & interactive 3D floating-island diorama |
| `/track` | Public | Public shipment lookup |
| `/trail/:id` | Public | Consumer QR truth trail & head-hash verification |
| `/login` | Public | Role-based authentication |
| `/driver-scan` | Public | Driver QR scan workflow |
| `/search` | Public | Consumer tracking & live Leaflet map |
| `/dashboard` | Protected | Operations dashboard (redirects by role) |
| `/shipment/:id` | Protected | Shipment details, risk panel, E-Nose scan & custody chain |
| `/create` | Manager / Senior Manager | Create new cold-chain shipment |
| `/signoff` | Manager / Senior Manager | Pending handoff approvals & signatures |
| `/handoff` | Mediator | Log custody handoff with document upload |

---

## ⚙️ Environment Variables

Copy `.env.example` to `.env` in the repository root. **Never commit `.env`.**

| Variable | Default / Example | Description |
| :--- | :--- | :--- |
| `PORT` | `5000` | Express server port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/chainproof` | MongoDB connection string (omit for in-memory demo mode) |
| `JWT_SECRET` | `change-me-to-a-long-random-string` | Secret key for signing JWT tokens |
| `DEVICE_KEY` | `change-me-device-key` | Required `x-device-key` header for IoT sensor ingestion |
| `SENSOR_MODE` | `simulate` | `simulate` (adds synthetic readings in dev) or `ingest` (posted readings only) |
| `CRYOSYNC_RISK_THRESHOLD` | `0.70` | Risk probability threshold for `red` status and alerts |
| `CRYOSYNC_ESCALATION_MINUTES` | `15` | Minutes before unacknowledged alert escalates to Level 3 |
| `PYTHON_BIN` | `python3` | Path to Python executable for ML & E-Nose workers |
| `CRYOSYNC_ML_DISABLED` | *(unset)* | Set to `1` to bypass Python ML and use Q10 kinetic fallback only |
| `CRYOSYNC_ML_SHIPMENTS` | `1500` | Number of simulated shipments used on initial model training |
| `PUBLIC_URL` | `http://localhost:5173` | Base URL embedded in QR codes and consumer truth-trail links |
| `TWILIO_*` | *(optional)* | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`, `MANAGER_WHATSAPP`, `SENIOR_MANAGER_WHATSAPP` |

---

## 📊 ML Model Performance

Recorded in `ml/model/cryosync_config.json` (selected config: **Micro** RF + Gradient Boosting ensemble, `scikit-learn==1.6.1`):

| Evaluation | Metric | Value |
| :--- | :--- | :--- |
| **Regression (simulated test set)** | MAE / RMSE / R² | **0.098 days** / **0.145 days** / **0.9958** |
| **Classification @ 0.70 threshold** | Accuracy / Precision / Recall / F1 / AUC | **97.0%** / **92.6%** / **86.3%** / **89.3%** / **0.996** |

> **Important disclaimer:** Labels come from a Q10 kinetic model trained on **simulated** shipments with illustrative product shelf-life assumptions (`leafy_greens: 7d`, `dairy: 12d`, `soft_fruit: 8d`). The model has **not** been validated on real-world shipment data, and probabilities are uncalibrated. `/api/health` and the UI surface this notice directly.

---

## 🔌 API Overview

Base URL: `http://localhost:5000/api` — see the full specification in [`API_REFERENCE.md`](API_REFERENCE.md).

| Group | Key Endpoints |
| :--- | :--- |
| **Health** | `GET /api/health` |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login` |
| **Shipments** | `POST /api/shipment/create`, `GET /api/shipment/all`, `GET /api/shipment/:id`, `GET /api/shipment/:id/assessment`, `PATCH /api/shipment/reroute/:id`, `PATCH /api/shipment/deliver/:id` |
| **Sensors** | `POST /api/sensor/:id/readings`, `GET /api/sensor/:id/readings`, `POST /api/sensor/:id/simulate`, `POST /api/sensor/enose-scan` |
| **Handoffs** | `POST /api/handoff/log`, `PATCH /api/handoff/sign/:id`, `POST /api/handoff/verify-document`, `GET /api/handoff/pending` |
| **Custody Chain** | `GET /api/custody/:id`, `GET /api/custody/:id/verify`, `GET /api/custody/:id/anchor`, `GET /api/custody/:id/qr` |
| **Alerts** | `GET /api/alert?open=1`, `POST /api/alert/send`, `POST /api/alert/:id/ack`, `GET /api/alert/anomalies` |

---

## 📁 Project Structure

```text
├── config/                 # MongoDB connection (+ in-memory fallback)
├── data/                   # Project datasets
├── docs/screenshots/       # README banners and preview images
├── frontend/               # React 19 + Vite + Three.js web application
│   ├── public/             # Static assets, 3D scroll sequence, videos
│   └── src/
│       ├── api/            # API & browser demo engine layer
│       ├── components/     # CryoSyncPanel, CustodyChainPanel, EnoseScanPanel, IslandDiorama, etc.
│       ├── cryosync/       # Shared browser core & Three.js floating-island scene
│       └── pages/          # Home, About (3D), Dashboard, ShipmentDetails, TruthTrail, etc.
├── middleware/             # JWT auth middleware
├── ml/                     # Python RF + GB ensemble training, worker, and config
├── models/                 # Mongoose schemas (Shipment, Handoff, Reading, CustodyEvent, Alert, User)
├── routes/                 # Express routes (auth, shipment, handoff, sensor, custody, alert)
├── scripts/                # Sensor simulator & shared-core sync utilities
├── shared/                 # Canonical CryoSync thermal exposure & Q10 core
├── test/                   # Automated Node.js test suite
├── test model/             # Legacy evaluation & validation scripts
├── utils/                  # Custody chain, risk engine, ML & E-Nose bridges, alert dispatch
├── API_REFERENCE.md        # Complete REST API documentation
├── CHANGES.md              # Detailed changelog (blockchain removal, CryoSync, 3D diorama)
└── server.js               # Express entry point
```

---

## 🧪 Running Tests

Run the full suite (shared logic, custody chain, REST routes with an in-memory model stand-in, Python worker, browser engine, and headless 3D island checks):

```bash
npm test
```

If you edit `shared/cryosyncCore.js`, regenerate the browser copy so tests stay green:

```bash
npm run sync-core
```

---

## ⚠️ Honest Limitations

- **Simulated ML data:** The ensemble is trained on synthetic shipments and has not been validated on real-world cold-chain telemetry.
- **No external blockchain:** With the Ethereum contract removed (see [`CHANGES.md`](CHANGES.md)), truncation or full rewrites of a custody chain are only detected when the head hash is verified against an external copy (such as the QR code prefix or separately stored head hash).
- **Database write-once guard:** `CustodyEvent` blocks updates/deletes at the Mongoose layer; in production, restrict the MongoDB application user to `insert` and `read` permissions.
- **Demo vs. backend wiring:** The frontend supports standalone `localStorage` demo mode for instant preview, while the Express API implements the full persistent pipeline with MongoDB and Python ML (certain endpoints such as E-Nose scan and email alerts call the backend directly).
- **Head-hash prefix:** QR codes carry a 64-bit head prefix; use a full hash or signed head for production deployments.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).

<div align="center">
  <sub>Built with ❤️ for safer, smarter, and verifiable cold-chain logistics.</sub>
</div>
