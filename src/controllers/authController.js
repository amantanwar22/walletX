const crypto = require('crypto');
const User = require('../models/User');
const Wallet = require('../models/Wallet');
const ErrorResponse = require('../utils/errorResponse');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

// @desc      Register user
// @route     POST /auth/register
// @access    Public
exports.register = async (req, res, next) => {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const { name, email, password } = req.body;

        // Check if user exists
        const userExists = await User.findOne({ email }).session(session);
        if (userExists) {
            throw new ErrorResponse('User already exists', 400);
        }

        // Create user
        const user = await User.create([{
            name,
            email,
            password
        }], { session });

        // Create wallet for user
        await Wallet.create([{
            userId: user[0]._id,
            balance: 0
        }], { session });

        await session.commitTransaction();
        session.endSession();

        sendTokenResponse(user[0], 200, res);
    } catch (error) {
        await session.abortTransaction();
        session.endSession();
        next(error);
    }
};

// @desc      Login user
// @route     POST /auth/login
// @access    Public
exports.login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        // Validate email & password
        if (!email || !password) {
            return next(new ErrorResponse('Please provide an email and password', 400));
        }

        // Check for user
        const user = await User.findOne({ email }).select('+password');

        if (!user) {
            return next(new ErrorResponse('Invalid credentials', 401));
        }

        // Check if password matches
        const isMatch = await user.matchPassword(password);

        if (!isMatch) {
            return next(new ErrorResponse('Invalid credentials', 401));
        }

        sendTokenResponse(user, 200, res);
    } catch (error) {
        next(error);
    }
};

// @desc      Get current logged in user
// @route     GET /auth/me
// @access    Private
exports.getMe = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);

        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        next(error);
    }
};

// Get token from model, create cookie and send response
const sendTokenResponse = (user, statusCode, res) => {
    // Create token
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRE
    });

    const options = {
        expires: new Date(
            Date.now() + 30 * 24 * 60 * 60 * 1000 // 30 days
        ),
        httpOnly: true
    };

    res
        .status(statusCode)
        .cookie('token', token, options)
        .json({
            success: true,
            token,
            data: user
        });
};

// @desc      Log user out / clear cookie
// @route     GET /auth/logout
// @access    Private
exports.logout = async (req, res, next) => {
    res.cookie('token', 'none', {
        expires: new Date(Date.now() + 10 * 1000),
        httpOnly: true
    });

    res.status(200).json({
        success: true,
        data: {}
    });
};

// @desc      Update user details
// @route     PUT /auth/updatedetails
// @access    Private
exports.updateDetails = async (req, res, next) => {
    try {
        const fieldsToUpdate = {
            name: req.body.name,
            email: req.body.email
        };

        const user = await User.findByIdAndUpdate(req.user.id, fieldsToUpdate, {
            new: true,
            runValidators: true
        });

        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        next(error);
    }
};

// @desc      Update password
// @route     PUT /auth/updatepassword
// @access    Private
exports.updatePassword = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id).select('+password');

        // Check current password
        if (!(await user.matchPassword(req.body.currentPassword))) {
            return next(new ErrorResponse('Incorrect current password', 401));
        }

        user.password = req.body.newPassword;
        await user.save();

        sendTokenResponse(user, 200, res);
    } catch (error) {
        next(error);
    }
};

// @desc      Forgot password (Mock)
// @route     POST /auth/forgotpassword
// @access    Public
exports.forgotPassword = async (req, res, next) => {
    try {
        const user = await User.findOne({ email: req.body.email });

        if (!user) {
            return next(new ErrorResponse('There is no user with that email', 404));
        }

        // In a real app, we would send an email here.
        // For this project, we just acknowledge receipt.

        res.status(200).json({
            success: true,
            data: 'Email sent'
        });
    } catch (error) {
        next(error);
    }
};
