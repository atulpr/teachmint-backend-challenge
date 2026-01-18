const express = require('express');
const router = express.Router();
const eventController = require('../controllers/eventController');
const { validateCreateEvent, validateEventId } = require('../middlewares/validate');

router.post('/', validateCreateEvent, eventController.createEvent);
router.get('/:id', validateEventId, eventController.getEvent);

module.exports = router;
