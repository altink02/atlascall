import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/** jsonwebtoken is CJS — load via require for Node ESM compatibility. */
const jwt = require('jsonwebtoken') as typeof import('jsonwebtoken');

export const sign = jwt.sign.bind(jwt);
export const verify = jwt.verify.bind(jwt);
