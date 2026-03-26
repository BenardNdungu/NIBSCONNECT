const express = require('express');
const { 
    getClubs, 
    createClub, 
    joinClub, 
    leaveClub 
} = require('../controllers/club.controller');
const { protect } = require('../middleware/auth.middleware');

const router = express.Router();

router.route('/')
    .get(protect, getClubs)
    .post(protect, createClub);

router.post('/:id/join', protect, joinClub);
router.post('/:id/leave', protect, leaveClub);

module.exports = router;