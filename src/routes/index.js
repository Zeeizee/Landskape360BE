import { Router } from 'express';
import authRoutes from './authRoutes.js';
import definitionRoutes from './definitionRoutes.js';
import plotRoutes from './plotRoutes.js';
import societyRoutes from './societyRoutes.js';
import supplierRoutes from './supplierRoutes.js';
import customerRoutes from './customerRoutes.js';
import purchaseRoutes from './purchaseRoutes.js';
import projectRoutes from './projectRoutes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/societies', societyRoutes);
router.use('/definitions', definitionRoutes);
router.use('/plots', plotRoutes);
router.use('/suppliers', supplierRoutes);
router.use('/customers', customerRoutes);
router.use('/purchases', purchaseRoutes);
router.use('/projects', projectRoutes);

export default router;
