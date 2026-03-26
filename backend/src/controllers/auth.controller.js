const { pool } = require('../config/db');
const { hashPassword, comparePassword } = require('../utils/hashPassword');
const { generateToken } = require('../utils/generateToken');

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res, next) => {
    try {
        const { email, student_id, password, first_name, last_name, phone_number, department, year_of_study } = req.body;

        // Check if user exists
        const [existingUsers] = await pool.query(
            'SELECT id FROM users WHERE email = ? OR student_id = ?',
            [email, student_id]
        );

        if (existingUsers.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'User with this email or student ID already exists'
            });
        }

        // Hash password
        const hashedPassword = await hashPassword(password);

        // Insert user
        const [result] = await pool.query(
            'INSERT INTO users (email, student_id, password_hash, first_name, last_name, phone_number, department, year_of_study) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [email, student_id, hashedPassword, first_name, last_name, phone_number, department, year_of_study]
        );

        // Create profile
        await pool.query(
            'INSERT INTO profiles (user_id) VALUES (?)',
            [result.insertId]
        );

        // Generate token
        const token = generateToken(result.insertId);

        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            token,
            user: {
                id: result.insertId,
                email,
                student_id,
                first_name,
                last_name,
                role: 'student'
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        // Get user with password
        const [users] = await pool.query(
            'SELECT id, email, password_hash, first_name, last_name, role, student_id, is_active FROM users WHERE email = ?',
            [email]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        const user = users[0];

        // Check if user is active
        if (!user.is_active) {
            return res.status(401).json({
                success: false,
                message: 'Account is inactive. Please contact administration.'
            });
        }

        // Check password
        const isPasswordValid = await comparePassword(password, user.password_hash);

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        // Generate token
        const token = generateToken(user.id);

        res.status(200).json({
            success: true,
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                email: user.email,
                first_name: user.first_name,
                last_name: user.last_name,
                role: user.role,
                student_id: user.student_id
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res, next) => {
    try {
        const [users] = await pool.query(
            `SELECT u.id, u.email, u.student_id, u.first_name, u.last_name, u.phone_number, 
                    u.role, u.department, u.year_of_study, u.credits_balance, u.created_at,
                    p.bio, p.profile_picture, p.interests, p.skills, p.learning_style
             FROM users u
             LEFT JOIN profiles p ON u.id = p.user_id
             WHERE u.id = ?`,
            [req.user.id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        res.status(200).json({
            success: true,
            data: users[0]
        });
    } catch (error) {
        next(error);
    }
};

module.exports = { register, login, getMe };