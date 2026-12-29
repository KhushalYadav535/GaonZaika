const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const SupportTicket = require('../../models/SupportTicket');
const emailService = require('../../utils/emailService');

// List all support tickets (with optional status filter)
router.get('/support', async (req, res) => {
  try {
    const { status } = req.query;
    const query = {};
    if (status && ['open', 'in_progress', 'closed'].includes(status)) {
      query.status = status;
    }
    const tickets = await SupportTicket.find(query).sort({ createdAt: -1 }).limit(200).lean();
    const allCounts = await SupportTicket.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    const summary = { total: 0, open: 0, in_progress: 0, closed: 0 };
    allCounts.forEach((c) => {
      summary.total += c.count;
      if (c._id in summary) summary[c._id] = c.count;
    });
    res.json({ success: true, data: tickets, summary });
  } catch (error) {
    console.error('Error fetching support tickets:', error);
    res.status(500).json({ success: false, message: 'Failed to load support tickets' });
  }
});

// Reply to or update status of a support ticket (emails user when reply text is provided)
router.patch('/support/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid ticket ID' });
    }
    const { status, adminReply } = req.body;
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    if (adminReply && String(adminReply).trim()) {
      ticket.adminReply = String(adminReply).trim();
      ticket.repliedBy = req.userDetails?.name || req.user?.email || 'Admin';
      ticket.repliedAt = new Date();
      // Best-effort email reply to the user
      emailService
        .sendEmail({
          to: ticket.email,
          subject: `Re: ${ticket.subject} — Gaon Zaika Support`,
          text: `Hi ${ticket.name},\n\n${ticket.adminReply}\n\nRegards,\nGaon Zaika Support Team`,
        })
        .catch(() => {});
    }

    if (status && ['open', 'in_progress', 'closed'].includes(status)) {
      ticket.status = status;
    } else if (adminReply && String(adminReply).trim()) {
      ticket.status = 'closed';
    }

    await ticket.save();
    res.json({ success: true, message: 'Support ticket updated', data: ticket });
  } catch (error) {
    console.error('Error updating support ticket:', error);
    res.status(500).json({ success: false, message: 'Failed to update ticket' });
  }
});

// Delete a spam/resolved ticket
router.delete('/support/:id', async (req, res) => {
  try {
    const deleted = await SupportTicket.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }
    res.json({ success: true, message: 'Ticket deleted' });
  } catch (error) {
    console.error('Error deleting support ticket:', error);
    res.status(500).json({ success: false, message: 'Failed to delete ticket' });
  }
});

module.exports = router;
