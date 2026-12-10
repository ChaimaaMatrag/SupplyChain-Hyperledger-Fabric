'use strict';

const grpc = require('@grpc/grpc-js');
const { connect, signers } = require('@hyperledger/fabric-gateway');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');

async function connectFabric() {

    const required = [
        'MSP_ID',
        'PEER_ENDPOINT',
        'PEER_HOST_ALIAS',
        'TLS_CERT_PATH',
        'CERT_PATH',
        'KEY_PATH',
        'CHANNEL_NAME',
        'CHAINCODE_NAME'
    ];

    for (const name of required) {
        if (!process.env[name]) {
            throw new Error(
                `Variable manquante : ${name}`
            );
        }
    }

    const tlsRootCert = await fs.readFile(
        process.env.TLS_CERT_PATH
    );

    const credentials = await fs.readFile(
        process.env.CERT_PATH
    );

    const privateKeyPem = await fs.readFile(
        process.env.KEY_PATH
    );

    const privateKey = crypto.createPrivateKey(
        privateKeyPem
    );

    const signer = signers.newPrivateKeySigner(
        privateKey
    );

    const tlsCredentials =
        grpc.credentials.createSsl(tlsRootCert);

    const client = new grpc.Client(
        process.env.PEER_ENDPOINT,
        tlsCredentials,
        {
            'grpc.ssl_target_name_override':
                process.env.PEER_HOST_ALIAS
        }
    );

    try {
        const gateway = connect({
            client,
            identity: {
                mspId: process.env.MSP_ID,
                credentials
            },
            signer,
            evaluateOptions: () => ({
                deadline: Date.now() + 5000
            }),
            endorseOptions: () => ({
                deadline: Date.now() + 15000
            }),
            submitOptions: () => ({
                deadline: Date.now() + 5000
            }),
            commitStatusOptions: () => ({
                deadline: Date.now() + 60000
            })
        });

        const network = gateway.getNetwork(
            process.env.CHANNEL_NAME
        );

        const contract = network.getContract(
            process.env.CHAINCODE_NAME
        );

        return { gateway, client, contract };

    } catch (error) {
        client.close();
        throw error;
    }
}

module.exports = { connectFabric };
