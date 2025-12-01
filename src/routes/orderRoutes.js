const express = require('express');
const router = express.Router();
const controller = require('../controllers/orderController');

router.post('/order', controller.createOrder);
router.get('/order/list', controller.listOrders);
router.get('/order/:orderId', controller.getOrder);
router.put('/order/:orderId', controller.updateOrder);
router.delete('/order/:orderId', controller.deleteOrder);

module.exports = router;
