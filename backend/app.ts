import express, { type ErrorRequestHandler } from "express"
import cors from "cors"
import urlRouter from "./routes/routes";
import config from "./utils/modules/config";

const app = express();
app.disable('x-powered-by')

// Which proxies may set X-Forwarded-For (see TRUST_PROXY). With the default (false),
// req.ip is the TCP peer address and client-supplied forwarding headers are ignored.
app.set('trust proxy', config.trustProxy)

// Exact frontend origin only. Registered before the body parser so error responses
// (for example invalid JSON) still carry CORS headers and the browser can read them.
app.use(cors({
    origin: config.frontendOrigin
}))
app.use(express.json())

app.use(urlRouter)

// JSON errors without stack traces. 5xx errors (including PostgreSQL failures) are logged.
const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);

    const status = Number(error?.status ?? error?.statusCode) || 500;
    if (status >= 500) console.error('Unhandled error:', error);

    const message = status >= 500 ? 'Internal server error' : error?.expose ? error.message : 'Bad request';
    res.status(status).json({ error: message });
};
app.use(errorHandler)

export default app;
