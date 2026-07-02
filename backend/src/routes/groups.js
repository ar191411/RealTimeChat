const express = require('express');
const router = express.Router();
const {
  createGroup, getGroups, getMyGroups, getGroup,
  joinGroup, leaveGroup, addMember, removeMember,
  assignAdmin, removeAdmin, updateGroup, deleteGroup,
} = require('../controllers/groupController');
const { authenticate, authorize } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

router.get('/', authenticate, getGroups);
router.get('/my', authenticate, getMyGroups);
router.post('/', authenticate, authorize('superadmin'), createGroup);
router.get('/:id', authenticate, getGroup);
router.put('/:id', authenticate, upload.single('avatar'), updateGroup);
router.delete('/:id', authenticate, deleteGroup);

router.post('/:id/join', authenticate, joinGroup);
router.delete('/:id/leave', authenticate, leaveGroup);
router.post('/:id/members', authenticate, addMember);
router.delete('/:id/members/:userId', authenticate, removeMember);
router.post('/:id/admins', authenticate, assignAdmin);
router.delete('/:id/admins/:userId', authenticate, removeAdmin);

module.exports = router;
