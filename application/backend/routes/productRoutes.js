'use strict';

const express = require('express');
const controller = require('../controllers/productController');

const router = express.Router();

// ==========================================
// ORG1 - FOURNISSEUR
// ==========================================

router.post('/', controller.createProduct);

router.put('/:id', controller.updateProduct);

router.put('/:id/prepare', controller.prepareShipment);

// ==========================================
// ORG2 - TRANSPORTEUR
// ==========================================

router.put('/:id/accept', controller.acceptShipment);

router.put('/:id/location', controller.updateLocation);

router.put('/:id/deliver', controller.markDelivered);

// ==========================================
// ORG3 - MAGASIN
// ==========================================

router.put('/:id/receive', controller.confirmReception);

// ==========================================
// ORG4 - AUDITEUR
// ==========================================

router.post('/:id/audit', controller.submitAudit);

// ==========================================
// CONSULTATION - TOUTES LES ORGANISATIONS
// ==========================================

router.get('/', controller.getAllProducts);

router.get('/:id/history', controller.getProductHistory);

router.get('/:id', controller.readProduct);

module.exports = router;
