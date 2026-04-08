import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import accountsRouter from "./accounts.js";
import creditReportRouter from "./credit-report.js";
import questionnaireRouter from "./questionnaire.js";
import documentsRouter from "./documents.js";
import adminRouter from "./admin.js";
import settingsRouter from "./settings.js";
import volumesRouter from "./volumes.js";
import detentionRouter from "./detention.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(accountsRouter);
router.use(creditReportRouter);
router.use(questionnaireRouter);
router.use(documentsRouter);
router.use(adminRouter);
router.use(settingsRouter);
router.use(volumesRouter);
router.use(detentionRouter);

export default router;
