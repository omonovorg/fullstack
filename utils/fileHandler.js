const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../data.json');

function readData() {
  try {
    if (!fs.existsSync(filePath)) {
      const initialData = { users: [], rooms: [], guests: [], bookings: [] };
      fs.writeFileSync(filePath, JSON.stringify(initialData, null, 2), 'utf8');
      return initialData;
    }
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading data.json:', error);
    return { users: [], rooms: [], guests: [], bookings: [] };
  }
}

function writeData(data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('Error writing data.json:', error);
    return false;
  }
}

module.exports = {
  readData,
  writeData
};
