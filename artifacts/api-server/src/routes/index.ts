import { Router, type IRouter } from "express";
import healthRouter from "./health";
import { dronesRouter } from "./drones";
import { fleetRouter } from "./fleet";
import { sessionsRouter, telemetryRouter } from "./sessions";
import { alertsRouter } from "./alerts";
import { commandsRouter } from "./commands";
import { simulationRouter } from "./simulation";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/drones", dronesRouter);
router.use("/fleet", fleetRouter);
router.use("/sessions", sessionsRouter);
router.use("/telemetry", telemetryRouter);
router.use("/alerts", alertsRouter);
router.use("/commands", commandsRouter);
router.use("/simulation", simulationRouter);

export default router;
