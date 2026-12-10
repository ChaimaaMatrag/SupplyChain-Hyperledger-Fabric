'use strict';

const { Contract } = require('fabric-contract-api');

class SupplyChainContract extends Contract {

    // ==========================================
    // FONCTIONS UTILITAIRES
    // ==========================================

    _requireOrg(ctx, allowedOrg) {
        const msp = ctx.clientIdentity.getMSPID();

        if (msp !== allowedOrg) {
            throw new Error('Organisation non autorisee');
        }
    }

    _requireMember(ctx) {
        const allowed = [
            'Org1MSP',
            'Org2MSP',
            'Org3MSP',
            'Org4MSP'
        ];

        if (!allowed.includes(ctx.clientIdentity.getMSPID())) {
            throw new Error('Organisation non autorisee');
        }
    }

    _requireText(value, field) {
        if (typeof value !== 'string' || !value.trim()) {
            throw new Error('Champ obligatoire : ' + field);
        }

        return value.trim();
    }

    _requireQuantity(value, allowZero = false) {
        if (!String(value).trim()) {
            throw new Error('Quantite invalide');
        }

        const quantity = Number(value);

        if (
            !Number.isSafeInteger(quantity) ||
            quantity < (allowZero ? 0 : 1)
        ) {
            throw new Error('Quantite invalide');
        }

        return quantity;
    }

    _requireStatus(product, expectedStatus) {
        if (product.status !== expectedStatus) {
            throw new Error('Transition de statut interdite');
        }
    }

    _timestamp(ctx) {
        const timestamp = ctx.stub.getTxTimestamp();

        const milliseconds =
            Number(timestamp.seconds.toString()) * 1000 +
            Math.floor(timestamp.nanos / 1000000);

        return new Date(milliseconds).toISOString();
    }

    async _saveProduct(ctx, product) {
        product.updatedAt = this._timestamp(ctx);

        await ctx.stub.putState(
            product.id,
            Buffer.from(JSON.stringify(product))
        );

        return JSON.stringify(product);
    }

    async ProductExists(ctx, id) {
        this._requireMember(ctx);

        const data = await ctx.stub.getState(id);

        return !!data && data.length > 0;
    }

    // ==========================================
    // 01 - CREATION DU PRODUIT : FOURNISSEUR
    // ==========================================

    async CreateProduct(ctx, id, name, batchNumber, quantity, origin) {

        this._requireOrg(ctx, 'Org1MSP');

        id = this._requireText(id, 'id');

        if (await this.ProductExists(ctx, id)) {
            throw new Error('Ce produit existe deja');
        }

        const product = {
            docType: 'product',
            id: id,
            name: this._requireText(name, 'name'),
            batchNumber: this._requireText(batchNumber, 'batchNumber'),
            quantity: this._requireQuantity(quantity),
            origin: this._requireText(origin, 'origin'),
            status: 'CREATED',
            currentOwner: 'Org1MSP',
            location: origin.trim(),
            receivedQuantity: null,
            auditStatus: 'PENDING',
            auditNote: '',
            createdAt: this._timestamp(ctx),
            updatedAt: this._timestamp(ctx)
        };

        return this._saveProduct(ctx, product);
    }

    // ==========================================
    // 02 - MODIFICATION : FOURNISSEUR
    // ==========================================

    async UpdateProduct(ctx, id, name, batchNumber, quantity, origin) {

        this._requireOrg(ctx, 'Org1MSP');

        const product = JSON.parse(
            await this.ReadProduct(ctx, id)
        );

        this._requireStatus(product, 'CREATED');

        product.name = this._requireText(name, 'name');
        product.batchNumber = this._requireText(batchNumber, 'batchNumber');
        product.quantity = this._requireQuantity(quantity);
        product.origin = this._requireText(origin, 'origin');
        product.location = product.origin;

        return this._saveProduct(ctx, product);
    }

    // ==========================================
    // 03 - PREPARATION : FOURNISSEUR
    // ==========================================

    async PrepareShipment(ctx, id) {

        this._requireOrg(ctx, 'Org1MSP');

        const product = JSON.parse(
            await this.ReadProduct(ctx, id)
        );

        this._requireStatus(product, 'CREATED');

        product.status = 'READY_FOR_SHIPMENT';

        return this._saveProduct(ctx, product);
    }

    // ==========================================
    // 04 - ACCEPTATION : TRANSPORTEUR
    // ==========================================

    async AcceptShipment(ctx, id) {

        this._requireOrg(ctx, 'Org2MSP');

        const product = JSON.parse(
            await this.ReadProduct(ctx, id)
        );

        this._requireStatus(product, 'READY_FOR_SHIPMENT');

        product.status = 'IN_TRANSIT';
        product.currentOwner = 'Org2MSP';

        return this._saveProduct(ctx, product);
    }

    // ==========================================
    // 05 - LOCALISATION : TRANSPORTEUR
    // ==========================================

    async UpdateLocation(ctx, id, location) {

        this._requireOrg(ctx, 'Org2MSP');

        const product = JSON.parse(
            await this.ReadProduct(ctx, id)
        );

        this._requireStatus(product, 'IN_TRANSIT');

        product.location = this._requireText(location, 'location');

        return this._saveProduct(ctx, product);
    }

    // ==========================================
    // 06 - LIVRAISON : TRANSPORTEUR
    // ==========================================

    async MarkDelivered(ctx, id) {

        this._requireOrg(ctx, 'Org2MSP');

        const product = JSON.parse(
            await this.ReadProduct(ctx, id)
        );

        this._requireStatus(product, 'IN_TRANSIT');

        product.status = 'DELIVERED';

        return this._saveProduct(ctx, product);
    }

    // ==========================================
    // 07 - RECEPTION : MAGASIN
    // ==========================================

    async ConfirmReception(ctx, id, receivedQuantity) {

        this._requireOrg(ctx, 'Org3MSP');

        const product = JSON.parse(
            await this.ReadProduct(ctx, id)
        );

        this._requireStatus(product, 'DELIVERED');

        const received = this._requireQuantity(
            receivedQuantity, true
        );

        if (received > product.quantity) {
            throw new Error('Quantite recue superieure a la quantite initiale');
        }

        product.receivedQuantity = received;
        product.status = 'RECEIVED';
        product.currentOwner = 'Org3MSP';

        return this._saveProduct(ctx, product);
    }

    // ==========================================
    // 08 - AUDIT : AUDITEUR
    // ==========================================

    async SubmitAudit(ctx, id, auditStatus, auditNote) {

        this._requireOrg(ctx, 'Org4MSP');

        const product = JSON.parse(
            await this.ReadProduct(ctx, id)
        );

        this._requireStatus(product, 'RECEIVED');

        if (!['APPROVED', 'REJECTED'].includes(auditStatus)) {
            throw new Error('Statut audit invalide');
        }

        product.auditStatus = auditStatus;
        product.auditNote = this._requireText(auditNote, 'auditNote');

        return this._saveProduct(ctx, product);
    }

    // ==========================================
    // 09 - CONSULTATION : TOUS
    // ==========================================

    async ReadProduct(ctx, id) {

        this._requireMember(ctx);

        const data = await ctx.stub.getState(id);

        if (!data || data.length === 0) {
            throw new Error('Produit introuvable : ' + id);
        }

        return data.toString();
    }

    // ==========================================
    // 10 - LISTE DES PRODUITS : TOUS
    // ==========================================

    async GetAllProducts(ctx) {

        this._requireMember(ctx);

        const products = [];

        const iterator = await ctx.stub.getStateByRange('', '');

        try {
            while (true) {
                const result = await iterator.next();

                if (result.value && result.value.value) {

                    const product = JSON.parse(
                        result.value.value.toString('utf8')
                    );

                    if (product.docType === 'product') {
                        products.push(product);
                    }
                }

                if (result.done) {
                    break;
                }
            }
        } finally {
            await iterator.close();
        }

        return JSON.stringify(products);
    }

    // ==========================================
    // 11 - HISTORIQUE : TOUS
    // ==========================================

    async GetProductHistory(ctx, id) {

        this._requireMember(ctx);

        await this.ReadProduct(ctx, id);

        const history = [];

        const iterator = await ctx.stub.getHistoryForKey(id);

        try {
            while (true) {

                const result = await iterator.next();

                if (result.value) {

                    const entry = result.value;

                    const milliseconds =
                        Number(entry.timestamp.seconds.toString()) * 1000 +
                        Math.floor(entry.timestamp.nanos / 1000000);

                    history.push({
                        txId: entry.txId,
                        timestamp: new Date(milliseconds).toISOString(),
                        isDelete: entry.isDelete,
                        value: entry.isDelete
                            ? null
                            : JSON.parse(entry.value.toString('utf8'))
                    });
                }

                if (result.done) {
                    break;
                }
            }
        } finally {
            await iterator.close();
        }

        return JSON.stringify(history);
    }
}

module.exports = SupplyChainContract;