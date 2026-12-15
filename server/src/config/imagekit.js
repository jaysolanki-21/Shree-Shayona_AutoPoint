const ImageKit = require('imagekit');
const env = require('./env');

let imageKitInstance = null;

const isImageKitConfigured = () => {
  const { publicKey, privateKey, urlEndpoint } = env.imagekit;
  return Boolean(
    publicKey &&
      privateKey &&
      urlEndpoint &&
      !publicKey.startsWith('your_') &&
      !privateKey.startsWith('your_')
  );
};

const getImageKitClient = () => {
  if (!isImageKitConfigured()) {
    return null;
  }
  if (!imageKitInstance) {
    imageKitInstance = new ImageKit({
      publicKey: env.imagekit.publicKey,
      privateKey: env.imagekit.privateKey,
      urlEndpoint: env.imagekit.urlEndpoint,
    });
  }
  return imageKitInstance;
};

module.exports = {
  isImageKitConfigured,
  getImageKitClient,
};
