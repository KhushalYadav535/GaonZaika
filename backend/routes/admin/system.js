const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Admin = require('../../models/Admin');
const AppConfig = require('../../models/AppConfig');
const AuditLog = require('../../models/AuditLog');
const { verifyToken, requireSuperAdmin } = require('../../middleware/auth');

// ─── APP CONFIG (Surge Pricing / Rain Mode) ──────────────────────────────────
router.get('/config', async (req, res) => {
  try {
    let config = await AppConfig.findOne({ configId: 'global_config' });
    if (!config) {
      config = await AppConfig.create({ configId: 'global_config' });
    }
    res.json({ success: true, data: config });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch config' });
  }
});

router.put('/config', async (req, res) => {
  try {
    const config = await AppConfig.findOneAndUpdate(
      { configId: 'global_config' },
      { $set: req.body },
      { new: true, upsert: true }
    );
    res.json({ success: true, message: 'Config updated', data: config });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update config' });
  }
});

// ─── SUB-ADMIN MANAGEMENT ──────────────────────────────────────────────
router.get('/admins', requireSuperAdmin, async (req, res) => {
  try {
    const admins = await Admin.find().select('-password').sort({ createdAt: -1 });
    res.json({ success: true, data: admins });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch admins' });
  }
});

router.post('/admins', [
  requireSuperAdmin,
  body('name').notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').isIn(['super_admin', 'admin', 'moderator']).withMessage('Invalid role')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ success: false, message: errors.array()[0].msg });

    const { name, email, password, role, permissions } = req.body;

    const existing = await Admin.findOne({ email });
    if (existing) return res.status(400).json({ success: false, message: 'Admin with this email already exists' });

    const admin = new Admin({ name, email, password, role, permissions: permissions || [] });
    await admin.save();

    admin.password = undefined; // Don't send back password
    res.status(201).json({ success: true, message: 'Admin created successfully', data: admin });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create admin' });
  }
});

router.put('/admins/:id', requireSuperAdmin, async (req, res) => {
  try {
    const { name, email, role, permissions, isActive } = req.body;
    // Note: We don't update password here. Password update should have a separate secure endpoint or use reset flow.
    const updateData = {};
    if (name) updateData.name = name;
    if (email) updateData.email = email;
    if (role) updateData.role = role;
    if (permissions) updateData.permissions = permissions;
    if (isActive !== undefined) updateData.isActive = isActive;

    const admin = await Admin.findByIdAndUpdate(req.params.id, updateData, { new: true }).select('-password');
    if (!admin) return res.status(404).json({ success: false, message: 'Admin not found' });

    res.json({ success: true, message: 'Admin updated', data: admin });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update admin' });
  }
});

router.delete('/admins/:id', requireSuperAdmin, async (req, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ success: false, message: 'You cannot delete yourself' });
    }
    const admin = await Admin.findByIdAndDelete(req.params.id);
    if (!admin) return res.status(404).json({ success: false, message: 'Admin not found' });

    res.json({ success: true, message: 'Admin deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete admin' });
  }
});

// ─── AUDIT LOGS ──────────────────────────

// GET /admin/audit-logs
router.get('/audit-logs', verifyToken, requireSuperAdmin, async (req, res) => {
  try {
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, data: logs });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch audit logs' });
  }
});

module.exports = router;
