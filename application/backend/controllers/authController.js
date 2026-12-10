'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

async function login(req, res) {
    try {
        const { username, password } = req.body || {};

        if (
            typeof username !== 'string' ||
            typeof password !== 'string' ||
            !username.trim() ||
            !password ||
            Buffer.byteLength(password, 'utf8') > 72
        ) {
            return res.status(400).json({
                success: false,
                message: 'Identifiants invalides'
            });
        }

        const validPassword = await bcrypt.compare(
            password,
            process.env.AUTH_PASSWORD_HASH
        );

        if (
            username !== process.env.AUTH_USERNAME ||
            !validPassword
        ) {
            return res.status(401).json({
                success: false,
                message: 'Identifiants incorrects'
            });
        }

        const user = {
            username: process.env.AUTH_USERNAME,
            role: process.env.AUTH_ROLE,
            organization: process.env.MSP_ID
        };

        const token = jwt.sign(
            user,
            process.env.JWT_SECRET,
            {
                algorithm: 'HS256',
                expiresIn: process.env.JWT_EXPIRES_IN,
                issuer: 'supplychain-api',
                audience: process.env.MSP_ID
            }
        );

        return res.status(200).json({
            success: true,
            message: 'Connexion reussie',
            token,
            user
        });

    } catch (error) {
        console.error('[Auth]', error.message);

        return res.status(500).json({
            success: false,
            message: 'Erreur authentification'
        });
    }
}

module.exports = { login };
