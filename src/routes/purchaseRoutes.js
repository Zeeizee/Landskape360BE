import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  createPurchase,
  deletePurchase,
  getPurchaseById,
  listPurchases,
  updatePurchase,
} from '../controllers/purchaseController.js';
import { purchaseAttachmentUpload } from '../middleware/purchaseUpload.js';
import { protect, authorize } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

const paymentTypes = ['cash', 'bank_transfer', 'cheque', 'card', 'online', 'other'];

const writeValidation = [
  body('supplierId').isMongoId().withMessage('Valid supplier is required'),
  body('plotId').optional({ nullable: true, checkFalsy: true }).isMongoId(),
  body('date').optional().isISO8601().withMessage('Valid date required'),
  body('paymentType').isIn(paymentTypes).withMessage('Invalid payment type'),
  body('paymentAccount').isString().trim().notEmpty().isLength({ max: 120 }),
  body('totalAmount').isFloat({ gt: 0 }),
  body('paidAmount').optional().isFloat({ min: 0 }),
  body('description').optional({ nullable: true }).isString().isLength({ max: 2000 }),
];

router.use(protect, authorize('admin', 'staff'));

router.get(
  '/',
  [
    query('q').optional().isString().isLength({ max: 120 }),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  validateRequest,
  listPurchases
);

router.get('/:id', [param('id').isMongoId().withMessage('Valid id required')], validateRequest, getPurchaseById);

router.post('/', purchaseAttachmentUpload.single('attachment'), writeValidation, validateRequest, createPurchase);

router.put(
  '/:id',
  purchaseAttachmentUpload.single('attachment'),
  [param('id').isMongoId().withMessage('Valid id required'), ...writeValidation],
  validateRequest,
  updatePurchase
);

router.delete('/:id', [param('id').isMongoId().withMessage('Valid id required')], validateRequest, deletePurchase);

export default router;
