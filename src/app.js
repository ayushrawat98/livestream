import express from 'express';
import path from "path";
import { fileURLToPath } from "url";
import './websocket.js';
import { randomUUID } from 'crypto';
import { streamers } from './storage.js';
import { __dirname } from '../path.js';
import { configuration } from '../env.js';
import cors  from "cors"
import compression from 'compression';

const app = express()

app.use(cors())

app.use(compression())

// if(configuration.ENV == "DEV"){
	//serve HLS static files
	app.use('/public', express.static(path.resolve(__dirname, "public"), {maxAge : 0}));
	app.use("/",express.static(path.resolve(__dirname, "angular"), { cacheControl: true, maxAge: "24h" }))
	// app.use('/', express.static(path.resolve(__dirname, "www"), {maxAge : 9999999}));
// }

app.get('/{*splat}', (req, res, next) => {
    return res.sendFile(path.join(__dirname, 'angular', 'index.html'))
})

//return main page
// app.get("/", (req, res, next) => {
// 	res.set('Content-Type', 'text/html');
// 	// return res.sendFile(path.join(__dirname, "www", "index.html"))
// 	return res.sendFile(path.resolve(__dirname, "www", "index.single.html"))
// })

//return stream uuid
// app.get("/generateStreamId", (req, res, next) => {
// 	res.status(201).send(randomUUID())
// })

//return start stream page
// app.get("/stream", (req, res, next) => {
// 	res.set('Content-Type', 'text/html');
// 	return res.sendFile(path.join(__dirname , "www", "stream.html"))
// })

//return watch ongoing stream page
// app.get("/watch/:streamId", (req, res, next) => {
// 	const streamId = req.params.streamId
// 	if(!streamId && !streamers.has(streamId)){
// 		return res.status(400).send("Stream does not exist.")
// 	}
// 	res.set('Content-Type', 'text/html');
// 	return res.sendFile(path.join(__dirname, "www", "watch.html"))
// })

//return view upcoming streams
// app.get("/upcoming", (req, res, next) => {
// 	res.set('Content-Type', 'text/html');
// 	return res.sendFile(path.join(__dirname, "www", "upcoming.html"))
// })

export {app}