import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  createSociety,
  deleteSociety,
  getSocietyById,
  listSocietyOptions,
  listSocieties,
  updateSociety,
} from '../controllers/societyController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

const societyPayloadValidation = [
  body('name').isString().trim().notEmpty().withMessage('Society name is required').isLength({ max: 120 }),
  body('contactPrimary').optional({ nullable: true }).isString().isLength({ max: 40 }),
  body('contactSecondary').optional({ nullable: true }).isString().isLength({ max: 40 }),
  body('email').optional({ nullable: true }).isString().isLength({ max: 120 }),
  body('website').optional({ nullable: true }).isString().isLength({ max: 200 }),
  body('address').optional({ nullable: true }).isString().isLength({ max: 400 }),
  body('logos.smallLogo').optional({ nullable: true }).isString().isLength({ max: 500 }),
  body('logos.textLogo').optional({ nullable: true }).isString().isLength({ max: 500 }),
  body('stats.totalArea').optional({ nullable: true }).isFloat({ min: 0 }),
  body('stats.developedArea').optional({ nullable: true }).isFloat({ min: 0 }),
  body('stats.underdevelopedArea').optional({ nullable: true }).isFloat({ min: 0 }),
  body('stats.residentialUnits').optional({ nullable: true }).isFloat({ min: 0 }),
  body('stats.commercialUnits').optional({ nullable: true }).isFloat({ min: 0 }),
  body('stats.vacantUnits').optional({ nullable: true }).isFloat({ min: 0 }),
  body('stats.expectedResident').optional({ nullable: true }).isFloat({ min: 0 }),
  body('stats.employees').optional({ nullable: true }).isFloat({ min: 0 }),
  body('stats.managementStaff').optional({ nullable: true }).isFloat({ min: 0 }),
  body('stats.totalGates').optional({ nullable: true }).isFloat({ min: 0 }),
  body('stats.entryGates').optional({ nullable: true }).isFloat({ min: 0 }),
  body('stats.exitGates').optional({ nullable: true }).isFloat({ min: 0 }),
];

router.use(protect, authorize('admin', 'staff'));

router.get(
  '/',
  [
    query('q').optional().isString().isLength({ max: 120 }),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 10 }),
  ],
  validateRequest,
  listSocieties
);
router.get('/options', listSocietyOptions);

router.get('/:id', [param('id').isMongoId().withMessage('Valid society id required')], validateRequest, getSocietyById);
router.post('/', societyPayloadValidation, validateRequest, createSociety);
router.put(
  '/:id',
  [param('id').isMongoId().withMessage('Valid society id required'), ...societyPayloadValidation],
  validateRequest,
  updateSociety
);
router.delete('/:id', [param('id').isMongoId().withMessage('Valid society id required')], validateRequest, deleteSociety);

export default router;
