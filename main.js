import { configuration } from './env.js';
import { app } from "./src/app.js";
import { __dirname } from './path.js';
import fs from "fs"
import path from 'path';


if (!fs.existsSync(path.join(__dirname, 'public'))) {
	fs.mkdirSync(path.join(__dirname, 'public'))
}

app.listen(configuration.PORT, () => {
	console.log("Server started at " + configuration.PORT)
})