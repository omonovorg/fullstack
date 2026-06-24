// Rooms Management JavaScript File

let allRooms = [];

document.addEventListener('DOMContentLoaded', async () => {
  const user = checkAuth();
  if (!user) return;

  setupSidebarAndHeader();

  // Elements
  const roomsTableBody = document.getElementById('rooms-table-body');
  const addRoomBtnContainer = document.getElementById('add-room-btn-container');
  const searchInput = document.getElementById('search-room-number');
  const filterType = document.getElementById('filter-room-type');
  const filterStatus = document.getElementById('filter-room-status');
  
  // Modals and Forms
  const roomModalEl = document.getElementById('roomModal');
  const roomModal = roomModalEl ? new bootstrap.Modal(roomModalEl) : null;
  const roomForm = document.getElementById('room-form');
  const modalTitle = document.getElementById('roomModalLabel');
  
  // Form fields
  const roomIdInput = document.getElementById('room-id');
  const roomNumInput = document.getElementById('room-number');
  const roomTypeSelect = document.getElementById('room-type');
  const roomPriceInput = document.getElementById('room-price');
  const roomCapacityInput = document.getElementById('room-capacity');
  const roomStatusSelect = document.getElementById('room-status');

  // Role based button and action visibility
  if (user.role === 'admin' && addRoomBtnContainer) {
    addRoomBtnContainer.innerHTML = `
      <button class="btn btn-warning fw-bold text-dark d-flex align-items-center gap-2 shadow-sm" id="btn-open-create-modal">
        <i class="bi bi-plus-lg"></i> Add Room
      </button>
    `;
    
    document.getElementById('btn-open-create-modal').addEventListener('click', () => {
      openRoomModal();
    });
  }

  // Load Rooms function
  async function loadRooms() {
    try {
      const qNum = searchInput.value;
      const qType = filterType.value;
      const qStatus = filterStatus.value;

      let queryParams = `?roomNumber=${encodeURIComponent(qNum)}&type=${encodeURIComponent(qType)}&status=${encodeURIComponent(qStatus)}`;
      const rooms = await apiRequest(`/rooms${queryParams}`);
      allRooms = rooms;
      renderRooms(rooms);
    } catch (error) {
      console.error('Failed to fetch rooms:', error);
      showAlert('Failed to load rooms list.', 'danger');
    }
  }

  // Render Rooms function
  function renderRooms(rooms) {
    if (!roomsTableBody) return;

    if (rooms.length === 0) {
      roomsTableBody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">No rooms found.</td></tr>`;
      return;
    }

    roomsTableBody.innerHTML = rooms.map(room => {
      let badgeClass = 'badge-available';
      if (room.status === 'Occupied') badgeClass = 'badge-occupied';
      else if (room.status === 'Cleaning') badgeClass = 'badge-cleaning';
      else if (room.status === 'Maintenance') badgeClass = 'badge-maintenance';

      // Action buttons depending on role
      let actionsHtml = '';
      if (user.role === 'admin') {
        actionsHtml = `
          <div class="btn-group btn-group-sm">
            <button class="btn btn-outline-primary btn-edit" data-id="${room.id}" title="Edit Room">
              <i class="bi bi-pencil-fill"></i>
            </button>
            <button class="btn btn-outline-danger btn-delete" data-id="${room.id}" title="Delete Room">
              <i class="bi bi-trash-fill"></i>
            </button>
          </div>
        `;
      } else if (user.role === 'housekeeper') {
        actionsHtml = `
          <button class="btn btn-sm btn-outline-warning btn-edit-status d-flex align-items-center gap-1" data-id="${room.id}">
            <i class="bi bi-arrow-repeat"></i> Update Status
          </button>
        `;
      } else {
        actionsHtml = `<span class="text-muted small">No actions</span>`;
      }

      return `
        <tr>
          <td class="fw-bold">#${room.id}</td>
          <td><span class="fs-5 fw-bold text-dark">Room ${room.roomNumber}</span></td>
          <td><span class="badge bg-secondary p-2">${room.type}</span></td>
          <td class="fw-bold text-dark">$${room.price} / night</td>
          <td><i class="bi bi-people-fill me-1"></i> ${room.capacity} Guests</td>
          <td><span class="badge ${badgeClass} fs-7 px-3 py-2">${room.status}</span></td>
          <td>${actionsHtml}</td>
        </tr>
      `;
    }).join('');

    // Attach listeners
    document.querySelectorAll('.btn-edit').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = parseInt(e.currentTarget.getAttribute('data-id'), 10);
        openRoomModal(id);
      });
    });

    document.querySelectorAll('.btn-edit-status').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = parseInt(e.currentTarget.getAttribute('data-id'), 10);
        openRoomModal(id, true); // true for statusOnly
      });
    });

    document.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const id = parseInt(e.currentTarget.getAttribute('data-id'), 10);
        if (confirm('Are you sure you want to delete this room? This action is irreversible.')) {
          try {
            await apiRequest(`/rooms/${id}`, { method: 'DELETE' });
            showAlert('Room deleted successfully.');
            loadRooms();
          } catch (err) {
            showAlert(err.message, 'danger');
          }
        }
      });
    });
  }

  // Open Edit/Create Room Modal
  function openRoomModal(roomId = null, statusOnly = false) {
    if (!roomForm || !roomModal) return;
    
    roomForm.reset();
    roomIdInput.value = '';

    // Standard styling reset
    roomNumInput.disabled = false;
    roomTypeSelect.disabled = false;
    roomPriceInput.disabled = false;
    roomCapacityInput.disabled = false;

    if (roomId) {
      // Edit Mode
      const room = allRooms.find(r => r.id === roomId);
      if (!room) return;

      roomIdInput.value = room.id;
      roomNumInput.value = room.roomNumber;
      roomTypeSelect.value = room.type;
      roomPriceInput.value = room.price;
      roomCapacityInput.value = room.capacity;
      roomStatusSelect.value = room.status;

      if (statusOnly) {
        modalTitle.innerText = 'Update Room Status';
        roomNumInput.disabled = true;
        roomTypeSelect.disabled = true;
        roomPriceInput.disabled = true;
        roomCapacityInput.disabled = true;
      } else {
        modalTitle.innerText = `Edit Room #${room.roomNumber}`;
      }
    } else {
      // Create Mode
      modalTitle.innerText = 'Add New Room';
    }

    roomModal.show();
  }

  // Handle Form Submission
  if (roomForm) {
    roomForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const roomId = roomIdInput.value;
      const isEdit = roomId !== '';

      const roomData = {
        roomNumber: roomNumInput.value,
        type: roomTypeSelect.value,
        price: parseFloat(roomPriceInput.value),
        capacity: parseInt(roomCapacityInput.value, 10),
        status: roomStatusSelect.value
      };

      try {
        let endpoint = '/rooms';
        let method = 'POST';

        if (isEdit) {
          endpoint = `/rooms/${roomId}`;
          method = 'PUT';
          // If housekeeper or statusOnly, send only status
          if (user.role === 'housekeeper') {
            delete roomData.roomNumber;
            delete roomData.type;
            delete roomData.price;
            delete roomData.capacity;
          }
        }

        await apiRequest(endpoint, {
          method,
          body: JSON.stringify(roomData)
        });

        showAlert(isEdit ? 'Room updated successfully.' : 'Room added successfully.');
        if (roomModal) roomModal.hide();
        loadRooms();
      } catch (err) {
        showAlert(err.message, 'danger');
      }
    });
  }

  // Bind Search and Filters
  if (searchInput) searchInput.addEventListener('input', loadRooms);
  if (filterType) filterType.addEventListener('change', loadRooms);
  if (filterStatus) filterStatus.addEventListener('change', loadRooms);

  // Initial Load
  loadRooms();
});
