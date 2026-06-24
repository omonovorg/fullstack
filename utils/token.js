// Simple token utility for generating and verifying basic tokens.

function generateToken(user) {
  // Generate a simple token: "userId:role:timestamp" encoded in base64
  const payload = `${user.id}:${user.role}:${Date.now()}`;
  return Buffer.from(payload).toString('base64');
}

function verifyToken(token) {
  if (!token) return null;
  try {
    const decoded = Buffer.from(token, 'base64').toString('utf8');
    const parts = decoded.split(':');
    if (parts.length !== 3) return null;
    const userId = parseInt(parts[0], 10);
    const role = parts[1];
    const timestamp = parseInt(parts[2], 10);
    
    // Check if token is older than 24 hours (86400000 ms)
    if (Date.now() - timestamp > 24 * 60 * 60 * 1000) {
      return null; // Expired
    }
    
    return { id: userId, role };
  } catch (error) {
    return null;
  }
}

module.exports = {
  generateToken,
  verifyToken
};
