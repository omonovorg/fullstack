const { readData } = require('../utils/fileHandler');

function getDashboardStats(req, res) {
  try {
    const data = readData();

    const rooms = data.rooms || [];
    const guests = data.guests || [];
    const bookings = data.bookings || [];

    const totalRooms = rooms.length;
    const availableRooms = rooms.filter(r => r.status === 'Available').length;
    const occupiedRooms = rooms.filter(r => r.status === 'Occupied').length;
    const cleaningRooms = rooms.filter(r => r.status === 'Cleaning').length;

    const totalGuests = guests.length;
    const totalBookings = bookings.length;

    const paidBookings = bookings.filter(b => b.paymentStatus === 'Paid').length;
    const pendingPayments = bookings.filter(b => b.paymentStatus === 'Pending').length;

    // Calculate total revenue from paid bookings (by matching room prices * booking days)
    let totalRevenue = 0;
    bookings.forEach(b => {
      if (b.paymentStatus === 'Paid') {
        const room = rooms.find(r => r.id === b.roomId);
        if (room) {
          const checkIn = new Date(b.checkInDate);
          const checkOut = new Date(b.checkOutDate);
          const timeDiff = checkOut.getTime() - checkIn.getTime();
          const days = Math.max(1, Math.ceil(timeDiff / (1000 * 3600 * 24)));
          totalRevenue += (room.price * days);
        }
      }
    });

    // Recent activity logs (last 5 bookings)
    const recentBookings = [...bookings]
      .reverse()
      .slice(0, 5)
      .map(b => {
        const guest = guests.find(g => g.id === b.guestId);
        const room = rooms.find(r => r.id === b.roomId);
        return {
          id: b.id,
          guestName: guest ? guest.fullName : 'Unknown',
          roomNumber: room ? room.roomNumber : 'N/A',
          checkInDate: b.checkInDate,
          checkOutDate: b.checkOutDate,
          bookingStatus: b.bookingStatus,
          paymentStatus: b.paymentStatus
        };
      });

    res.json({
      stats: {
        totalRooms,
        availableRooms,
        occupiedRooms,
        cleaningRooms,
        totalGuests,
        totalBookings,
        paidBookings,
        pendingPayments,
        totalRevenue
      },
      recentBookings
    });
  } catch (error) {
    console.error('Error in dashboard controller:', error);
    res.status(500).json({ error: 'Internal server error while loading dashboard data.' });
  }
}

module.exports = {
  getDashboardStats
};
