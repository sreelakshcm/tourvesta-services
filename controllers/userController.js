import User from '../models/userModel.js';
import AppError from '../utils/appError.js';
import catchAsync from '../utils/catchAsync.js';
import factory from './handlerFactory.js';
import multer from 'multer';
import cloudinary from '../config/cloudinary.js';
import crypto from 'crypto';
import validator from 'validator';
import RoleInvitation from '../models/roleInvitationModel.js';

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

const applyForGuide = catchAsync(async (req, res, next) => {
  if (req.user.role !== 'user') {
    return next(new AppError('Only regular users can apply to become guides.', 400));
  }

  if (!['none', 'rejected'].includes(req.user.guideApplicationStatus)) {
    return next(new AppError('Your guide application is already being processed or has been approved.', 409));
  }

  const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
  const user = await User.findByIdAndUpdate(
    req.user.id,
    {
      guideApplicationStatus: 'pending',
      guideApplicationMessage: message || undefined,
      guideApplicationSubmittedAt: new Date(),
    },
    { new: true, runValidators: true },
  );

  res.status(200).json({
    status: 'success',
    message: 'Your guide application has been submitted for review.',
    data: { user },
  });
});

const getGuideApplications = catchAsync(async (req, res) => {
  const applications = await User.find({ guideApplicationStatus: 'pending' })
    .select('name email photo guideApplicationMessage guideApplicationSubmittedAt')
    .sort('-guideApplicationSubmittedAt');

  res.status(200).json({
    status: 'success',
    results: applications.length,
    data: applications,
  });
});

const updateUserRole = catchAsync(async (req, res, next) => {
  const allowedRoles = ['user', 'guide', 'lead-guide', 'admin'];
  const { role, applicationStatus } = req.body;

  if (!allowedRoles.includes(role)) {
    return next(new AppError('Please provide a valid role.', 400));
  }
  if (req.user.id === req.params.id) {
    return next(new AppError('You cannot change your own role.', 400));
  }

  const update = { role, roleChangedAt: new Date() };
  if (applicationStatus) {
    if (!['approved', 'rejected'].includes(applicationStatus)) {
      return next(new AppError('Please provide a valid application status.', 400));
    }
    update.guideApplicationStatus = applicationStatus;
  } else if (role === 'guide' || role === 'lead-guide') {
    update.guideApplicationStatus = 'approved';
  } else if (role === 'user') {
    update.guideApplicationStatus = 'none';
  }

  const user = await User.findByIdAndUpdate(req.params.id, update, {
    new: true,
    runValidators: true,
  });
  if (!user) return next(new AppError('No user found with that ID.', 404));

  res.status(200).json({
    status: 'success',
    message: 'User role updated successfully.',
    data: { user },
  });
});

const createRoleInvitation = catchAsync(async (req, res, next) => {
  const { email, role } = req.body;
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!validator.isEmail(normalizedEmail) || !['guide', 'lead-guide'].includes(role)) {
    return next(new AppError('Provide an email and an invited guide role.', 400));
  }

  // Use the collection directly so inactive accounts are also detected; the
  // unique email index would otherwise make a later invited signup fail.
  const existingUser = await User.collection.findOne({ email: normalizedEmail });
  if (existingUser) return next(new AppError('A user already exists with this email.', 409));

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const invitation = await RoleInvitation.create({
    email: normalizedEmail,
    role,
    tokenHash,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    invitedBy: req.user.id,
  });

  const frontendUrl = process.env.FRONTEND_URL?.replace(/\/$/, '');
  const signupUrl = frontendUrl ? `${frontendUrl}/auth?invite=${rawToken}` : undefined;

  res.status(201).json({
    status: 'success',
    message: 'Role invitation created. Send the signup URL securely to the invitee.',
    data: { invitationId: invitation.id, email: invitation.email, role, signupUrl },
  });
});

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
  applyForGuide,
  getGuideApplications,
  updateUserRole,
  createRoleInvitation,
};
