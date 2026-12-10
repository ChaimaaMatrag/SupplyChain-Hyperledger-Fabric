#!/usr/bin/env bash

set -euo pipefail

# Localiser le dossier des scripts
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Charger l'environnement Org3
source "$SCRIPT_DIR/org3-env.sh"

# Fichier Docker Compose
COMPOSE_FILE="$PROJECT_ROOT/network/compose/docker-compose-org3.yaml"

echo "Verification de Docker..."

if ! docker info >/dev/null 2>&1; then
    echo "Erreur : Docker Desktop n'est pas disponible."
    exit 1
fi

echo "Verification de la configuration Docker Compose..."

docker compose --env-file "$PROJECT_ROOT/network/compose/.env" -f "$COMPOSE_FILE" config --quiet

# Empêcher un démarrage prématuré
if [[ "${NETWORK_READY:-false}" != "true" ]]; then
    echo "Demarrage bloque : configuration reseau non validee."
    echo "Finaliser les communications entre les PC."
    exit 1
fi

echo "Demarrage du peer Org3..."

docker compose --env-file "$PROJECT_ROOT/network/compose/.env" -f "$COMPOSE_FILE" up -d

echo "Etat du conteneur :"

docker compose --env-file "$PROJECT_ROOT/network/compose/.env" -f "$COMPOSE_FILE" ps

echo "Derniers logs du peer :"

docker compose --env-file "$PROJECT_ROOT/network/compose/.env" -f "$COMPOSE_FILE" logs --tail=20

