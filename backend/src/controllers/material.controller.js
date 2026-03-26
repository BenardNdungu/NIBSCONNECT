const { pool } = require('../config/db');
const fs = require('fs');
const path = require('path');

// @desc    Upload study material
// @route   POST /api/materials
// @access  Private
const uploadMaterial = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'Please upload a file'
            });
        }

        const { course_code, title, description, material_type } = req.body;
        const userId = req.user.id;
        const fileUrl = `/uploads/study-materials/${req.file.filename}`;
        const fileType = path.extname(req.file.originalname).substring(1);

        const [result] = await pool.query(
            'INSERT INTO study_materials (uploader_id, course_code, title, description, file_url, file_type, material_type, is_approved) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [userId, course_code, title, description, fileUrl, fileType, material_type, false] // Requires approval
        );

        // Award credits for uploading
        await pool.query('UPDATE users SET credits_balance = credits_balance + 10 WHERE id = ?', [userId]);
        await pool.query(
            'INSERT INTO transactions (user_id, type, amount, description, reference_type, reference_id) VALUES (?, ?, ?, ?, ?, ?)',
            [userId, 'earn', 10, 'Uploaded study material', 'material', result.insertId]
        );

        res.status(201).json({
            success: true,
            message: 'Material uploaded successfully and pending approval. You earned 10 credits!',
            data: {
                id: result.insertId,
                title,
                file_url: fileUrl
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get all study materials
// @route   GET /api/materials
// @access  Private
const getMaterials = async (req, res, next) => {
    try {
        const { course_code, material_type, search } = req.query;
        
        let query = `
            SELECT sm.id, sm.course_code, sm.title, sm.description, sm.file_url, 
                   sm.file_type, sm.material_type, sm.average_rating, sm.downloads_count, 
                   sm.created_at,
                   u.first_name, u.last_name, u.student_id
            FROM study_materials sm
            JOIN users u ON sm.uploader_id = u.id
            WHERE sm.is_approved = true
        `;
        
        const params = [];
        
        if (course_code) {
            query += ' AND sm.course_code = ?';
            params.push(course_code);
        }
        
        if (material_type) {
            query += ' AND sm.material_type = ?';
            params.push(material_type);
        }
        
        if (search) {
            query += ' AND (sm.title LIKE ? OR sm.description LIKE ?)';
            params.push(`%${search}%`, `%${search}%`);
        }
        
        query += ' ORDER BY sm.created_at DESC';
        
        const [materials] = await pool.query(query, params);

        res.status(200).json({
            success: true,
            count: materials.length,
            data: materials
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Download study material
// @route   GET /api/materials/:id/download
// @access  Private
const downloadMaterial = async (req, res, next) => {
    try {
        const materialId = req.params.id;

        const [materials] = await pool.query(
            'SELECT file_url, title FROM study_materials WHERE id = ?',
            [materialId]
        );

        if (materials.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Material not found'
            });
        }

        const material = materials[0];
        const filePath = path.join(__dirname, '../../', material.file_url);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                message: 'File not found on server'
            });
        }

        // Increment download count
        await pool.query(
            'UPDATE study_materials SET downloads_count = downloads_count + 1 WHERE id = ?',
            [materialId]
        );

        res.download(filePath, material.title);
    } catch (error) {
        next(error);
    }
};

// @desc    Rate study material
// @route   POST /api/materials/:id/rate
// @access  Private
const rateMaterial = async (req, res, next) => {
    try {
        const materialId = req.params.id;
        const userId = req.user.id;
        const { rating, review } = req.body;

        if (rating < 1 || rating > 5) {
            return res.status(400).json({
                success: false,
                message: 'Rating must be between 1 and 5'
            });
        }

        // Check if user already rated
        const [existing] = await pool.query(
            'SELECT id FROM material_ratings WHERE material_id = ? AND user_id = ?',
            [materialId, userId]
        );

        if (existing.length > 0) {
            // Update existing rating
            await pool.query(
                'UPDATE material_ratings SET rating = ?, review = ? WHERE material_id = ? AND user_id = ?',
                [rating, review, materialId, userId]
            );
        } else {
            // New rating
            await pool.query(
                'INSERT INTO material_ratings (material_id, user_id, rating, review) VALUES (?, ?, ?, ?)',
                [materialId, userId, rating, review]
            );
        }

        // Calculate new average
        const [avgResult] = await pool.query(
            'SELECT AVG(rating) as avg_rating FROM material_ratings WHERE material_id = ?',
            [materialId]
        );

        await pool.query(
            'UPDATE study_materials SET average_rating = ? WHERE id = ?',
            [avgResult[0].avg_rating, materialId]
        );

        res.status(200).json({
            success: true,
            message: 'Rating submitted successfully'
        });
    } catch (error) {
        next(error);
    }
};

module.exports = { uploadMaterial, getMaterials, downloadMaterial, rateMaterial };