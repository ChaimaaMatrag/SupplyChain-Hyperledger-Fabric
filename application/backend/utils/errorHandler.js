'use strict';

function handleFabricError(res, error) {

    const message = String(error.message || '');

    const details = Array.isArray(error.details)
        ? error.details.map(d => d.message || '').join(' ')
        : '';

    const fullMessage = (message + ' ' + details).toLowerCase();

    console.error('[Fabric]', message);

    let status = 500;
    let responseMessage = 'Erreur interne du serveur';

    // 403 - Autorisation

    if (
        fullMessage.includes('organisation non autorisee') ||
        fullMessage.includes('seul le fournisseur')
    ) {
        status = 403;
        responseMessage = 'Organisation non autorisee';
    }

    // 404 - Produit introuvable

    else if (
        fullMessage.includes('produit') &&
        fullMessage.includes('introuvable')
    ) {
        status = 404;
        responseMessage = 'Produit introuvable';
    }

    // 409 - Produit deja existant

    else if (fullMessage.includes('existe deja')) {
        status = 409;
        responseMessage = 'Ce produit existe deja';
    }

    // 409 - Transition interdite

    else if (fullMessage.includes('transition')) {
        status = 409;
        responseMessage = 'Transition de statut interdite';
    }

    // 400 - Quantite recue excessive

    else if (fullMessage.includes('quantite recue superieure')) {
        status = 400;
        responseMessage =
            'Quantite recue superieure a la quantite initiale';
    }

    // 400 - Donnees invalides

    else if (
        fullMessage.includes('quantite invalide') ||
        fullMessage.includes('quantite recue invalide') ||
        fullMessage.includes('champ obligatoire') ||
        fullMessage.includes('champs obligatoires') ||
        fullMessage.includes('localisation invalide')
    ) {
        status = 400;
        responseMessage = 'Donnees invalides';
    }

    // 400 - Audit invalide

    else if (fullMessage.includes('statut audit invalide')) {
        status = 400;
        responseMessage = 'Statut audit invalide';
    }

    // 503 - Blockchain indisponible

    else if (
        [4, 5, 14].includes(error.code) ||
        fullMessage.includes('channel') ||
        fullMessage.includes('chaincode') ||
        fullMessage.includes('unavailable') ||
        fullMessage.includes('deadline') ||
        fullMessage.includes('connection')
    ) {
        status = 503;
        responseMessage = 'Service blockchain indisponible';
    }

    return res.status(status).json({
        success: false,
        message: responseMessage
    });
}

module.exports = { handleFabricError };
