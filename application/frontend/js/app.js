"use strict";

document.addEventListener("DOMContentLoaded", async () => {

    const roles = [
        "fournisseur",
        "transporteur",
        "magasin",
        "auditeur"
    ];

    const role = roles.find(r =>
        document.body.classList.contains(r)
    );

    if (!role) return;

    const $ = id => document.getElementById(id);

    // Protection de la session
    function redirectLogin() {
        window.location.replace(`login.html?role=${role}`);
    }

    const session = API.getSession();

    if (!session?.token || session.role !== role) {
        redirectLogin();
        return;
    }

    // Bouton de déconnexion
    const logoutButton = document.createElement("button");

    logoutButton.textContent = "Déconnexion";
    logoutButton.type = "button";
    logoutButton.style.width = "auto";
    logoutButton.style.padding = "8px 16px";

    logoutButton.addEventListener("click", () => {
        API.logout();
        window.location.replace("../index.html");
    });

    document.querySelector(".navbar").append(logoutButton);

    function showMessage(id, message, success = false) {
        const element = $(id);

        if (!element) return;

        element.textContent = message;
        element.style.color = success
            ? "#4ade80"
            : "#f87171";
    }

    function setText(id, value) {
        if ($(id)) $(id).textContent = value;
    }

    function handleError(id, error) {
        showMessage(id, error.message);

        if (!API.getSession()) {
            redirectLogin();
        }
    }

    // Création sécurisée des lignes de tableau
    function renderRows(id, rows, columns) {

        const tbody = $(id);

        if (!tbody) return;

        tbody.replaceChildren();

        if (rows.length === 0) {
            const tr = document.createElement("tr");
            const td = document.createElement("td");

            td.colSpan = columns;
            td.textContent = "Aucune donnée disponible.";

            tr.append(td);
            tbody.append(tr);

            return;
        }

        for (const row of rows) {
            const tr = document.createElement("tr");

            for (const value of row) {
                const td = document.createElement("td");

                td.textContent = value ?? "—";

                tr.append(td);
            }

            tbody.append(tr);
        }
    }

    function formatDate(value) {
        if (!value) return "—";

        return new Date(value).toLocaleString("fr-FR");
    }

    // Gestion commune des formulaires
    function bindForm(formId, messageId, action) {

        const form = $(formId);

        if (!form) return;

        const button = form.querySelector(
            'button[type="submit"]'
        );

        button.disabled = false;

        setText(messageId, "");

        form.addEventListener("submit", async event => {

            event.preventDefault();

            if (button.disabled) return;

            button.disabled = true;

            const originalText = button.textContent;

            button.textContent = "Traitement en cours...";

            setText(messageId, "");

            try {
                await action(form);
            } catch (error) {
                handleError(messageId, error);
            } finally {
                button.disabled = false;
                button.textContent = originalText;
            }
        });
    }

    // =========================================
    // ORG4 - AUDITEUR
    // =========================================

    async function loadAuditorProducts() {

        const products = await API.getAllProducts(role);

        setText("totalProducts", products.length);

        setText(
            "pendingAudits",
            products.filter(p =>
                p.status === "RECEIVED" &&
                p.auditStatus === "PENDING"
            ).length
        );

        setText(
            "approvedAudits",
            products.filter(p =>
                p.auditStatus === "APPROVED"
            ).length
        );

        renderRows(
            "productsTable",
            products.map(p => [
                p.id,
                p.name,
                p.quantity,
                p.status,
                p.auditStatus
            ]),
            5
        );
    }

    async function initAuditor() {

        // Suppression des données simulées
        setText("totalProducts", "—");
        setText("pendingAudits", "—");
        setText("approvedAudits", "—");

        renderRows("productsTable", [], 5);

        // Vérification du backend
        const health = await API.health(role);

        if (
            !health.blockchainConnected ||
            health.organization !== "Org4MSP"
        ) {
            throw new Error(
                "Connexion blockchain indisponible."
            );
        }

        await loadAuditorProducts();

        showMessage(
            "connectionStatus",
            "Connecté à la blockchain — Org4MSP",
            true
        );

        // Consultation d'un produit
        bindForm(
            "searchForm",
            "searchMessage",
            async () => {

                $("productDetails").hidden = true;

                const id = $("searchProductId").value.trim();

                const p = await API.getProduct(role, id);

                renderRows("productDetailsTable", [
                    ["Identifiant", p.id],
                    ["Nom", p.name],
                    ["Numéro de lot", p.batchNumber],
                    ["Quantité expédiée", p.quantity],
                    ["Quantité réceptionnée", p.receivedQuantity],
                    ["Origine", p.origin],
                    ["Statut", p.status],
                    ["Propriétaire", p.currentOwner],
                    ["Localisation", p.location],
                    ["Statut audit", p.auditStatus],
                    ["Note audit", p.auditNote],
                    ["Date de création", formatDate(p.createdAt)],
                    ["Dernière modification", formatDate(p.updatedAt)]
                ], 2);

                $("productDetails").hidden = false;

                showMessage(
                    "searchMessage",
                    "Produit trouvé dans la blockchain.",
                    true
                );
            }
        );

        // Historique blockchain
        bindForm(
            "historyForm",
            "historyMessage",
            async () => {

                renderRows("historyTable", [], 5);

                const id = $("historyProductId").value.trim();

                const history = await API.getProductHistory(
                    role, id
                );

                renderRows(
                    "historyTable",
                    history.map(event => [
                        formatDate(event.timestamp),
                        event.isDelete
                            ? "SUPPRIMÉ"
                            : event.value?.status,
                        event.value?.currentOwner,
                        event.value?.location,
                        event.value?.auditStatus
                    ]),
                    5
                );

                showMessage(
                    "historyMessage",
                    `${history.length} transactions trouvées.`,
                    true
                );
            }
        );

        // Soumission d'un audit
        bindForm(
            "auditForm",
            "auditMessage",
            async form => {

                const id = $("auditProductId").value.trim();

                const status = $("auditStatus").value;

                const note = $("auditNote").value.trim();

                if (!note) {
                    throw new Error(
                        "La note d'audit est obligatoire."
                    );
                }

                const product = await API.getProduct(role, id);

                if (product.status !== "RECEIVED") {
                    throw new Error(
                        "Le produit doit être réceptionné."
                    );
                }

                if (!window.confirm(
                    `Confirmer l'audit ${status} du produit ${id} ?`
                )) {
                    return;
                }

                await API.submitAudit(id, status, note);

                form.reset();

                showMessage(
                    "auditMessage",
                    "Audit enregistré dans la blockchain.",
                    true
                );

                try {
                    await loadAuditorProducts();
                } catch (error) {
                    handleError(
                        "connectionStatus",
                        error
                    );
                }
            }
        );
    }


    // =========================================
    // ORG1 - FOURNISSEUR
    // =========================================

    async function loadSupplierProducts() {

        const products = await API.getAllProducts(role);

        setText("totalProducts", products.length);

        setText(
            "transportProducts",
            products.filter(p =>
                p.status === "IN_TRANSIT"
            ).length
        );

        setText(
            "deliveredProducts",
            products.filter(p =>
                p.status === "DELIVERED" ||
                p.status === "RECEIVED"
            ).length
        );

        renderRows(
            "productsTable",
            products.map(p => [
                p.id,
                p.name,
                p.batchNumber,
                p.quantity,
                p.origin,
                p.status
            ]),
            6
        );
    }

    async function initSupplier() {

        const health = await API.health(role);

        if (
            !health.blockchainConnected ||
            health.organization !== "Org1MSP"
        ) {
            throw new Error(
                "Connexion blockchain Org1 indisponible."
            );
        }

        await loadSupplierProducts();

        showMessage(
            "connectionStatus",
            "Connecté à la blockchain — Org1MSP",
            true
        );

        function requiredText(id) {
            const value = $(id).value.trim();

            if (!value) {
                throw new Error(
                    "Tous les champs sont obligatoires."
                );
            }

            return value;
        }

        function validQuantity(id) {
            const quantity = Number($(id).value);

            if (
                !Number.isSafeInteger(quantity) ||
                quantity < 1
            ) {
                throw new Error(
                    "La quantité doit être un entier positif."
                );
            }

            return quantity;
        }

        async function refreshProducts() {
            try {
                await loadSupplierProducts();
            } catch (error) {
                handleError("connectionStatus", error);
            }
        }

        // Création d'un produit
        bindForm(
            "createProductForm",
            "message",
            async form => {

                const product = {
                    id: requiredText("productId"),
                    name: requiredText("productName"),
                    batchNumber: requiredText("batchNumber"),
                    quantity: validQuantity("quantity"),
                    origin: requiredText("origin")
                };

                await API.createProduct(product);

                form.reset();

                showMessage(
                    "message",
                    `Produit ${product.id} créé avec succès.`,
                    true
                );

                await refreshProducts();
            }
        );

        // Modification d'un produit
        bindForm(
            "updateProductForm",
            "updateMessage",
            async form => {

                const id = requiredText("updateProductId");

                const product = {
                    name: requiredText("updateProductName"),
                    batchNumber: requiredText("updateBatchNumber"),
                    quantity: validQuantity("updateQuantity"),
                    origin: requiredText("updateOrigin")
                };

                const current = await API.getProduct(role, id);

                if (current.status !== "CREATED") {
                    throw new Error(
                        "Seuls les produits CREATED sont modifiables."
                    );
                }

                if (!window.confirm(
                    `Confirmer la modification du produit ${id} ?`
                )) {
                    return;
                }

                await API.updateProduct(id, product);

                form.reset();

                showMessage(
                    "updateMessage",
                    `Produit ${id} modifié avec succès.`,
                    true
                );

                await refreshProducts();
            }
        );

        // Préparation d'une expédition
        bindForm(
            "prepareShipmentForm",
            "shipmentMessage",
            async form => {

                const id = requiredText("shipmentProductId");

                const product = await API.getProduct(role, id);

                if (product.status !== "CREATED") {
                    throw new Error(
                        "Le produit doit être au statut CREATED."
                    );
                }

                if (!window.confirm(
                    `Préparer l'expédition du produit ${id} ?`
                )) {
                    return;
                }

                await API.prepareShipment(id);

                form.reset();

                showMessage(
                    "shipmentMessage",
                    `Expédition de ${id} préparée avec succès.`,
                    true
                );

                await refreshProducts();
            }
        );
    }


    // =========================================
    // ORG2 - TRANSPORTEUR
    // =========================================

    async function loadTransporterProducts() {

        const products = await API.getAllProducts(role);

        setText(
            "pendingProducts",
            products.filter(p =>
                p.status === "READY_FOR_SHIPMENT"
            ).length
        );

        setText(
            "transportProducts",
            products.filter(p =>
                p.status === "IN_TRANSIT"
            ).length
        );

        setText(
            "deliveredProducts",
            products.filter(p =>
                p.status === "DELIVERED" ||
                p.status === "RECEIVED"
            ).length
        );

        renderRows(
            "productsTable",
            products.map(p => [
                p.id,
                p.name,
                p.quantity,
                p.origin,
                p.location,
                p.status,
                p.currentOwner
            ]),
            7
        );
    }

    async function initTransporter() {

        const health = await API.health(role);

        if (
            !health.blockchainConnected ||
            health.organization !== "Org2MSP"
        ) {
            throw new Error(
                "Connexion blockchain Org2 indisponible."
            );
        }

        await loadTransporterProducts();

        showMessage(
            "connectionStatus",
            "Connecté à la blockchain — Org2MSP",
            true
        );

        function requiredText(id) {
            const value = $(id).value.trim();

            if (!value) {
                throw new Error(
                    "Tous les champs sont obligatoires."
                );
            }

            return value;
        }

        async function refreshProducts() {
            try {
                await loadTransporterProducts();
            } catch (error) {
                handleError("connectionStatus", error);
            }
        }

        // Acceptation d'une expédition
        bindForm(
            "transportForm",
            "message",
            async form => {

                const id = requiredText("productId");

                const product = await API.getProduct(role, id);

                if (product.status !== "READY_FOR_SHIPMENT") {
                    throw new Error(
                        "Le produit doit être au statut READY_FOR_SHIPMENT."
                    );
                }

                if (!window.confirm(
                    `Accepter l'expédition du produit ${id} ?`
                )) {
                    return;
                }

                await API.acceptShipment(id);

                form.reset();

                showMessage(
                    "message",
                    `Expédition de ${id} acceptée avec succès.`,
                    true
                );

                await refreshProducts();
            }
        );

        // Actualisation de la localisation
        bindForm(
            "locationForm",
            "locationMessage",
            async form => {

                const id = requiredText("locationProductId");

                const location = requiredText("location");

                const product = await API.getProduct(role, id);

                if (product.status !== "IN_TRANSIT") {
                    throw new Error(
                        "Le produit doit être en cours de transport."
                    );
                }

                if (!window.confirm(
                    `Actualiser la localisation de ${id} vers ${location} ?`
                )) {
                    return;
                }

                await API.updateLocation(id, location);

                form.reset();

                showMessage(
                    "locationMessage",
                    `Localisation de ${id} actualisée : ${location}.`,
                    true
                );

                await refreshProducts();
            }
        );

        // Confirmation de livraison
        bindForm(
            "deliverForm",
            "deliverMessage",
            async form => {

                const id = requiredText("deliverProductId");

                const product = await API.getProduct(role, id);

                if (product.status !== "IN_TRANSIT") {
                    throw new Error(
                        "Le produit doit être au statut IN_TRANSIT."
                    );
                }

                if (!window.confirm(
                    `Confirmer la livraison du produit ${id} ?`
                )) {
                    return;
                }

                await API.markDelivered(id);

                form.reset();

                showMessage(
                    "deliverMessage",
                    `Livraison de ${id} confirmée avec succès.`,
                    true
                );

                await refreshProducts();
            }
        );
    }


    // =========================================
    // ORG3 - MAGASIN
    // =========================================

    async function loadStoreProducts() {

        const products = await API.getAllProducts(role);

        setText("totalProducts", products.length);

        setText(
            "pendingProducts",
            products.filter(p =>
                p.status === "DELIVERED"
            ).length
        );

        setText(
            "deliveredProducts",
            products.filter(p =>
                p.status === "RECEIVED"
            ).length
        );

        renderRows(
            "productsTable",
            products.map(p => [
                p.id,
                p.name,
                p.batchNumber,
                p.quantity,
                p.status === "RECEIVED"
                    ? p.receivedQuantity
                    : "—",
                p.location,
                p.status,
                p.auditStatus
            ]),
            8
        );
    }

    async function initStore() {

        const health = await API.health(role);

        if (
            !health.blockchainConnected ||
            health.organization !== "Org3MSP"
        ) {
            throw new Error(
                "Connexion blockchain Org3 indisponible."
            );
        }

        await loadStoreProducts();

        showMessage(
            "connectionStatus",
            "Connecté à la blockchain — Org3MSP",
            true
        );

        // Confirmation de réception
        bindForm(
            "deliveryForm",
            "message",
            async form => {

                const id = $("productId").value.trim();

                const quantityValue =
                    $("receivedQuantity").value.trim();

                const receivedQuantity =
                    Number(quantityValue);

                if (!id) {
                    throw new Error(
                        "Veuillez saisir un identifiant."
                    );
                }

                if (
                    quantityValue === "" ||
                    !Number.isSafeInteger(receivedQuantity) ||
                    receivedQuantity < 0
                ) {
                    throw new Error(
                        "La quantité reçue doit être un entier positif ou nul."
                    );
                }

                const product = await API.getProduct(role, id);

                if (product.status !== "DELIVERED") {
                    throw new Error(
                        "Le produit doit être au statut DELIVERED."
                    );
                }

                if (receivedQuantity > product.quantity) {
                    throw new Error(
                        "La quantité reçue ne peut pas dépasser la quantité expédiée."
                    );
                }

                const difference =
                    product.quantity - receivedQuantity;

                let confirmation =
                    `Confirmer la réception de ${id} ?`;

                confirmation +=
                    `\nQuantité expédiée : ${product.quantity}`;

                confirmation +=
                    `\nQuantité reçue : ${receivedQuantity}`;

                if (difference > 0) {
                    confirmation +=
                        `\nAttention : ${difference} unité(s) manquante(s).`;
                }

                if (!window.confirm(confirmation)) {
                    return;
                }

                await API.confirmReception(
                    id,
                    receivedQuantity
                );

                form.reset();

                showMessage(
                    "message",
                    `Réception de ${id} confirmée : ${receivedQuantity}/${product.quantity} unités.`,
                    true
                );

                try {
                    await loadStoreProducts();
                } catch (error) {
                    handleError("connectionStatus", error);
                }
            }
        );
    }

    // Initialisation selon l'organisation
    try {

        if (role === "auditeur") {
            await initAuditor();
        } else if (role === "fournisseur") {
            await initSupplier();
        } else if (role === "transporteur") {
            await initTransporter();
        } else if (role === "magasin") {
            await initStore();
        }

        // Les quatre organisations sont intégrées.

    } catch (error) {
        handleError("connectionStatus", error);
    }

});
