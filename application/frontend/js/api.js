"use strict";

window.API = (() => {

    // Configuration des quatre organisations
    const organizations = {
        fournisseur: {
            port: 3000,
            msp: "Org1MSP"
        },
        transporteur: {
            port: 3000,
            msp: "Org2MSP"
        },
        magasin: {
            port: 3000,
            msp: "Org3MSP"
        },
        auditeur: {
            port: 3001,
            msp: "Org4MSP"
        }
    };

    function getBaseUrl(role) {
        const org = organizations[role];

        if (!org) {
            throw new Error("Organisation inconnue");
        }

        return `http://127.0.0.1:${org.port}/api`;
    }

    // Gestion de la session JWT
    function saveSession(role, token, user) {
        sessionStorage.setItem(
            "supplychain_session",
            JSON.stringify({ role, token, user })
        );
    }

    function getSession() {
        try {
            return JSON.parse(
                sessionStorage.getItem("supplychain_session")
            );
        } catch {
            return null;
        }
    }

    function logout() {
        sessionStorage.removeItem("supplychain_session");
    }

    // Fonction HTTP commune
    async function request(
        role,
        endpoint,
        method = "GET",
        body = null,
        authenticated = true
    ) {
        const headers = {
            "Content-Type": "application/json"
        };

        if (authenticated) {
            const session = getSession();

            if (!session?.token || session.role !== role) {
                throw new Error("Veuillez vous connecter.");
            }

            headers.Authorization = `Bearer ${session.token}`;
        }

        const options = {
            method,
            headers,
            signal: AbortSignal.timeout(120000)
        };

        if (body !== null) {
            options.body = JSON.stringify(body);
        }

        let response;

        try {
            response = await fetch(
                getBaseUrl(role) + endpoint,
                options
            );
        } catch (error) {
            if (error.name === "TimeoutError") {
                throw new Error(
                    "Delai depasse. Verifiez le resultat avant de reessayer."
                );
            }

            throw new Error(
                "Backend inaccessible. Verifiez le serveur local."
            );
        }

        const result = await response.json().catch(() => null);

        if (response.status === 401 && authenticated) {
            logout();
            throw new Error(
                "Session expiree ou invalide. Reconnectez-vous."
            );
        }

        if (!response.ok || !result || result.success === false) {
            throw new Error(
                result?.message || `Erreur HTTP ${response.status}`
            );
        }

        return result;
    }

    // Etat du backend
    async function health(role) {
        return request(role, "/health", "GET", null, false);
    }

    // Authentification
    async function login(role, username, password) {
        const result = await request(
            role,
            "/auth/login",
            "POST",
            { username, password },
            false
        );

        if (
            !result.token ||
            result.user?.organization !== organizations[role].msp ||
            result.user?.role !== role.toUpperCase()
        ) {
            throw new Error(
                "Ce compte ne correspond pas a cet espace."
            );
        }

        saveSession(role, result.token, result.user);

        return result.user;
    }

    // Consultation commune
    async function getAllProducts(role) {
        const result = await request(role, "/products");
        return result.data;
    }

    async function getProduct(role, id) {
        const result = await request(
            role,
            `/products/${encodeURIComponent(id)}`
        );

        return result.data;
    }

    async function getProductHistory(role, id) {
        const result = await request(
            role,
            `/products/${encodeURIComponent(id)}/history`
        );

        return result.data;
    }

    // Org1 : Fournisseur
    async function createProduct(product) {
        return request(
            "fournisseur",
            "/products",
            "POST",
            product
        );
    }

    async function updateProduct(id, product) {
        return request(
            "fournisseur",
            `/products/${encodeURIComponent(id)}`,
            "PUT",
            product
        );
    }

    async function prepareShipment(id) {
        return request(
            "fournisseur",
            `/products/${encodeURIComponent(id)}/prepare`,
            "PUT"
        );
    }

    // Org2 : Transporteur
    async function acceptShipment(id) {
        return request(
            "transporteur",
            `/products/${encodeURIComponent(id)}/accept`,
            "PUT"
        );
    }

    async function updateLocation(id, location) {
        return request(
            "transporteur",
            `/products/${encodeURIComponent(id)}/location`,
            "PUT",
            { location }
        );
    }

    async function markDelivered(id) {
        return request(
            "transporteur",
            `/products/${encodeURIComponent(id)}/deliver`,
            "PUT"
        );
    }

    // Org3 : Magasin
    async function confirmReception(id, receivedQuantity) {
        return request(
            "magasin",
            `/products/${encodeURIComponent(id)}/receive`,
            "PUT",
            { receivedQuantity }
        );
    }

    // Org4 : Auditeur
    async function submitAudit(id, auditStatus, auditNote) {
        return request(
            "auditeur",
            `/products/${encodeURIComponent(id)}/audit`,
            "POST",
            { auditStatus, auditNote }
        );
    }

    return Object.freeze({
        health,
        login,
        logout,
        getSession,
        getAllProducts,
        getProduct,
        getProductHistory,
        createProduct,
        updateProduct,
        prepareShipment,
        acceptShipment,
        updateLocation,
        markDelivered,
        confirmReception,
        submitAudit
    });

})();
