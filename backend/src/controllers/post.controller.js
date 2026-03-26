const { pool } = require('../config/db');

// @desc    Create new post
// @route   POST /api/posts
// @access  Private
const createPost = async (req, res, next) => {
    try {
        const { content, media_urls, tags, visibility } = req.body;
        const userId = req.user.id;

        const [result] = await pool.query(
            'INSERT INTO posts (user_id, content, media_urls, tags, visibility) VALUES (?, ?, ?, ?, ?)',
            [userId, content, JSON.stringify(media_urls || []), JSON.stringify(tags || []), visibility || 'public']
        );

        // Award credits for posting
        await pool.query(
            'UPDATE users SET credits_balance = credits_balance + 5 WHERE id = ?',
            [userId]
        );

        await pool.query(
            'INSERT INTO transactions (user_id, type, amount, description, reference_type, reference_id) VALUES (?, ?, ?, ?, ?, ?)',
            [userId, 'earn', 5, 'Created a post', 'post', result.insertId]
        );

        res.status(201).json({
            success: true,
            message: 'Post created successfully. You earned 5 credits!',
            data: {
                id: result.insertId,
                content,
                created_at: new Date()
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get all posts (feed)
// @route   GET /api/posts
// @access  Private
const getPosts = async (req, res, next) => {
    try {
        const { page = 1, limit = 20 } = req.query;
        const offset = (page - 1) * limit;

        const [posts] = await pool.query(
            `SELECT p.id, p.content, p.media_urls, p.tags, p.visibility, p.likes_count, 
                    p.comments_count, p.created_at,
                    u.id as user_id, u.first_name, u.last_name, u.student_id,
                    pr.profile_picture,
                    EXISTS(SELECT 1 FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked
             FROM posts p
             JOIN users u ON p.user_id = u.id
             LEFT JOIN profiles pr ON u.id = pr.user_id
             WHERE p.visibility = 'public' OR p.user_id = ?
             ORDER BY p.created_at DESC
             LIMIT ? OFFSET ?`,
            [req.user.id, req.user.id, parseInt(limit), parseInt(offset)]
        );

        res.status(200).json({
            success: true,
            count: posts.length,
            data: posts
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Like/Unlike a post
// @route   POST /api/posts/:id/like
// @access  Private
const toggleLike = async (req, res, next) => {
    try {
        const postId = req.params.id;
        const userId = req.user.id;

        // Check if already liked
        const [existingLike] = await pool.query(
            'SELECT id FROM likes WHERE post_id = ? AND user_id = ?',
            [postId, userId]
        );

        if (existingLike.length > 0) {
            // Unlike
            await pool.query('DELETE FROM likes WHERE post_id = ? AND user_id = ?', [postId, userId]);
            await pool.query('UPDATE posts SET likes_count = likes_count - 1 WHERE id = ?', [postId]);
            
            res.status(200).json({
                success: true,
                message: 'Post unliked',
                action: 'unliked'
            });
        } else {
            // Like
            await pool.query('INSERT INTO likes (post_id, user_id) VALUES (?, ?)', [postId, userId]);
            await pool.query('UPDATE posts SET likes_count = likes_count + 1 WHERE id = ?', [postId]);
            
            // Get post owner for notification
            const [post] = await pool.query('SELECT user_id FROM posts WHERE id = ?', [postId]);
            
            if (post[0].user_id !== userId) {
                await pool.query(
                    'INSERT INTO notifications (user_id, title, message, type, reference_id) VALUES (?, ?, ?, ?, ?)',
                    [post[0].user_id, 'New Like', `${req.user.first_name} liked your post`, 'like', postId]
                );
            }
            
            res.status(200).json({
                success: true,
                message: 'Post liked',
                action: 'liked'
            });
        }
    } catch (error) {
        next(error);
    }
};

// @desc    Add comment to post
// @route   POST /api/posts/:id/comments
// @access  Private
const addComment = async (req, res, next) => {
    try {
        const postId = req.params.id;
        const { content } = req.body;
        const userId = req.user.id;

        const [result] = await pool.query(
            'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)',
            [postId, userId, content]
        );

        await pool.query('UPDATE posts SET comments_count = comments_count + 1 WHERE id = ?', [postId]);

        // Award credits
        await pool.query('UPDATE users SET credits_balance = credits_balance + 2 WHERE id = ?', [userId]);

        res.status(201).json({
            success: true,
            message: 'Comment added successfully. You earned 2 credits!',
            data: {
                id: result.insertId,
                content,
                created_at: new Date()
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get comments for a post
// @route   GET /api/posts/:id/comments
// @access  Private
const getComments = async (req, res, next) => {
    try {
        const postId = req.params.id;

        const [comments] = await pool.query(
            `SELECT c.id, c.content, c.created_at,
                    u.id as user_id, u.first_name, u.last_name,
                    pr.profile_picture
             FROM comments c
             JOIN users u ON c.user_id = u.id
             LEFT JOIN profiles pr ON u.id = pr.user_id
             WHERE c.post_id = ?
             ORDER BY c.created_at ASC`,
            [postId]
        );

        res.status(200).json({
            success: true,
            count: comments.length,
            data: comments
        });
    } catch (error) {
        next(error);
    }
};

module.exports = { createPost, getPosts, toggleLike, addComment, getComments };