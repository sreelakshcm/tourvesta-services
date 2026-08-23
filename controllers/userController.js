import User from '../models/userModel.js';
import AppError from '../utils/appError.js';
import catchAsync from '../utils/catchAsync.js';
import factory from './handlerFactory.js';
import multer from 'multer';
import cloudinary from '../config/cloudinary.js';

const filterPayload = (obj, ...allowedFields) => {
  const newObj = {};
  Object.keys(obj).forEach((field) => {
    if (allowedFields.includes(field)) newObj[field] = obj[field];
  });
  return newObj;
};

const getAllUsers = factory.getAll(User);
const getUser = factory.getOne(User);
const updateUser = factory.updateOne(User);
const deleteUser = factory.deleteOne(User);

const multerStorage = multer.memoryStorage();
const multerFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) return cb(null, true);
  cb(new AppError('Please upload an image file.', 400), false);
};

const upload = multer({
  storage: multerStorage,
  fileFilter: multerFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

const uploadUserPhoto = upload.single('photo');

const getPhotoPublicId = (user) => {
  if (user.photoPublicId) return user.photoPublicId;
  if (!user.photo) return undefined;

  const uploadPath = user.photo.split('/upload/')[1];
  const versionedPath = uploadPath?.match(/(?:^|\/)v\d+\/(.+)$/)?.[1];
  const assetPath = versionedPath || uploadPath;
  return assetPath?.replace(/\?.*$/, '').replace(/\.[^.]+$/, '');
};

const uploadToCloudinary = (file) =>
  new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: 'tourvesta/profile-photos',
        resource_type: 'image',
        transformation: [{ width: 500, height: 500, crop: 'fill', gravity: 'face' }],
      },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    uploadStream.end(file.buffer);
  });

const deleteFromCloudinary = async (publicId) => {
  if (!publicId) return;
  await cloudinary.uploader.destroy(publicId, {
    resource_type: 'image',
    invalidate: true,
  });
};

const createUser = (req, res) => {
  res.status(500).json({
    status: 'error',
    message: 'Please use Sign Up!',
  });
};

const getMe = (req, res, next) => {
  req.params.id = req.user.id;
  next();
};

const updateMe = catchAsync(async (req, res, next) => {
  // 1. Create error if user posts password data
  if (req.body.password || req.body.passwordConfirm) {
    return next(
      new AppError(
        'This route is not for password updates. Please use /updatePassword',
        400
      )
    );
  }

  // 2. Update current user
  const filteredPayload = filterPayload(req.body, 'name', 'email');

  if (!Object.keys(filteredPayload).length && !req.file) {
    return next(new AppError('Please provide a name, email, or profile photo to update.', 400));
  }

  const previousPhotoPublicId = getPhotoPublicId(req.user);

  if (req.file) {
    const uploadResult = await uploadToCloudinary(req.file);
    filteredPayload.photo = uploadResult.secure_url;
    filteredPayload.photoPublicId = uploadResult.public_id;
  }

  const updatedUser = await User.findByIdAndUpdate(req.user.id, filteredPayload, {
    new: true,
    runValidators: true,
  });

  if (!updatedUser) return next(new AppError('The user no longer exists.', 404));

  if (req.file && previousPhotoPublicId) {
    try {
      await deleteFromCloudinary(previousPhotoPublicId);
    } catch (error) {
      // Keep the new database record; the old asset can be removed in a later cleanup.
      // eslint-disable-next-line no-console
      console.error('Unable to remove the previous Cloudinary profile photo:', error);
    }
  }

  res.status(200).json({
    status: 'success',
    message: 'User Updated Successfully',
    data: { user: updatedUser },
  });
});

const deleteMyPhoto = catchAsync(async (req, res, next) => {
  const photoPublicId = getPhotoPublicId(req.user);
  if (!photoPublicId) return next(new AppError('No profile photo to remove.', 400));

  await deleteFromCloudinary(photoPublicId);
  const updatedUser = await User.findByIdAndUpdate(
    req.user.id,
    { $unset: { photo: 1, photoPublicId: 1 } },
    { new: true },
  );

  res.status(200).json({
    status: 'success',
    message: 'Profile photo removed successfully.',
    data: { user: updatedUser },
  });
});

const deleteMe = catchAsync(async (req, res, next) => {
  await User.findByIdAndUpdate(req.user.id, {
    active: false,
  });

  res.status(204).json({
    status: 'success',
    message: 'User deleted successfully!',
  });
});

export default {
  getAllUsers,
  getUser,
  createUser,
  updateUser,
  deleteMe,
  updateMe,
  deleteUser,
  getMe,
  uploadUserPhoto,
  deleteMyPhoto,
};
