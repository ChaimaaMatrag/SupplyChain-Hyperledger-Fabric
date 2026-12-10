#!/usr/bin/env bash

set -euo pipefail

# Localiser le dossier des scripts
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Charger l'environnement Org3
source "$SCRIPT_DIR/org3-env.sh"

# Package officiel genere par le PC1
PACKAGE_FILE="$PROJECT_ROOT/network/channel-artifacts/supplychain_2.0.0.tar.gz"

# Verifier la presence du package
if [[ ! -f "$PACKAGE_FILE" ]]; then
    echo "Erreur : package Fabric introuvable."
    echo "Fichier attendu : $PACKAGE_FILE"
    echo "Recuperer le package genere par le PC1."
    exit 1
fi

# Verifier que le peer fonctionne
if [[ "$(docker inspect \
    --format '{{.State.Running}}' \
    peer0.org3.supplychain.com 2>/dev/null)" != "true" ]]; then
    echo "Erreur : le peer Org3 n'est pas demarre."
    exit 1
fi

# Calculer l'identifiant du package
PACKAGE_ID="$(peer lifecycle chaincode calculatepackageid "$PACKAGE_FILE")"

echo "Package ID : $PACKAGE_ID"

# Verifier les chaincodes deja installes
INSTALLED="$(peer lifecycle chaincode queryinstalled --output json)"

if jq -e --arg id "$PACKAGE_ID" \
    'any(.installed_chaincodes[]?; .package_id == $id)' \
    <<< "$INSTALLED" >/dev/null; then

    echo "Le chaincode est deja installe."

else

    echo "Installation du chaincode sur Org3..."

    peer lifecycle chaincode install "$PACKAGE_FILE"

fi

# Verification finale
echo "Chaincodes installes sur Org3 :"

peer lifecycle chaincode queryinstalled

