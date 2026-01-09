const mongoose = require('mongoose');
const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const ErrorResponse = require('../utils/errorResponse');
const redisClient = require('../config/redis');

// @desc      Get current user wallet
// @route     GET /wallet
// @access    Private
exports.getWallet = async (req, res, next) => {
    try {
        const wallet = await Wallet.findOne({ userId: req.user.id });

        if (!wallet) {
            return next(new ErrorResponse('Wallet not found', 404));
        }

        res.status(200).json({
            success: true,
            data: wallet
        });
    } catch (error) {
        next(error);
    }
};

// @desc      Credit wallet
// @route     POST /wallet/credit
// @access    Private
exports.creditWallet = async (req, res, next) => {
    const { amount, transactionId } = req.body;
    const userId = req.user.id;

    if (!amount || amount <= 0) {
        return next(new ErrorResponse('Please provide a valid positive amount', 400));
    }
    if (!transactionId) {
        return next(new ErrorResponse('Please provide a transactionId', 400));
    }

    // 1. Idempotency Check (Redis)
    try {
        const cachedResult = await redisClient.get(transactionId);
        if (cachedResult) {
            return res.status(200).json(JSON.parse(cachedResult));
        }
    } catch (err) {
        console.error('Redis Error:', err);
        // Continue if Redis fails, fallback to DB
    }

    // 2. Idempotency Check (DB) - Fast Path
    const existingTxn = await Transaction.findOne({ transactionId });
    if (existingTxn) {
        const response = {
            success: true,
            message: 'Transaction already processed (Idempotent)',
            data: {
                transactionId: existingTxn.transactionId,
                status: existingTxn.status,
                amount: existingTxn.amount,
                type: existingTxn.type
            }
        };
        // Cache this result for future
        await redisClient.set(transactionId, JSON.stringify(response), { EX: 86400 });
        return res.status(200).json(response);
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        // 3. Atomic Update
        const wallet = await Wallet.findOne({ userId }).session(session);
        if (!wallet) {
            throw new ErrorResponse('Wallet not found', 404);
        }

        wallet.balance += amount;
        await wallet.save({ session });

        const transaction = await Transaction.create([{
            transactionId,
            userId,
            type: 'CREDIT',
            amount,
            status: 'SUCCESS'
        }], { session });

        await session.commitTransaction();
        session.endSession();

        const response = {
            success: true,
            data: {
                balance: wallet.balance,
                transaction: transaction[0]
            }
        };

        // 4. Cache Result in Redis
        await redisClient.set(transactionId, JSON.stringify(response), { EX: 86400 });

        res.status(200).json(response);

    } catch (error) {
        await session.abortTransaction();
        session.endSession();

        // Handle Duplicate Key Error (Race Condition safe)
        if (error.code === 11000 && error.keyPattern && error.keyPattern.transactionId) {
            const retryTxn = await Transaction.findOne({ transactionId });
            if (retryTxn) {
                return res.status(200).json({
                    success: true,
                    message: 'Transaction already processed (Race Condition Handled)',
                    data: retryTxn
                });
            }
        }

        next(error);
    }
};

// @desc      Debit wallet
// @route     POST /wallet/debit
// @access    Private
exports.debitWallet = async (req, res, next) => {
    const { amount, transactionId } = req.body;
    const userId = req.user.id;

    if (!amount || amount <= 0) {
        return next(new ErrorResponse('Please provide a valid positive amount', 400));
    }
    if (!transactionId) {
        return next(new ErrorResponse('Please provide a transactionId', 400));
    }

    // 1. Idempotency Check (Redis)
    try {
        const cachedResult = await redisClient.get(transactionId);
        if (cachedResult) {
            return res.status(200).json(JSON.parse(cachedResult));
        }
    } catch (err) {
        console.error('Redis Error:', err);
    }

    // 2. Idempotency Check (DB) - Fast Path
    const existingTxn = await Transaction.findOne({ transactionId });
    if (existingTxn) {
        const response = {
            success: true,
            message: 'Transaction already processed (Idempotent)',
            data: {
                transactionId: existingTxn.transactionId,
                status: existingTxn.status,
                amount: existingTxn.amount,
                type: existingTxn.type
            }
        };
        await redisClient.set(transactionId, JSON.stringify(response), { EX: 86400 });
        return res.status(200).json(response);
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const wallet = await Wallet.findOne({ userId }).session(session);
        if (!wallet) {
            throw new ErrorResponse('Wallet not found', 404);
        }

        // Business Rule: Check Balance
        if (wallet.balance < amount) {
            // Record FAILED transaction
            const failedTxn = await Transaction.create([{
                transactionId,
                userId,
                type: 'DEBIT',
                amount,
                status: 'FAILED',
                description: 'Insufficient balance'
            }], { session });

            await session.commitTransaction(); // Commit the failure record!
            session.endSession();

            const response = {
                success: false,
                error: 'Insufficient balance',
                data: failedTxn[0]
            };
            await redisClient.set(transactionId, JSON.stringify(response), { EX: 86400 });

            return res.status(400).json(response);
        }

        // Apply Debit
        wallet.balance -= amount;
        await wallet.save({ session });

        const transaction = await Transaction.create([{
            transactionId,
            userId,
            type: 'DEBIT',
            amount,
            status: 'SUCCESS'
        }], { session });

        await session.commitTransaction();
        session.endSession();

        const response = {
            success: true,
            data: {
                balance: wallet.balance,
                transaction: transaction[0]
            }
        };

        await redisClient.set(transactionId, JSON.stringify(response), { EX: 86400 });

        res.status(200).json(response);

    } catch (error) {
        await session.abortTransaction();
        session.endSession();

        // Handle Duplicate Key Error (Race Condition safe)
        if (error.code === 11000 && error.keyPattern && error.keyPattern.transactionId) {
            const retryTxn = await Transaction.findOne({ transactionId });
            return res.status(200).json({
                success: true,
                message: 'Transaction already processed',
                data: retryTxn
            });
        }

        next(error);
    }
};
