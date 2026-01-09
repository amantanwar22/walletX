const express = require('express');
const { getWallet, creditWallet, debitWallet } = require('../controllers/walletController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect); // All wallet routes are protected

router.get('/', getWallet);
router.post('/credit', creditWallet);
router.post('/debit', debitWallet);

module.exports = router;
