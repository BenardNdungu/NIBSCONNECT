// ========================================
// API Configuration and Helper Functions
// ========================================

const API_BASE_URL = 'http://localhost:5000/api';

// Get auth token from localStorage
const getAuthToken = () => {
    return localStorage.getItem('token');
};

// Set auth token
const setAuthToken = (token) => {
    localStorage.setItem('token', token);
};

// Remove auth token
const removeAuthToken = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
};

// Get current user from localStorage
const getCurrentUser = () => {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
};

// Set current user
const setCurrentUser = (user) => {
    localStorage.setItem('user', JSON.stringify(user));
};

// API Request Helper
const apiRequest = async (endpoint, options = {}) => {
    const token = getAuthToken();
    
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            ...(token && { 'Authorization': `Bearer ${token}` })
        }
    };
    
    const config = {
        ...defaultOptions,
        ...options,
        headers: {
            ...defaultOptions.headers,
            ...options.headers
        }
    };
    
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.message || 'Request failed');
        }
        
        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
};

// API Methods
const api = {
    // Auth
    auth: {
        register: (userData) => apiRequest('/auth/register', {
            method: 'POST',
            body: JSON.stringify(userData)
        }),
        
        login: (credentials) => apiRequest('/auth/login', {
            method: 'POST',
            body: JSON.stringify(credentials)
        }),
        
        getMe: () => apiRequest('/auth/me'),
        
        logout: () => {
            removeAuthToken();
            window.location.href = '/src/pages/login.html';
        }
    },
    
    // Posts
    posts: {
        getAll: (page = 1) => apiRequest(`/posts?page=${page}`),
        
        create: (postData) => apiRequest('/posts', {
            method: 'POST',
            body: JSON.stringify(postData)
        }),
        
        like: (postId) => apiRequest(`/posts/${postId}/like`, {
            method: 'POST'
        }),
        
        addComment: (postId, content) => apiRequest(`/posts/${postId}/comments`, {
            method: 'POST',
            body: JSON.stringify({ content })
        }),
        
        getComments: (postId) => apiRequest(`/posts/${postId}/comments`)
    },
    
    // Clubs
    clubs: {
        getAll: (params = {}) => {
            const query = new URLSearchParams(params).toString();
            return apiRequest(`/clubs?${query}`);
        },
        
        create: (clubData) => apiRequest('/clubs', {
            method: 'POST',
            body: JSON.stringify(clubData)
        }),
        
        join: (clubId) => apiRequest(`/clubs/${clubId}/join`, {
            method: 'POST'
        }),
        
        leave: (clubId) => apiRequest(`/clubs/${clubId}/leave`, {
            method: 'POST'
        })
    },
    
    // Events
    events: {
        getAll: (params = {}) => {
            const query = new URLSearchParams(params).toString();
            return apiRequest(`/events?${query}`);
        },
        
        create: (eventData) => apiRequest('/events', {
            method: 'POST',
            body: JSON.stringify(eventData)
        }),
        
        rsvp: (eventId, status) => apiRequest(`/events/${eventId}/rsvp`, {
            method: 'POST',
            body: JSON.stringify({ status })
        }),
        
        getAttendees: (eventId) => apiRequest(`/events/${eventId}/attendees`)
    },
    
    // Materials
    materials: {
        getAll: (params = {}) => {
            const query = new URLSearchParams(params).toString();
            return apiRequest(`/materials?${query}`);
        },
        
        upload: async (formData) => {
            const token = getAuthToken();
            const response = await fetch(`${API_BASE_URL}/materials`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: formData
            });
            
            if (!response.ok) {
                throw new Error('Upload failed');
            }
            
            return response.json();
        },
        
        download: (materialId) => {
            const token = getAuthToken();
            window.open(`${API_BASE_URL}/materials/${materialId}/download?token=${token}`, '_blank');
        },
        
        rate: (materialId, rating, review) => apiRequest(`/materials/${materialId}/rate`, {
            method: 'POST',
            body: JSON.stringify({ rating, review })
        })
    },
    
    // Users
    users: {
        updateProfile: (profileData) => apiRequest('/users/profile', {
            method: 'PUT',
            body: JSON.stringify(profileData)
        }),
        
        getById: (userId) => apiRequest(`/users/${userId}`),
        
        search: (query) => apiRequest(`/users/search?query=${query}`),
        
        getLeaderboard: () => apiRequest('/users/leaderboard'),
        
        getNotifications: () => apiRequest('/users/notifications'),
        
        markNotificationRead: (notificationId) => apiRequest(`/users/notifications/${notificationId}/read`, {
            method: 'PUT'
        })
    }
};

// Toast Notification Function
const showToast = (message, type = 'info') => {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    
    const styles = {
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        padding: '1rem 1.5rem',
        borderRadius: '0.5rem',
        color: 'white',
        fontWeight: '500',
        zIndex: '9999',
        animation: 'slideIn 0.3s ease',
        maxWidth: '300px'
    };
    
    const colors = {
        success: '#10b981',
        danger: '#ef4444',
        warning: '#f59e0b',
        info: '#3b82f6'
    };
    
    Object.assign(toast.style, styles);
    toast.style.backgroundColor = colors[type] || colors.info;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
};

// Loading Spinner
const showLoading = (container) => {
    container.innerHTML = `
        <div class="loading-container">
            <div class="spinner"></div>
        </div>
    `;
};

// Format Date
const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString('en-KE', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
    });
};

// Format Credits
const formatCredits = (credits) => {
    return credits.toLocaleString();
};

// Check Authentication
const isAuthenticated = () => {
    return !!getAuthToken();
};

// Redirect if not authenticated
const requireAuth = () => {
    if (!isAuthenticated()) {
        window.location.href = '/src/pages/login.html';
        return false;
    }
    return true;
};