import AppError from '../utils/appError.js';

const handleCastErrorDB = (err) => {
  const message = `Invalid ${err.path}: ${err.value}`;
  return new AppError(message, 400);
};
const handleDuplicateFieldsDB = (err) => {
  if (err.keyPattern?.tour && err.keyPattern?.user) {
    return new AppError('You have already submitted a review for this tour.', 409);
  }

  const value = Object.values(err.keyValue)[0];
  const message = `Duplicate field value: ${value}, Please use a different value`;
  return new AppError(message, 400);
};
const handleValidationErrorDB = (err) => {
  const errors = Object.values(err.errors).map((el) => el.message);

  const message = `Invalid Input Data: ${errors.join('. ')}`;
  return new AppError(message, 400);
};
const handleJWTError = () =>
  new AppError('Invalid token. Please login again!', 401);
const handleJWTExpiredError = () =>
  new AppError('Your Token has Expired. Please login again!', 401);

const sendErrorDev = (err, res) => {
  // eslint-disable-next-line no-console
  console.log(err);
  res.status(err.statusCode).json({
    status: err.status,
    error: err,
    message: err.message,
    stack: err.stack,
  });
};

const sendErrorProd = (err, req, res) => {
  // Operational, trusted error: sendError
  if (err.isOperational) {
    res.status(err.statusCode).json({
      status: err.status,
      message: err.message,
    });
  } else {
    // Programming or other unknown error: don't leak error information
    //1. Log error
    // eslint-disable-next-line no-console
    console.error('[unhandled-request-error]', {
      method: req.method,
      url: req.originalUrl,
      name: err.name,
      message: err.message,
      stack: err.stack,
      code: err.code,
      cause: err.cause?.message,
    });

    //2. Send generic error message
    res.status(500).json({
      status: 'error',
      message: 'Something went wrong!',
    });
  }
};

export default (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  let error = err;
  if (err.name === 'CastError') error = handleCastErrorDB(err);
  if (err.code === 11000) error = handleDuplicateFieldsDB(err);
  if (err.name === 'ValidationError') error = handleValidationErrorDB(err);
  if (err.name === 'JsonWebTokenError') error = handleJWTError();
  if (err.name === 'TokenExpiredError') error = handleJWTExpiredError();

  if (process.env.NODE_ENV === 'development') {
    return sendErrorDev(error, res);
  }
  // Default to production-style errors for both production and any
  // environment where NODE_ENV is not explicitly 'development'. Falling
  // through both branches (no `else if`) used to leave the response
  // hanging, which surfaced as a 500 on Vercel.
  return sendErrorProd(error, req, res);
};
