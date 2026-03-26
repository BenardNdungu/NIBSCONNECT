// ========================================
// Study Materials Page Logic
// ========================================

if (!requireAuth()) {
    throw new Error('Authentication required');
}

document.addEventListener('DOMContentLoaded', async () => {
    await loadMaterials();
    setupUploadModal();
    setupFilters();
});

// Load materials
async function loadMaterials(filters = {}) {
    const materialsContainer = document.getElementById('materialsContainer');
    showLoading(materialsContainer);
    
    try {
        const response = await api.materials.getAll(filters);
        const materials = response.data;
        
        if (materials.length === 0) {
            materialsContainer.innerHTML = `
                <div class="card text-center p-4">
                    <i class="fas fa-book" style="font-size: 3rem; color: var(--text-light); margin-bottom: 1rem;"></i>
                    <h3>No materials found</h3>
                    <p class="text-secondary">Be the first to share study materials!</p>
                    <button class="btn btn-primary mt-2" onclick="openUploadModal()">
                        <i class="fas fa-upload"></i> Upload Material
                    </button>
                </div>
            `;
            return;
        }
        
        materialsContainer.innerHTML = materials.map(material => createMaterialCard(material)).join('');
        attachMaterialEventListeners();
        
    } catch (error) {
        materialsContainer.innerHTML = `
            <div class="alert alert-danger">
                Failed to load materials. Please try again.
            </div>
        `;
    }
}

// Create material card HTML
function createMaterialCard(material) {
    const fileIcon = getFileIcon(material.file_type);
    const stars = generateStars(material.average_rating);
    
    return `
        <div class="card material-card" data-material-id="${material.id}">
            <div class="card-body">
                <div class="d-flex gap-3">
                    <div style="flex: 0 0 60px;">
                        <div style="width: 60px; height: 60px; background: var(--bg-secondary); border-radius: var(--border-radius-md); display: flex; align-items: center; justify-content: center; font-size: 2rem; color: var(--primary-light);">
                            <i class="${fileIcon}"></i>
                        </div>
                    </div>
                    
                    <div style="flex: 1;">
                        <div class="d-flex justify-between align-center mb-2">
                            <h4 style="margin: 0;">${material.title}</h4>
                            <span class="badge badge-primary">${material.course_code}</span>
                        </div>
                        
                        <p class="text-secondary mb-2" style="font-size: 0.9rem;">
                            ${material.description || 'No description provided'}
                        </p>
                        
                        <div class="d-flex gap-3 mb-2" style="font-size: 0.875rem; color: var(--text-secondary);">
                            <div>
                                <i class="fas fa-user"></i> ${material.first_name} ${material.last_name}
                            </div>
                            <div>
                                <i class="fas fa-download"></i> ${material.downloads_count} downloads
                            </div>
                            <div>
                                ${stars} (${material.average_rating.toFixed(1)})
                            </div>
                            <div>
                                <i class="fas fa-clock"></i> ${formatDate(material.created_at)}
                            </div>
                        </div>
                        
                        <div class="d-flex gap-2">
                            <button class="btn btn-sm btn-primary download-btn" data-material-id="${material.id}">
                                <i class="fas fa-download"></i> Download
                            </button>
                            <button class="btn btn-sm btn-outline rate-btn" data-material-id="${material.id}">
                                <i class="fas fa-star"></i> Rate
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// Get file icon based on file type
function getFileIcon(fileType) {
    const icons = {
        'pdf': 'fas fa-file-pdf',
        'doc': 'fas fa-file-word',
        'docx': 'fas fa-file-word',
        'ppt': 'fas fa-file-powerpoint',
        'pptx': 'fas fa-file-powerpoint',
        'xls': 'fas fa-file-excel',
        'xlsx': 'fas fa-file-excel',
        'zip': 'fas fa-file-archive',
        'jpg': 'fas fa-file-image',
        'jpeg': 'fas fa-file-image',
        'png': 'fas fa-file-image'
    };
    return icons[fileType] || 'fas fa-file';
}

// Generate star rating HTML
function generateStars(rating) {
    let stars = '';
    for (let i = 1; i <= 5; i++) {
        if (i <= Math.floor(rating)) {
            stars += '<i class="fas fa-star" style="color: #f59e0b;"></i>';
        } else if (i === Math.ceil(rating) && rating % 1 !== 0) {
            stars += '<i class="fas fa-star-half-alt" style="color: #f59e0b;"></i>';
        } else {
            stars += '<i class="far fa-star" style="color: #f59e0b;"></i>';
        }
    }
    return stars;
}

// Attach event listeners
function attachMaterialEventListeners() {
    // Download buttons
    document.querySelectorAll('.download-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const materialId = this.dataset.materialId;
            api.materials.download(materialId);
            showToast('Download started', 'info');
        });
    });
    
    // Rate buttons
    document.querySelectorAll('.rate-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const materialId = this.dataset.materialId;
            openRatingModal(materialId);
        });
    });
}

// Setup upload modal
function setupUploadModal() {
    const uploadForm = document.getElementById('uploadMaterialForm');
    const fileInput = document.getElementById('materialFile');
    const fileInfo = document.getElementById('fileInfo');
    
    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const sizeMB = (file.size / 1024 / 1024).toFixed(2);
                fileInfo.textContent = `${file.name} (${sizeMB} MB)`;
                fileInfo.style.display = 'block';
            } else {
                fileInfo.style.display = 'none';
            }
        });
    }
    
    if (uploadForm) {
        uploadForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const file = fileInput.files[0];
            if (!file) {
                showToast('Please select a file', 'warning');
                return;
            }
            
            const formData = new FormData();
            formData.append('file', file);
            formData.append('title', document.getElementById('materialTitle').value);
            formData.append('description', document.getElementById('materialDescription').value);
            formData.append('course_code', document.getElementById('courseCode').value);
            formData.append('material_type', document.getElementById('materialType').value);
            
            const submitBtn = uploadForm.querySelector('button[type="submit"]');
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Uploading...';
            
            try {
                await api.materials.upload(formData);
                showToast('Material uploaded successfully! +10 credits (pending approval)', 'success');
                closeUploadModal();
                uploadForm.reset();
                fileInfo.style.display = 'none';
                await loadMaterials();
            } catch (error) {
                showToast(error.message || 'Upload failed', 'danger');
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-upload"></i> Upload';
            }
        });
    }
}

// Setup filters
function setupFilters() {
    const courseFilter = document.getElementById('courseFilter');
    const typeFilter = document.getElementById('typeFilter');
    const searchInput = document.getElementById('searchMaterials');
    
    const applyFilters = () => {
        const filters = {};
        if (courseFilter && courseFilter.value) filters.course_code = courseFilter.value;
        if (typeFilter && typeFilter.value) filters.material_type = typeFilter.value;
        if (searchInput && searchInput.value) filters.search = searchInput.value;
        loadMaterials(filters);
    };
    
    if (courseFilter) courseFilter.addEventListener('change', applyFilters);
    if (typeFilter) typeFilter.addEventListener('change', applyFilters);
    
    if (searchInput) {
        let searchTimeout;
        searchInput.addEventListener('input', () => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(applyFilters, 500);
        });
    }
}

// Rating modal
function openRatingModal(materialId) {
    const modal = document.getElementById('ratingModal');
    modal.dataset.materialId = materialId;
    modal.classList.add('show');
    
    // Setup star rating
    const stars = modal.querySelectorAll('.rating-star');
    let selectedRating = 0;
    
    stars.forEach((star, index) => {
        star.addEventListener('click', () => {
            selectedRating = index + 1;
            stars.forEach((s, i) => {
                if (i < selectedRating) {
                    s.classList.remove('far');
                    s.classList.add('fas');
                } else {
                    s.classList.remove('fas');
                    s.classList.add('far');
                }
            });
        });
    });
    
    // Submit rating
    const submitBtn = modal.querySelector('#submitRating');
    submitBtn.onclick = async () => {
        if (selectedRating === 0) {
            showToast('Please select a rating', 'warning');
            return;
        }
        
        const review = modal.querySelector('#ratingReview').value;
        
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';
        
        try {
            await api.materials.rate(materialId, selectedRating, review);
            showToast('Thank you for your rating!', 'success');
            closeRatingModal();
            await loadMaterials();
        } catch (error) {
            showToast(error.message || 'Failed to submit rating', 'danger');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = 'Submit Rating';
        }
    };
}

function closeRatingModal() {
    const modal = document.getElementById('ratingModal');
    modal.classList.remove('show');
    modal.querySelector('#ratingReview').value = '';
}

// Modal functions
function openUploadModal() {
    document.getElementById('uploadModal').classList.add('show');
}

function closeUploadModal() {
    document.getElementById('uploadModal').classList.remove('show');
}