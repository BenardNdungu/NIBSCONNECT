// ========================================
// Dashboard Page Logic
// ========================================

// Check authentication
if (!requireAuth()) {
    throw new Error('Authentication required');
}

// Initialize dashboard
document.addEventListener('DOMContentLoaded', async () => {
    await loadUserProfile();
    await loadFeed();
    setupPostCreation();
    setupMobileMenu();
});

// Load user profile
async function loadUserProfile() {
    try {
        const response = await api.auth.getMe();
        const user = response.data;
        
        // Update UI with user data
        document.getElementById('userName').textContent = `${user.first_name} ${user.last_name}`;
        document.getElementById('userCredits').textContent = formatCredits(user.credits_balance);
        
        // Update avatar
        const avatar = document.getElementById('userAvatar');
        if (user.profile_picture) {
            avatar.innerHTML = `<img src="${user.profile_picture}" alt="Profile">`;
        } else {
            const initials = user.first_name[0] + user.last_name[0];
            avatar.textContent = initials.toUpperCase();
        }
        
    } catch (error) {
        console.error('Failed to load user profile:', error);
        showToast('Failed to load profile', 'danger');
    }
}

// Load feed
let currentPage = 1;
let isLoadingFeed = false;

async function loadFeed(page = 1) {
    if (isLoadingFeed) return;
    
    const feedContainer = document.getElementById('feedContainer');
    
    if (page === 1) {
        showLoading(feedContainer);
    }
    
    isLoadingFeed = true;
    
    try {
        const response = await api.posts.getAll(page);
        const posts = response.data;
        
        if (page === 1) {
            feedContainer.innerHTML = '';
        }
        
        if (posts.length === 0) {
            if (page === 1) {
                feedContainer.innerHTML = `
                    <div class="card text-center p-4">
                        <i class="fas fa-inbox" style="font-size: 3rem; color: var(--text-light); margin-bottom: 1rem;"></i>
                        <h3>No posts yet</h3>
                        <p class="text-secondary">Be the first to share something!</p>
                    </div>
                `;
            }
            return;
        }
        
        posts.forEach(post => {
            feedContainer.innerHTML += createPostHTML(post);
        });
        
        // Attach event listeners to new posts
        attachPostEventListeners();
        
        currentPage = page;
        
    } catch (error) {
        console.error('Failed to load feed:', error);
        feedContainer.innerHTML = `
            <div class="alert alert-danger">
                Failed to load posts. Please refresh the page.
            </div>
        `;
    } finally {
        isLoadingFeed = false;
    }
}

// Create post HTML
function createPostHTML(post) {
    const userInitials = post.first_name[0] + post.last_name[0];
    const isLiked = post.is_liked ? 'active' : '';
    
    return `
        <div class="post" data-post-id="${post.id}">
            <div class="post-header">
                <div class="post-avatar">
                    ${post.profile_picture 
                        ? `<img src="${post.profile_picture}" alt="${post.first_name}">` 
                        : userInitials.toUpperCase()}
                </div>
                <div class="post-author-info">
                    <h4>${post.first_name} ${post.last_name}</h4>
                    <span class="post-time">${formatDate(post.created_at)}</span>
                </div>
            </div>
            
            <div class="post-content">
                ${post.content}
            </div>
            
            ${post.media_urls && post.media_urls.length > 0 ? `
                <div class="post-media">
                    ${post.media_urls.map(url => `<img src="${url}" alt="Post media">`).join('')}
                </div>
            ` : ''}
            
            <div class="post-actions">
                <button class="post-action like-btn ${isLiked}" data-post-id="${post.id}">
                    <i class="fas fa-heart"></i>
                    <span>${post.likes_count}</span>
                </button>
                <button class="post-action comment-btn" data-post-id="${post.id}">
                    <i class="fas fa-comment"></i>
                    <span>${post.comments_count}</span>
                </button>
                <button class="post-action share-btn">
                    <i class="fas fa-share"></i>
                    <span>Share</span>
                </button>
            </div>
            
            <div class="post-comments" id="comments-${post.id}" style="display: none;">
                <div class="comments-list"></div>
                <div class="comment-form mt-2">
                    <input 
                        type="text" 
                        class="form-control" 
                        placeholder="Write a comment..." 
                        data-post-id="${post.id}"
                    >
                </div>
            </div>
        </div>
    `;
}

// Setup post creation
function setupPostCreation() {
    const postForm = document.getElementById('createPostForm');
    const postContent = document.getElementById('postContent');
    
    if (postForm) {
        postForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const content = postContent.value.trim();
            
            if (!content) {
                showToast('Please write something', 'warning');
                return;
            }
            
            const submitBtn = postForm.querySelector('button[type="submit"]');
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Posting...';
            
            try {
                await api.posts.create({ content });
                
                postContent.value = '';
                showToast('Post created successfully! +5 credits', 'success');
                
                // Reload feed
                await loadFeed(1);
                
                // Update credits
                await loadUserProfile();
                
            } catch (error) {
                showToast(error.message || 'Failed to create post', 'danger');
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Post';
            }
        });
    }
}

// Attach event listeners to posts
function attachPostEventListeners() {
    // Like buttons
    document.querySelectorAll('.like-btn').forEach(btn => {
        btn.addEventListener('click', async function() {
            const postId = this.dataset.postId;
            
            try {
                await api.posts.like(postId);
                
                // Toggle active state
                this.classList.toggle('active');
                
                // Update count
                const countSpan = this.querySelector('span');
                const currentCount = parseInt(countSpan.textContent);
                countSpan.textContent = this.classList.contains('active') 
                    ? currentCount + 1 
                    : currentCount - 1;
                
            } catch (error) {
                showToast('Failed to like post', 'danger');
            }
        });
    });
    
    // Comment buttons
    document.querySelectorAll('.comment-btn').forEach(btn => {
        btn.addEventListener('click', async function() {
            const postId = this.dataset.postId;
            const commentsSection = document.getElementById(`comments-${postId}`);
            
            if (commentsSection.style.display === 'none') {
                commentsSection.style.display = 'block';
                await loadComments(postId);
            } else {
                commentsSection.style.display = 'none';
            }
        });
    });
    
    // Comment input
    document.querySelectorAll('.comment-form input').forEach(input => {
        input.addEventListener('keypress', async function(e) {
            if (e.key === 'Enter') {
                const postId = this.dataset.postId;
                const content = this.value.trim();
                
                if (!content) return;
                
                try {
                    await api.posts.addComment(postId, content);
                    this.value = '';
                    showToast('Comment added! +2 credits', 'success');
                    await loadComments(postId);
                    
                    // Update comment count
                    const commentBtn = document.querySelector(`.comment-btn[data-post-id="${postId}"]`);
                    const countSpan = commentBtn.querySelector('span');
                    countSpan.textContent = parseInt(countSpan.textContent) + 1;
                    
                    await loadUserProfile();
                    
                } catch (error) {
                    showToast('Failed to add comment', 'danger');
                }
            }
        });
    });
}

// Load comments for a post
async function loadComments(postId) {
    const commentsList = document.querySelector(`#comments-${postId} .comments-list`);
    
    try {
        const response = await api.posts.getComments(postId);
        const comments = response.data;
        
        if (comments.length === 0) {
            commentsList.innerHTML = '<p class="text-secondary text-center p-2">No comments yet. Be the first!</p>';
            return;
        }
        
        commentsList.innerHTML = comments.map(comment => `
            <div class="comment mb-2 p-2" style="background: var(--bg-secondary); border-radius: var(--border-radius-md);">
                <div class="d-flex gap-2">
                    <div class="post-avatar" style="width: 32px; height: 32px; font-size: 0.875rem;">
                        ${comment.profile_picture 
                            ? `<img src="${comment.profile_picture}" alt="${comment.first_name}">` 
                            : (comment.first_name[0] + comment.last_name[0]).toUpperCase()}
                    </div>
                    <div style="flex: 1;">
                        <div style="font-weight: 600; font-size: 0.9rem;">
                            ${comment.first_name} ${comment.last_name}
                        </div>
                        <div style="font-size: 0.9rem; margin-top: 0.25rem;">
                            ${comment.content}
                        </div>
                        <div style="font-size: 0.75rem; color: var(--text-light); margin-top: 0.25rem;">
                            ${formatDate(comment.created_at)}
                        </div>
                    </div>
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        commentsList.innerHTML = '<p class="text-danger">Failed to load comments</p>';
    }
}

// Setup mobile menu
function setupMobileMenu() {
    const menuToggle = document.getElementById('mobileMenuToggle');
    const sidebar = document.getElementById('sidebar');
    
    if (menuToggle && sidebar) {
        menuToggle.addEventListener('click', () => {
            sidebar.classList.toggle('show');
        });
        
        // Close sidebar when clicking outside
        document.addEventListener('click', (e) => {
            if (!sidebar.contains(e.target) && !menuToggle.contains(e.target)) {
                sidebar.classList.remove('show');
            }
        });
    }
}

// Infinite scroll
window.addEventListener('scroll', () => {
    if ((window.innerHeight + window.scrollY) >= document.body.offsetHeight - 500) {
        loadFeed(currentPage + 1);
    }
});

// Logout
function logout() {
    if (confirm('Are you sure you want to logout?')) {
        api.auth.logout();
    }
}