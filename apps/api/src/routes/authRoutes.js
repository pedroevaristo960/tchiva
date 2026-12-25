import { Router } from "express";
import AuthController from "../controllers/AuthController.js";

const oauth = Router();
const controller = new AuthController();

oauth.post("/oauth/token", controller.oauthToken.bind(controller));

export default oauth;
