'use strict';

const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
    const authorization = req.headers.authorization || '';

    const parts = authorization.split(' ');

    if (
        parts.length !== 2 ||
        parts[0] !== 'Bearer' ||
        !parts[1]
    ) {
        return res.status(401).json({
            success: false,
            message: 'Token requis'
        });
    }

    try {
        const decoded = jwt.verify(
            parts[1],
            process.env.JWT_SECRET,
            {
                algorithms: ['HS256'],
                issuer: 'supplychain-api',
                audience: process.env.MSP_ID
            }
        );

        if (
            decoded.organization !== process.env.MSP_ID ||
            decoded.role !== process.env.AUTH_ROLE ||
            decoded.username !== process.env.AUTH_USERNAME
        ) {
            return res.status(403).json({
                success: false,
                message: 'Acces non autorise'
            });
        }

        req.user = decoded;

        return next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Token invalide ou expire'
        });
    }
}

module.exports = { authenticateToken };
