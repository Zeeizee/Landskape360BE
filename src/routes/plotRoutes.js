import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  createPlot,
  deletePlot,
  getPlotById,
  listDefinitionOptionsForPlots,
  listPlots,
  updatePlot,
} from '../controllers/plotController.js';
import { authorize, protect } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.use(protect, authorize('admin', 'staff'));

router.get('/options', listDefinitionOptionsForPlots);
router.get(
  '/',
  [
    query('q').optional().isString().isLength({ max: 120 }),
    query('societyId').optional().isMongoId(),
    query('status').optional().isIn(['available', 'reserved', 'booked', 'sold']),
    query('block').optional().isString().isLength({ max: 20 }),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  validateRequest,
  listPlots
);
router.get('/:id', [param('id').isMongoId().withMessage('Valid plot id required')], validateRequest, getPlotById);

const payloadValidation = [
  body('societyId').isMongoId().withMessage('Valid society is required'),
  body('block').isString().trim().notEmpty().isLength({ max: 20 }),
  body('plotNo').isString().trim().notEmpty().isLength({ max: 40 }),
  body('plotTypeId').optional({ nullable: true }).isMongoId(),
  body('plotCategoryId').optional({ nullable: true }).isMongoId(),
  body('constructionStatusId').optional({ nullable: true }).isMongoId(),
  body('salientFeatureIds').optional({ nullable: true }).isArray(),
  body('salientFeatureIds.*').optional({ nullable: true }).isMongoId(),
  body('status').optional().isIn(['available', 'reserved', 'booked', 'sold']),
  body('revisionNo').optional().isFloat({ min: 1 }),
  body('sizeLabel').optional({ nullable: true }).isString().isLength({ max: 60 }),
  body('notes').optional({ nullable: true }).isString().isLength({ max: 300 }),
];

router.post('/', payloadValidation, validateRequest, createPlot);
router.put(
  '/:id',
  [param('id').isMongoId().withMessage('Valid plot id required'), ...payloadValidation],
  validateRequest,
  updatePlot
);
router.delete('/:id', [param('id').isMongoId().withMessage('Valid plot id required')], validateRequest, deletePlot);

export default router;
