const { pool } = require('../config/db');

// @desc    Get all events
// @route   GET /api/events
// @access  Private
const getEvents = async (req, res, next) => {
    try {
        const { upcoming, club_id } = req.query;
        
        let query = `
            SELECT e.id, e.title, e.description, e.location, e.event_date, 
                   e.start_time, e.end_time, e.max_attendees, e.rsvp_count,
                   c.name as club_name, c.id as club_id,
                   u.first_name as organizer_first_name, u.last_name as organizer_last_name,
                   EXISTS(SELECT 1 FROM event_rsvps WHERE event_id = e.id AND user_id = ?) as is_attending
            FROM events e
            LEFT JOIN clubs c ON e.club_id = c.id
            JOIN users u ON e.organizer_id = u.id
            WHERE 1=1
        `;
        
        const params = [req.user.id];
        
        if (upcoming) {
            query += ' AND e.event_date >= CURDATE()';
        }
        
        if (club_id) {
            query += ' AND e.club_id = ?';
            params.push(club_id);
        }
        
        query += ' ORDER BY e.event_date ASC, e.start_time ASC';
        
        const [events] = await pool.query(query, params);

        res.status(200).json({
            success: true,
            count: events.length,
            data: events
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Create new event
// @route   POST /api/events
// @access  Private
const createEvent = async (req, res, next) => {
    try {
        const { club_id, title, description, location, event_date, start_time, end_time, max_attendees } = req.body;
        const userId = req.user.id;

        // Verify user is a member of the club (if club_id provided)
        if (club_id) {
            const [membership] = await pool.query(
                'SELECT role FROM club_members WHERE club_id = ? AND user_id = ?',
                [club_id, userId]
            );

            if (membership.length === 0 || !['admin', 'leader'].includes(membership[0].role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Only club admins can create events for this club'
                });
            }
        }

        const [result] = await pool.query(
            'INSERT INTO events (club_id, organizer_id, title, description, location, event_date, start_time, end_time, max_attendees) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [club_id, userId, title, description, location, event_date, start_time, end_time, max_attendees]
        );

        // Award credits for creating event
        await pool.query('UPDATE users SET credits_balance = credits_balance + 15 WHERE id = ?', [userId]);
        await pool.query(
            'INSERT INTO transactions (user_id, type, amount, description, reference_type, reference_id) VALUES (?, ?, ?, ?, ?, ?)',
            [userId, 'earn', 15, 'Created an event', 'event', result.insertId]
        );

        res.status(201).json({
            success: true,
            message: 'Event created successfully. You earned 15 credits!',
            data: {
                id: result.insertId,
                title
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    RSVP to event
// @route   POST /api/events/:id/rsvp
// @access  Private
const rsvpEvent = async (req, res, next) => {
    try {
        const eventId = req.params.id;
        const userId = req.user.id;
        const { status } = req.body; // 'going', 'interested', 'not_going'

        // Check if already RSVP'd
        const [existing] = await pool.query(
            'SELECT id, status FROM event_rsvps WHERE event_id = ? AND user_id = ?',
            [eventId, userId]
        );

        if (existing.length > 0) {
            // Update existing RSVP
            const oldStatus = existing[0].status;
            await pool.query(
                'UPDATE event_rsvps SET status = ? WHERE event_id = ? AND user_id = ?',
                [status, eventId, userId]
            );

            // Update count
            if (oldStatus === 'going' && status !== 'going') {
                await pool.query('UPDATE events SET rsvp_count = rsvp_count - 1 WHERE id = ?', [eventId]);
            } else if (oldStatus !== 'going' && status === 'going') {
                await pool.query('UPDATE events SET rsvp_count = rsvp_count + 1 WHERE id = ?', [eventId]);
            }
        } else {
            // New RSVP
            await pool.query(
                'INSERT INTO event_rsvps (event_id, user_id, status) VALUES (?, ?, ?)',
                [eventId, userId, status]
            );

            if (status === 'going') {
                await pool.query('UPDATE events SET rsvp_count = rsvp_count + 1 WHERE id = ?', [eventId]);
            }
        }

        res.status(200).json({
            success: true,
            message: `RSVP updated to: ${status}`
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get event attendees
// @route   GET /api/events/:id/attendees
// @access  Private
const getAttendees = async (req, res, next) => {
    try {
        const eventId = req.params.id;

        const [attendees] = await pool.query(
            `SELECT u.id, u.first_name, u.last_name, u.student_id, 
                    p.profile_picture, er.status
             FROM event_rsvps er
             JOIN users u ON er.user_id = u.id
             LEFT JOIN profiles p ON u.id = p.user_id
             WHERE er.event_id = ?
             ORDER BY er.created_at DESC`,
            [eventId]
        );

        res.status(200).json({
            success: true,
            count: attendees.length,
            data: attendees
        });
    } catch (error) {
        next(error);
    }
};

module.exports = { getEvents, createEvent, rsvpEvent, getAttendees };