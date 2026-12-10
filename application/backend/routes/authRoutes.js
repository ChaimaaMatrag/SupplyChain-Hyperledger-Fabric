'use strict';

const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { login } = require('../controllers/authController');

const router = express.Router();

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Trop de tentatives de connexion'
    }
});

router.post('/login', loginLimiter, login);

module.exports = router;
