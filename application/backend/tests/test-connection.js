'use strict';

require('dotenv').config();

const grpc = require('@grpc/grpc-js');
const { connect, signers } = require('@hyperledger/fabric-gateway');
const fs = require('fs');
const crypto = require('crypto');

async function main() {
    let client;
    let gateway;

    try {
        console.log('=== Test de connexion Fabric ===');

        const tlsCert = fs.readFileSync(process.env.TLS_CERT_PATH);
        console.log('OK : Certificat TLS charge');

        const credentials = fs.readFileSync(process.env.CERT_PATH);
        console.log('OK : Certificat utilisateur charge');

        const privateKey = crypto.createPrivateKey(
            fs.readFileSync(process.env.KEY_PATH)
        );
        console.log('OK : Cle privee chargee');

        const certificate = new crypto.X509Certificate(credentials);

        if (!certificate.checkPrivateKey(privateKey)) {
            throw new Error('Certificat et cle privee incompatibles');
        }

        console.log('OK : Identite utilisateur coherente');

        client = new grpc.Client(
            process.env.PEER_ENDPOINT,
            grpc.credentials.createSsl(tlsCert),
            {
                'grpc.ssl_target_name_override':
                    process.env.PEER_HOST_ALIAS
            }
        );

        await new Promise((resolve, reject) => {
            client.waitForReady(Date.now() + 5000, error => {
                if (error) reject(error);
                else resolve();
            });
        });

        console.log('OK : Connexion gRPC/TLS au peer');

        gateway = connect({
            client,
            identity: {
                mspId: process.env.MSP_ID,
                credentials
            },
            signer: signers.newPrivateKeySigner(privateKey)
        });

        console.log('OK : Client Fabric Gateway initialise');
        console.log('Organisation : ' + process.env.MSP_ID);
        console.log('Peer : ' + process.env.PEER_ENDPOINT);
        console.log('Canal cible : ' + process.env.CHANNEL_NAME);

        console.log('=== TEST LOCAL REUSSI ===');

    } catch (error) {
        console.error('ERREUR :', error.message);
        process.exitCode = 1;
    } finally {
        if (gateway) gateway.close();
        if (client) client.close();
    }
}

main();
