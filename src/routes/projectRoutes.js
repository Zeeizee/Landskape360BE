import { Router } from 'express';
import { param, query } from 'express-validator';
import {
  createProject,
  deleteProject,
  getProjectById,
  listProjects,
  updateProject,
} from '../controllers/projectController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.use(protect, authorize('admin', 'staff'));

router.get(
  '/',
  [
    query('q').optional().isString().isLength({ max: 120 }),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  validateRequest,
  listProjects
);

router.get('/:id', [param('id').isMongoId().withMessage('Valid id required')], validateRequest, getProjectById);

router.post('/', createProject);

router.put('/:id', [param('id').isMongoId().withMessage('Valid id required')], validateRequest, updateProject);

router.delete('/:id', [param('id').isMongoId().withMessage('Valid id required')], validateRequest, deleteProject);

export default router;
