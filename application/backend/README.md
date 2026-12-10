# SupplyChain Backend V2

Application backend de tracabilite des produits
avec Hyperledger Fabric.

## 1. Technologies

- Hyperledger Fabric 2.5.16
- Hyperledger Fabric CA 1.5.17
- Node.js 22
- Express
- Fabric Gateway
- gRPC et TLS
- JWT
- bcrypt
- Helmet
- CORS
- Express Rate Limit
- Supertest

## 2. Organisations

| Organisation | MSP | Role | Port API | Port Peer |
|---|---|---|---|---|
| Fournisseur | Org1MSP | FOURNISSEUR | 3000 | 7051 |
| Transporteur | Org2MSP | TRANSPORTEUR | 3000 | 9051 |
| Magasin | Org3MSP | MAGASIN | 3000 | 11051 |
| Auditeur | Org4MSP | AUDITEUR | 3001 | 13051 |

## 3. Architecture du backend

backend/
    config/
        fabric.js
        environments/
    controllers/
        authController.js
        productController.js
    middleware/
        authMiddleware.js
    routes/
        authRoutes.js
        productRoutes.js
    services/
        fabricService.js
    utils/
        errorHandler.js
    tests/
        api.test.js
        test-connection.js
    docs/
        API.md
    server.js
    package.json
    package-lock.json
    .env.example
    .gitignore
    README.md

## 4. Installation

Prerequis :

- Node.js 22
- npm
- Peer Fabric operationnel
- Certificats TLS
- Identite Fabric de l'organisation
- Canal supplychannel
- Chaincode supplychain

Installer les dependances :

```bash
npm ci
```

## 5. Configuration

Choisir le modele correspondant a son organisation.

Exemple pour Org1 :

```bash
cp config/environments/org1.env.example .env
chmod 600 .env
```

Pour Org2, Org3 ou Org4, utiliser le fichier
correspondant.

Ne pas remplacer un fichier .env deja configure.

Completer les variables suivantes :

- TLS_CERT_PATH
- CERT_PATH
- KEY_PATH
- JWT_SECRET
- AUTH_PASSWORD_HASH

Verifier egalement :

- MSP_ID
- PEER_ENDPOINT
- PEER_HOST_ALIAS
- AUTH_USERNAME
- AUTH_ROLE
- CORS_ORIGINS

Chaque organisation doit utiliser sa propre
identite Fabric et ses propres secrets.

## 6. Securite

Generer un secret JWT different pour chaque backend.

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Conserver le resultat uniquement dans JWT_SECRET
du fichier .env local.

Generer un hash bcrypt du mot de passe local.
Ne jamais enregistrer le mot de passe en clair
dans le code source.

Ne jamais partager :

- Le fichier .env
- Les cles privees Fabric
- Les mots de passe
- Les secrets JWT
- Les tokens JWT

## 7. Demarrage

```bash
npm start
```

Verification locale :

```bash
curl http://localhost:3000/api/health
```

Pour Org4, utiliser le port 3001.

Le champ blockchainConnected indique si
la consultation du registre a reussi.

## 8. Fonctions metier

### Fournisseur

- CreateProduct
- UpdateProduct
- PrepareShipment

### Transporteur

- AcceptShipment
- UpdateLocation
- MarkDelivered

### Magasin

- ConfirmReception

### Auditeur

- SubmitAudit

### Toutes les organisations

- ReadProduct
- GetAllProducts
- GetProductHistory

## 9. Cycle de vie du produit

CREATED
-> READY_FOR_SHIPMENT
-> IN_TRANSIT
-> DELIVERED
-> RECEIVED

Statuts audit :

- PENDING
- APPROVED
- REJECTED

## 10. Documentation API

Consulter :

docs/API.md

Toutes les routes metier necessitent un token JWT.

## 11. Tests automatises

```bash
npm test
```

Les tests API utilisent des services Fabric simules.

Test de connexion au peer :

```bash
npm run test:connection
```

La validation complete necessite le canal partage
et le chaincode deploye sur le reseau distribue.

## 12. Deploiement distribue

Architecture proposee :

- PC1 : Org1 et Orderer
- PC2 : Org2
- PC3 : Org3, Org4 et frontend

Org3 et Org4 doivent utiliser des processus backend,
des configurations et des identites distincts.

Les adresses IP, les domaines, les pare-feu,
les origines CORS et HTTPS doivent etre configures
avant les communications entre ordinateurs.

Les backends restent accessibles localement
par defaut avec HOST=127.0.0.1.

## 13. Version

Backend : 2.0.0
Chaincode : 2.0.0
Canal : supplychannel
Chaincode name : supplychain
