const Transaction = require('../models/Transaction');
const ErrorResponse = require('../utils/errorResponse');
const mongoose = require('mongoose');

// @desc      Get transactions
// @route     GET /transactions
// @access    Private
exports.getTransactions = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page, 10) || 1;
        const limit = parseInt(req.query.limit, 10) || 10;
        const startIndex = (page - 1) * limit;

        const total = await Transaction.countDocuments({ userId: req.user.id });

        const transactions = await Transaction.find({ userId: req.user.id })
            .sort({ createdAt: -1 }) // Newest first
            .skip(startIndex)
            .limit(limit);

        // Pagination result
        const pagination = {};

        if (startIndex + limit < total) {
            pagination.next = {
                page: page + 1,
                limit
            };
        }

        if (startIndex > 0) {
            pagination.prev = {
                page: page - 1,
                limit
            };
        }

        res.status(200).json({
            success: true,
            count: transactions.length,
            pagination,
            total,
            data: transactions
        });
    } catch (error) {
        next(error);
    }
};

// @desc      Get single transaction
// @route     GET /transactions/:id
// @access    Private
exports.getTransaction = async (req, res, next) => {
    try {
        const transaction = await Transaction.findById(req.params.id);

        if (!transaction) {
            return next(new ErrorResponse('Transaction not found', 404));
        }

        // Ensure user owns the transaction
        if (transaction.userId.toString() !== req.user.id) {
            return next(new ErrorResponse('Not authorized to access this transaction', 401));
        }

        res.status(200).json({
            success: true,
            data: transaction
        });
    } catch (error) {
        next(error);
    }
};

// @desc      Get transaction summary/stats
// @route     GET /transactions/summary
// @access    Private
exports.getTransactionSummary = async (req, res, next) => {
    try {
        const summary = await Transaction.aggregate([
            { $match: { userId: new mongoose.Types.ObjectId(req.user.id), status: 'SUCCESS' } },
            {
                $group: {
                    _id: '$type',
                    totalAmount: { $sum: '$amount' },
                    count: { $sum: 1 }
                }
            }
        ]);

        res.status(200).json({
            success: true,
            data: summary
        });
    } catch (error) {
        next(error);
    }
};
