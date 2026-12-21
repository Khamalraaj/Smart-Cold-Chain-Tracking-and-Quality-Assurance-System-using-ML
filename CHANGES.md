# Changes for the CryoSync paper

## Version 3: 3D diorama
Added an interactive procedural 3D island diorama to the About page (see the README section "3D diorama"). New: `frontend/src/cryosync/island/*`, `frontend/src/components/IslandDiorama.jsx`, `test/island.test.mjs`, dependency `three`. `frontend/src/pages/AboutPage.jsx` gets a lazy-loaded section above "Problem". Nothing else changed.

## Version 2: blockchain removed
The Ethereum smart contract, MetaMask flow and on-chain anchoring are gone. Custody integrity now rests on the SHA-256 hash-chained records only.

Removed:
- `blockchain/` (Hardhat project, contract, artifacts, deploy script) and `ChainProof_Remix.sol`.
- `utils/blockchain.js`, `models/CustodyAnchor.js`, and all on-chain calls in `routes/handoff.js`, `utils/custodyService.js`, `utils/riskEngine.js` and `scratch/demo_spoilage.js`.
- `frontend/src/api/blockchain.js`, the `ethers` dependency (backend and frontend), the ethers script tag in `frontend/index.html`, and the MetaMask prompts in the handoff, shipment-creation, sign-off and details pages.
- Environment variables `CHAIN_RPC_URL`, `CHAIN_PRIVATE_KEY`, `CONTRACT_ADDRESS`, `CRYOSYNC_ANCHOR_ONCHAIN`.

Replaced:
- Document checks (`POST /api/handoff/verify-document`) now compare the uploaded file's hash with the hash sealed in the custody chain and require the chain to verify. Previously they asked the smart contract.
- "Blockchain Verified" labels and copy in the UI now say "Custody Chain Verified" / "hash-chained"; the shipment page shows the custody panel instead of a contract proof.
- Manager approvals and deliveries are sealed as custody events (their hashes replace the old transaction hashes).
- The fake `DOC-...` random value that the handoff page sent as a document hash is gone.

Consequence to be aware of: with no external ledger, truncation or a full rewrite of a shipment's chain is only detected when the head hash is checked against a copy kept elsewhere (the QR code, or a head hash you store separately). The write-once guard in `CustodyEvent` is enforced by Mongoose, not by MongoDB itself; give the application's database user insert and read permissions only.

## Added (CryoSync)
- `shared/cryosyncCore.js`: exposure features, kinetic (Q10) estimate, product-class mapping, stream simulator. `npm run sync-core` generates the browser copy `frontend/src/cryosync/core.js`; a test fails if the two drift.
- `ml/`: random forest + gradient boosting ensemble (remaining shelf-life fraction, at-risk probability), trained on simulated shipments, served by a persistent Python worker (`utils/mlWorker.js`) with timeouts and a kinetic fallback.
- `utils/riskEngine.js`: assessment, status from risk (green < 30%, amber < 70%, red >= 70%), three-level alert escalation. The fixed temperature rule is kept as `ruleStatus`.
- `models/Reading.js`, `routes/sensor.js`: validated batch ingest with a device key, simulate endpoint for demos, `scripts/send-readings.js`.
- `models/CustodyEvent.js`, `utils/custodyChain.js`, `utils/custodyService.js`, `routes/custody.js`: hash-chained custody events, public truth trail without identities, head prefix, QR PNG, verification with an optional anchor.
- `models/Alert.js`: stored alerts with acknowledge; `utils/sendAlert.js` now stores every alert and sends WhatsApp through Twilio when configured (it only logged to the console before).
- Frontend: CryoSync risk panel with temperature chart, custody chain panel (verify, anchor check, QR, tamper demo), public page `/trail/:id`, pure-JS SHA-256 fallback for pages where `crypto.subtle` is unavailable (plain http).
- `.env.example`, `CHANGES.md`, updated `README.md` and `API_REFERENCE.md`, `npm test` (45 tests).

## Changed (CryoSync)
- Shipment creation, handoffs, sign-off, reroute and delivery append custody events; handoff and override temperatures are stored as readings; the monitor re-assesses from readings instead of inventing a temperature in place. `SENSOR_MODE=simulate` (default outside production) keeps the old demo behaviour by adding synthetic readings through the same path.
- `models/Shipment.js`: new fields for product class, risk score, remaining fraction, degree-hours, assessment method, custody head.
- `routes/shipment.js`, `routes/handoff.js`, `routes/alert.js`, `server.js`: wired to the above; `/api/health` added. Existing response fields are kept; new ones are added.
- `frontend/src/api/api.js`: same function signatures, now backed by the CryoSync engine; the single-reading rule is used until 12 readings exist.

## Problems found in the original project (fixed or flagged)
- Fixed: `utils/ml_bridge.py` loaded models from an absolute path on one developer's Mac, so that ML prediction could not work on any other machine. It now uses the `test model` folder next to the project (or `LEGACY_MODEL_DIR`). That legacy single-snapshot model is no longer in the main path.
- Flagged: the frontend never calls the Express backend (it uses localStorage), so the two halves are not connected.
- Flagged: `.env` held live-looking credentials and was inside the archive. It is not included in the returned zip; rotate any Twilio or database credentials that may have been shared.
- Flagged: `README.md` described a Dockerfile and `docker-compose.yml` that are not in the repository (the README has been rewritten); `frontend/src/pages/DocumentVerify.jsx` imports a `verifyDocument` function that `api.js` does not export (the page is not routed, so the build ignores it).

## Not done
- Frontend is not yet connected to the backend API.
- Firebase Authentication and a MongoDB role with insert-only permission were not set up.
- No tests were run against a real MongoDB; route tests use an in-memory stand-in. The UI was checked in a simulated browser (jsdom) and has not been viewed in a real browser.
- The model has only been trained on simulated data.
