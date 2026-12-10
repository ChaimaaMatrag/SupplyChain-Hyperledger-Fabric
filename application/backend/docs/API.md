# SupplyChain API REST V2

## 1. Informations generales

- Version : 2.0.0
- Blockchain : Hyperledger Fabric 2.5.16
- Canal : supplychannel
- Chaincode : supplychain
- Backend : Node.js et Express
- Communication : Fabric Gateway
- Format des donnees : JSON
- Authentification : JWT Bearer

## 2. Organisations

| Organisation | MSP | Role |
|---|---|---|
| Fournisseur | Org1MSP | FOURNISSEUR |
| Transporteur | Org2MSP | TRANSPORTEUR |
| Magasin | Org3MSP | MAGASIN |
| Auditeur | Org4MSP | AUDITEUR |

## 3. Adresses des backends

Adresses locales :

- Org1 : http://localhost:3000
- Org2 : http://localhost:3000
- Org3 : http://localhost:3000
- Org4 : http://localhost:3001

Les adresses IP definitives seront configurees
pendant les tests du reseau distribue.

Chaque backend utilise sa propre identite Fabric.

## 4. Authentification

POST /api/auth/login

Corps JSON :

{
    "username": "transporteur",
    "password": "<mot-de-passe>"
}

Reponse HTTP 200 :

{
    "success": true,
    "message": "Connexion reussie",
    "token": "<JWT>",
    "user": {
        "username": "transporteur",
        "role": "TRANSPORTEUR",
        "organization": "Org2MSP"
    }
}

Toutes les routes /api/products necessitent :

Authorization: Bearer <JWT>
Content-Type: application/json

Duree de validite du token : 2 heures.

## 5. Modele du produit

{
    "docType": "product",
    "id": "P001",
    "name": "Huile olive",
    "batchNumber": "LOT001",
    "quantity": 100,
    "origin": "El Jadida",
    "status": "CREATED",
    "currentOwner": "Org1MSP",
    "location": "El Jadida",
    "receivedQuantity": null,
    "auditStatus": "PENDING",
    "auditNote": "",
    "createdAt": "<date ISO 8601>",
    "updatedAt": "<date ISO 8601>"
}

## 6. Cycle de vie

CREATED
    -> READY_FOR_SHIPMENT
    -> IN_TRANSIT
    -> DELIVERED
    -> RECEIVED

Statuts audit :

- PENDING
- APPROVED
- REJECTED

L'audit ne modifie pas le statut logistique.

## 7. Routes API

| Methode | Route | Fonction | Organisation |
|---|---|---|---|
| POST | /api/products | CreateProduct | Org1 |
| PUT | /api/products/:id | UpdateProduct | Org1 |
| PUT | /api/products/:id/prepare | PrepareShipment | Org1 |
| PUT | /api/products/:id/accept | AcceptShipment | Org2 |
| PUT | /api/products/:id/location | UpdateLocation | Org2 |
| PUT | /api/products/:id/deliver | MarkDelivered | Org2 |
| PUT | /api/products/:id/receive | ConfirmReception | Org3 |
| POST | /api/products/:id/audit | SubmitAudit | Org4 |
| GET | /api/products/:id | ReadProduct | Toutes |
| GET | /api/products | GetAllProducts | Toutes |
| GET | /api/products/:id/history | GetProductHistory | Toutes |

## 8. Operations du fournisseur

### 8.1 Creation

POST /api/products

{
    "id": "P001",
    "name": "Huile olive",
    "batchNumber": "LOT001",
    "quantity": 100,
    "origin": "El Jadida"
}

Reponse : HTTP 201.
Statut obtenu : CREATED.

### 8.2 Modification

PUT /api/products/P001

{
    "name": "Huile olive bio",
    "batchNumber": "LOT001",
    "quantity": 120,
    "origin": "El Jadida"
}

Reponse : HTTP 200.
Autorisee uniquement au statut CREATED.

### 8.3 Preparation expedition

PUT /api/products/P001/prepare

Aucun corps JSON obligatoire.

Statut obtenu : READY_FOR_SHIPMENT.

## 9. Operations du transporteur

### 9.1 Acceptation expedition

PUT /api/products/P001/accept

Aucun corps JSON obligatoire.

Statut requis : READY_FOR_SHIPMENT.
Statut obtenu : IN_TRANSIT.

### 9.2 Actualisation localisation

PUT /api/products/P001/location

{
    "location": "Casablanca"
}

Statut requis : IN_TRANSIT.

### 9.3 Livraison

PUT /api/products/P001/deliver

Aucun corps JSON obligatoire.

Statut requis : IN_TRANSIT.
Statut obtenu : DELIVERED.

## 10. Operations du magasin

PUT /api/products/P001/receive

{
    "receivedQuantity": 118
}

Statut requis : DELIVERED.
Statut obtenu : RECEIVED.

La quantite recue doit etre un entier positif
ou nul et ne doit pas depasser la quantite initiale.

## 11. Operations de l'auditeur

POST /api/products/P001/audit

{
    "auditStatus": "REJECTED",
    "auditNote": "Deux unites manquantes"
}

Statut logistique requis : RECEIVED.

Valeurs autorisees :

- APPROVED
- REJECTED

La note audit est obligatoire.

## 12. Consultation

Toutes les organisations authentifiees peuvent utiliser :

GET /api/products

Retourne la liste des produits.

GET /api/products/P001

Retourne un produit.

GET /api/products/P001/history

Retourne l'historique des transactions du produit.

Exemple d'une entree historique :

{
    "txId": "<identifiant-transaction>",
    "timestamp": "<date ISO 8601>",
    "isDelete": false,
    "value": {
        "id": "P001",
        "status": "CREATED"
    }
}

Le champ value contient le produit complet.

## 13. Format des reponses

Succes :

{
    "success": true,
    "data": {}
}

Erreur :

{
    "success": false,
    "message": "Organisation non autorisee"
}

## 14. Codes HTTP

| Code | Signification |
|---|---|
| 200 | Operation reussie |
| 201 | Produit cree |
| 400 | Donnees invalides |
| 401 | Authentification invalide |
| 403 | Organisation non autorisee |
| 404 | Ressource introuvable |
| 409 | Conflit ou transition interdite |
| 429 | Trop de requetes |
| 500 | Erreur interne |
| 503 | Blockchain indisponible |

## 15. Verification du backend

GET /api/health

Permet de verifier la disponibilite du backend
et l'acces au registre blockchain.

Le champ blockchainConnected indique si
la consultation Fabric a reussi.

## 16. Securite

- Authentification JWT HS256
- Mots de passe proteges par bcrypt
- Protection HTTP Helmet
- CORS avec origines autorisees
- Limitation globale : 200 requetes / 15 minutes
- Connexion : 10 tentatives / 15 minutes
- Verification du MSP dans les controleurs
- Verification du MSP dans le chaincode
- Communication TLS avec les peers Fabric
- Certificats et cles privees non partages
- Secrets conserves dans le fichier .env

HTTPS devra proteger les communications HTTP
entre les ordinateurs lors du deploiement.

## 17. Integration frontend

Le frontend doit :

1. Selectionner le backend de l'organisation.
2. Authentifier l'utilisateur.
3. Recuperer le token JWT et le role.
4. Afficher les operations autorisees.
5. Ajouter le token aux requetes protegees.
6. Traiter les erreurs HTTP.
7. Actualiser les produits apres chaque transaction.
8. Afficher l'historique et les resultats audit.

Les restrictions du frontend ne remplacent pas
les controles du backend et du chaincode.

## 18. Tests

Commande :

npm test

Les tests automatises utilisent des services
Fabric simules et quatre organisations fictives.

Les tests d'integration sur le canal supplychannel
seront executes apres le deploiement du chaincode.

