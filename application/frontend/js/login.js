"use strict";

document.addEventListener("DOMContentLoaded", async () => {

    const roles = {
        fournisseur: {
            name: "Fournisseur",
            msp: "Org1MSP",
            icon: "📦"
        },
        transporteur: {
            name: "Transporteur",
            msp: "Org2MSP",
            icon: "🚚"
        },
        magasin: {
            name: "Magasin",
            msp: "Org3MSP",
            icon: "🏪"
        },
        auditeur: {
            name: "Auditeur",
            msp: "Org4MSP",
            icon: "📋"
        }
    };

    const params = new URLSearchParams(window.location.search);
    const role = params.get("role");

    if (!Object.hasOwn(roles, role)) {
        window.location.replace("../index.html");
        return;
    }

    const organization = roles[role];

    const form = document.getElementById("loginForm");
    const username = document.getElementById("username");
    const password = document.getElementById("password");
    const button = document.getElementById("loginButton");
    const message = document.getElementById("loginMessage");
    const connection = document.getElementById("connectionStatus");

    // Personnalisation selon l'organisation
    document.body.classList.add(role);

    document.title = `Connexion ${organization.name} | SupplyChain`;

    document.getElementById("loginTitle").textContent =
        `Connexion ${organization.name}`;

    document.getElementById("loginOrganization").textContent =
        `${organization.name} | ${organization.msp}`;

    document.getElementById("loginIcon").textContent =
        organization.icon;

    document.getElementById("loginSubtitle").textContent =
        `Accédez à votre espace ${organization.name}.`;

    username.value = role;

    function showMessage(text, success = false) {
        message.textContent = text;
        message.className = success
            ? "login-success"
            : "login-error";
    }

    // Vérification du backend local
    try {
        const health = await API.health(role);

        if (health.organization !== organization.msp) {
            throw new Error(
                "Le backend local appartient à une autre organisation."
            );
        }

        if (!health.blockchainConnected) {
            throw new Error(
                "Le backend n'est pas connecté à la blockchain."
            );
        }

        connection.textContent =
            `Backend connecté — ${organization.msp}`;

        connection.style.color = "#4ade80";

        button.disabled = false;

    } catch (error) {
        connection.textContent = error.message;
        connection.style.color = "#f87171";
        button.disabled = true;
    }

    // Authentification
    form.addEventListener("submit", async (event) => {

        event.preventDefault();

        const login = username.value.trim();
        const secret = password.value;

        if (!login || !secret) {
            showMessage("Veuillez remplir tous les champs.");
            return;
        }

        button.disabled = true;
        button.textContent = "Connexion en cours...";
        message.textContent = "";

        try {
            API.logout();

            await API.login(role, login, secret);

            password.value = "";

            showMessage("Connexion réussie !", true);

            window.location.replace(`${role}.html`);

        } catch (error) {
            password.value = "";

            showMessage(error.message);

            button.disabled = false;
            button.textContent = "Se connecter";

            password.focus();
        }

    });

});
