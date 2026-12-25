import rateLimit from "express-rate-limit";

const ratedLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: "error",
    message: "Limite de requisições excedido. Tente mais tarde.",
    data: null,
  },
});

export default ratedLimit;
