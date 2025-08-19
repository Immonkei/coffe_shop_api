const express = require('express');
const { listUsers, getUserById, updateUser, deleteUser } = require('../controllers/userController');
const auth = require('../middleware/authMiddleware');

const router = express.Router();

// protect all routes with JWT
router.use(auth);

router.get('/', listUsers);        // list all users
router.get('/:id', getUserById);   // get one user
router.put('/:id', updateUser);    // update user
router.delete('/:id', deleteUser); // delete user

module.exports = router;
