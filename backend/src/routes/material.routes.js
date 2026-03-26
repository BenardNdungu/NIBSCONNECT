const express = require('express');
const { 
    uploadMaterial, 
    getMaterials, 
    downloadMaterial, 
    rateMaterial 
} = require('../controllers/material.controller');
const { protect } = require('../middleware/auth.middleware');
const upload = require('../middleware/upload.middleware');

const router = express.Router();

router.route('/')
    .get(protect, getMaterials)
    .post(protect, upload.single('file'), uploadMaterial);

router.get('/:id/download', protect, downloadMaterial);
router.post('/:id/rate', protect, rateMaterial);

module.exports = router;