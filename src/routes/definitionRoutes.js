import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  createDefinition,
  deleteDefinition,
  listDefinitionGroups,
  listDefinitions,
  updateDefinition,
} from '../controllers/definitionController.js';
import { authorize, protect } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.use(protect, authorize('admin', 'staff'));

router.get('/groups', listDefinitionGroups);
router.get(
  '/',
  [
    query('group')
      .optional()
      .isIn(['plotType', 'plotCategory', 'constructionStatus', 'salientFeature'])
      .withMessage('Invalid definition group'),
    query('q').optional().isString().isLength({ max: 120 }),
    query('includeInactive').optional().isBoolean(),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 10 }),
  ],
  validateRequest,
  listDefinitions
);

router.post(
  '/',
  [
    body('group')
      .isIn(['plotType', 'plotCategory', 'constructionStatus', 'salientFeature'])
      .withMessage('Invalid definition group'),
    body('name').isString().trim().notEmpty().isLength({ max: 120 }),
    body('value').optional({ nullable: true }).isString().isLength({ max: 80 }),
    body('description').optional({ nullable: true }).isString().isLength({ max: 300 }),
    body('isActive').optional().isBoolean(),
    body('sortOrder').optional().isFloat(),
  ],
  validateRequest,
  createDefinition
);

router.put(
  '/:id',
  [
    param('id').isMongoId().withMessage('Valid definition id required'),
    body('group')
      .isIn(['plotType', 'plotCategory', 'constructionStatus', 'salientFeature'])
      .withMessage('Invalid definition group'),
    body('name').isString().trim().notEmpty().isLength({ max: 120 }),
    body('value').optional({ nullable: true }).isString().isLength({ max: 80 }),
    body('description').optional({ nullable: true }).isString().isLength({ max: 300 }),
    body('isActive').optional().isBoolean(),
    body('sortOrder').optional().isFloat(),
  ],
  validateRequest,
  updateDefinition
);

router.delete('/:id', [param('id').isMongoId().withMessage('Valid definition id required')], validateRequest, deleteDefinition);

export default router;
