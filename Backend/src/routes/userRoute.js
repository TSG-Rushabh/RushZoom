import { Router } from "express";
import { login, register } from "../controllers/user.controller.js";

const router = Router();

router.get("/test", (req, res) => {
    res.send("User router is working");
});

router.post("/login", login);
router.post("/register", register);

export default router;
