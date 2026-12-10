#!/usr/bin/env bash

set -euo pipefail

# Localiser le dossier des scripts
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Charger l'environnement Org3
source "$SCRIPT_DIR/org3-env.sh"

# Bloc initial du channel
BLOCK_FILE="$PROJECT_ROOT/network/channel-artifacts/${CHANNEL_NAME}.block"

# Verifier la presence du bloc
if [[ ! -f "$BLOCK_FILE" ]]; then
    echo "Erreur : bloc du channel introuvable."
    echo "Fichier attendu : $BLOCK_FILE"
    echo "Recuperer le bloc genere par le PC1."
    exit 1
fi

# Verifier que le peer fonctionne
if [[ "$(docker inspect \
    --format '{{.State.Running}}' \
    peer0.org3.supplychain.com 2>/dev/null)" != "true" ]]; then
    echo "Erreur : le peer Org3 n'est pas demarre."
    exit 1
fi

# Verifier les channels existants
CHANNELS="$(peer channel list)"

if echo "$CHANNELS" | grep -Fxq "$CHANNEL_NAME"; then
    echo "Org3 a deja rejoint le channel."
else
    echo "Participation au channel $CHANNEL_NAME..."

    peer channel join -b "$BLOCK_FILE"
fi

# Verification finale
echo "Liste des channels :"
peer channel list

echo "Informations du channel :"
peer channel getinfo -c "$CHANNEL_NAME"

