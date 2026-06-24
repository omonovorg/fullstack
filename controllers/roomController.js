const { readData, writeData } = require('../utils/fileHandler');

// GET /api/rooms
function getRooms(req, res) {
  const data = readData();
  let rooms = data.rooms || [];

  // Search by room number
  if (req.query.roomNumber) {
    const searchNum = req.query.roomNumber.toString().trim().toLowerCase();
    rooms = rooms.filter(r => r.roomNumber.toString().toLowerCase().includes(searchNum));
  }

  // Filter by type
  if (req.query.type) {
    const filterType = req.query.type.toString().trim().toLowerCase();
    if (filterType !== 'all' && filterType !== '') {
      rooms = rooms.filter(r => r.type.toLowerCase() === filterType);
    }
  }

  // Filter by status
  if (req.query.status) {
    const filterStatus = req.query.status.toString().trim().toLowerCase();
    if (filterStatus !== 'all' && filterStatus !== '') {
      rooms = rooms.filter(r => r.status.toLowerCase() === filterStatus);
    }
  }

  res.json(rooms);
}

// GET /api/rooms/:id
function getRoomById(req, res) {
  const id = parseInt(req.params.id, 10);
  const data = readData();
  const room = data.rooms.find(r => r.id === id);

  if (!room) {
    return res.status(404).json({ error: 'Room not found.' });
  }

  res.json(room);
}

// POST /api/rooms
function createRoom(req, res) {
  // Only admin can create room
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: Only administrators can create rooms.' });
  }

  const { roomNumber, type, price, capacity, status } = req.body;

  if (!roomNumber || !type || !price || !capacity || !status) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  const data = readData();
  
  // Check if room number already exists
  const existingRoom = data.rooms.find(r => r.roomNumber.toString() === roomNumber.toString());
  if (existingRoom) {
    return res.status(400).json({ error: `Room number ${roomNumber} already exists.` });
  }

  const newId = data.rooms.length > 0 ? Math.max(...data.rooms.map(r => r.id)) + 1 : 1;
  const newRoom = {
    id: newId,
    roomNumber: roomNumber.toString(),
    type,
    price: parseFloat(price),
    capacity: parseInt(capacity, 10),
    status
  };

  data.rooms.push(newRoom);
  writeData(data);

  res.status(201).json(newRoom);
}

// PUT /api/rooms/:id
function updateRoom(req, res) {
  const id = parseInt(req.params.id, 10);
  const { role } = req.user;

  // Only admin and housekeeper can update rooms
  if (role !== 'admin' && role !== 'housekeeper') {
    return res.status(403).json({ error: 'Forbidden: You do not have permission to update rooms.' });
  }

  const data = readData();
  const roomIndex = data.rooms.findIndex(r => r.id === id);

  if (roomIndex === -1) {
    return res.status(404).json({ error: 'Room not found.' });
  }

  const existingRoom = data.rooms[roomIndex];

  if (role === 'housekeeper') {
    // Housekeeper can ONLY update room status
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({ error: 'Room status is required.' });
    }
    existingRoom.status = status;
  } else {
    // Admin can update everything
    const { roomNumber, type, price, capacity, status } = req.body;
    
    if (roomNumber !== undefined) {
      // Check if new room number conflicts with another room
      const conflict = data.rooms.find(r => r.id !== id && r.roomNumber.toString() === roomNumber.toString());
      if (conflict) {
        return res.status(400).json({ error: `Room number ${roomNumber} already exists.` });
      }
      existingRoom.roomNumber = roomNumber.toString();
    }
    if (type !== undefined) existingRoom.type = type;
    if (price !== undefined) existingRoom.price = parseFloat(price);
    if (capacity !== undefined) existingRoom.capacity = parseInt(capacity, 10);
    if (status !== undefined) existingRoom.status = status;
  }

  data.rooms[roomIndex] = existingRoom;
  writeData(data);

  res.json(existingRoom);
}

// DELETE /api/rooms/:id
function deleteRoom(req, res) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: Only administrators can delete rooms.' });
  }

  const id = parseInt(req.params.id, 10);
  const data = readData();
  const roomIndex = data.rooms.findIndex(r => r.id === id);

  if (roomIndex === -1) {
    return res.status(404).json({ error: 'Room not found.' });
  }

  // Check if there are active bookings for this room
  const activeBooking = data.bookings.find(b => b.roomId === id && b.bookingStatus === 'Confirmed');
  if (activeBooking) {
    return res.status(400).json({ error: 'Cannot delete room with active/confirmed bookings.' });
  }

  data.rooms.splice(roomIndex, 1);
  writeData(data);

  res.json({ message: 'Room deleted successfully.' });
}

module.exports = {
  getRooms,
  getRoomById,
  createRoom,
  updateRoom,
  deleteRoom
};
