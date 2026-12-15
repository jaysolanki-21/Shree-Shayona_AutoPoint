const mongoose = require('mongoose');

const jobLockSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    owner: {
      type: String,
      required: true,
      trim: true,
    },
    lockedUntil: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

jobLockSchema.index({ lockedUntil: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('JobLock', jobLockSchema);
