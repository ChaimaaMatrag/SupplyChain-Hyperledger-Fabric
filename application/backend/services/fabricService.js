'use strict';

const { connectFabric } = require('../config/fabric');

// ==========================================
// EXECUTION DES TRANSACTIONS FABRIC
// ==========================================

async function executeTransaction(type, name, ...args) {

    const { gateway, client, contract } = await connectFabric();

    try {
        let result;

        if (type === 'submit') {
            result = await contract.submitTransaction(
                name, ...args
            );
        } else if (type === 'evaluate') {
            result = await contract.evaluateTransaction(
                name, ...args
            );
        } else {
            throw new Error('Type de transaction invalide');
        }

        const decoded = Buffer.from(result).toString('utf8');

        return decoded ? JSON.parse(decoded) : null;

    } finally {
        gateway.close();
        client.close();
    }
}

// ==========================================
// ORG1 - FOURNISSEUR
// ==========================================

async function createProduct(id, name, batchNumber, quantity, origin) {

    return executeTransaction(
        'submit',
        'CreateProduct',
        id,
        name,
        batchNumber,
        String(quantity),
        origin
    );
}

async function updateProduct(id, name, batchNumber, quantity, origin) {

    return executeTransaction(
        'submit',
        'UpdateProduct',
        id,
        name,
        batchNumber,
        String(quantity),
        origin
    );
}

async function prepareShipment(id) {

    return executeTransaction(
        'submit',
        'PrepareShipment',
        id
    );
}

// ==========================================
// ORG2 - TRANSPORTEUR
// ==========================================

async function acceptShipment(id) {

    return executeTransaction(
        'submit',
        'AcceptShipment',
        id
    );
}

async function updateLocation(id, location) {

    return executeTransaction(
        'submit',
        'UpdateLocation',
        id,
        location
    );
}

async function markDelivered(id) {

    return executeTransaction(
        'submit',
        'MarkDelivered',
        id
    );
}

// ==========================================
// ORG3 - MAGASIN
// ==========================================

async function confirmReception(id, receivedQuantity) {

    return executeTransaction(
        'submit',
        'ConfirmReception',
        id,
        String(receivedQuantity)
    );
}

// ==========================================
// ORG4 - AUDITEUR
// ==========================================

async function submitAudit(id, auditStatus, auditNote) {

    return executeTransaction(
        'submit',
        'SubmitAudit',
        id,
        auditStatus,
        auditNote
    );
}

// ==========================================
// CONSULTATION - TOUTES LES ORGANISATIONS
// ==========================================

async function readProduct(id) {

    return executeTransaction(
        'evaluate',
        'ReadProduct',
        id
    );
}

async function getAllProducts() {

    return executeTransaction(
        'evaluate',
        'GetAllProducts'
    );
}

async function getProductHistory(id) {

    return executeTransaction(
        'evaluate',
        'GetProductHistory',
        id
    );
}

// ==========================================
// EXPORTATION DES SERVICES
// ==========================================

module.exports = {
    createProduct,
    updateProduct,
    prepareShipment,
    acceptShipment,
    updateLocation,
    markDelivered,
    confirmReception,
    submitAudit,
    readProduct,
    getAllProducts,
    getProductHistory
};
