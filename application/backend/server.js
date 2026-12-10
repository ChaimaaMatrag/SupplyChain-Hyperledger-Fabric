'use strict';

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const authRoutes = require('./routes/authRoutes');
const { authenticateToken } = require('./middleware/authMiddleware');
const fabricService = require('./services/fabricService');
const productRoutes = require('./routes/productRoutes');

const app = express();

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';

app.disable('x-powered-by');

app.use(helmet());

const allowedOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 200,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Trop de requetes'
    }
}));

app.use(express.json({ limit: '100kb' }));

app.get('/', (req, res) => {
    res.json({
        message: 'SupplyChain API',
        version: '1.0.0',
        organization: process.env.MSP_ID
    });
});

app.get('/api/health', async (req, res) => {
    let blockchainConnected = false;

    try {
        await fabricService.getAllProducts();
        blockchainConnected = true;
    } catch (error) {
        console.warn('[Health]', error.message);
    }

    return res.json({
        status: 'OK',
        service: 'SupplyChain Backend',
        organization: process.env.MSP_ID,
        channel: process.env.CHANNEL_NAME,
        blockchainConnected
    });
});

app.use('/api/auth', authRoutes);

app.use('/api/products', authenticateToken, productRoutes);

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route introuvable'
    });
});

app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({
            success: false,
            message: 'JSON invalide'
        });
    }

    console.error('[Express]', err.message);

    return res.status(500).json({
        success: false,
        message: 'Erreur interne du serveur'
    });
});



if (require.main === module) {
    app.listen(PORT, HOST, () => {
        console.log('====================================');
        console.log('SupplyChain Backend');
        console.log(`Server: http://${HOST}:${PORT}`);
        console.log(`Organization: ${process.env.MSP_ID}`);
        console.log(`Channel: ${process.env.CHANNEL_NAME}`);
        console.log('====================================');
    });
}

module.exports = app;
