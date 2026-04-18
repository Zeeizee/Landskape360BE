import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { Customer } from '../models/Customer.js';
import { createContactHandlers } from '../controllers/contactEntityController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();
const handlers = createContactHandlers(Customer, 'CUST');

const payloadValidation = [
  body('prefix').optional({ nullable: true }).isString().isLength({ max: 20 }),
  body('name').isString().trim().notEmpty().withMessage('Name is required').isLength({ max: 200 }),
  body('primaryContact').isString().trim().notEmpty().withMessage('Primary contact is required').isLength({ max: 80 }),
  body('otherContact').optional({ nullable: true }).isString().isLength({ max: 80 }),
  body('nationalId').isString().trim().notEmpty().withMessage('National ID is required').isLength({ max: 40 }),
  body('previousBalance').optional({ nullable: true }).isFloat(),
  body('previousBalanceType').optional().isIn(['payable', 'receivable']),
  body('address').optional({ nullable: true }).isString().isLength({ max: 800 }),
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
  handlers.list
);

router.get('/:id', [param('id').isMongoId().withMessage('Valid id required')], validateRequest, handlers.getById);

router.post('/', payloadValidation, validateRequest, handlers.create);

router.put(
  '/:id',
  [param('id').isMongoId().withMessage('Valid id required'), ...payloadValidation],
  validateRequest,
  handlers.update
);

router.delete('/:id', [param('id').isMongoId().withMessage('Valid id required')], validateRequest, handlers.remove);

export default router;
