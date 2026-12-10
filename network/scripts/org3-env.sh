#!/usr/bin/env bash

# Chemins du projet
export PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export FABRIC_HOME="${FABRIC_HOME:-$HOME/SupplyChain/fabric-samples}"

# Binaires et configuration Fabric
export PATH="$FABRIC_HOME/bin:$PATH"
export FABRIC_CFG_PATH="$FABRIC_HOME/config"

# Organisation Magasin
export CORE_PEER_LOCALMSPID="Org3MSP"

# Adresse locale du peer
export CORE_PEER_ADDRESS="localhost:11051"

# Activation de TLS
export CORE_PEER_TLS_ENABLED=true

# Répertoire de l'organisation
export ORG3_DIR="$PROJECT_ROOT/network/organizations/peerOrganizations/org3.supplychain.com"

# Certificat TLS du peer
export CORE_PEER_TLS_ROOTCERT_FILE="$ORG3_DIR/peers/peer0.org3.supplychain.com/tls/ca.crt"

# Identité administrateur Org3
export CORE_PEER_MSPCONFIGPATH="$ORG3_DIR/users/Admin@org3.supplychain.com/msp"

# Configuration commune
export CHANNEL_NAME="supplychannel"
export CHAINCODE_NAME="supplychain"
export CHAINCODE_VERSION="2.0.0"

echo "Environnement Org3MSP configure."
echo "Role : Magasin"
echo "Peer : $CORE_PEER_ADDRESS"
echo "Channel : $CHANNEL_NAME"
