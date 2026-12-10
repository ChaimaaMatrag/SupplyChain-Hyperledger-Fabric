'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('node:crypto');

// ==========================================
// CONFIGURATION DE TEST
// ==========================================

process.env.MSP_ID = 'Org2MSP';
process.env.CHANNEL_NAME = 'supplychannel';
process.env.CHAINCODE_NAME = 'supplychain';
process.env.AUTH_USERNAME = 'test-user';
process.env.AUTH_ROLE = 'TRANSPORTEUR';
process.env.JWT_SECRET = crypto.randomBytes(64).toString('hex');
process.env.JWT_EXPIRES_IN = '2h';
process.env.AUTH_PASSWORD_HASH = bcrypt.hashSync('TestPassword123!', 4);
process.env.CORS_ORIGINS = 'http://localhost:5173';

const service = require('../services/fabricService');

const product = {
    docType: 'product',
    id: 'P001',
    name: 'Huile olive',
    batchNumber: 'LOT001',
    quantity: 100,
    origin: 'El Jadida',
    status: 'CREATED',
    currentOwner: 'Org1MSP',
    location: 'El Jadida',
    receivedQuantity: null,
    auditStatus: 'PENDING',
    auditNote: ''
};

let lastCall = null;

function mockService(name, result) {
    service[name] = async (...args) => {
        lastCall = { name, args };
        return result;
    };
}

mockService('createProduct', product);
mockService('updateProduct', product);
mockService('prepareShipment', {
    ...product, status: 'READY_FOR_SHIPMENT'
});
mockService('acceptShipment', {
    ...product, status: 'IN_TRANSIT',
    currentOwner: 'Org2MSP'
});
mockService('updateLocation', {
    ...product, location: 'Casablanca'
});
mockService('markDelivered', {
    ...product, status: 'DELIVERED'
});
mockService('confirmReception', {
    ...product, status: 'RECEIVED',
    receivedQuantity: 98,
    currentOwner: 'Org3MSP'
});
mockService('submitAudit', {
    ...product, status: 'RECEIVED',
    auditStatus: 'REJECTED',
    auditNote: 'Deux unites manquantes'
});
mockService('readProduct', product);
mockService('getAllProducts', [product]);
mockService('getProductHistory', [
    { txId: 'TX001', value: product }
]);

const app = require('../server');

// ==========================================
// IDENTITES SIMULEES
// ==========================================

const roles = {
    Org1MSP: 'FOURNISSEUR',
    Org2MSP: 'TRANSPORTEUR',
    Org3MSP: 'MAGASIN',
    Org4MSP: 'AUDITEUR'
};

function setOrganization(org) {
    process.env.MSP_ID = org;
    process.env.AUTH_ROLE = roles[org];
}

function token(expiresIn = '2h') {
    return jwt.sign({
        username: process.env.AUTH_USERNAME,
        role: process.env.AUTH_ROLE,
        organization: process.env.MSP_ID
    }, process.env.JWT_SECRET, {
        algorithm: 'HS256',
        expiresIn,
        issuer: 'supplychain-api',
        audience: process.env.MSP_ID
    });
}

function api(method, path, body) {
    const req = request(app)[method](path)
        .set('Authorization', 'Bearer ' + token());

    return body === undefined ? req : req.send(body);
}

const validProduct = {
    id: 'P001',
    name: 'Huile olive',
    batchNumber: 'LOT001',
    quantity: 100,
    origin: 'El Jadida'
};

// ==========================================
// TESTS GENERAUX ET AUTHENTIFICATION
// ==========================================

test('01 - Serveur accessible', async () => {
    await request(app).get('/').expect(200);
});

test('02 - Health check', async () => {
    const res = await request(app)
        .get('/api/health').expect(200);

    assert.equal(res.body.blockchainConnected, true);
});

test('03 - Route inconnue', async () => {
    await request(app).get('/inconnue').expect(404);
});

test('04 - Connexion valide', async () => {
    setOrganization('Org2MSP');

    const res = await request(app)
        .post('/api/auth/login')
        .send({
            username: 'test-user',
            password: 'TestPassword123!'
        }).expect(200);

    assert.ok(res.body.token);
    assert.equal(res.body.user.organization, 'Org2MSP');
});

test('05 - Mot de passe incorrect', async () => {
    await request(app)
        .post('/api/auth/login')
        .send({
            username: 'test-user',
            password: 'incorrect'
        }).expect(401);
});

test('06 - Token absent', async () => {
    await request(app)
        .get('/api/products').expect(401);
});

test('07 - Token invalide', async () => {
    await request(app)
        .get('/api/products')
        .set('Authorization', 'Bearer invalide')
        .expect(401);
});

test('08 - Token expire', async () => {
    await request(app)
        .get('/api/products')
        .set('Authorization', 'Bearer ' + token(-10))
        .expect(401);
});

// ==========================================
// TESTS DES 11 ROUTES METIER
// ==========================================

const operations = [
    {
        org: 'Org1MSP',
        method: 'post',
        path: '/api/products',
        body: validProduct,
        service: 'createProduct',
        args: ['P001', 'Huile olive', 'LOT001', 100, 'El Jadida'],
        status: 201
    },
    {
        org: 'Org1MSP',
        method: 'put',
        path: '/api/products/P001',
        body: validProduct,
        service: 'updateProduct',
        args: ['P001', 'Huile olive', 'LOT001', 100, 'El Jadida'],
        status: 200
    },
    {
        org: 'Org1MSP',
        method: 'put',
        path: '/api/products/P001/prepare',
        service: 'prepareShipment',
        args: ['P001'],
        status: 200
    },
    {
        org: 'Org2MSP',
        method: 'put',
        path: '/api/products/P001/accept',
        service: 'acceptShipment',
        args: ['P001'],
        status: 200
    },
    {
        org: 'Org2MSP',
        method: 'put',
        path: '/api/products/P001/location',
        body: { location: 'Casablanca' },
        service: 'updateLocation',
        args: ['P001', 'Casablanca'],
        status: 200
    },
    {
        org: 'Org2MSP',
        method: 'put',
        path: '/api/products/P001/deliver',
        service: 'markDelivered',
        args: ['P001'],
        status: 200
    },
    {
        org: 'Org3MSP',
        method: 'put',
        path: '/api/products/P001/receive',
        body: { receivedQuantity: 98 },
        service: 'confirmReception',
        args: ['P001', 98],
        status: 200
    },
    {
        org: 'Org4MSP',
        method: 'post',
        path: '/api/products/P001/audit',
        body: {
            auditStatus: 'REJECTED',
            auditNote: 'Deux unites manquantes'
        },
        service: 'submitAudit',
        args: ['P001', 'REJECTED', 'Deux unites manquantes'],
        status: 200
    }
];

for (const op of operations) {

    test('Autorisation - ' + op.service, async () => {
        setOrganization(op.org);
        lastCall = null;

        const res = await api(
            op.method, op.path, op.body
        ).expect(op.status);

        assert.equal(res.body.success, true);
        assert.deepEqual(lastCall, {
            name: op.service,
            args: op.args
        });
    });

    test('Interdiction - ' + op.service, async () => {
        for (const org of Object.keys(roles)) {
            if (org === op.org) continue;

            setOrganization(org);
            lastCall = null;

            await api(
                op.method, op.path, op.body
            ).expect(403);

            assert.equal(lastCall, null);
        }
    });
}

const reads = [
    ['/api/products', 'getAllProducts', []],
    ['/api/products/P001', 'readProduct', ['P001']],
    ['/api/products/P001/history', 'getProductHistory', ['P001']]
];

for (const [path, name, args] of reads) {
    test('Consultation toutes organisations - ' + name, async () => {
        for (const org of Object.keys(roles)) {
            setOrganization(org);
            lastCall = null;

            const res = await api('get', path).expect(200);

            assert.equal(res.body.success, true);
            assert.deepEqual(lastCall, { name, args });
        }
    });
}

// ==========================================
// VALIDATION DES DONNEES
// ==========================================

test('Produit invalide', async () => {
    setOrganization('Org1MSP');

    await api('post', '/api/products', {
        ...validProduct, quantity: -10
    }).expect(400);
});

test('Modification invalide', async () => {
    setOrganization('Org1MSP');

    await api('put', '/api/products/P001', {
        ...validProduct, batchNumber: ''
    }).expect(400);
});

test('Localisation vide', async () => {
    setOrganization('Org2MSP');

    await api('put', '/api/products/P001/location', {
        location: ''
    }).expect(400);
});

test('Quantite recue negative', async () => {
    setOrganization('Org3MSP');

    await api('put', '/api/products/P001/receive', {
        receivedQuantity: -5
    }).expect(400);
});

test('Statut audit invalide', async () => {
    setOrganization('Org4MSP');

    await api('post', '/api/products/P001/audit', {
        auditStatus: 'INVALID',
        auditNote: 'Test'
    }).expect(400);
});

test('Note audit vide', async () => {
    setOrganization('Org4MSP');

    await api('post', '/api/products/P001/audit', {
        auditStatus: 'APPROVED',
        auditNote: ''
    }).expect(400);
});

// ==========================================
// SECURITE HTTP
// ==========================================

test('JSON malforme', async () => {
    await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{"username":')
        .expect(400);
});

test('CORS autorise', async () => {
    const res = await request(app)
        .get('/')
        .set('Origin', 'http://localhost:5173')
        .expect(200);

    assert.equal(
        res.headers['access-control-allow-origin'],
        'http://localhost:5173'
    );
});

test('CORS origine non autorisee', async () => {
    const res = await request(app)
        .get('/')
        .set('Origin', 'https://example.com')
        .expect(200);

    assert.equal(
        res.headers['access-control-allow-origin'],
        undefined
    );
});

test('Protection Helmet', async () => {
    const res = await request(app).get('/').expect(200);

    assert.equal(
        res.headers['x-content-type-options'],
        'nosniff'
    );

    assert.equal(res.headers['x-powered-by'], undefined);
});

test('Limitation des tentatives de connexion', async () => {
    let limited = false;

    for (let i = 0; i < 11; i++) {
        const res = await request(app)
            .post('/api/auth/login')
            .send({
                username: 'test-user',
                password: 'incorrect'
            });

        if (res.status === 429) {
            limited = true;
            break;
        }

        assert.equal(res.status, 401);
    }

    assert.equal(limited, true);
});
