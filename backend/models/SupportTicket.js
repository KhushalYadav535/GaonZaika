const mongoose = require('mongoose');

const supportTicketSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  role: { type: String, default: 'customer', trim: true },
  type: {
    type: String,
    enum: ['Complaint', 'Feedback', 'Support', 'Order Issue', 'Account'],
    default: 'Support',
  },
  subject: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  status: {
    type: String,
    enum: ['open', 'in_progress', 'closed'],
    default: 'open',
  },
  adminReply: { type: String, default: '' },
  repliedBy: { type: String, default: '' },
  repliedAt: { type: Date, default: null },
  source: { type: String, enum: ['app_contact', 'admin_manual'], default: 'app_contact' },
}, {
  timestamps: true,
});

supportTicketSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('SupportTicket', supportTicketSchema);
