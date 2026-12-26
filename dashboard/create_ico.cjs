const fs = require('fs');
const png2icons = require('png2icons');

const input = fs.readFileSync('c:/Users/mkaal/Desktop/NexusConner/dashboard/public/logo.png');
const output = png2icons.createICO(input, png2icons.BILINEAR, 0, true, true);
if (output) {
  fs.writeFileSync('c:/Users/mkaal/Desktop/NexusConner/dashboard/public/logo.ico', output);
  console.log('ICO created successfully');
} else {
  console.error('Failed to create ICO');
}
