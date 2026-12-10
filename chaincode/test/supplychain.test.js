
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const SupplyChain = require('../lib/supplychain');

// ==========================================
// 1. SIMULATION DU REGISTRE FABRIC
// ==========================================

function createEnvironment() {
    const state = new Map();
    const history = new Map();

    let currentOrg = 'Org1MSP';
    let txCounter = 0;

    function iterator(entries) {
        let index = 0;

        return {
            async next() {
                if (index >= entries.length) {
                    return { done: true };
                }

                return {
                    value: entries[index++],
                    done: false
                };
            },

            async close() {}
        };
    }

    const ctx = {
        clientIdentity: {
            getMSPID: () => currentOrg
        },

        stub: {
            async getState(key) {
                return state.get(key) || Buffer.alloc(0);
            },

            async putState(key, value) {
                state.set(key, Buffer.from(value));

                if (!history.has(key)) {
                    history.set(key, []);
                }

                txCounter++;

                history.get(key).push({
                    txId: `tx-${txCounter}`,
                    timestamp: {
                        seconds: 1800000000 + txCounter,
                        nanos: 0
                    },
                    isDelete: false,
                    value: Buffer.from(value)
                });
            },

            getTxTimestamp() {
                return {
                    seconds: 1800000000 + txCounter,
                    nanos: 0
                };
            },

            async getStateByRange() {
                return iterator(
                    [...state.entries()].map(([key, value]) => ({
                        key,
                        value
                    }))
                );
            },

            async getHistoryForKey(key) {
                return iterator(history.get(key) || []);
            }
        }
    };

    return {
        contract: new SupplyChain(),
        ctx,

        setOrg(org) {
            currentOrg = org;
        }
    };
}

// ==========================================
// 2. FONCTIONS DE PREPARATION
// ==========================================

async function createProduct(env) {
    env.setOrg('Org1MSP');

    return JSON.parse(
        await env.contract.CreateProduct(
            env.ctx,
            'P001',
            'Lenovo ThinkPad',
            'LOT-2027-01',
            '10',
            'Casablanca'
        )
    );
}

async function prepareShipment(env) {
    await createProduct(env);

    await env.contract.PrepareShipment(
        env.ctx, 'P001'
    );
}

async function startTransport(env) {
    await prepareShipment(env);

    env.setOrg('Org2MSP');

    await env.contract.AcceptShipment(
        env.ctx, 'P001'
    );
}

async function deliverProduct(env) {
    await startTransport(env);

    await env.contract.MarkDelivered(
        env.ctx, 'P001'
    );
}

async function receiveProduct(env) {
    await deliverProduct(env);

    env.setOrg('Org3MSP');

    await env.contract.ConfirmReception(
        env.ctx, 'P001', '10'
    );
}

// ==========================================
// 3. CREATION ET MODIFICATION
// ==========================================

test('01 - Creation valide du produit', async () => {
    const env = createEnvironment();
    const product = await createProduct(env);

    assert.equal(product.id, 'P001');
    assert.equal(product.name, 'Lenovo ThinkPad');
    assert.equal(product.batchNumber, 'LOT-2027-01');
    assert.equal(product.quantity, 10);
    assert.equal(product.origin, 'Casablanca');
    assert.equal(product.status, 'CREATED');
    assert.equal(product.currentOwner, 'Org1MSP');
    assert.equal(product.auditStatus, 'PENDING');
    assert.equal(product.receivedQuantity, null);
});

test('02 - Refuser un produit duplique', async () => {
    const env = createEnvironment();

    await createProduct(env);

    await assert.rejects(
        () => createProduct(env),
        /existe deja/
    );
});

test('03 - Refuser une quantite negative', async () => {
    const env = createEnvironment();

    await assert.rejects(
        () => env.contract.CreateProduct(
            env.ctx, 'P001', 'Laptop',
            'LOT-01', '-5', 'Casablanca'
        ),
        /Quantite invalide/
    );
});

test('04 - Refuser un champ obligatoire vide', async () => {
    const env = createEnvironment();

    await assert.rejects(
        () => env.contract.CreateProduct(
            env.ctx, 'P001', '',
            'LOT-01', '10', 'Casablanca'
        ),
        /Champ obligatoire/
    );
});

test('05 - Modification avant expedition', async () => {
    const env = createEnvironment();

    await createProduct(env);

    const product = JSON.parse(
        await env.contract.UpdateProduct(
            env.ctx, 'P001', 'Lenovo T450',
            'LOT-02', '15', 'Rabat'
        )
    );

    assert.equal(product.name, 'Lenovo T450');
    assert.equal(product.quantity, 15);
    assert.equal(product.batchNumber, 'LOT-02');
    assert.equal(product.origin, 'Rabat');
    assert.equal(product.location, 'Rabat');
});

test('06 - Refuser une modification apres preparation', async () => {
    const env = createEnvironment();

    await prepareShipment(env);

    await assert.rejects(
        () => env.contract.UpdateProduct(
            env.ctx, 'P001', 'Laptop',
            'LOT-02', '20', 'Rabat'
        ),
        /Transition de statut interdite/
    );
});

// ==========================================
// 4. EXPEDITION ET TRANSPORT
// ==========================================

test('07 - Preparation de expedition', async () => {
    const env = createEnvironment();

    await createProduct(env);

    const product = JSON.parse(
        await env.contract.PrepareShipment(
            env.ctx, 'P001'
        )
    );

    assert.equal(product.status, 'READY_FOR_SHIPMENT');
});

test('08 - Acceptation par le transporteur', async () => {
    const env = createEnvironment();

    await prepareShipment(env);
    env.setOrg('Org2MSP');

    const product = JSON.parse(
        await env.contract.AcceptShipment(
            env.ctx, 'P001'
        )
    );

    assert.equal(product.status, 'IN_TRANSIT');
    assert.equal(product.currentOwner, 'Org2MSP');
});

test('09 - Refuser un transport sans preparation', async () => {
    const env = createEnvironment();

    await createProduct(env);
    env.setOrg('Org2MSP');

    await assert.rejects(
        () => env.contract.AcceptShipment(
            env.ctx, 'P001'
        ),
        /Transition de statut interdite/
    );
});

test('10 - Mise a jour de localisation', async () => {
    const env = createEnvironment();

    await startTransport(env);

    const product = JSON.parse(
        await env.contract.UpdateLocation(
            env.ctx, 'P001', 'Marrakech'
        )
    );

    assert.equal(product.location, 'Marrakech');
    assert.equal(product.status, 'IN_TRANSIT');
});

test('11 - Livraison par le transporteur', async () => {
    const env = createEnvironment();

    await startTransport(env);

    const product = JSON.parse(
        await env.contract.MarkDelivered(
            env.ctx, 'P001'
        )
    );

    assert.equal(product.status, 'DELIVERED');
});

test('12 - Refuser une livraison directe', async () => {
    const env = createEnvironment();

    await createProduct(env);
    env.setOrg('Org2MSP');

    await assert.rejects(
        () => env.contract.MarkDelivered(
            env.ctx, 'P001'
        ),
        /Transition de statut interdite/
    );
});

// ==========================================
// 5. RECEPTION PAR LE MAGASIN
// ==========================================

test('13 - Reception complete', async () => {
    const env = createEnvironment();

    await deliverProduct(env);
    env.setOrg('Org3MSP');

    const product = JSON.parse(
        await env.contract.ConfirmReception(
            env.ctx, 'P001', '10'
        )
    );

    assert.equal(product.status, 'RECEIVED');
    assert.equal(product.receivedQuantity, 10);
    assert.equal(product.currentOwner, 'Org3MSP');
});

test('14 - Reception partielle', async () => {
    const env = createEnvironment();

    await deliverProduct(env);
    env.setOrg('Org3MSP');

    const product = JSON.parse(
        await env.contract.ConfirmReception(
            env.ctx, 'P001', '8'
        )
    );

    assert.equal(product.receivedQuantity, 8);
    assert.equal(product.quantity, 10);
});

test('15 - Refuser une quantite recue excessive', async () => {
    const env = createEnvironment();

    await deliverProduct(env);
    env.setOrg('Org3MSP');

    await assert.rejects(
        () => env.contract.ConfirmReception(
            env.ctx, 'P001', '12'
        ),
        /Quantite recue superieure/
    );
});

test('16 - Refuser une quantite recue negative', async () => {
    const env = createEnvironment();

    await deliverProduct(env);
    env.setOrg('Org3MSP');

    await assert.rejects(
        () => env.contract.ConfirmReception(
            env.ctx, 'P001', '-1'
        ),
        /Quantite invalide/
    );
});

test('17 - Refuser une reception avant livraison', async () => {
    const env = createEnvironment();

    await startTransport(env);
    env.setOrg('Org3MSP');

    await assert.rejects(
        () => env.contract.ConfirmReception(
            env.ctx, 'P001', '10'
        ),
        /Transition de statut interdite/
    );
});

// ==========================================
// 6. AUDIT
// ==========================================

test('18 - Audit APPROVED', async () => {
    const env = createEnvironment();

    await receiveProduct(env);
    env.setOrg('Org4MSP');

    const product = JSON.parse(
        await env.contract.SubmitAudit(
            env.ctx, 'P001', 'APPROVED', 'Conforme'
        )
    );

    assert.equal(product.auditStatus, 'APPROVED');
    assert.equal(product.auditNote, 'Conforme');
    assert.equal(product.status, 'RECEIVED');
});

test('19 - Audit REJECTED', async () => {
    const env = createEnvironment();

    await receiveProduct(env);
    env.setOrg('Org4MSP');

    const product = JSON.parse(
        await env.contract.SubmitAudit(
            env.ctx, 'P001', 'REJECTED', 'Non conforme'
        )
    );

    assert.equal(product.auditStatus, 'REJECTED');
});

test('20 - Refuser un statut audit invalide', async () => {
    const env = createEnvironment();

    await receiveProduct(env);
    env.setOrg('Org4MSP');

    await assert.rejects(
        () => env.contract.SubmitAudit(
            env.ctx, 'P001', 'INVALID', 'Test'
        ),
        /Statut audit invalide/
    );
});

test('21 - Modification audit autorisee dans V2', async () => {
    const env = createEnvironment();

    await receiveProduct(env);
    env.setOrg('Org4MSP');

    await env.contract.SubmitAudit(
        env.ctx, 'P001', 'APPROVED', 'Conforme'
    );

    const product = JSON.parse(
        await env.contract.SubmitAudit(
            env.ctx, 'P001', 'REJECTED', 'Nouvelle verification'
        )
    );

    assert.equal(product.auditStatus, 'REJECTED');
});

// ==========================================
// 7. CONTROLE DES PERMISSIONS
// ==========================================

test('22 - Refuser creation par Org2, Org3 et Org4', async () => {
    const env = createEnvironment();

    for (const org of ['Org2MSP', 'Org3MSP', 'Org4MSP']) {
        env.setOrg(org);

        await assert.rejects(
            () => env.contract.CreateProduct(
                env.ctx, 'P001', 'Laptop',
                'LOT-01', '10', 'Casablanca'
            ),
            /Organisation non autorisee/
        );
    }
});

test('23 - Refuser preparation par transporteur', async () => {
    const env = createEnvironment();

    await createProduct(env);
    env.setOrg('Org2MSP');

    await assert.rejects(
        () => env.contract.PrepareShipment(
            env.ctx, 'P001'
        ),
        /Organisation non autorisee/
    );
});

test('24 - Refuser livraison par magasin', async () => {
    const env = createEnvironment();

    await startTransport(env);
    env.setOrg('Org3MSP');

    await assert.rejects(
        () => env.contract.MarkDelivered(
            env.ctx, 'P001'
        ),
        /Organisation non autorisee/
    );
});

test('25 - Refuser reception par auditeur', async () => {
    const env = createEnvironment();

    await deliverProduct(env);
    env.setOrg('Org4MSP');

    await assert.rejects(
        () => env.contract.ConfirmReception(
            env.ctx, 'P001', '10'
        ),
        /Organisation non autorisee/
    );
});

test('26 - Refuser audit par les autres organisations', async () => {
    const env = createEnvironment();

    await receiveProduct(env);

    for (const org of ['Org1MSP', 'Org2MSP', 'Org3MSP']) {
        env.setOrg(org);

        await assert.rejects(
            () => env.contract.SubmitAudit(
                env.ctx, 'P001', 'APPROVED', 'Test'
            ),
            /Organisation non autorisee/
        );
    }
});

// ==========================================
// 8. CONSULTATION ET HISTORIQUE
// ==========================================

test('27 - Lecture par les quatre organisations', async () => {
    const env = createEnvironment();

    await createProduct(env);

    for (const org of [
        'Org1MSP', 'Org2MSP', 'Org3MSP', 'Org4MSP'
    ]) {
        env.setOrg(org);

        const product = JSON.parse(
            await env.contract.ReadProduct(
                env.ctx, 'P001'
            )
        );

        assert.equal(product.id, 'P001');
    }
});

test('28 - Refuser lecture produit inexistant', async () => {
    const env = createEnvironment();

    await assert.rejects(
        () => env.contract.ReadProduct(
            env.ctx, 'UNKNOWN'
        ),
        /Produit introuvable/
    );
});

test('29 - Liste des produits', async () => {
    const env = createEnvironment();

    await createProduct(env);

    const products = JSON.parse(
        await env.contract.GetAllProducts(env.ctx)
    );

    assert.equal(products.length, 1);
    assert.equal(products[0].id, 'P001');
});

test('30 - Historique complet du cycle de vie', async () => {
    const env = createEnvironment();

    await receiveProduct(env);
    env.setOrg('Org4MSP');

    await env.contract.SubmitAudit(
        env.ctx, 'P001', 'APPROVED', 'Conforme'
    );

    const history = JSON.parse(
        await env.contract.GetProductHistory(
            env.ctx, 'P001'
        )
    );

    assert.equal(history.length, 6);

    assert.deepEqual(
        history.map(entry => entry.value.status),
        [
            'CREATED',
            'READY_FOR_SHIPMENT',
            'IN_TRANSIT',
            'DELIVERED',
            'RECEIVED',
            'RECEIVED'
        ]
    );

    assert.equal(
        history[5].value.auditStatus,
        'APPROVED'
    );
});

