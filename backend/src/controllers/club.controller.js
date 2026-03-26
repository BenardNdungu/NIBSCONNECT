const { pool } = require('../config/db');

// @desc    Get all clubs
// @route   GET /api/clubs
// @access  Private
const getClubs = async (req, res, next) => {
    try {
        const { category, search } = req.query;
        
        let query = `
            SELECT c.id, c.name, c.description, c.cover_image, c.category, 
                   c.members_count, c.created_at,
                   u.first_name as leader_first_name, u.last_name as leader_last_name,
                   EXISTS(SELECT 1 FROM club_members WHERE club_id = c.id AND user_id = ?) as is_member
            FROM clubs c
            JOIN users u ON c.leader_id = u.id
            WHERE c.is_active = true
        `;
        
        const params = [req.user.id];
        
        if (category) {
            query += ' AND c.category = ?';
            params.push(category);
        }
        
        if (search) {
            query += ' AND (c.name LIKE ? OR c.description LIKE ?)';
            params.push(`%${search}%`, `%${search}%`);
        }
        
        query += ' ORDER BY c.members_count DESC';
        
        const [clubs] = await pool.query(query, params);

        res.status(200).json({
            success: true,
            count: clubs.length,
            data: clubs
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Create new club
// @route   POST /api/clubs
// @access  Private
const createClub = async (req, res, next) => {
    try {
        const { name, description, category, cover_image } = req.body;
        const userId = req.user.id;

        const [result] = await pool.query(
            'INSERT INTO clubs (name, description, category, cover_image, leader_id, members_count) VALUES (?, ?, ?, ?, ?, ?)',
            [name, description, category, cover_image, userId, 1]
        );

        // Add creator as leader member
        await pool.query(
            'INSERT INTO club_members (club_id, user_id, role) VALUES (?, ?, ?)',
            [result.insertId, userId, 'leader']
        );

        res.status(201).json({
            success: true,
            message: 'Club created successfully',
            data: {
                id: result.insertId,
                name,
                description
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Join club
// @route   POST /api/clubs/:id/join
// @access  Private
const joinClub = async (req, res, next) => {
    try {
        const clubId = req.params.id;
        const userId = req.user.id;

        // Check if already a member
        const [existing] = await pool.query(
            'SELECT id FROM club_members WHERE club_id = ? AND user_id = ?',
            [clubId, userId]
        );

        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Already a member of this club'
            });
        }

        await pool.query(
            'INSERT INTO club_members (club_id, user_id, role) VALUES (?, ?, ?)',
            [clubId, userId, 'member']
        );

        await pool.query(
            'UPDATE clubs SET members_count = members_count + 1 WHERE id = ?',
            [clubId]
        );

        res.status(200).json({
            success: true,
            message: 'Joined club successfully'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Leave club
// @route   POST /api/clubs/:id/leave
// @access  Private
const leaveClub = async (req, res, next) => {
    try {
        const clubId = req.params.id;
        const userId = req.user.id;

        // Check if user is the leader
        const [club] = await pool.query(
            'SELECT leader_id FROM clubs WHERE id = ?',
            [clubId]
        );

        if (club.length > 0 && club[0].leader_id === userId) {
            return res.status(400).json({
                success: false,
                message: 'Club leader cannot leave. Transfer leadership first.'
            });
        }

        await pool.query(
            'DELETE FROM club_members WHERE club_id = ? AND user_id = ?',
            [clubId, userId]
        );

        await pool.query(
            'UPDATE clubs SET members_count = members_count - 1 WHERE id = ?',
            [clubId]
        );

        res.status(200).json({
            success: true,
            message: 'Left club successfully'
        });
    } catch (error) {
        next(error);
    }
};

module.exports = { getClubs, createClub, joinClub, leaveClub };