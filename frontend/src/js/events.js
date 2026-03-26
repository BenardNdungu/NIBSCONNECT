// ========================================
// Events Page Logic
// ========================================

if (!requireAuth()) {
    throw new Error('Authentication required');
}

document.addEventListener('DOMContentLoaded', async () => {
    await loadEvents();
    setupCreateEventModal();
    setupFilters();
});

// Load events
async function loadEvents(filters = {}) {
    const eventsContainer = document.getElementById('eventsContainer');
    showLoading(eventsContainer);
    
    try {
        const response = await api.events.getAll({ upcoming: true, ...filters });
        const events = response.data;
        
        if (events.length === 0) {
            eventsContainer.innerHTML = `
                <div class="card text-center p-4">
                    <i class="fas fa-calendar" style="font-size: 3rem; color: var(--text-light); margin-bottom: 1rem;"></i>
                    <h3>No upcoming events</h3>
                    <p class="text-secondary">Check back later or create an event!</p>
                </div>
            `;
            return;
        }
        
        eventsContainer.innerHTML = events.map(event => createEventCard(event)).join('');
        attachEventListeners();
        
    } catch (error) {
        eventsContainer.innerHTML = `
            <div class="alert alert-danger">
                Failed to load events. Please try again.
            </div>
        `;
    }
}

// Create event card HTML
function createEventCard(event) {
    const eventDate = new Date(event.event_date);
    const dateStr = eventDate.toLocaleDateString('en-KE', { 
        weekday: 'short', 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
    });
    
    const isAttending = event.is_attending;
    const spotsLeft = event.max_attendees ? event.max_attendees - event.rsvp_count : null;
    
    return `
        <div class="card event-card mb-3" data-event-id="${event.id}">
            <div class="card-body">
                <div class="row">
                    <div class="col" style="flex: 0 0 100px;">
                        <div style="background: var(--primary-light); color: white; border-radius: var(--border-radius-md); padding: 1rem; text-align: center;">
                            <div style="font-size: 2rem; font-weight: 700; line-height: 1;">
                                ${eventDate.getDate()}
                            </div>
                            <div style="font-size: 0.875rem; text-transform: uppercase; margin-top: 0.25rem;">
                                ${eventDate.toLocaleDateString('en-KE', { month: 'short' })}
                            </div>
                        </div>
                    </div>
                    
                    <div class="col" style="flex: 1;">
                        <div class="d-flex justify-between align-center mb-2">
                            <h3 style="margin: 0;">${event.title}</h3>
                            ${event.club_name ? `<span class="badge badge-primary">${event.club_name}</span>` : ''}
                        </div>
                        
                        <p class="text-secondary mb-2">${event.description || 'No description provided'}</p>
                        
                        <div class="d-flex gap-3 mb-2" style="font-size: 0.9rem; color: var(--text-secondary);">
                            <div>
                                <i class="fas fa-calendar"></i> ${dateStr}
                            </div>
                            <div>
                                <i class="fas fa-clock"></i> ${event.start_time}
                            </div>
                            <div>
                                <i class="fas fa-map-marker-alt"></i> ${event.location}
                            </div>
                        </div>
                        
                        <div class="d-flex justify-between align-center">
                            <div style="font-size: 0.9rem;">
                                <i class="fas fa-users"></i> ${event.rsvp_count} attending
                                ${spotsLeft !== null && spotsLeft > 0 ? `<span class="text-secondary">(${spotsLeft} spots left)</span>` : ''}
                            </div>
                            
                            <div class="d-flex gap-2">
                                ${isAttending 
                                    ? `<span class="badge badge-success">
                                        <i class="fas fa-check"></i> You're going
                                       </span>
                                       <button class="btn btn-sm btn-secondary rsvp-btn" data-event-id="${event.id}" data-status="not_going">
                                        Cancel RSVP
                                       </button>`
                                    : `<button class="btn btn-sm btn-primary rsvp-btn" data-event-id="${event.id}" data-status="going">
                                        <i class="fas fa-calendar-check"></i> RSVP
                                       </button>`
                                }
                                <button class="btn btn-sm btn-outline" onclick="viewEventDetails(${event.id})">
                                    Details
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// Attach event listeners
function attachEventListeners() {
    document.querySelectorAll('.rsvp-btn').forEach(btn => {
        btn.addEventListener('click', async function() {
            const eventId = this.dataset.eventId;
            const status = this.dataset.status;
            
            this.disabled = true;
            const originalHTML = this.innerHTML;
            this.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
            
            try {
                await api.events.rsvp(eventId, status);
                showToast(status === 'going' ? 'RSVP confirmed!' : 'RSVP cancelled', 'success');
                await loadEvents();
            } catch (error) {
                showToast(error.message || 'Failed to RSVP', 'danger');
                this.disabled = false;
                this.innerHTML = originalHTML;
            }
        });
    });
}

// Setup create event modal
function setupCreateEventModal() {
    const createEventForm = document.getElementById('createEventForm');
    
    if (createEventForm) {
        createEventForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const formData = {
                title: document.getElementById('eventTitle').value,
                description: document.getElementById('eventDescription').value,
                location: document.getElementById('eventLocation').value,
                event_date: document.getElementById('eventDate').value,
                start_time: document.getElementById('startTime').value,
                end_time: document.getElementById('endTime').value,
                max_attendees: parseInt(document.getElementById('maxAttendees').value) || null,
                club_id: document.getElementById('eventClub').value || null
            };
            
            const submitBtn = createEventForm.querySelector('button[type="submit"]');
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating...';
            
            try {
                await api.events.create(formData);
                showToast('Event created successfully! +15 credits', 'success');
                closeCreateEventModal();
                createEventForm.reset();
                await loadEvents();
            } catch (error) {
                showToast(error.message || 'Failed to create event', 'danger');
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fas fa-plus"></i> Create Event';
            }
        });
    }
}

// Setup filters
function setupFilters() {
    const showAllEvents = document.getElementById('showAllEvents');
    
    if (showAllEvents) {
        showAllEvents.addEventListener('change', () => {
            loadEvents({ upcoming: !showAllEvents.checked });
        });
    }
}

// Modal functions
function openCreateEventModal() {
    document.getElementById('createEventModal').classList.add('show');
}

function closeCreateEventModal() {
    document.getElementById('createEventModal').classList.remove('show');
}

function viewEventDetails(eventId) {
    alert('Event details page coming soon!');
}