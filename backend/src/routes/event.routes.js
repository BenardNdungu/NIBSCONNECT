const express = require('express');
const { 
    getEvents, 
    createEvent, 
    rsvpEvent, 
    getAttendees 
} = require('../controllers/event.controller');
const { protect } = require('../middleware/auth.middleware');

const router = express.Router();

router.route('/')
    .get(protect, getEvents)
    .post(protect, createEvent);

router.post('/:id/rsvp', protect, rsvpEvent);
router.get('/:id/attendees', protect, getAttendees);

module.exports = router;