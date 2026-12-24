// Stands in for `image-size` under appdmg (see `overrides` in package.json).
// appdmg only uses it to read the DMG background's dimensions, and every
// image-size release with the API it calls has an unpatched vulnerability.
const fs = require('fs');

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

module.exports = function pngSize(file, callback) {
  fs.readFile(file, (err, data) => {
    if (err) return callback(err);
    if (data.length < 24 || !data.subarray(0, 8).equals(PNG_SIGNATURE)) {
      return callback(new Error(`DMG background must be a PNG: ${file}`));
    }
    callback(null, { width: data.readUInt32BE(16), height: data.readUInt32BE(20) });
  });
};
