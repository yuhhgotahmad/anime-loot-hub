import { v2 as cloudinary } from 'cloudinary';

export const initCloudinary = () => {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME || 'moen8kcv',
    api_key: process.env.CLOUDINARY_API_KEY || '345813253519975',
    api_secret: process.env.CLOUDINARY_API_SECRET || 'WipbA9ihusaQLyQgAT0XwC6YmXQ'
  });
  console.log(`☁️ Cloudinary initialized for cloud: ${process.env.CLOUDINARY_CLOUD_NAME || 'moen8kcv'}`);
  return cloudinary;
};

export default cloudinary;
