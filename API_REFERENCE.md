# ChainProof API Reference
## Base URL: http://localhost:5000/api

---

## AUTH

### Register
POST /auth/register
Body: { name, email, password, role, phone }
Roles: mediator | manager | senior_manager | retailer | consumer
Returns: { _id, name, email, role, token }

### Login
POST /auth/login
Body: { email, password }
Returns: { _id, name, email, role, token }

---

## SHIPMENT
All routes need: Header → Authorization: Bearer <token>

### Create Shipment
POST /shipment/create
Roles: manager, mediator
Body: { producerName, goodsType, origin, destination, temperatureThreshold, initialTemperature }
Returns: { message, shipment }
Also: starts the custody chain, stores the initial temperature as a reading and derives `productClass` from `goodsType`.

### Get All Shipments (for map dashboard)
GET /shipment/all
Returns: [ ...shipments ] with status: green | amber | red

### Get Single Shipment + Full Trail (public — no auth needed)
GET /shipment/:shipmentId
Returns: { shipment, handoffs: [...], custody }   (custody = chain verification summary)

### Approve Reroute
PATCH /shipment/reroute/:shipmentId
Roles: manager, senior_manager
Returns: { message, rerouteDestination, address }

### Override Temperature (DEMO ONLY)
PATCH /shipment/override-temperature/:shipmentId
Roles: manager
Body: { temperature }
Returns: { message, temperature, status, assessment }   (stored as a reading, then re-assessed)

### Mark Delivered
PATCH /shipment/deliver/:shipmentId
Roles: manager, senior_manager
Seals the custody chain. Returns: { message, custodyHead, headPrefix }

---

## HANDOFF
All routes need: Header → Authorization: Bearer <token>
Use multipart/form-data for document upload

### Log Handoff (mediator)
POST /handoff/log
Form fields: { shipmentId, temperature, locationName, locationLat, locationLng, mediatorSignature (base64), notes }
File field: document (any file)
Returns: { message, handoff, documentHash, shipmentStatus, assessment, custodyEvent: { eventNo, hash } }
The handoff temperature becomes a sensor reading and the handoff is sealed in the custody chain.

### Manager Sign-off
PATCH /handoff/sign/:handoffId
Body: { managerSignature (base64), approved (true/false), notes }
Returns: { message, custodyEvent: { eventNo, hash } }

### Verify Document (tamper check)
POST /handoff/verify-document
Form fields: { savedHash }
File field: document
Checks that the file's SHA-256 equals savedHash, that a handoff with this hash exists, that it is sealed in the custody chain, and that the chain verifies.
Returns: { isGenuine, status: GENUINE | TAMPERED, message, newHash, savedHash, custodyRecord: { shipmentId, eventNo, chainValid } | null }

### Get Pending Sign-offs
GET /handoff/pending
Roles: manager, senior_manager
Returns: [ ...handoffs awaiting manager approval ]

### Get Handoffs for Shipment (public)
GET /handoff/:shipmentId
Returns: [ ...handoffs in order ]

---

## ALERTS

### Send Manual Alert
POST /alert/send
Roles: manager
Body: { shipmentId, level (1|2|3) }

### Get All Anomalies
GET /alert/anomalies
Returns: [ ...red and amber shipments ]

---

## SHIPMENT STATUS COLORS
With 12 or more readings the status comes from the CryoSync spoilage risk:
green  → risk below 30%
amber  → risk 30% to 70% (warning)
red    → risk at or above 70% (alert threshold, CRYOSYNC_RISK_THRESHOLD)
With fewer readings the old fixed-temperature rule is used (amber within 2°C of the threshold, red at or above it).
`ruleStatus` always holds the fixed-rule status for comparison.

## ALERT LEVELS
1 → Warning — approaching limit → WhatsApp to manager
2 → Breach — limit crossed → urgent WhatsApp + reroute suggestion
3 → Critical — no action in 15min → escalated to senior manager

---

## CRYOSYNC ADDITIONS

### Assessment (read-only)
GET /shipment/:shipmentId/assessment
Auth: any signed-in user
Returns: { assessment, status, ruleStatus }
assessment = { status: ok | insufficient_data, method: ensemble | kinetic_fallback | rule, riskScore, remainingFraction,
remainingDays, degreeHours, excursionHours, nExcursions, maxTemp, threshold, kineticReference, model }
method `ensemble` = trained random forest + gradient boosting via the Python worker (trained on simulated shipments).
method `kinetic_fallback` = Q10 exposure model, used when the Python worker is unavailable.

### Sensor readings
POST /sensor/:shipmentId/readings
Auth: header `x-device-key: <DEVICE_KEY>` or a manager / senior_manager / mediator token
Body: { readings: [ { ts (ISO string or epoch s/ms), temperature (C), humidity (%), lat, lng } ] }   max 2000 per request
Returns 201: { ingested, assessment, status, alertLevel, alert }
Validation: temperature -60..80, humidity 0..100. 422 on invalid data.

GET /sensor/:shipmentId/readings?limit=1000      (signed-in users) -> readings in time order

POST /sensor/:shipmentId/simulate                (manager, senior_manager) demo helper
Body: { fault: true|false, hours: 3..96, seed }  adds a simulated stream and re-assesses

### Custody chain
GET /custody/:shipmentId                         (public consumer truth trail, no identities)
Query: ?head=<hash prefix>  checks the chain against an anchor held outside the database
Returns: { shipmentId, verification: { valid, events, brokenAt, head, anchorMatch }, events: [...], product, origin, destination, thermal }

GET /custody/:shipmentId/verify?anchor=          (signed-in users) full records with chain verification
GET /custody/:shipmentId/anchor                  { headPrefix, url } for printing on the QR code
GET /custody/:shipmentId/qr                      PNG QR code pointing to the consumer page with the head prefix

Event types: created, creation_approved, handoff, signoff, reroute, delivered.
Each record stores canonical JSON, the previous hash and hash = SHA-256(prevHash + body). Records are write-once at the model layer.

### Alerts
GET /alert?open=1                                (signed-in users) stored alerts, newest first
POST /alert/:id/ack                              (manager, senior_manager) acknowledge and stop escalation

### Health
GET /api/health -> { status, sensorMode, riskThreshold, ml: { running, model, lastFailure } }
