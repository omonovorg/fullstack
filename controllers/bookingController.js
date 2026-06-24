const { readData, writeData } = require('../utils/fileHandler');

// Helper to check if role can manage bookings
function checkBookingAccess(req, res) {
  const { role } = req.user;
  if (role === 'housekeeper') {
    res.status(403).json({ error: 'Forbidden: Housekeepers cannot access booking information.' });
    return false;
  }
  return true;
}

// GET /api/bookings
function getBookings(req, res) {
  if (!checkBookingAccess(req, res)) return;

  const data = readData();
  let bookings = data.bookings || [];

  // Filter by paymentStatus
  if (req.query.paymentStatus && req.query.paymentStatus !== 'All') {
    bookings = bookings.filter(b => b.paymentStatus === req.query.paymentStatus);
  }

  // Filter by bookingStatus
  if (req.query.bookingStatus && req.query.bookingStatus !== 'All') {
    bookings = bookings.filter(b => b.bookingStatus === req.query.bookingStatus);
  }

  // Populate guest and room information
  const populatedBookings = bookings.map(b => {
    const guest = (data.guests || []).find(g => g.id === b.guestId);
    const room = (data.rooms || []).find(r => r.id === b.roomId);
    return {
      ...b,
      guestName: guest ? guest.fullName : 'Deleted Guest',
      guestPhone: guest ? guest.phone : 'N/A',
      roomNumber: room ? room.roomNumber : 'Deleted Room',
      roomType: room ? room.type : 'N/A',
      roomPrice: room ? room.price : 0
    };
  });

  res.json(populatedBookings);
}

// GET /api/bookings/:id
function getBookingById(req, res) {
  if (!checkBookingAccess(req, res)) return;

  const id = parseInt(req.params.id, 10);
  const data = readData();
  const booking = data.bookings.find(b => b.id === id);

  if (!booking) {
    return res.status(404).json({ error: 'Booking not found.' });
  }

  const guest = (data.guests || []).find(g => g.id === booking.guestId);
  const room = (data.rooms || []).find(r => r.id === booking.roomId);

  res.json({
    ...booking,
    guest,
    room
  });
}

// POST /api/bookings
function createBooking(req, res) {
  if (!checkBookingAccess(req, res)) return;

  const { guestId, roomId, checkInDate, checkOutDate, paymentStatus, bookingStatus } = req.body;

  if (!guestId || !roomId || !checkInDate || !checkOutDate || !paymentStatus || !bookingStatus) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  const data = readData();

  // Validate guest exists
  const guest = (data.guests || []).find(g => g.id === parseInt(guestId, 10));
  if (!guest) {
    return res.status(400).json({ error: 'Guest not found.' });
  }

  // Validate room exists and is Available for a new booking
  const room = (data.rooms || []).find(r => r.id === parseInt(roomId, 10));
  if (!room) {
    return res.status(400).json({ error: 'Room not found.' });
  }

  if (room.status !== 'Available' && bookingStatus === 'Checked-In') {
    return res.status(400).json({ error: 'Room is not available for immediate check-in.' });
  }

  const newId = data.bookings.length > 0 ? Math.max(...data.bookings.map(b => b.id)) + 1 : 1;
  const newBooking = {
    id: newId,
    guestId: parseInt(guestId, 10),
    roomId: parseInt(roomId, 10),
    checkInDate,
    checkOutDate,
    paymentStatus,
    bookingStatus
  };

  // If booking status is Checked-In immediately, make room Occupied
  if (bookingStatus === 'Checked-In') {
    room.status = 'Occupied';
  }

  data.bookings.push(newBooking);
  writeData(data);

  res.status(201).json(newBooking);
}

// PUT /api/bookings/:id
function updateBooking(req, res) {
  if (!checkBookingAccess(req, res)) return;

  const id = parseInt(req.params.id, 10);
  const { guestId, roomId, checkInDate, checkOutDate, paymentStatus, bookingStatus } = req.body;

  const data = readData();
  const bookingIndex = (data.bookings || []).findIndex(b => b.id === id);

  if (bookingIndex === -1) {
    return res.status(404).json({ error: 'Booking not found.' });
  }

  const existingBooking = data.bookings[bookingIndex];
  const oldRoomId = existingBooking.roomId;
  const oldBookingStatus = existingBooking.bookingStatus;

  // Track if guest or room changed
  if (guestId !== undefined) {
    const guest = (data.guests || []).find(g => g.id === parseInt(guestId, 10));
    if (!guest) return res.status(400).json({ error: 'Guest not found.' });
    existingBooking.guestId = parseInt(guestId, 10);
  }

  if (roomId !== undefined && parseInt(roomId, 10) !== oldRoomId) {
    const newRoom = (data.rooms || []).find(r => r.id === parseInt(roomId, 10));
    if (!newRoom) return res.status(400).json({ error: 'Room not found.' });
    
    // Check if new room is available
    if (newRoom.status !== 'Available') {
      return res.status(400).json({ error: 'New room is not available.' });
    }

    // Revert old room status if needed
    if (oldBookingStatus === 'Checked-In') {
      const oldRoom = (data.rooms || []).find(r => r.id === oldRoomId);
      if (oldRoom) oldRoom.status = 'Cleaning'; // Needs cleaning after they leave/change
    }

    existingBooking.roomId = parseInt(roomId, 10);
    
    // Update new room status if currently Checked-In
    if (bookingStatus === 'Checked-In' || (bookingStatus === undefined && oldBookingStatus === 'Checked-In')) {
      newRoom.status = 'Occupied';
    }
  }

  if (checkInDate !== undefined) existingBooking.checkInDate = checkInDate;
  if (checkOutDate !== undefined) existingBooking.checkOutDate = checkOutDate;
  if (paymentStatus !== undefined) existingBooking.paymentStatus = paymentStatus;

  // Handling check-in and check-out status changes
  if (bookingStatus !== undefined && bookingStatus !== oldBookingStatus) {
    existingBooking.bookingStatus = bookingStatus;
    
    const currentRoom = (data.rooms || []).find(r => r.id === existingBooking.roomId);
    if (currentRoom) {
      if (bookingStatus === 'Checked-In') {
        currentRoom.status = 'Occupied';
      } else if (bookingStatus === 'Checked-Out') {
        currentRoom.status = 'Cleaning';
      } else if (bookingStatus === 'Cancelled') {
        if (oldBookingStatus === 'Checked-In') {
          currentRoom.status = 'Cleaning';
        } else {
          currentRoom.status = 'Available';
        }
      } else if (bookingStatus === 'Confirmed' && oldBookingStatus === 'Checked-In') {
        currentRoom.status = 'Available';
      }
    }
  }

  data.bookings[bookingIndex] = existingBooking;
  writeData(data);

  res.json(existingBooking);
}

// DELETE /api/bookings/:id
function deleteBooking(req, res) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: Only administrators can delete bookings.' });
  }

  const id = parseInt(req.params.id, 10);
  const data = readData();
  const bookingIndex = (data.bookings || []).findIndex(b => b.id === id);

  if (bookingIndex === -1) {
    return res.status(404).json({ error: 'Booking not found.' });
  }

  const booking = data.bookings[bookingIndex];
  
  // Revert room status if it was occupied
  if (booking.bookingStatus === 'Checked-In') {
    const room = (data.rooms || []).find(r => r.id === booking.roomId);
    if (room) {
      room.status = 'Available';
    }
  }

  data.bookings.splice(bookingIndex, 1);
  writeData(data);

  res.json({ message: 'Booking deleted successfully.' });
}

module.exports = {
  getBookings,
  getBookingById,
  createBooking,
  updateBooking,
  deleteBooking
};
