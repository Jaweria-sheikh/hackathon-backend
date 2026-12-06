const mongoose = require('mongoose');

module.exports = mongoose.model(
  'Service',
  new mongoose.Schema(
    {
      name: { type: String, required: true, trim: true, unique: true },
      nameUr: { type: String, trim: true, default: '' },
      category: { type: String, enum: ['home', 'healthcare'], required: true },
      description: { type: String, required: true, trim: true },
      price: { type: Number, required: true, min: 100 },
      icon: { type: String, default: 'wrench' },
      isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
  )
);
