'use strict';

const service = require('../services/fabricService');
const { handleFabricError } = require('../utils/errorHandler');

// ==========================================
// FONCTIONS UTILITAIRES
// ==========================================

function isText(value) {
    return typeof value === 'string' && value.trim().length > 0;
}

function badRequest(res, message) {
    return res.status(400).json({
        success: false,
        message
    });
}

function checkOrganization(req, res, allowedOrg) {
    if (
        process.env.MSP_ID !== allowedOrg ||
        req.user?.organization !== allowedOrg
    ) {
        res.status(403).json({
            success: false,
            message: 'Organisation non autorisee'
        });

        return false;
    }

    return true;
}

function validProduct(body) {
    return (
        isText(body.name) &&
        isText(body.batchNumber) &&
        isText(body.origin) &&
        Number.isSafeInteger(body.quantity) &&
        body.quantity > 0
    );
}

// ==========================================
// 01 - CREATION : FOURNISSEUR
// ==========================================

async function createProduct(req, res) {
    try {
        if (!checkOrganization(req, res, 'Org1MSP')) return;

        const body = req.body || {};

        if (!isText(body.id) || !validProduct(body)) {
            return badRequest(res, 'Donnees du produit invalides');
        }

        const product = await service.createProduct(
            body.id.trim(),
            body.name.trim(),
            body.batchNumber.trim(),
            body.quantity,
            body.origin.trim()
        );

        return res.status(201).json({
            success: true,
            data: product
        });

    } catch (error) {
        return handleFabricError(res, error);
    }
}

// ==========================================
// 02 - MODIFICATION : FOURNISSEUR
// ==========================================

async function updateProduct(req, res) {
    try {
        if (!checkOrganization(req, res, 'Org1MSP')) return;

        const body = req.body || {};

        if (!validProduct(body)) {
            return badRequest(res, 'Donnees du produit invalides');
        }

        const product = await service.updateProduct(
            req.params.id,
            body.name.trim(),
            body.batchNumber.trim(),
            body.quantity,
            body.origin.trim()
        );

        return res.json({
            success: true,
            data: product
        });

    } catch (error) {
        return handleFabricError(res, error);
    }
}

// ==========================================
// 03 - PREPARATION : FOURNISSEUR
// ==========================================

async function prepareShipment(req, res) {
    try {
        if (!checkOrganization(req, res, 'Org1MSP')) return;

        const product = await service.prepareShipment(
            req.params.id
        );

        return res.json({
            success: true,
            data: product
        });

    } catch (error) {
        return handleFabricError(res, error);
    }
}

// ==========================================
// 04 - ACCEPTATION : TRANSPORTEUR
// ==========================================

async function acceptShipment(req, res) {
    try {
        if (!checkOrganization(req, res, 'Org2MSP')) return;

        const product = await service.acceptShipment(
            req.params.id
        );

        return res.json({
            success: true,
            data: product
        });

    } catch (error) {
        return handleFabricError(res, error);
    }
}

// ==========================================
// 05 - LOCALISATION : TRANSPORTEUR
// ==========================================

async function updateLocation(req, res) {
    try {
        if (!checkOrganization(req, res, 'Org2MSP')) return;

        const { location } = req.body || {};

        if (!isText(location)) {
            return badRequest(res, 'Localisation invalide');
        }

        const product = await service.updateLocation(
            req.params.id,
            location.trim()
        );

        return res.json({
            success: true,
            data: product
        });

    } catch (error) {
        return handleFabricError(res, error);
    }
}

// ==========================================
// 06 - LIVRAISON : TRANSPORTEUR
// ==========================================

async function markDelivered(req, res) {
    try {
        if (!checkOrganization(req, res, 'Org2MSP')) return;

        const product = await service.markDelivered(
            req.params.id
        );

        return res.json({
            success: true,
            data: product
        });

    } catch (error) {
        return handleFabricError(res, error);
    }
}

// ==========================================
// 07 - RECEPTION : MAGASIN
// ==========================================

async function confirmReception(req, res) {
    try {
        if (!checkOrganization(req, res, 'Org3MSP')) return;

        const { receivedQuantity } = req.body || {};

        if (
            !Number.isSafeInteger(receivedQuantity) ||
            receivedQuantity < 0
        ) {
            return badRequest(res, 'Quantite recue invalide');
        }

        const product = await service.confirmReception(
            req.params.id,
            receivedQuantity
        );

        return res.json({
            success: true,
            data: product
        });

    } catch (error) {
        return handleFabricError(res, error);
    }
}

// ==========================================
// 08 - AUDIT : AUDITEUR
// ==========================================

async function submitAudit(req, res) {
    try {
        if (!checkOrganization(req, res, 'Org4MSP')) return;

        const { auditStatus, auditNote } = req.body || {};

        if (!['APPROVED', 'REJECTED'].includes(auditStatus)) {
            return badRequest(res, 'Statut audit invalide');
        }

        if (!isText(auditNote)) {
            return badRequest(res, 'Note audit obligatoire');
        }

        const product = await service.submitAudit(
            req.params.id,
            auditStatus,
            auditNote.trim()
        );

        return res.json({
            success: true,
            data: product
        });

    } catch (error) {
        return handleFabricError(res, error);
    }
}

// ==========================================
// 09 - CONSULTATION : TOUS
// ==========================================

async function readProduct(req, res) {
    try {
        const product = await service.readProduct(
            req.params.id
        );

        return res.json({
            success: true,
            data: product
        });

    } catch (error) {
        return handleFabricError(res, error);
    }
}

// ==========================================
// 10 - LISTE DES PRODUITS : TOUS
// ==========================================

async function getAllProducts(req, res) {
    try {
        const products = await service.getAllProducts();

        return res.json({
            success: true,
            data: products
        });

    } catch (error) {
        return handleFabricError(res, error);
    }
}

// ==========================================
// 11 - HISTORIQUE : TOUS
// ==========================================

async function getProductHistory(req, res) {
    try {
        const history = await service.getProductHistory(
            req.params.id
        );

        return res.json({
            success: true,
            data: history
        });

    } catch (error) {
        return handleFabricError(res, error);
    }
}

// ==========================================
// EXPORTATION DES CONTROLEURS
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
