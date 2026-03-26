// ========================================
// Clubs Page Logic
// ========================================

if (!requireAuth()) {
    throw new Error('Authentication required');
}

document.addEventListener('DOMContentLoaded', async () => {
    await loadClubs();
    setupCreateClubModal();
    setupFilters();
});

// Load clubs
async function loadClubs(filters = {}) {
    const clubsContainer = document.getElementById('clubsContainer');
    showLoading(clubsContainer);
    
    try {
        const response = await api.clubs.getAll(filters);
        const clubs = response.data;
        
        if (clubs.length === 0) {
            clubsContainer.innerHTML = `
                <div class="card text-center p-4">
                    <i class="fas fa-users" style="font-size: 3rem; color: var(--text-light); margin-bottom: 1rem;"></i>
                    <h3>No clubs found</h3>
                    <p class="text-secondary">Be the first to create a club!</p>
                    <button class="btn btn-primary mt-2" onclick="openCreateClubModal()">
                        <i class="fas fa-plus"></i> Create Club
                    </button>
                </div>
            `;
            return;
        }
        
        clubsContainer.innerHTML = clubs.map(club => createClubCard(club)).join('');
        attachClubEventListeners();
        
    } catch (error) {
        clubsContainer.innerHTML = `
            <div class="alert alert-danger">
                Failed to load clubs. Please try again.
            </div>
        `;
    }
}

// Create club card HTML
function createClubCard(club) {
    const isMember = club.is_member;
    
    return `
        <div class="card club-card" data-club-id="${club.id}">
            <div style="height: 150px; background: linear-gradient(135deg, ${getRandomGradient()}); position: relative;">
                ${club.cover_image ? `<img src="${club.cover_image}" style="width: 100%; height: 100%; object-fit: cover;">` : ''}
                <div style="position: absolute; top: 1rem; right: 1rem;">
                    <span class="badge badge-secondary">${club.category || 'General'}</span>
                </div>
            </div>
            
            <div class="card-body">
                <h3 style="margin-bottom: 0.5rem;">${club.name}</h3>
                <p style="color: var(--text-secondary); font-size: 0.9rem; margin-bottom: 1rem;">
                    ${club.description ? club.description.substring(0, 100) + '...' : 'No description available'}
                </p>
                
                <div class="d-flex justify-between align-center mb-3" style="font-size: 0.9rem; color: var(--text-secondary);">
                    <div>
                        <i class="fas fa-users"></i> ${club.members_count} members
                    </div>
                    <div>
                        Led by ${club.leader_first_name} ${club.leader_last_name}
                    </div>
                </div>
                
                <div class="d-flex gap-2">
                    ${isMember 
                        ? `<button class="btn btn-danger btn-sm leave-club-btn" data-club-id="${club.id}">
                            <i class="fas fa-sign-out-alt"></i> Leave
                           </button>
                           <button class="btn btn-primary btn-sm" onclick="viewClub(${club.id})">
                            <i class="fas fa-eye"></i> View
                           </button>`
                        : `<button class="btn btn-primary btn-sm join-club-btn" data-club-id="${club.id}">
                            <i class="fas fa-user-plus"></i> Join Club
                           </button>`
                    }
                </div>
            </div>
        </div>
    `;
}

// Random gradient for club covers
function getRandomGradient() {
    const gradients = [
        '#1e3a8a, #3b82f6',
        '#7c3aed, #a78bfa',
        '#db2777, #f472b6',
        '#059669, #34d399',
        '#d97706, #fbbf24'
    ];
    return gradients[Math.floor(Math.random() * gradients.length)];
}

// Attach event listeners
function attachClubEventListeners() {
    // Join club buttons
    document.querySelectorAll('.join-club-btn').forEach(btn => {
        btn.addEventListener('click', async function() {
            const clubId = this.dataset.clubId;
            this.disabled = true;
            this.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Joining...';
            
            try {
                await api.clubs.join(clubId);
                showToast('Successfully joined the club!', 'success');
                await loadClubs();
            } catch (error) {
                showToast(error.message || 'Failed to join club', 'danger');
                this.disabled = false;
                this.innerHTML = '<i class="fas fa-user-plus"></i> Join Club';
            }
        });
    });
    
    // Leave club buttons
    document.querySelectorAll('.leave-club-btn').forEach(btn => {
        btn.addEventListener('click', async function() {
            if (!confirm('Are you sure you want to leave this club?')) return;
            
            const clubId = this.dataset.clubId;
            this.disabled = true;
            this.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Leaving...';
            
            try {
                await api.clubs.leave(clubId);
                showToast('Left the club', 'success');
                await loadClubs();
            } catch (error) {
                showToast(error.message || 'Failed to leave club', 'danger');
                this.disabled = false;
                this.innerHTML = '<i class="fas fa-sign-out-alt"></i> Leave';
            }
        });
    });
}

// Setup create club modal
function setupCreateClubModal() {
    const createClubForm = document.getElementById('createClubForm');
    
    if (createClubForm) {
        createClubForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const formData = {
                name: document.getElementById('clubName').value,
                description: document.getElementById('clubDescription').value,
                category: document.getElementById('clubCategory').value
            };
            
            const submitBtn = createClubForm.querySelector('button[type="submit"]');
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating...';
            
            try {
                await api.clubs.create(formData);
                showToast('Club created successfully!', 'success');
                closeCreateClubModal();
                createClubForm.reset();
                await loadClubs();
            } catch (error) {
                showToast(error.message || 'Failed to create club', 'danger');
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-plus"></i> Create Club';
            }
        });
    }
}

// Setup filters
function setupFilters() {
    const categoryFilter = document.getElementById('categoryFilter');
    const searchInput = document.getElementById('searchClubs');
    
    if (categoryFilter) {
        categoryFilter.addEventListener('change', () => {
            const filters = {};
            if (categoryFilter.value) filters.category = categoryFilter.value;
            if (searchInput.value) filters.search = searchInput.value;
            loadClubs(filters);
        });
    }
    
    if (searchInput) {
        let searchTimeout;
        searchInput.addEventListener('input', () => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                const filters = {};
                if (searchInput.value) filters.search = searchInput.value;
                if (categoryFilter.value) filters.category = categoryFilter.value;
                loadClubs(filters);
            }, 500);
        });
    }
}

// Modal functions
function openCreateClubModal() {
    document.getElementById('createClubModal').classList.add('show');
}

function closeCreateClubModal() {
    document.getElementById('createClubModal').classList.remove('show');
}

function viewClub(clubId) {
    window.location.href = `club-details.html?id=${clubId}`;
}