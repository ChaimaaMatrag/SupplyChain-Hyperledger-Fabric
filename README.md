# SupplyChain — Hyperledger Fabric

![Fabric](https://img.shields.io/badge/Hyperledger_Fabric-2.5.16-blue) ![Node](https://img.shields.io/badge/Node.js-22-green) ![Chaincode](https://img.shields.io/badge/Chaincode-2.0.0-blue) ![Tests](https://img.shields.io/badge/Tests-68%2F68_passed-brightgreen)

## Overview

A permissioned blockchain application for supply chain traceability, developed as a collaborative academic project at ENSA El Jadida. The network was deployed across four physical computers connected through Tailscale. Products are tracked from creation through transportation, warehouse reception and auditing.

## Architecture

```mermaid
flowchart TB
    O[Ordering service] --- C[supplychannel]
    C --- P1[Org1 - Supplier peer]
    C --- P2[Org2 - Transporter peer]
    C --- P3[Org3 - Warehouse peer]
    C --- P4[Org4 - Auditor peer]
    C --- SC[SupplyChain chaincode V2]
    UI[Web interface] --> API[Express REST API]
    API --> G[Fabric Gateway - gRPC and TLS]
    G --> P3
```

The client connection illustrates Org3. Each organization has its own Fabric identity and local peer.

## Business workflow

```mermaid
flowchart LR
    A[CREATED] --> B[READY_FOR_SHIPMENT]
    B --> C[IN_TRANSIT]
    C --> D[DELIVERED]
    D --> E[RECEIVED]
    E --> F{Audit result}
    F --> G[APPROVED]
    F --> H[REJECTED]
```

Audit results are stored separately from the logistics status, which remains `RECEIVED` after auditing.

| Organization | Role | Transactions |
|---|---|---|
| Org1MSP | Supplier | CreateProduct, UpdateProduct, PrepareShipment |
| Org2MSP | Transporter | AcceptShipment, UpdateLocation, MarkDelivered |
| Org3MSP | Warehouse | ConfirmReception |
| Org4MSP | Auditor | SubmitAudit |
| All organizations | Consultation | ReadProduct, GetAllProducts, GetProductHistory |

The smart contract validates organization permissions, quantities and lifecycle transitions. Product history provides transaction-level traceability.

## Technology stack

| Layer | Technologies |
|---|---|
| Blockchain | Hyperledger Fabric 2.5.16, LevelDB, MSP |
| Smart contract | JavaScript, Fabric Contract API |
| Backend | Node.js, Express, Fabric Gateway |
| Communication | REST, gRPC, TLS |
| Security | JWT, bcrypt, Helmet, CORS, rate limiting |
| Frontend | HTML, CSS, JavaScript |
| Infrastructure | Docker, Docker Compose, Tailscale, Ubuntu/WSL2 |
| Testing | Native Node.js test runner, Supertest |

## Repository structure

```text
application/
  backend/
  frontend/
chaincode/
  lib/
  test/
network/
  compose/
  config/
  scripts/
docs/
  tests/
README.md
.gitignore
```

## Testing and validation

| Component | Passed | Failed |
|---|---:|---:|
| Chaincode V2 | 30 | 0 |
| Backend REST API | 38 | 0 |
| Total | 68 | 0 |

All 68 automated tests passed locally on December 10, 2026. They cover lifecycle transitions, authorization, invalid quantities, partial reception, audit validation, product history, JWT authentication, input validation and HTTP security. These suites use simulated dependencies where appropriate; they are not 68 live distributed blockchain transactions.

## Getting started

### Prerequisites

Node.js 22, npm, Docker, Docker Compose, Fabric 2.5.16 binaries and configuration, Bash, jq, Python 3, and network connectivity between organizations.

### Run automated tests

From the repository root:

```bash
(cd chaincode && npm ci && npm test)
(cd application/backend && npm ci && npm test)
```

### Configure the Org3 network

This repository contains the Org3 deployment configuration, not the complete four-organization infrastructure. A live deployment requires the other peers, ordering service, generated identities, TLS certificates, channel block and shared chaincode package. These must be prepared and distributed securely by the network administrators.

```bash
cp network/compose/.env.example network/compose/.env
```

Fill in the network addresses locally. Configure host resolution and set `FABRIC_HOME` to the directory containing the Fabric binaries and configuration. With the required artifacts in place and connectivity validated, use the scripts in `network/scripts/` to start Org3, join the channel and install the shared chaincode package. Chaincode approval and commitment require coordination with the other organizations.

### Start the backend

```bash
cd application/backend
npm ci
cp config/environments/org3.env.example .env
```

Set the certificate and private-key paths, JWT secret and authentication password hash in the local `.env`. Ensure the peer is running and the chaincode is committed before starting the backend:

```bash
npm start
```

### Start the frontend

In a separate terminal, from the repository root:

```bash
cd application/frontend
python3 -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080/pages/magasin.html for the warehouse interface.

## Security and limitations

Generated identities, private keys, environment secrets and deployment artifacts are excluded from version control. Fabric MSP enforces organization-level permissions, TLS protects blockchain communications, and JWT protects authenticated API routes. The application is an academic prototype and requires further security hardening before production use. The complete network and ledger are not reproduced by cloning this repository alone.

## Personal contribution — Chaimaa Matrag

**Org3 — Warehouse / Magasin**

- SupplyChain V2 smart contract development and business rules.
- Organization-based authorization and warehouse reception logic.
- Development of 30 chaincode unit tests.
- Configuration and deployment of the Org3 peer.
- Local backend and frontend integration with Org3.
- Validation of distributed blockchain transactions.

## Academic context

Master in Data Science and Artificial Intelligence — ENSA El Jadida, 2026–2027.

Collaborative academic blockchain project.
